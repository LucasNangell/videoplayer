# BACKEND MAP - Fastify API

Mapeamento técnico do servidor backend.

## Stack Técnica
* **Framework**: Fastify v5+ com TypeScript
* **Validação de Payload**: Zod
* **Banco de Dados**: SQLite nativo do Node.js (`node:sqlite`)
* **File Watching**: Chokidar
* **Leitura de Arquivos de Mídia**: subprocesso `ffprobe` (via child_process)
* **Importação de Dados**: `xlsx` (leitor de planilhas Excel)

---

## Estrutura de Pastas e Componentes

```text
apps/api/
├── migrations/                 # Arquivos SQL de migração de banco
├── src/
│   ├── index.ts                # Inicializador (Ponto de entrada)
│   ├── app.ts                  # Configuração do Fastify, rotas e tratamento de erros
│   ├── config.ts               # Carregador de Envs e reparador de encoding CP850
│   ├── db.ts                   # Inicializador do SQLite e executor de migrations
│   ├── http-error.ts           # Classe utilitária para erros HTTP (4xx/5xx)
│   ├── schemas.ts              # Esquemas de validação Zod (Payloads das rotas)
│   ├── types.ts                # Tipos compartilhados
│   ├── scripts/                # Scripts utilitários de CLI (migrate, import-xlsx)
│   └── services/               # Lógica de negócio isolada
│       ├── ai-search.ts        # Integração com o buscador Python de transcrições
│       ├── duration.ts         # Cálculo de duração de vídeo usando ffprobe
│       ├── indexer.ts          # Varredura de mídias e geração de hashes estáveis
│       ├── media.ts            # Transmissão de vídeo via HTTP Range (206) e HLS
│       ├── metadata.ts         # Leitura da planilha Excel de metadados adicionais
│       ├── migrate-ids.ts      # Conversão de IDs antigos para o novo hash estável
│       └── watcher.ts          # Monitoramento de alterações físicas em disco
├── package.json                # Dependências do backend e scripts CLI
└── tsconfig.json               # Configurações do compilador TypeScript
```

---

## Rotas e Endpoints Principais

### Vídeos e Biblioteca
* `GET /health` — Retorna estado de funcionamento do servidor (`ok`).
* `GET /api/videos` — Lista vídeos cadastrados de forma paginada. Filtros aceitos: `query` (termo textual) e `folder` (subpasta de mídias).
* `GET /api/videos/:id` — Retorna detalhes de metadados de um único vídeo.
* `PATCH /api/videos/:id` — Edita o título, a descrição ou o `card_badge` (texto opcional exibido no card da biblioteca) do vídeo.
* `POST /api/videos/:id/thumbnail` — Recebe imagem (multipart) para salvar como miniatura e atualiza `thumbnail_path`.
* `POST /api/reindex` — Dispara o processo manual de indexação na pasta `MEDIA_ROOT`.

### Marcadores e Grupos
* `GET /api/videos/:id/markers` — Retorna marcadores cadastrados associados ao vídeo específico.
* `POST /api/videos/:id/markers` — Cadastra um novo marcador. Lógica valida se o marcador já existe (duplicado) ou excede a duração do vídeo.
* `PATCH /api/markers/:markerId` — Atualiza informações de tempo, título, keywords ou grupo de um marcador.
* `DELETE /api/markers/:markerId` — Remove um marcador.
* `GET /api/markers` — Lista de todos os marcadores de forma agregada para busca global.
* `GET /api/groups` — Retorna todos os grupos de marcadores disponíveis na pasta/sistema.
* `POST /api/groups` — Cadastra um novo grupo.
* `DELETE /api/groups/:name` — Remove um grupo (com opção de limpar ou excluir marcadores associados).

### Streaming de Mídia
* `GET /media/*` — Rota curinga que serve o arquivo físico localizado sob `MEDIA_ROOT`. Implementado em [`apps/api/src/services/media.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/services/media.ts).
  * Envia cabeçalhos adequados para MP4 (HTTP 206 - Range Requests).
  * Serve arquivos `.m3u8` e segmentos `.ts` para fluxos HLS.
* `GET /thumbnails/*` — Serve as imagens de miniatura salvas na pasta local `data/thumbnails`.

### Visualização Ativa (Watchers)
* `POST /api/videos/:id/watch` — Registra um batimento cardíaco da máquina espectadora.
* `GET /api/videos/watchers` — Retorna um mapeamento em memória de quais IPs estão assistindo a cada vídeo. Expira em 10 segundos de inatividade.

---

## Onde Alterar Regras de Negócio

* **Adicionar campos na resposta de vídeos ou criar novas validações nas rotas**:
  * Modifique [`apps/api/src/schemas.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/schemas.ts) (para o validador Zod) e depois edite a rota correspondente em [`apps/api/src/app.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/app.ts).
* **Mudar os tipos de arquivos aceitos durante o escaneamento (ex: adicionar `.avi`, `.mkv`)**:
  * Adicione as extensões nos conjuntos `MP4_EXTENSIONS` no topo de [`apps/api/src/services/indexer.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/services/indexer.ts).
* **Modificar parâmetros de compressão ou lógica de Range HTTP**:
  * Modifique o arquivo de streaming [`apps/api/src/services/media.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/services/media.ts).
* **Configurar ou alterar timeouts do watcher automático**:
  * Altere a constante `DEBOUNCE_MS` ou configurações do chokidar em [`apps/api/src/services/watcher.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/services/watcher.ts).
* **Lógica de conexão ou PRAGMAs do banco SQLite**:
  * Ajuste o método `openDatabase` em [`apps/api/src/db.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/db.ts).
