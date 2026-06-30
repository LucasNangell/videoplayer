import { existsSync } from "node:fs";
import { buildApp, reindexCatalog } from "./app";
import { loadConfig } from "./config";
import { openDatabase, runMigrations } from "./db";
import { startMediaWatcher } from "./services/watcher";

async function start(): Promise<void> {
  const config = loadConfig();

  if (!existsSync(config.mediaRoot)) {
    throw new Error(`MEDIA_ROOT nao existe: ${config.mediaRoot}`);
  }

  const db = openDatabase(config.mysql);

  await runMigrations(db);

  const app = buildApp({
    db,
    config,
    loggerLevel: config.nodeEnv === "production" ? "info" : "debug"
  });

  if (config.reindexOnStart) {
    await reindexCatalog(db, config.mediaRoot, app.log);
  }

  const watcher = startMediaWatcher({ db, config, logger: app.log });

  app.addHook("onClose", async () => {
    await watcher.close();
    await db.end();
  });

  await app.listen({
    host: config.host,
    port: config.port
  });

  app.log.info(
    {
      port: config.port,
      dbPath: config.dbPath,
      mediaRoot: config.mediaRoot
    },
    "API iniciada"
  );
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
