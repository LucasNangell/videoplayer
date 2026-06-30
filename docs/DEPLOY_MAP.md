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
No Windows Server, abra o CMD ou utilize scripts bat para iniciar a aplicação:
* **Executar produção**: Dê duplo clique em [`start-production.bat`](file:///d:/Antigravity/Backup/VideoPlayer/start-production.bat). Isso abrirá dois consoles em background rodando o backend (porta `4000`) e frontend (porta `3000`).
* **Verificação**: Acesse `http://10.1.1.73:3000/apogee` de qualquer máquina na LAN.

---

## Estrutura da Pasta de Deploy no Servidor

```text
VideoPlayer/ (Diretório no servidor)
├── custom_env.bat              # Definição de MEDIA_ROOT e caminhos locais
├── start-production.bat        # Script principal que inicia API e Web
├── run-api.bat                 # Inicia API (node apps/api/dist/index.js)
├── run-web.bat                 # Inicia Web (node apps/web/server.js)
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
Pode ser executado com o PM2 no servidor usando o arquivo de ecossistema na raiz:
```bash
pm2 start ecosystem.config.js
```
* **Processos**: `lan-video-api` (porta 4000) e `lan-video-web` (porta 3000).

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
