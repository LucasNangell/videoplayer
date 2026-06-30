---
name: Thumbnails e Badge
overview: Adicionar modo de seleção na biblioteca para aplicar a mesma thumbnail a vários vídeos (reutilizando o endpoint existente) e um badge opcional de texto personalizado nos cards, persistido no banco e editável via menu contextual na biblioteca.
todos:
  - id: db-migration
    content: Criar migração 009 (card_badge) e atualizar db.ts (CREATE TABLE + executar SQL da migração)
    status: completed
  - id: backend-badge
    content: Expor card_badge em schemas, app.ts (SELECT/PATCH/toVideoResponse) e tipos/api client
    status: completed
  - id: ui-badge
    content: Badge nos cards + menu contextual e modal de edição em page.tsx
    status: completed
  - id: ui-batch-thumb
    content: Modo seleção + aplicar mesma thumbnail em lote via uploadThumbnail em loop
    status: completed
  - id: update-maps
    content: Atualizar DATABASE_MAP, BACKEND_MAP e FRONTEND_MAP nas seções impactadas
    status: completed
isProject: false
---

# Thumbnails em lote e badge nos cards

## Contexto atual

- Thumbnail individual já existe: `POST /api/videos/:id/thumbnail` em [`apps/api/src/app.ts`](apps/api/src/app.ts) e botão "Alterar Capa" em [`apps/web/src/app/video/page.tsx`](apps/web/src/app/video/page.tsx).
- Cards da biblioteca renderizados em [`apps/web/src/app/page.tsx`](apps/web/src/app/page.tsx) (grid com `thumbnail_url`, tipo, duração, watchers no canto superior direito).
- Metadados de vídeo editáveis via `PATCH /api/videos/:id` (título/descrição) — schema em [`apps/api/src/schemas.ts`](apps/api/src/schemas.ts).
- Não existe campo de badge no banco nem nos tipos.

## Decisões de escopo (confirmadas)

| Recurso | Comportamento |
|---|---|
| Thumbnail em lote | Selecionar vários vídeos → uma imagem → aplicar a **todos** |
| Badge | Texto opcional por vídeo; oculto se vazio; editar **na biblioteca** (menu contextual) |
| Backend batch | **Sem novo endpoint** — loop no frontend chamando `uploadThumbnail` existente |

```mermaid
flowchart LR
  subgraph library [Biblioteca page.tsx]
    SelectMode[Modo seleção]
    PickImage[Escolher imagem]
    LoopUpload[uploadThumbnail x N]
    ContextMenu[Menu contextual]
    BadgeEdit[Editar badge]
  end
  subgraph api [API existente]
    ThumbEP["POST /videos/:id/thumbnail"]
    PatchEP["PATCH /videos/:id"]
  end
  SelectMode --> PickImage --> LoopUpload --> ThumbEP
  ContextMenu --> BadgeEdit --> PatchEP
```

---

## 1. Banco de dados — campo `card_badge`

**Arquivos novos/alterados:**

| Arquivo | Alteração |
|---|---|
| [`apps/api/migrations/009_add_video_card_badge.sql`](apps/api/migrations/009_add_video_card_badge.sql) | **Criar** — `ALTER TABLE videos ADD COLUMN card_badge VARCHAR(50) DEFAULT NULL` (sintaxe MySQL) |
| [`apps/api/src/db.ts`](apps/api/src/db.ts) | Adicionar `card_badge VARCHAR(50)` no `CREATE TABLE IF NOT EXISTS videos`; incluir `009_...` na lista de migrações; **executar o SQL do arquivo** ao marcar migração nova (hoje só insere em `schema_migrations` sem rodar o ALTER — necessário para DBs já existentes) |

**Mapa a atualizar:** [`docs/DATABASE_MAP.md`](docs/DATABASE_MAP.md) — coluna `card_badge` na tabela `videos`.

---

## 2. Backend — expor e persistir badge

**Arquivos alterados:**

| Arquivo | Alteração |
|---|---|
| [`apps/api/src/schemas.ts`](apps/api/src/schemas.ts) | `updateVideoBodySchema`: campo opcional `card_badge` (`string trim max 50`, nullable); refine aceita `card_badge` como campo válido de atualização |
| [`apps/api/src/app.ts`](apps/api/src/app.ts) | `VideoRow.card_badge`; incluir em `toVideoResponse`, `assertVideoExists` SELECT, listagem `GET /api/videos`; `PATCH` grava `card_badge` (string vazia → `NULL`) |
| [`apps/web/src/lib/types.ts`](apps/web/src/lib/types.ts) | `card_badge?: string \| null` em `VideoItem` |
| [`apps/web/src/lib/api.ts`](apps/web/src/lib/api.ts) | `updateVideo` aceita `card_badge?: string \| null` |

