import mysql, { Pool } from "mysql2/promise";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export type SqliteDatabase = Pool;

const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, "../migrations");

export function openDatabase(mysqlConfig: {
  host: string;
  port: number;
  user: string;
  pass: string;
  dbName: string;
}): SqliteDatabase {
  console.log(`[DB] Creating MySQL connection pool to: ${mysqlConfig.host}:${mysqlConfig.port}, DB: ${mysqlConfig.dbName}`);
  return mysql.createPool({
    host: mysqlConfig.host,
    port: mysqlConfig.port,
    user: mysqlConfig.user,
    password: mysqlConfig.pass,
    database: mysqlConfig.dbName,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
}

export async function runMigrations(
  db: SqliteDatabase,
  migrationsDir = DEFAULT_MIGRATIONS_DIR
): Promise<void> {
  // 1. Create migrations table if not exists
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      applied_at VARCHAR(50) NOT NULL
    )
  `);

  // 2. Create the core application tables using MySQL syntax
  await db.query(`
    CREATE TABLE IF NOT EXISTS videos (
      id VARCHAR(100) PRIMARY KEY,
      path VARCHAR(512) NOT NULL UNIQUE,
      type VARCHAR(10) NOT NULL,
      title VARCHAR(512) NOT NULL,
      duration_ms BIGINT,
      size_bytes BIGINT,
      description TEXT,
      transcription_path VARCHAR(512),
      thumbnail_path VARCHAR(255),
      card_badge VARCHAR(50),
      is_title_custom TINYINT(1) NOT NULL DEFAULT 0,
      created_at VARCHAR(50) NOT NULL,
      updated_at VARCHAR(50) NOT NULL,
      INDEX idx_videos_created_at (created_at)
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS markers (
      id VARCHAR(255) PRIMARY KEY,
      video_id VARCHAR(100) NOT NULL,
      time_ms BIGINT NOT NULL,
      title VARCHAR(512) NOT NULL,
      group_name VARCHAR(255),
      keywords TEXT,
      created_at VARCHAR(50) NOT NULL,
      updated_at VARCHAR(50) NOT NULL,
      CONSTRAINT markers_unique_exact UNIQUE (video_id, time_ms, title),
      FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE,
      INDEX idx_markers_video_time (video_id, time_ms)
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS marker_groups (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      folder VARCHAR(255),
      created_at VARCHAR(50) NOT NULL
    )
  `);

  // 3. Mark all SQLite-based migrations as applied to prevent errors
  let files: string[] = [];
  try {
    files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();
  } catch {
    // Migrations dir might not be found in some contexts, use predefined list
    files = [
      "001_init.sql",
      "002_add_video_metadata.sql",
      "003_add_marker_groups.sql",
      "004_add_marker_keywords.sql",
      "005_add_video_thumbnail.sql",
      "006_add_video_is_title_custom.sql",
      "007_create_marker_groups.sql",
      "008_add_folder_to_groups.sql",
      "009_add_video_card_badge.sql"
    ];
  }

  const [alreadyAppliedRows] = await db.query("SELECT name FROM schema_migrations");
  const alreadyApplied = alreadyAppliedRows as Array<{ name: string }>;
  const appliedSet = new Set(alreadyApplied.map((item) => item.name));

  for (const file of files) {
    if (!appliedSet.has(file)) {
      const sqlPath = path.join(migrationsDir, file);
      try {
        const sql = await readFile(sqlPath, "utf8");
        for (const statement of sql.split(";").map((s) => s.trim()).filter(Boolean)) {
          await db.query(statement);
        }
        console.log(`[DB] Applied migration SQL in MySQL: ${file}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.includes("Duplicate column")) {
          throw error;
        }
        console.log(`[DB] Migration ${file} column already exists, skipping ALTER`);
      }

      await db.query("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)", [
        file,
        new Date().toISOString()
      ]);
      console.log(`[DB] Marked migration as applied in MySQL: ${file}`);
    }
  }
}
