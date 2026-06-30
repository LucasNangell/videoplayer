# FRONTEND MAP - Next.js App

Mapeamento técnico da aplicação frontend.

## Stack Técnica
* **Framework**: Next.js 14+ (App Router)
* **Estilização**: TailwindCSS + PostCSS + CSS Variables
* **Player de Vídeo**: Video.js (Custom Wrapper)
* **Comunicação com API**: Fetch API nativa (resolução dinâmica de URLs/rewrites)

---

## Estrutura de Pastas e Arquivos Principais

```text
apps/web/
├── src/
│   ├── app/                    # Rotas, layouts e estilos globais
│   │   ├── globals.css         # CSS global e variáveis do Tailwind
│   │   ├── layout.tsx          # Layout principal e ThemeProvider
│   │   ├── page.tsx            # Rota "/" (Biblioteca, buscas e navegação)
│   │   └── video/
│   │       └── page.tsx        # Rota "/video" (Página do Player + Marcadores)
│   ├── components/             # Componentes da interface do usuário
│   └── lib/                    # Utilitários, tipos e chamadas de API
│       ├── api.ts              # Cliente HTTP e endpoints
│       └── types.ts            # Definições de Tipos TypeScript (Video, Marker)
├── next.config.ts              # Proxy de rotas dev/prod e config standalone
├── tailwind.config.ts          # Configuração de temas e cores do Tailwind
└── Dockerfile                  # Build Docker standalone
```

---

## Páginas e Rotas

### 1. Biblioteca (Home) — `/`
* **Arquivo**: [`apps/web/src/app/page.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/app/page.tsx)
* **Função**: Mostra a lista de vídeos cadastrados. Fornece ferramentas de busca geral por nome de vídeo, navegação por pastas físicas (sidebar esquerda), visualização de grupos de marcadores, busca global de marcadores por palavra-chave, **modo de seleção para aplicar thumbnail em lote** (mesma imagem a vários vídeos) e **badge opcional por card** (texto personalizado no canto superior direito, editável via menu contextual ou botão ⋯).
* **Componentes envolvidos**:
  * [`folders-sidebar.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/folders-sidebar.tsx): Navegação por árvore de diretórios.
  * [`groups-sidebar.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/groups-sidebar.tsx): Seleção e gerência de grupos lógicos.
  * [`global-markers-sidebar.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/global-markers-sidebar.tsx): Painel de pesquisa global de tags e marcadores.

### 2. Player de Vídeo — `/video?id=[videoId]`
* **Arquivo**: [`apps/web/src/app/video/page.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/app/video/page.tsx)
* **Função**: Exibe o player de reprodução do vídeo selecionado, lista de marcadores do vídeo específico (sidebar direita), controle de exibição de watchers ativos e metadados detalhados (com opção de upload de thumbnail manual).
* **Componentes envolvidos**:
  * [`video-player.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/video-player.tsx): Wrapper principal para tratamento de carregamento de mídias.
  * [`video-player-internal.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/video-player-internal.tsx): Integração direta com a instância do `Video.js` (atalhos de teclado, seek, hooks de tempo).
  * [`marker-sidebar.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/marker-sidebar.tsx): Listagem lateral e formulário de adição rápida de novos marcadores.

---

## Serviços de API e Integração
Todos os métodos de comunicação HTTP com o backend estão centralizados no arquivo [`apps/web/src/lib/api.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/lib/api.ts).

### Métodos Principais

| Função | Tipo | Rota Backend | Descrição |
| :--- | :--- | :--- | :--- |
| `fetchVideos` | GET | `/api/videos` | Carrega lista paginada e filtrada de vídeos. |
| `fetchVideo` | GET | `/api/videos/:id` | Carrega detalhes de um vídeo específico. |
| `reindexVideos` | POST | `/api/reindex` | Solicita reindexação forçada à API. |
| `fetchMarkers` | GET | `/api/videos/:id/markers` | Lista marcadores de um vídeo específico. |
| `createMarker` | POST | `/api/videos/:id/markers` | Salva um novo marcador com título e tempo (`time_ms`). |
| `updateMarker` | PATCH | `/api/markers/:markerId` | Modifica título, tempo ou grupo de um marcador. |
| `deleteMarker` | DELETE | `/api/markers/:markerId` | Remove um marcador por ID. |
| `fetchGroups` | GET | `/api/groups` | Lista grupos de marcadores cadastrados. |
| `uploadThumbnail` | POST | `/api/videos/:id/thumbnail` | Envia upload multipart de imagem de miniatura (usado também em lote na biblioteca). |
| `updateVideo` | PATCH | `/api/videos/:id` | Atualiza título, descrição ou `card_badge` de um vídeo. |
| `registerWatcher` | POST | `/api/videos/:id/watch` | Envia batimento cardíaco indicando reprodução ativa. |

### Configuração de Rede e Proxy
Em produção, a aplicação web é servida com o prefixo `/apogee` configurado no [`next.config.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/next.config.ts). 
Para evitar problemas de CORS e Firewalls bloqueando a porta `4000` (porta padrão da API), o Next.js mapeia as chamadas usando a diretiva `rewrites()`:
* `/api/*` -> `http://localhost:4000/api/*`
* `/media/*` -> `http://localhost:4000/media/*`
* `/thumbnails/*` -> `http://localhost:4000/thumbnails/*`

---

## Onde Alterar Cada Recurso

* **Layout principal, Header ou Rodapé**:
  * Modifique [`apps/web/src/components/header.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/header.tsx) ou [`apps/web/src/app/layout.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/app/layout.tsx).
* **Adicionar novos campos no formulário de marcadores**:
  * Modifique [`apps/web/src/components/marker-form.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/marker-form.tsx) (para o formulário) e [`apps/web/src/lib/types.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/lib/types.ts) (tipagem).
* **Ajustar atalhos de teclado do player (como barra de espaço, setas de seek)**:
  * Modifique os escutadores de evento em [`apps/web/src/components/video-player-internal.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/video-player-internal.tsx).
* **Temas escuro/claro ou cores da aplicação**:
  * Edite [`apps/web/tailwind.config.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/tailwind.config.ts) ou regras no [`apps/web/src/app/globals.css`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/globals.css).