**Mapa a atualizar:** [`docs/BACKEND_MAP.md`](docs/BACKEND_MAP.md) — `PATCH /api/videos/:id` aceita `card_badge`.

---

## 3. Frontend — badge nos cards + edição inline na biblioteca

**Arquivo principal:** [`apps/web/src/app/page.tsx`](apps/web/src/app/page.tsx)

### Exibição do badge
- Dentro do container `aspect-video` de cada card, renderizar condicionalmente:

```tsx
{video.card_badge ? (
  <span className="absolute right-2 top-2 z-20 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-900 shadow-sm">
    {video.card_badge}
  </span>
) : null}
```

- Ajustar posição do indicador de watchers: quando `card_badge` existir, deslocar watchers para `top-9` (empilhar abaixo) para evitar sobreposição.

### Edição via menu contextual
- `onContextMenu` no card: `preventDefault`, abrir menu flutuante com opção **"Editar badge"**.
- Botão `⋯` visível no hover (canto superior esquerdo) com o mesmo menu — acessibilidade sem depender só de clique direito.
- Ao escolher "Editar badge": pequeno painel/modal com input de texto, botões **Salvar** e **Remover** (envia `card_badge: null`).
- Salvar chama `updateVideo(id, { card_badge: texto })` e atualiza o estado local `videos`.
- `stopPropagation` nos controles do menu para não navegar para `/video`.

**Mapa a atualizar:** [`docs/FRONTEND_MAP.md`](docs/FRONTEND_MAP.md) — badge nos cards e edição contextual na biblioteca.

---

## 4. Frontend — thumbnails em lote (mesma imagem)

**Arquivo:** [`apps/web/src/app/page.tsx`](apps/web/src/app/page.tsx)

### Modo seleção
- Botão na área da biblioteca: **"Selecionar vídeos"** (toggle).
- Quando ativo:
  - Checkbox em cada card (`selectedVideoIds: Set<string>`).
  - Botão **"Selecionar todos"** / **"Limpar"** para a página atual.
  - Clique no checkbox não navega; clique no restante do card mantém navegação normal (ou desabilitar navegação só ao clicar no checkbox — padrão mais seguro).
- Barra de ações visível quando `selectedVideoIds.size > 0`:
  - **"Aplicar thumbnail (N)"** → `<input type="file" accept="image/*">` oculto.
  - Ao escolher arquivo: validar `image/*`, iterar IDs selecionados com `uploadThumbnail(id, file)` sequencialmente (reutiliza [`uploadThumbnail`](apps/web/src/lib/api.ts)).
  - Toast de progresso/conclusão; em caso de falha parcial, informar quantos falharam.
  - Ao terminar: recarregar lista (`fetchVideos`) e limpar seleção.

### Sem alterações em
- [`apps/web/src/app/video/page.tsx`](apps/web/src/app/video/page.tsx) — upload individual permanece como está.
- Deploy, nginx, autenticação.

---

## Arquivos — resumo

| Ação | Arquivo |
|---|---|
| Criar | `apps/api/migrations/009_add_video_card_badge.sql` |
| Alterar | `apps/api/src/db.ts`, `apps/api/src/app.ts`, `apps/api/src/schemas.ts` |
| Alterar | `apps/web/src/lib/types.ts`, `apps/web/src/lib/api.ts`, `apps/web/src/app/page.tsx` |
| Atualizar mapas | `docs/DATABASE_MAP.md`, `docs/BACKEND_MAP.md`, `docs/FRONTEND_MAP.md` |

**Não abrir** (fora do escopo): `video/page.tsx`, `indexer.ts`, `deploy/`, nginx.

---

## Como testar

1. Reiniciar API (migração `009` aplica coluna `card_badge`).
2. **Badge:** na biblioteca, clique direito em um card → "Editar badge" → salvar texto → badge branco aparece no canto superior direito; "Remover" → badge some.
3. **Badge vazio:** vídeo sem badge configurado não exibe elemento algum.
4. **Thumbnails em lote:** ativar "Selecionar vídeos", marcar 2+ cards, "Aplicar thumbnail", escolher imagem → todos recebem a mesma capa; verificar na grade e na página individual do vídeo.
5. **Conflito visual:** com badge + watcher ativo no mesmo vídeo, confirmar que não se sobrepõem.

---

## Riscos e pontos de atenção

- **Migração MySQL:** execução do SQL em `db.ts` é necessária; sem isso, coluna não existe em DB já provisionado.
- **Upload em lote:** N requisições sequenciais — aceitável para lotes pequenos/médios; mesma imagem gera N arquivos em disco (comportamento idêntico ao upload individual).
- **Paginação:** seleção limitada à página atual (50 vídeos) — comportamento explícito, sem seleção cross-page.
- **Limite do badge:** 50 caracteres no backend; truncar visualmente no card com `truncate max-w-[...]` se texto longo.
