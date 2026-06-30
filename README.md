# Player LAN com Marcadores

Sistema web local (LAN) para reproduzir videos a partir de uma pasta no host, com suporte a MP4/M4V/MOV e HLS (m3u8), incluindo marcadores manuais por video (criar, editar, remover, listar e navegar com seek + play).

## Arquitetura (resumo)

```text
[Browser / Next.js Web]
        |
        | HTTP (REST + media)
        v
[Fastify API] ---- SQL ----> [SQLite (arquivo local)]
        |
        | leitura de arquivos
        v
[MEDIA_ROOT (pasta local configurada por env)]
```

## Estrutura do monorepo

```text
apps/
  api/   # Fastify + Zod + SQLite + indexador + stream de midia
  web/   # Next.js + Tailwind + Video.js + UI de marcadores
infra/
  docker-compose.yml
```

## Requisitos

- Node.js 20+
- npm
- Pasta local com videos

## Execucao sem Docker (recomendado)

1. Instale dependencias na raiz:

```bash
npm install
```

2. Inicie a API em um terminal separado:

```bash
cd apps/api
npm run dev
```

Configure as variaveis de ambiente da API antes de iniciar (PowerShell):

```powershell
$env:MEDIA_ROOT="C:/Videos"
$env:DB_PATH="./data/app.db"
$env:REINDEX_ON_START="true"
npm run dev
```

3. Inicie o frontend em outro terminal:

```bash
cd apps/web
npm run dev
```

4. Abra:

- Web: `http://localhost:3000`
- API: `http://localhost:4000`
- Healthcheck: `http://localhost:4000/health`

## Variaveis da API

- `MEDIA_ROOT` (obrigatorio no uso real): caminho da pasta com videos
- `DB_PATH` (opcional): caminho do arquivo SQLite (padrao `./data/app.db`)
- `HOST` (opcional): padrao `0.0.0.0`
- `PORT` (opcional): padrao `4000`
- `REINDEX_ON_START` (opcional): `true`/`false`

Exemplos de `MEDIA_ROOT`:

- Windows: `C:/Videos`
- macOS: `/Users/seu-usuario/Videos`
- Linux: `/home/seu-usuario/videos`

## Como usar

1. Coloque videos na pasta definida em `MEDIA_ROOT`.
2. Abra `http://localhost:3000`.
3. Clique em `Reindexar` para atualizar catalogo.
4. Abra um video na biblioteca.
5. No player:
   - Clique em `Adicionar marcador` no tempo atual.
   - Informe titulo e tempo (mm:ss ou hh:mm:ss).
   - Salve.
6. Na lateral de marcadores:
   - Clique em um marcador para fazer seek e dar play automatico.
   - Use `Editar` para alterar titulo e/ou timestamp.
   - Use `Remover` para excluir (com confirmacao).

## Endpoints principais

### Biblioteca

- `GET /api/videos?query=&page=&pageSize=`
- `POST /api/reindex`
- `GET /api/videos/:id`

### Midia

- `GET /media/*`
  - Suporte a Range Requests para MP4/M4V/MOV
  - Suporte a playlists/segmentos HLS

### Marcadores

- `GET /api/videos/:id/markers`
- `POST /api/videos/:id/markers` body `{ time_ms, title }`
- `PATCH /api/markers/:markerId` body `{ time_ms?, title? }`
- `DELETE /api/markers/:markerId`

## Regras de validacao

- `title`: 2 a 120 caracteres
- `time_ms`: inteiro >= 0
- Se `duration_ms` do video existir, `time_ms` nao pode exceder a duracao
- Duplicata exata de marcador por video (`video_id + time_ms + title`) retorna conflito

## Scripts uteis

```bash
npm run dev:api
npm run dev:web
npm run build --workspace apps/api
npm run build --workspace apps/web
npm run test --workspace apps/api
```

## Testes implementados

Em `apps/api/tests`:

- `marker-validation.test.ts` (validacao de titulo/time)
- `markers-crud.test.ts` (CRUD de marcadores via endpoints)
- `indexer.test.ts` (indexacao de diretorio fake)

## Observacoes

- Nao existe upload: o catalogo vem exclusivamente de `MEDIA_ROOT`.
- IDs de videos sao estaveis por hash de path relativo + tipo.
- Logs sao estruturados via logger nativo do Fastify.

## Docker (opcional)

Se em algum momento voce tiver Docker, os arquivos `docker-compose.yml` e `infra/docker-compose.yml` continuam disponiveis.
