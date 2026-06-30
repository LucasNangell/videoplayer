# DEPLOY MAP - Produção e Execução

Instruções e variáveis para build, deploy e execução em produção e desenvolvimento.

## Ambientes de Execução

### 1. Desenvolvimento Local
Para iniciar o sistema em modo de desenvolvimento (com recarregamento rápido):

1. Instale todas as dependências do monorepo na raiz:
   ```bash
   npm install
   ```
2. Inicialize a API (Backend) passando a pasta de vídeos de teste:
   ```powershell
   $env:MEDIA_ROOT="C:/Caminho/De/Videos/Teste"
   npm run dev:api
   ```
3. Inicialize o Web (Frontend) em outro terminal:
   ```bash
   npm run dev:web
   ```
4. Acesse:
   * Frontend: `http://localhost:3000`
   * Backend: `http://localhost:4000`

---

## Processo de Deploy em Produção (Windows Server)

O ambiente principal de produção é um **Windows Server** local no IP `10.1.1.73`.
O empacotamento é realizado localmente e os binários finais são enviados à máquina servidora.

### Passo 1: Gerar build local (Máquina de Desenvolvimento)
No diretório raiz do projeto, execute o script PowerShell para compilar os códigos TypeScript e gerar os arquivos estáticos standalone:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-deploy.ps1
```
Isso criará uma pasta chamada **`deploy/`** na raiz contendo apenas os binários compilados de produção e as dependências limpas (`omit=dev`).

### Passo 2: Transferência de Arquivos para o Servidor
Copie **todo o conteúdo da pasta `deploy/`** para o diretório de destino no servidor (ex: `D:\VideoPlayer`).

> [!CAUTION]
> **Preservação de Dados Sensíveis**:
> Nunca apague ou sobrescreva a subpasta `apps/api/data/` no servidor durante atualizações. Ela contém o banco de dados SQLite (`app.db`) com todos os marcadores cadastrados e a pasta `thumbnails/` com as capas personalizadas dos vídeos.

### Passo 3: Configuração de Variáveis no Servidor
No servidor, configure a localização física dos vídeos editando o arquivo **`custom_env.bat`**:
```bat
@echo off
set "MEDIA_ROOT=G:\Administração\Videos"
set "REINDEX_ON_START=true"
```

### Passo 4: Inicialização dos Serviços

#### Opção A — PM2 (recomendado para boot automático)

1. Instale o PM2 **uma vez** no servidor:
   ```powershell
   npm install -g pm2
   pm2 -v
   ```
2. **Não** execute `start-production.bat` e PM2 ao mesmo tempo (conflito nas portas `3000` e `4000`).
3. Na pasta de deploy (ex: `D:\VideoPlayer`), execute:
   ```bat
   start-pm2.bat
   ```
   Ou manualmente:
   ```bat
   pm2 start ecosystem.config.js
   pm2 save
   ```
4. Verifique:
   * Frontend: `http://10.1.1.73:3000/apogee`
   * API health: `http://10.1.1.73:4000/health`
   * Status: `pm2 status`
   * Logs: `pm2 logs` ou arquivos em `logs/`

**Comandos operacionais:**

| Comando | Ação |
| :--- | :--- |
| `start-pm2.bat` | Inicia ou reinicia API + Web e salva lista PM2 |
| `pm2 status` | Estado dos processos |
| `pm2 logs` | Logs em tempo real |
| `pm2 restart ecosystem.config.js --update-env` | Reinício após deploy |
| `pm2 stop all` | Para todos os processos |
| `pm2 delete all` | Remove processos (rollback para `.bat`) |

**Boot automático após reboot do Windows Server:**

1. Valide que `pm2 start` + `pm2 save` funcionam com a aplicação no ar.
2. Escolha **uma** das opções abaixo:

   **Opção B1 — Agendador de Tarefas (recomendado em Server sem login interativo):**
   * Abra *Agendador de Tarefas* → *Criar Tarefa*.
   * Gatilho: *Na inicialização do computador*.
   * Ação: iniciar programa `D:\VideoPlayer\start-pm2.bat`.
   * Conta com permissão em `D:\VideoPlayer` e leitura em `G:\Administração\Videos`.
   * Marque *Executar estando o usuário conectado ou não*.

   **Opção B2 — pm2-windows-startup:**
   ```powershell
   npm install -g pm2-windows-startup
   pm2-startup install
   pm2 save
   ```
   Após reboot, o PM2 executa `pm2 resurrect` e restaura os processos salvos.

