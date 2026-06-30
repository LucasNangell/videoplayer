import { createHash } from "node:crypto";
import path from "node:path";
import { readFile } from "xlsx";
import { loadConfig } from "../config";
import { openDatabase, runMigrations } from "../db";
import { loadMetadataFromSheet } from "../services/metadata";

const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

type VideoType = "mp4" | "hls";

function toVideoType(filePath: string): VideoType {
  const ext = path.extname(filePath).toLowerCase();
  return ext === ".m3u8" ? "hls" : "mp4";
}

function makeStableId(type: VideoType, relativePath: string): string {
  return createHash("sha1")
    .update(`${type}:${relativePath.toLowerCase()}`)
    .digest("hex");
}

async function main(): Promise<void> {
  const sheetArg = process.argv[2];
  const sheetPath = path.resolve(sheetArg || "Dados.xlsx");
  const config = loadConfig();

  // Early check before opening DB.
  readFile(sheetPath);

  const metadata = loadMetadataFromSheet(sheetPath, config.mediaRoot);
  const items = Array.from(metadata.byRelativePath.values());

  console.log(`Planilha: ${sheetPath}`);
  console.log(`Registros lidos: ${items.length}`);

  if (items.length === 0) {
    console.log("Nenhum dado encontrado; nada a importar.");
    return;
  }

  const db = openDatabase(config.dbPath);
  try {
    await runMigrations(db);

    const upsert = db.prepare(
      `
        INSERT INTO videos (id, path, type, title, description, transcription_path, duration_ms, size_bytes, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ${NOW_SQL})
        ON CONFLICT (id)
        DO UPDATE SET
          path = excluded.path,
          type = excluded.type,
          title = excluded.title,
          description = excluded.description,
          transcription_path = excluded.transcription_path,
          updated_at = ${NOW_SQL}
      `
    );

    let imported = 0;

    db.exec("BEGIN");
    for (const item of items) {
      if (!item.relativePath) {
        continue;
      }

      const type = toVideoType(item.relativePath);
      const id = makeStableId(type, item.relativePath);

      upsert.run(
        id,
        item.relativePath,
        type,
        item.title || path.parse(item.relativePath).name,
        item.description ?? null,
        item.transcription_path ?? null
      );
      imported += 1;
    }
    db.exec("COMMIT");

    console.log(`Importacao concluida: ${imported} registro(s) atualizados.`);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error("Falha ao importar planilha:", error);
  process.exit(1);
});
