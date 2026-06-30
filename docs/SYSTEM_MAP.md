# SYSTEM MAP - Player LAN com Marcadores

Mapeamento de arquitetura e índice de navegação técnica do projeto.

## Stack Principal
* **Monorepo**: npm workspaces
* **Frontend**: Next.js 14+ (App Router), React, TailwindCSS, Video.js
* **Backend**: Node.js, Fastify v5+, TypeScript, Zod
* **Banco de Dados**: SQLite usando o módulo nativo `node:sqlite` (DatabaseSync)
* **Indexação e Busca IA**: Script em Python (`transcript_search.py`)

---

## Arquitetura do Sistema

```text
[Navegador / Next.js Frontend] (Porta 3000)
             |
             | Chamadas HTTP (API / Streaming)
             v
  [Fastify Backend API] (Porta 4000)
    |              |
    | SQL          | Leitura direta no disco
    v              v
[SQLite DB]   [Pasta de Vídeos (MEDIA_ROOT)]
```

---

## Estrutura Principal de Pastas

```text
raiz/
├── apps/
│   ├── api/            # API Backend (Fastify + SQLite)
│   └── web/            # Next.js Frontend (Interface do Usuário)
├── docs/               # Mapas técnicos de documentação
├── deploy/             # Build compilado de produção gerado localmente
├── infra/              # Configurações adicionais de containerização (Docker)
└── scripts/            # Scripts PowerShell auxiliares para compilação/deploy
```

---

## Índice de Navegação Técnica

| Área | Arquivo/Pasta | Função | Quando alterar |
| :--- | :--- | :--- | :--- |
| **Frontend - Páginas** | [`apps/web/src/app`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/app) | Rotas, layout e páginas da interface (Home, Video) | Para adicionar/alterar visual, rotas de visualização, lógica de player. |
| **Frontend - Componentes** | [`apps/web/src/components`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components) | Componentes visuais reutilizáveis (Sidebar, Modais, Player) | Para alterar comportamento visual ou UI específica. |
| **Frontend - API Client** | [`apps/web/src/lib/api.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/lib/api.ts) | Cliente de rede centralizado para comunicação com a API | Para adicionar ou modificar chamadas de rede à API. |
| **Backend - Inicialização** | [`apps/api/src/index.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/index.ts) / [`app.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/app.ts) | Inicialização do Fastify, rotas e tratamento de erros | Para adicionar/modificar endpoints, middlewares ou inicialização. |
| **Backend - Configuração** | [`apps/api/src/config.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/config.ts) | Validação e carregamento das envs (com tratamento de encoding) | Para alterar caminhos padrão ou carregar novas variáveis. |
| **Backend - Indexador** | [`apps/api/src/services/indexer.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/services/indexer.ts) | Escaneamento de arquivos de mídia e geração de hashes estáveis | Para mudar regras de tipos de vídeos suportados ou ID. |
| **Backend - Banco de dados** | [`apps/api/src/db.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/db.ts) | Conexão com o SQLite nativo e controle de migrações | Para alterar lógica de conexão ou processamento de SQL. |
| **Banco de Dados - Schema** | [`apps/api/migrations/`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/migrations) | Arquivos SQL sequenciais de migração | Para alterar estrutura do banco de dados (tabelas, campos). |
| **Deploy - Scripts** | [`scripts/build-deploy.ps1`](file:///d:/Antigravity/Backup/VideoPlayer/scripts/build-deploy.ps1) e scripts `.bat` raiz | Geração do pacote compilado e inicialização | Para modificar a forma de empacotamento ou execução de prod. |

---

## Mapas Complementares Criados
1. [FRONTEND_MAP.md](file:///d:/Antigravity/Backup/VideoPlayer/docs/FRONTEND_MAP.md) - Detalhes da interface do usuário em Next.js.
2. [BACKEND_MAP.md](file:///d:/Antigravity/Backup/VideoPlayer/docs/BACKEND_MAP.md) - Detalhes da API Rest em Fastify.
3. [DATABASE_MAP.md](file:///d:/Antigravity/Backup/VideoPlayer/docs/DATABASE_MAP.md) - Detalhes do SQLite e do histórico de migrações.
4. [DEPLOY_MAP.md](file:///d:/Antigravity/Backup/VideoPlayer/docs/DEPLOY_MAP.md) - Variáveis de ambiente, scripts de build e procedimentos em produção.

---

## Regras para futuras IAs

> [!IMPORTANT]
> Antes de usar busca global, @codebase ou varrer o projeto inteiro, consulte primeiro este arquivo e o mapa específico da área afetada. Abra apenas os arquivos indicados nos mapas. Se precisar consultar arquivo fora do mapa, explique o motivo antes. Após alterar estrutura, rotas, endpoints, banco, configuração, comandos, deploy ou responsabilidade de arquivos, atualize o mapa correspondente.

---

## Áreas Sensíveis e Convenções Importantes
* **Encoding de Caminhos no Windows**: O sistema roda sob Windows Server com a pasta de mídias `G:\Administração\Videos`. Como o caractere `ç` e `ã` frequentemente causa problemas de encoding em terminais Windows (UTF-8 vs CP850), existe uma lógica de reparo automático de encoding implementada em [`apps/api/src/config.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/config.ts). Qualquer alteração nas variáveis ou no carregamento da API deve considerar isso para não quebrar caminhos com acentuação.
* **Hashes Estáveis de Vídeo**: Para evitar a perda de marcadores quando arquivos de vídeo são renomeados ou movidos, a API não usa o caminho do arquivo como ID. O ID é gerado em [`apps/api/src/services/indexer.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/services/indexer.ts) calculando um hash SHA-1 baseado nos primeiros 8KB do arquivo + o tamanho total em bytes.
* **Auto-Reindexação**: O backend possui um File Watcher ativo ([`apps/api/src/services/watcher.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/services/watcher.ts)) usando `chokidar` que monitora adições/remoções na pasta de vídeos configurada e executa reindexação em segundo plano após um debounce.

---

## Histórico de Modificação
* **2026-06-24**: Criação inicial do mapa do sistema e sub-mapas técnicos por Antigravity.
