import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { openDatabase, runMigrations, type SqliteDatabase } from "../src/db";
import type { AppConfig } from "../src/config";

export async function createTestDb(): Promise<SqliteDatabase> {
  const base = await mkdtemp(path.join(tmpdir(), "lan-video-db-"));
  const dbPath = path.join(base, "test.db");
  const db = openDatabase(dbPath);
  await runMigrations(db);
  return db;
}

export async function createTempMediaRoot(): Promise<string> {
  const base = await mkdtemp(path.join(tmpdir(), "lan-video-media-"));
  await mkdir(base, { recursive: true });
  return base;
}

export function makeTestConfig(mediaRoot: string): AppConfig {
  return {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 0,
    dbPath: ":memory:",
    mediaRoot,
    reindexOnStart: false
  };
}
