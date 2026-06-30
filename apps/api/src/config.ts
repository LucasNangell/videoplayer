import path from "node:path";
import fs from "node:fs";
import { z } from "zod";

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  HOST: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  DB_PATH: z.string().min(1).optional(),
  MEDIA_ROOT: z.string().min(1).optional(),
  REINDEX_ON_START: z.string().optional(),
  MYSQL_HOST: z.string().optional(),
  MYSQL_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  MYSQL_USER: z.string().optional(),
  MYSQL_PASSWORD: z.string().optional(),
  MYSQL_DATABASE: z.string().optional()
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  host: string;
  port: number;
  dbPath: string;
  mediaRoot: string;
  reindexOnStart: boolean;
  thumbnailsRoot: string;
  mysql: {
    host: string;
    port: number;
    user: string;
    pass: string;
    dbName: string;
  };
}

function getMediaRootFromBatch(projectRoot: string): string | undefined {
  try {
    const batPath = path.resolve(projectRoot, "custom_env.bat");
    if (fs.existsSync(batPath)) {
      const content = fs.readFileSync(batPath, "utf-8");
      // Match set "MEDIA_ROOT=Target Path"
      const match = content.match(/set\s+"MEDIA_ROOT=([^"]+)"/i);
      if (match && match[1]) {
        return match[1];
      }
    }
  } catch {
    // Ignore errors reading batch file
  }
  return undefined;
}

/**
 * Repairs strings corrupted by shell encoding mismatches (e.g., UTF-8 read as CP850).
 * Specifically targets "Administração" and common variations found in Windows environments.
 */
function repairEncoding(str: string): string {
  if (!str) return str;
  // Common corruptions for 'ç' and 'ã' in Windows shells
  return str
    .replace(/\u251C\u00BA/g, "\u00E7") // ├º -> ç
    .replace(/\u251C\u00FA/g, "\u00E3") // ├ú -> ã
    .replace(/Administra\?ao/gi, "Administra\u00E7\u00E3o") // Handle ? placeholders
    .replace(/Administra\uFFFD\uFFFDao/gi, "Administra\u00E7\u00E3o"); // Handle replacement chars
}

export function loadConfig(): AppConfig {
  const parsed = baseEnvSchema.parse(process.env);
  const defaultDbPath = path.resolve(__dirname, "../data/app.db");
  const nodeEnv = parsed.NODE_ENV ?? "development";
  const host = parsed.HOST ?? "0.0.0.0";
  const port = parsed.PORT ?? 4000;
  const dbPath = path.resolve(parsed.DB_PATH ?? defaultDbPath);

  const mysqlHost = parsed.MYSQL_HOST ?? (nodeEnv === "production" ? "10.1.1.73" : "localhost");
  const mysqlPort = parsed.MYSQL_PORT ?? 3306;
  const mysqlUser = parsed.MYSQL_USER ?? (nodeEnv === "production" ? "usr_sagraweb" : "root");
  const mysqlPassword = parsed.MYSQL_PASSWORD ?? (nodeEnv === "production" ? "sefoc_2018" : "");
  const mysqlDatabase = parsed.MYSQL_DATABASE ?? (nodeEnv === "production" ? "usr_sagraweb" : "videoplayer");

  // Resolve mediaRoot relative to the project root (VideoPlayer/media) or use custom_env.bat
  const projectRoot = path.resolve(__dirname, "../../../");
  let mediaRootRaw = parsed.MEDIA_ROOT;

  console.log(`[Config] Project Root resolved to: ${projectRoot}`);

  if (!mediaRootRaw) {
    console.log("[Config] MEDIA_ROOT not in env, checking custom_env.bat...");
    mediaRootRaw = getMediaRootFromBatch(projectRoot);
  } else {
    console.log(`[Config] Found MEDIA_ROOT in env: ${mediaRootRaw}`);
  }

  // Repair any encoding issues from shell/PM2 environment
  if (mediaRootRaw) {
    mediaRootRaw = repairEncoding(mediaRootRaw);
  }

  // Windows Shell Encoding Safety
  // Hardcoded safety for 'Administração' using Unicode escapes to prevent source corruption
  const adminFolder = "Administra\u00E7\u00E3o";

  if (mediaRootRaw && mediaRootRaw.toLowerCase().includes("administra")) {
    // If it looks like administration but it's corrupted, force the clean path
    if (mediaRootRaw.includes("\u251C") || !mediaRootRaw.includes("\u00E7")) {
      mediaRootRaw = `G:\\${adminFolder}\\Videos`;
    }
  }

  // If the directory points to the old structure, override it to the new one safely.
  if (mediaRootRaw && mediaRootRaw.includes("Laboratorio\\Equipamentos\\Apogee")) {
    console.log(`[Config] Overriding outdated MEDIA_ROOT to G:\\${adminFolder}\\Videos`);
    mediaRootRaw = `G:\\${adminFolder}\\Videos`;
  }

  // Fallback to the requested folder if everything else is missing
  if (!mediaRootRaw) {
    console.log(`[Config] MEDIA_ROOT not found, defaulting to G:\\${adminFolder}\\Videos`);
    mediaRootRaw = `G:\\${adminFolder}\\Videos`;
  }

  const mediaRoot = path.resolve(mediaRootRaw);
  console.log(`[Config] Final MEDIA_ROOT: ${mediaRoot}`);

  const reindexOnStart = (parsed.REINDEX_ON_START ?? "true").toLowerCase() !== "false";
  const thumbnailsRoot = path.resolve(path.dirname(dbPath), "thumbnails");

  return {
    nodeEnv,
    host,
    port,
    dbPath,
    mediaRoot,
    reindexOnStart,
    thumbnailsRoot,
    mysql: {
      host: mysqlHost,
      port: mysqlPort,
      user: mysqlUser,
      pass: mysqlPassword,
      dbName: mysqlDatabase
    }
  };
}