3. Faça um **reboot de teste** e confirme `pm2 status` e o acesso HTTP.

#### Opção B — Scripts `.bat` (fallback manual)

* **Executar produção**: Dê duplo clique em [`start-production.bat`](file:///d:/Antigravity/Backup/VideoPlayer/start-production.bat). Isso abrirá dois consoles rodando o backend (porta `4000`) e frontend (porta `3000`).
* **Verificação**: Acesse `http://10.1.1.73:3000/apogee` de qualquer máquina na LAN.

> [!CAUTION]
> Os `.bat` **não** reiniciam após reboot nem após crash. Use PM2 se precisar de persistência.

---

## Estrutura da Pasta de Deploy no Servidor

```text
VideoPlayer/ (Diretório no servidor)
├── custom_env.bat              # Definição de MEDIA_ROOT e caminhos locais
├── ecosystem.config.js         # Configuração PM2 (API + Web standalone)
├── start-pm2.bat               # Inicia/reinicia via PM2 (recomendado)
├── start-production.bat        # Fallback: duas janelas CMD
├── run-api.bat                 # Inicia API manualmente
├── run-web.bat                 # Inicia Web manualmente
├── logs/                       # Logs PM2 (api-out.log, web-out.log, etc.)
├── diagnostico.bat             # Diagnóstico de rede, caminhos e encoding do Windows
├── apps/
│   ├── api/
│   │   ├── dist/               # Backend transpilado para JS comum
│   │   ├── migrations/         # Migrações SQL
│   │   └── data/               # Banco de dados (app.db) e thumbnails (Preservar!)
│   └── web/
│       ├── server.js           # Servidor standalone Next.js
│       └── apps/web/.next/     # Assets estáticos construídos
└── node_modules/               # Dependências da API e Next.js em produção
```

---

## Variáveis de Ambiente Recomendadas

| Variável | Padrão | Tipo | Descrição |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `development` | String | `development`, `test` ou `production`. |
| `MEDIA_ROOT` | `G:\Administração\Videos` | Caminho | Diretório raiz onde estão armazenados os arquivos físicos de vídeos. |
| `DB_PATH` | `./data/app.db` | Caminho | Localização do arquivo SQLite. |
| `REINDEX_ON_START` | `true` | Boolean | Se `true`, a API fará um escaneamento completo de mídias ao inicializar. |
| `HOST` | `0.0.0.0` | IP | Endereço de escuta da API Fastify. |
| `PORT` | `4000` (API) / `3000` (Web) | Inteiro | Portas de escuta das aplicações. |

---

## Outras Formas de Implantação

### PM2 (Process Manager)

Documentação completa de operação e boot automático: ver **Passo 4 — Opção A** acima.

* **Processos**: `lan-video-api` (porta 4000) e `lan-video-web` (porta 3000).
* **MEDIA_ROOT**: lido de `custom_env.bat` pela API (`config.ts`); não hardcoded no ecossistema.
* **Pré-requisito**: `npm install -g pm2` no servidor.

### Docker Compose
Se o ambiente do servidor suportar Docker, inicie via:
```bash
docker-compose up -d --build
```
* **Configuração**: Mapeado no arquivo [`docker-compose.yml`](file:///d:/Antigravity/Backup/VideoPlayer/docker-compose.yml). O volume `api_data` persiste o SQLite e a variável de host `MEDIA_ROOT_HOST` aponta para o diretório de vídeos no host.

---

## Cuidados Importantes
1. **ffprobe**: A detecção de metadados do indexador necessita do utilitário `ffprobe` no path do servidor para ler as durações de vídeos. Sem ele, a duração dos vídeos no banco de dados ficará nula, impedindo a validação de tempo limite dos marcadores.
2. **Firewall**: Certifique-se de liberar tráfego TCP de entrada na porta `3000` no Windows Firewall do servidor para permitir conexões externas na LAN.
