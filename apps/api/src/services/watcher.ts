import path from "node:path";
import chokidar from "chokidar";
import type { FastifyBaseLogger } from "fastify";
import { reindexCatalog } from "../app";
import type { SqliteDatabase } from "../db";
import type { AppConfig } from "../config";

interface WatcherHandle {
  close: () => Promise<void>;
}

const DEBOUNCE_MS = 2000;

export function startMediaWatcher(options: {
  db: SqliteDatabase;
  config: AppConfig;
  logger: FastifyBaseLogger;
}): WatcherHandle {
  const { db, config, logger } = options;
  const root = path.resolve(config.mediaRoot);
  const watcher = chokidar.watch(root, {
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 200
    }
  });

  let debounceTimer: NodeJS.Timeout | null = null;
  let running = false;

  async function triggerReindex(reason: string) {
    if (running) {
      return;
    }
    running = true;
    try {
      logger.info({ reason }, "Disparando reindexacao automatica");
      await reindexCatalog(db, config.mediaRoot, logger);
    } catch (error) {
      logger.error({ error }, "Falha na reindexacao automatica");
    } finally {
      running = false;
    }
  }

  function schedule(reason: string) {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => triggerReindex(reason), DEBOUNCE_MS);
  }

  watcher.on("add", () => schedule("add"));
  watcher.on("addDir", () => schedule("addDir"));
  watcher.on("unlink", () => schedule("unlink"));
  watcher.on("unlinkDir", () => schedule("unlinkDir"));

  watcher.on("error", (error) => {
    logger.error({ error }, "Watcher de midia encontrou erro");
  });

  logger.info({ root }, "Watcher de midia iniciado");

  return {
    async close() {
      await watcher.close();
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
    }
  };
}
