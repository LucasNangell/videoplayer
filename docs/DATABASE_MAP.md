# DATABASE MAP - MySQL Integration

Mapeamento do banco de dados relacional do sistema.

## Engine e Conexão
* **Banco de Dados**: MySQL (Porta 3306)
* **Driver**: `mysql2` (Conexão assíncrona usando Pool de Conexões `mysql2/promise`)
* **Localização / Servidor**: Servidor local de banco em `10.1.1.73` sob o banco `usr_sagraweb` (configurável via variáveis `MYSQL_*` no custom_env.bat)
* **Parâmetros de Desempenho**:
  * Pool com limites definidos (padrão 10 conexões concorrentes)
  * `foreign_keys = ON` (Garantido via constraint `FOREIGN KEY` nativa)

---

## Estrutura de Tabelas

```mermaid
erDiagram
    videos {
        TEXT id PK "Hash SHA-1 estável"
        TEXT path UK "Caminho relativo do arquivo"
        TEXT type "mp4 ou hls"
        TEXT title "Nome de exibição"
        INTEGER duration_ms "Duração em ms"
        INTEGER size_bytes "Tamanho do arquivo"
        TEXT description "Descrição textual"
        TEXT transcription_path "Caminho do arquivo txt"
        TEXT thumbnail_path "Nome da imagem miniatura"
        TEXT card_badge "Texto opcional do badge no card"
        INTEGER is_title_custom "Flag de alteração manual (0/1)"
        TEXT created_at "Timestamp ISO"
        TEXT updated_at "Timestamp ISO"
    }
    
    markers {
        TEXT id PK "UUID"
        TEXT video_id FK "Chave estrangeira -> videos"
        INTEGER time_ms "Tempo em ms"
        TEXT title "Texto do marcador"
        TEXT group_name "Nome do grupo lógico"
        TEXT keywords "Tags de busca textual"
        TEXT created_at "Timestamp ISO"
        TEXT updated_at "Timestamp ISO"
    }

    marker_groups {
        TEXT id PK "UUID"
        TEXT name UK "Nome do grupo"
        TEXT folder "Subpasta física correspondente"
        TEXT created_at "Timestamp ISO"
    }

    videos ||--o{ markers : "possui"
```

### Detalhamento dos Campos

#### 1. Tabela `videos`
* Grava todos os arquivos de vídeo indexados a partir da pasta `MEDIA_ROOT`.
* **Regra de ID**: Gerado calculando o hash SHA-1 dos primeiros 8KB do conteúdo + tamanho em bytes. Isso previne perda de marcadores caso o arquivo seja movido ou renomeado.

#### 2. Tabela `markers`
* Grava os marcadores criados em tempos específicos de cada vídeo.
* Possui restrição única: `UNIQUE(video_id, time_ms, title)` para evitar marcações idênticas duplicadas.
* A coluna `video_id` tem restrição `ON DELETE CASCADE`. Se o vídeo for removido na reindexação, seus marcadores são apagados automaticamente.

#### 3. Tabela `marker_groups`
* Agrupa marcadores sob um contexto de grupo (ex: tópicos de estudos, tags recorrentes).
* Vinculado a uma subpasta física específica do diretório de mídias através da coluna `folder`.

---

## Inicialização de Tabelas e Migrações
As tabelas são inicializadas programaticamente no startup do servidor através do arquivo [`apps/api/src/db.ts`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/src/db.ts) utilizando comandos nativos de MySQL.
Para consistência com o histórico do monorepo, a tabela `schema_migrations` é populada automaticamente com os arquivos da pasta [`apps/api/migrations/`](file:///d:/Antigravity/Backup/VideoPlayer/apps/api/migrations) marcados como aplicados.

---

## Cuidados ao Alterar o Schema do Banco

> [!WARNING]
> 1. **Não altere arquivos SQL existentes** na pasta `migrations`. Crie sempre um arquivo novo sequencial (ex: `009_nova_coluna.sql`).
> 2. O módulo SQLite nativo possui limitações para `ALTER TABLE` complexos. Se for necessário remover ou alterar tipos de colunas, crie uma tabela temporária, copie os dados e faça o swap das tabelas dentro de uma transação `BEGIN` e `COMMIT`.
> 3. Mantenha os nomes de tabelas e colunas em snake_case para consistência.

---

## Comandos Úteis de Banco de Dados

* **Migrar dados e tabelas do SQLite legado para o MySQL**:
  ```bash
  npm run migrate:mysql --workspace apps/api
  ```
  *(Equivale a rodar `tsx apps/api/src/scripts/migrate-to-mysql.ts`)*

* **Importar metadados adicionais de planilha Excel (`Dados.xlsx`)**:
  ```bash
  npm run import:xlsx --workspace apps/api
  ```
  *(Equivale a rodar `tsx apps/api/src/scripts/import-xlsx.ts`)*
