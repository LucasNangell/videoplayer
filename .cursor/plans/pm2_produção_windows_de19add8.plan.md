---
name: PM2 Produção Windows
overview: É viável usar PM2 no servidor Windows de produção, mas o projeto hoje inicia via `.bat` e o `ecosystem.config.js` existente está desalinhado com o build standalone. Para o objetivo principal (subir após reboot), será necessário corrigir o ecossistema, incluí-lo no pacote `deploy/` e configurar persistência de boot no Windows.
todos:
  - id: fix-ecosystem
    content: "Corrigir ecosystem.config.js: API com env completo, Web com server.js standalone"
    status: completed
  - id: start-pm2-bat
    content: Criar start-pm2.bat (custom_env.bat + pm2 start/restart ecosystem.config.js)
    status: completed
  - id: build-deploy-copy
    content: Incluir ecosystem.config.js e start-pm2.bat no scripts/build-deploy.ps1
    status: completed
  - id: deploy-map-pm2
    content: Expandir seção PM2 no DEPLOY_MAP com boot Windows e comandos operacionais
    status: completed
  - id: server-validate
    content: "Testar no 10.1.1.73: pm2 start, health check, pm2 save, reboot de validação"
    status: completed
isProject: false
---

# Viabilidade de PM2 em Produção (Windows Server)

## Situação atual

Produção hoje segue o fluxo documentado em [`docs/DEPLOY_MAP.md`](D:\Antigravity\Backup\VideoPlayer\docs\DEPLOY_MAP.md):

```mermaid
flowchart LR
  startBat[start-production.bat] --> runApi[run-api.bat]
  startBat --> runWeb[run-web.bat]
  runApi --> nodeApi["node apps/api/dist/index.js"]
  runWeb --> nodeWeb["node server.js standalone"]
```

- [`start-production.bat`](D:\Antigravity\Backup\VideoPlayer\start-production.bat) abre **duas janelas CMD** (`run-api.bat` + `run-web.bat`).
- Não há auto-restart nem persistência após reboot.
- PM2 já é mencionado no DEPLOY_MAP, e existe [`ecosystem.config.js`](D:\Antigravity\Backup\VideoPlayer\ecosystem.config.js) na raiz, **mas não faz parte do deploy**.

## Conclusão de viabilidade

**Sim, é viável** — sem alterar código da API ou do Next.js. O escopo fica restrito a scripts de deploy e configuração PM2.

Porém, **não dá para usar o `ecosystem.config.js` atual como está**. Ele falharia no Web em produção.

---

## Problemas do `ecosystem.config.js` atual

| Processo | Config atual | Produção real (`run-*.bat`) | Status |
|---|---|---|---|
| API | `cwd: ./apps/api`, `script: dist/index.js` | Mesma ideia + `DB_PATH`, `HOST`, `REINDEX_ON_START` via env | Parcialmente OK |
| Web | `next start` via `node_modules/next/dist/bin/next` | **Standalone**: `node server.js` em `apps/web/apps/web/` | **Incompatível** |
| Env | `MEDIA_ROOT` hardcoded no JS | `custom_env.bat` no servidor | Duplicado / frágil |
| Deploy | Arquivo na raiz do repo | [`scripts/build-deploy.ps1`](D:\Antigravity\Backup\VideoPlayer\scripts\build-deploy.ps1) **não copia** o arquivo | Ausente no servidor |

A API já tem fallback para `custom_env.bat` e reparo de encoding em [`apps/api/src/config.ts`](D:\Antigravity\Backup\VideoPlayer\apps\api\src\config.ts) — útil sob PM2, desde que `cwd` aponte para a raiz do deploy (`D:\VideoPlayer`).

---

## O que seria necessário alterar (mínimo)

### 1. Corrigir [`ecosystem.config.js`](D:\Antigravity\Backup\VideoPlayer\ecosystem.config.js)

Alinhar com os `.bat` existentes:

**API (`lan-video-api`)**
- `cwd`: raiz do deploy (`.`)
- `script`: `apps/api/dist/index.js`
- `env`: `NODE_ENV=production`, `HOST=0.0.0.0`, `PORT=4000`, `DB_PATH=<raiz>/apps/api/data/app.db`, `REINDEX_ON_START=true`
- **Não** hardcodar `MEDIA_ROOT` — deixar `config.ts` ler `custom_env.bat` (já implementado)

**Web (`lan-video-web`)**
- `cwd`: `apps/web/apps/web` (caminho do standalone gerado pelo build)
- `script`: `server.js`
- `env`: `NODE_ENV=production`, `HOSTNAME=0.0.0.0`, `PORT=3000`

Opcional recomendado:
- `autorestart: true`
- `max_restarts` / `restart_delay` para evitar loop em crash de configuração
- `error_file` / `out_file` para logs em pasta `logs/`

### 2. Incluir no pacote de deploy

Alterar [`scripts/build-deploy.ps1`](D:\Antigravity\Backup\VideoPlayer\scripts\build-deploy.ps1) para copiar:
- `ecosystem.config.js`
- (novo, recomendado) `start-pm2.bat` — wrapper que chama `custom_env.bat` e depois `pm2 start/restart ecosystem.config.js`

**Não remover** `start-production.bat` — manter como fallback manual.

### 3. Instalar PM2 no servidor (uma vez)

No Windows Server `10.1.1.73`:

```powershell
npm install -g pm2
pm2 -v
```

