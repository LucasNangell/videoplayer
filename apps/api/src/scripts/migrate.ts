import { loadConfig } from "../config";
import { openDatabase, runMigrations } from "../db";

async function main(): Promise<void> {
  const config = loadConfig();
  const db = openDatabase(config.dbPath);

  try {
    await runMigrations(db);
    console.log("Migracoes aplicadas com sucesso");
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
