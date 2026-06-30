import { DatabaseSync } from "node:sqlite";
import mysql from "mysql2/promise";
import path from "node:path";
import fs from "node:fs";

async function main() {
  const sqlitePath = path.resolve(__dirname, "../../data/app.db");
  
  if (!fs.existsSync(sqlitePath)) {
    console.error(`Erro: Arquivo SQLite nao encontrado em: ${sqlitePath}`);
    process.exit(1);
  }

  console.log(`[SQLite] Conectando ao banco local em: ${sqlitePath}`);
  const sqliteDb = new DatabaseSync(sqlitePath);

  // Ler dados do SQLite
  console.log("[SQLite] Lendo dados das tabelas...");
  const videos = sqliteDb.prepare("SELECT * FROM videos").all() as any[];
  const markers = sqliteDb.prepare("SELECT * FROM markers").all() as any[];
  
  let markerGroups: any[] = [];
  try {
    markerGroups = sqliteDb.prepare("SELECT * FROM marker_groups").all() as any[];
  } catch {
    console.log("[SQLite] Tabela marker_groups nao encontrada ou vazia.");
  }

  let schemaMigrations: any[] = [];
  try {
    schemaMigrations = sqliteDb.prepare("SELECT * FROM schema_migrations").all() as any[];
  } catch {
    console.log("[SQLite] Tabela schema_migrations nao encontrada ou vazia.");
  }

  console.log(`[SQLite] Total lido: ${videos.length} videos, ${markers.length} marcadores, ${markerGroups.length} grupos.`);

  // Conectar ao MySQL
  const mysqlConfig = {
    host: "10.1.1.73",
    user: "usr_sagraweb",
    password: "sefoc_2018"
  };

  console.log(`[MySQL] Conectando ao host: ${mysqlConfig.host}`);
  const mysqlDb = await mysql.createConnection(mysqlConfig);

  console.log("[MySQL] Criando banco de dados usr_sagraweb se nao existir...");
  await mysqlDb.query("CREATE DATABASE IF NOT EXISTS usr_sagraweb");
  await mysqlDb.query("USE usr_sagraweb");

  // Criar Tabelas
  console.log("[MySQL] Criando tabelas no MySQL...");
  await mysqlDb.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      applied_at VARCHAR(50) NOT NULL
    )
  `);

  await mysqlDb.query(`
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
      is_title_custom TINYINT(1) NOT NULL DEFAULT 0,
      created_at VARCHAR(50) NOT NULL,
      updated_at VARCHAR(50) NOT NULL,
      INDEX idx_videos_created_at (created_at)
    )
  `);

  await mysqlDb.query(`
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

  await mysqlDb.query(`
    CREATE TABLE IF NOT EXISTS marker_groups (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      folder VARCHAR(255),
      created_at VARCHAR(50) NOT NULL
    )
  `);

  // Limpar tabelas existentes para evitar duplicidade na importação
  console.log("[MySQL] Limpando tabelas antigas antes da importacao...");
  await mysqlDb.query("SET foreign_key_checks = 0;");
  await mysqlDb.query("TRUNCATE TABLE markers");
  await mysqlDb.query("TRUNCATE TABLE videos");
  await mysqlDb.query("TRUNCATE TABLE marker_groups");
  await mysqlDb.query("TRUNCATE TABLE schema_migrations");

  console.log("[MySQL] Importando schema_migrations...");
  for (const row of schemaMigrations) {
    await mysqlDb.query(
      "INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)",
      [row.id, row.name, row.applied_at || new Date().toISOString()]
    );
  }

  console.log("[MySQL] Importando videos...");
  for (const row of videos) {
    await mysqlDb.query(
      `
        INSERT INTO videos (id, path, type, title, duration_ms, size_bytes, description, transcription_path, thumbnail_path, is_title_custom, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        row.id,
        row.path,
        row.type,
        row.title,
        row.duration_ms,
        row.size_bytes,
        row.description ?? null,
        row.transcription_path ?? null,
        row.thumbnail_path ?? null,
        row.is_title_custom ?? 0,
        row.created_at || new Date().toISOString(),
        row.updated_at || new Date().toISOString()
      ]
    );
  }

  console.log("[MySQL] Importando marker_groups...");
  for (const row of markerGroups) {
    await mysqlDb.query(
      "INSERT INTO marker_groups (id, name, folder, created_at) VALUES (?, ?, ?, ?)",
      [row.id, row.name, row.folder ?? "Apogee", row.created_at || new Date().toISOString()]
    );
  }

  console.log("[MySQL] Importando markers...");
  for (const row of markers) {
    await mysqlDb.query(
      `
        INSERT INTO markers (id, video_id, time_ms, title, group_name, keywords, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        row.id,
        row.video_id,
        row.time_ms,
        row.title,
        row.group_name ?? null,
        row.keywords ?? null,
        row.created_at || new Date().toISOString(),
        row.updated_at || new Date().toISOString()
      ]
    );
  }

  await mysqlDb.query("SET foreign_key_checks = 1;");
  console.log("[MySQL] Migracao concluida com sucesso!");
  
  await mysqlDb.end();
}

main().catch(err => {
  console.error("Erro catastrófico na migração:", err);
  process.exit(1);
});