PM2 **não** entra em `package.json` do projeto (instalação global no servidor é suficiente).

### 4. Persistência após reboot (objetivo principal)

No Windows, `pm2 startup` funciona de forma diferente do Linux. Caminho recomendado para este ambiente:

```mermaid
flowchart TD
  boot[Reboot Windows Server] --> task[Task Scheduler ou pm2-windows-startup]
  task --> resurrect["pm2 resurrect"]
  resurrect --> api[lan-video-api]
  resurrect --> web[lan-video-web]
```

**Procedimento sugerido (menor risco no Windows Server):**

1. Na pasta de deploy (`D:\VideoPlayer`), após validar que tudo funciona:
   ```bat
   pm2 start ecosystem.config.js
   pm2 save
   ```
2. Configurar boot com uma destas opções:
   - **Opção A (PM2 nativo Windows):** `npm install -g pm2-windows-startup` + `pm2-startup install` + `pm2 save` — recria entrada de inicialização do PM2.
   - **Opção B (mais previsível em Server):** **Agendador de Tarefas** do Windows executando `start-pm2.bat` na inicialização do sistema (conta de serviço com permissão em `D:\VideoPlayer` e acesso a `G:\Administração\Videos`).

**Opção B costuma ser mais confiável** em Windows Server sem login interativo, porque os `.bat` atuais também dependem de sessão/usuário para abrir janelas CMD.

### 5. Atualizar documentação

Atualizar seção PM2 em [`docs/DEPLOY_MAP.md`](D:\Antigravity\Backup\VideoPlayer\docs\DEPLOY_MAP.md) com:
- pré-requisito `npm install -g pm2`
- comando de start/restart/stop/logs
- procedimento de boot (Task Scheduler ou pm2-windows-startup)
- aviso: **não rodar `.bat` e PM2 ao mesmo tempo** (conflito de portas 3000/4000)

---

## Arquivos envolvidos (sem abrir código de app)

| Arquivo | Ação | Motivo |
|---|---|---|
| [`ecosystem.config.js`](D:\Antigravity\Backup\VideoPlayer\ecosystem.config.js) | Alterar | Corrigir Web standalone e env da API |
| [`scripts/build-deploy.ps1`](D:\Antigravity\Backup\VideoPlayer\scripts\build-deploy.ps1) | Alterar | Incluir ecossistema no `deploy/` |
| `start-pm2.bat` (novo) | Criar | Wrapper Windows + boot via Task Scheduler |
| [`docs/DEPLOY_MAP.md`](D:\Antigravity\Backup\VideoPlayer\docs\DEPLOY_MAP.md) | Alterar | Documentar boot e operação PM2 |

**Não alterar:** `apps/api`, `apps/web`, banco, autenticação, nginx, `custom_env.bat` do servidor.

---

## Vantagens (especialmente para boot)

- **Reinício automático** após crash (watcher, indexação, erro pontual).
- **Sobrevive a reboot** com `pm2 save` + Task Scheduler / pm2-windows-startup.
- **Sem janelas CMD** abertas — adequado para servidor headless.
- **Monitoramento centralizado**: `pm2 status`, `pm2 logs`, `pm2 monit`.
- **Deploy mais limpo**: `pm2 restart ecosystem.config.js` após copiar novo `deploy/`.

---

## Riscos e pontos de atenção

| Risco | Impacto | Mitigação |
|---|---|---|
| Web errado no ecossistema atual (`next start`) | Frontend não sobe | Usar `server.js` standalone (como `run-web.bat`) |
| `.bat` + PM2 simultâneos | `EADDRINUSE` nas portas 3000/4000 | Parar janelas antigas antes de `pm2 start`; documentar |
| Boot no Windows sem login | Serviço não sobe após reboot | Task Scheduler com conta de serviço + teste de reboot |
| `MEDIA_ROOT` com acentuação | API falha ao validar pasta | Manter leitura via `custom_env.bat` + `repairEncoding` já existente |
| `REINDEX_ON_START=true` no boot | Demora na subida com muitos vídeos | Mesmo comportamento atual; considerar `false` só se boot for crítico |
| PM2 global ausente após rebuild do Node | Comando não encontrado | Documentar reinstalação `npm i -g pm2` |
| SQLite / file watcher | Baixo — mesma instância única da API | Sem mudança arquitetural |

---

## Como testar (sem afetar produção imediatamente)

1. Gerar novo `deploy/` localmente após as alterações.
2. No servidor, em horário de manutenção:
   - Fechar janelas CMD dos `.bat` atuais.
   - Copiar novo pacote (preservando `apps/api/data/`).
   - `pm2 start ecosystem.config.js`
   - Verificar `http://10.1.1.73:3000/apogee` e `http://10.1.1.73:4000/health`
   - `pm2 save`
   - Configurar Task Scheduler / pm2-windows-startup
   - **Reboot de teste** e validar subida automática
3. Rollback: `pm2 delete all` e voltar a `start-production.bat`.

---

## Escopo recomendado de implementação

Dado que o objetivo é **boot automático**, a entrega mínima seria:

1. Corrigir `ecosystem.config.js` (Web standalone + env API).
2. Criar `start-pm2.bat`.
3. Incluir ambos no `build-deploy.ps1`.
4. Documentar boot via Task Scheduler no DEPLOY_MAP.
5. Validar em servidor com reboot de teste.

Nenhuma refatoração de aplicação é necessária.
