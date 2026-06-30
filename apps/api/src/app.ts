import { createReadStream, createWriteStream, existsSync, mkdirSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { z } from "zod";
import { HttpError } from "./http-error";
import {
  listVideosQuerySchema,
  createMarkerBodySchema,
  updateMarkerBodySchema,
  updateVideoBodySchema,
  transcriptSearchBodySchema,
  createGroupBodySchema,
  deleteGroupQuerySchema
} from "./schemas";
import { readdir } from "node:fs/promises";
import type { AppConfig } from "./config";
import { scanMediaLibrary } from "./services/indexer";
import { serveMediaFile } from "./services/media";
import type { SqliteDatabase } from "./db";
import { runTranscriptSearch } from "./services/ai-search";
import { migrateVideoIds } from "./services/migrate-ids";

// Watchers Memory Map: videoId -> Map<ip, lastSeenTimestamp>
const activeWatchers = new Map<string, Map<string, number>>();
const WATCHER_TIMEOUT_MS = 10000;

function cleanupWatchers() {
  const now = Date.now();
  for (const [videoId, ipMap] of activeWatchers.entries()) {
    for (const [ip, lastSeen] of ipMap.entries()) {
      if (now - lastSeen > WATCHER_TIMEOUT_MS) {
        ipMap.delete(ip);
      }
    }
    if (ipMap.size === 0) {
      activeWatchers.delete(videoId);
    }
  }
}
setInterval(cleanupWatchers, 5000);

interface BuildAppInput {
  db: SqliteDatabase;
  config: AppConfig;
  loggerLevel?: "info" | "debug" | "warn" | "error";
}

interface ReindexResult {
  indexed: number;
  removed: number;
}

interface VideoRow {
  id: string;
  path: string;
  type: "mp4" | "hls";
  title: string;
  description: string | null;
  transcription_path: string | null;
  duration_ms: number | null;
  size_bytes: number | null;
  thumbnail_path: string | null;
  card_badge: string | null;
  is_title_custom: number;
  created_at: string;
  updated_at: string;
}

interface MarkerRow {
  id: string;
  video_id: string;
  time_ms: number;
  title: string;
  group_name: string | null;
  keywords: string | null;
  created_at: string;
  updated_at: string;
}

function encodeMediaPath(relativePath: string): string {
  return relativePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function toVideoResponse(row: VideoRow) {
  return {
    id: row.id,
    path: row.path,
    type: row.type,
    title: row.title,
    description: row.description,
    transcription_path: row.transcription_path,
    duration_ms: row.duration_ms,
    size_bytes: row.size_bytes,
    thumbnail_path: row.thumbnail_path,
    thumbnail_url: row.thumbnail_path ? `/thumbnails/${row.thumbnail_path}` : null,
    card_badge: row.card_badge?.trim() || null,
    playback_url: `/media/${encodeMediaPath(String(row.path))}`,
    is_title_custom: !!row.is_title_custom,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function chooseTitle(input: { existingTitle: string | null; derivedTitle: string }): string {
  const existing = (input.existingTitle ?? "").trim();
  const derived = input.derivedTitle.trim();

  if (!existing) {
    return derived;
  }

  return existing;
}

function chooseDescription(existing: string | null, incoming: string | null): string | null {
  const existingClean = (existing ?? "").trim();
  if (existingClean) {
    return existingClean;
  }

  const incomingClean = (incoming ?? "").trim();
  return incomingClean || null;
}

function isUniqueError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("Duplicate entry");
}

async function assertVideoExists(db: SqliteDatabase, videoId: string): Promise<VideoRow> {
  const [rows] = await db.execute(
    `
      SELECT id, path, type, title, description, transcription_path, duration_ms, size_bytes, thumbnail_path, card_badge, is_title_custom, created_at, updated_at
      FROM videos
      WHERE id = ?
    `,
    [videoId]
  );
  const row = (rows as VideoRow[])[0];

  if (!row) {
    throw new HttpError(404, "Video nao encontrado");
  }

  return row;
}

function validateTimeAgainstDuration(timeMs: number, durationMs: number | null): void {
  if (durationMs !== null && timeMs > durationMs) {
    throw new HttpError(422, "time_ms nao pode ser maior que a duracao do video");
  }
}

export async function reindexCatalog(
  db: SqliteDatabase,
  mediaRoot: string,
  logger: FastifyBaseLogger
): Promise<ReindexResult> {
  // 1. First, we migrate any old path-based IDs to content-based IDs
  await migrateVideoIds(db, mediaRoot, logger);

  // 2. Scan the directory to get the new list with content-based IDs
  const scanned = await scanMediaLibrary(mediaRoot);

  let removed = 0;
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    for (const video of scanned) {
      const [existingRows] = await connection.execute(
        `SELECT id, title, description, transcription_path, is_title_custom, created_at FROM videos WHERE id = ?`,
        [video.id]
      );
      const existing = (existingRows as any[])[0];

      const nextTitle = chooseTitle({
        existingTitle: existing?.title ?? null,
        derivedTitle: video.title
      });

      const nextDescription = chooseDescription(existing?.description ?? null, null);
      const nextTranscription = existing?.transcription_path ?? video.transcription_path ?? null;
      const nowIso = new Date().toISOString();

      await connection.execute(
        `
          INSERT INTO videos (id, path, type, title, description, transcription_path, duration_ms, size_bytes, is_title_custom, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            path = VALUES(path),
            type = VALUES(type),
            title = VALUES(title),
            description = VALUES(description),
            transcription_path = VALUES(transcription_path),
            duration_ms = VALUES(duration_ms),
            size_bytes = VALUES(size_bytes),
            is_title_custom = VALUES(is_title_custom),
            updated_at = VALUES(updated_at)
        `,
        [
          video.id,
          video.path,
          video.type,
          nextTitle,
          nextDescription,
          nextTranscription,
          video.duration_ms,
          video.size_bytes,
          existing?.is_title_custom ?? 0,
          existing?.created_at ?? nowIso,
          nowIso
        ]
      );
    }

    // Se nada foi encontrado no filesystem, preservamos o que já está no banco
    if (scanned.length === 0) {
      await connection.commit();
      logger.warn({ mediaRoot, indexed: 0 }, "Nenhum arquivo encontrado; mantendo catalogo atual");
      return { indexed: 0, removed: 0 };
    }

    const ids = scanned.map((video) => video.id);
    const placeholders = ids.map(() => "?").join(", ");
    const [delResult] = await connection.execute(
      `DELETE FROM videos WHERE id NOT IN (${placeholders})`,
      ids
    );
    removed = (delResult as any).affectedRows ?? 0;

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  logger.info({ indexed: scanned.length, removed }, "Reindexacao concluida");

  return {
    indexed: scanned.length,
    removed
  };
}

export function buildApp(input: BuildAppInput): FastifyInstance {
  const { db, config, loggerLevel } = input;
  const app = Fastify({
    logger: {
      level: loggerLevel ?? "info"
    }
  });

  app.register(multipart, {
    limits: {
      fileSize: 5 * 1024 * 1024 // 5MB limit
    }
  });

  // Ensure thumbnails directory exists
  if (!existsSync(config.thumbnailsRoot)) {
    mkdirSync(config.thumbnailsRoot, { recursive: true });
  }

  app.register(cors, {
    origin: true,
    methods: ["GET", "HEAD", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Range", "Accept", "Origin"],
    exposedHeaders: ["Accept-Ranges", "Content-Length", "Content-Range", "Last-Modified"],
    maxAge: 86400
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof z.ZodError) {
      reply.status(400).send({
        message: "Dados invalidos",
        issues: error.issues
      });
      return;
    }

    if (error instanceof HttpError) {
      reply.status(error.statusCode).send({
        message: error.message,
        details: error.details
      });
      return;
    }

    app.log.error(error);
    reply.status(500).send({
      message: "Erro interno do servidor",
      detail: (error as any).message || String(error)
    });
  });

  app.get("/health", async () => {
    return {
      status: "ok",
      timestamp: new Date().toISOString()
    };
  });

  app.get("/api/videos", async (request) => {
    const query = listVideosQuerySchema.parse(request.query);
    const offset = (query.page - 1) * query.pageSize;
    const searchPattern = `%${query.query}%`;
    const folderPattern = query.folder ? `${query.folder}/%` : "%";

    const [countRows] = await db.execute(
      `
        SELECT COUNT(*) AS total
        FROM videos
        WHERE (? = '' OR title LIKE ? OR path LIKE ? OR description LIKE ?)
          AND path LIKE ?
      `,
      [query.query, searchPattern, searchPattern, searchPattern, folderPattern]
    );
    const countResult = (countRows as any[])[0] as { total: number | bigint | string };

    const [itemsRows] = await db.execute(
      `
        SELECT id, path, type, title, description, transcription_path, duration_ms, size_bytes, thumbnail_path, card_badge, is_title_custom, created_at, updated_at
        FROM videos
        WHERE (? = '' OR title LIKE ? OR path LIKE ? OR description LIKE ?)
          AND path LIKE ?
        ORDER BY created_at ASC, title ASC
        LIMIT ? OFFSET ?
      `,
      [query.query, searchPattern, searchPattern, searchPattern, folderPattern, String(query.pageSize), String(offset)]
    );
    const items = itemsRows as VideoRow[];

    const total = Number(countResult.total ?? 0);
    const totalPages = total === 0 ? 1 : Math.ceil(total / query.pageSize);

    return {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages,
      items: items.map((row) => toVideoResponse(row))
    };
  });

  app.get<{ Params: { "*": string } }>("/thumbnails/*", async (request, reply) => {
    const filename = request.params["*"];
    const safePath = path.join(config.thumbnailsRoot, path.basename(filename));

    if (!safePath.startsWith(config.thumbnailsRoot)) {
      throw new HttpError(403, "Acesso negado");
    }

    if (!existsSync(safePath)) {
      throw new HttpError(404, "Thumbnail nao encontrada");
    }

    const stream = createReadStream(safePath);
    reply.type("image/jpeg");
    return reply.send(stream);
  });

  app.post("/api/reindex", async () => {
    const result = await reindexCatalog(db, config.mediaRoot, app.log);
    return {
      message: "Reindexacao concluida",
      ...result
    };
  });

  app.get<{ Params: { id: string } }>("/api/videos/:id", async (request) => {
    const video = await assertVideoExists(db, request.params.id);
    return toVideoResponse(video);
  });

  app.patch<{ Params: { id: string } }>("/api/videos/:id", async (request) => {
    const body = updateVideoBodySchema.parse(request.body);
    const existing = await assertVideoExists(db, request.params.id);

    const nextTitle = body.title !== undefined ? body.title.trim() : existing.title;
    const nextDescription =
      body.description === undefined ? existing.description : body.description.trim() || null;
    const nextCardBadge =
      body.card_badge === undefined
        ? existing.card_badge
        : body.card_badge === null || body.card_badge.trim() === ""
          ? null
          : body.card_badge.trim();
    const titleOrDescUpdated = body.title !== undefined || body.description !== undefined;

    await db.execute(
      `
        UPDATE videos
        SET title = ?,
            description = ?,
            card_badge = ?,
            is_title_custom = ?,
            updated_at = ?
        WHERE id = ?
      `,
      [
        nextTitle,
        nextDescription,
        nextCardBadge,
        titleOrDescUpdated ? 1 : existing.is_title_custom,
        new Date().toISOString(),
        request.params.id
      ]
    );

    const updated = await assertVideoExists(db, request.params.id);
    return toVideoResponse(updated);
  });

  app.post<{ Params: { id: string } }>("/api/videos/:id/thumbnail", async (request, reply) => {
    const video = await assertVideoExists(db, request.params.id);
    const data = await request.file();

    if (!data) {
      throw new HttpError(400, "Nenhum arquivo enviado");
    }

    if (!data.mimetype.startsWith("image/")) {
      throw new HttpError(400, "O arquivo deve ser uma imagem");
    }

    const ext = path.extname(data.filename) || ".jpg";
    const filename = `${video.id}-${Date.now()}${ext}`;
    const savePath = path.join(config.thumbnailsRoot, filename);

    await pipeline(data.file, createWriteStream(savePath));

    await db.execute(
      "UPDATE videos SET thumbnail_path = ?, updated_at = ? WHERE id = ?",
      [filename, new Date().toISOString(), video.id]
    );

    const updated = await assertVideoExists(db, video.id);
    return toVideoResponse(updated);
  });

  app.get<{ Params: { id: string } }>("/api/videos/:id/markers", async (request) => {
    await assertVideoExists(db, request.params.id);

    const [markersRows] = await db.execute(
      `
        SELECT id, video_id, time_ms, title, group_name, keywords, created_at, updated_at
        FROM markers
        WHERE video_id = ?
        ORDER BY time_ms ASC, created_at ASC
      `,
      [request.params.id]
    );
    const markers = markersRows as MarkerRow[];

    return {
      items: markers
    };
  });

  app.post<{ Params: { id: string } }>("/api/videos/:id/markers", async (request, reply) => {
    const body = createMarkerBodySchema.parse(request.body);
    const video = await assertVideoExists(db, request.params.id);
    validateTimeAgainstDuration(body.time_ms, video.duration_ms);

    const markerId = randomUUID();
    const nowIso = new Date().toISOString();
    try {
      await db.execute(
        "INSERT INTO markers (id, video_id, time_ms, title, group_name, keywords, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [
          markerId,
          request.params.id,
          body.time_ms,
          body.title.trim(),
          body.group_name ?? null,
          body.keywords ?? null,
          nowIso,
          nowIso
        ]
      );
    } catch (error) {
      if (isUniqueError(error)) {
        throw new HttpError(409, "Marcador duplicado para o mesmo video");
      }
      throw error;
    }

    const [createdRows] = await db.execute(
      `
        SELECT id, video_id, time_ms, title, group_name, keywords, created_at, updated_at
        FROM markers
        WHERE id = ?
      `,
      [markerId]
    );
    const created = (createdRows as MarkerRow[])[0];

    if (!created) {
      throw new HttpError(500, "Falha ao criar marcador");
    }

    reply.status(201);
    return created;
  });

  app.patch<{ Params: { markerId: string } }>("/api/markers/:markerId", async (request) => {
    const body = updateMarkerBodySchema.parse(request.body);

    const [existingRows] = await db.execute(
      `
        SELECT m.id, m.video_id, m.time_ms, m.title, m.group_name, m.keywords, v.duration_ms
        FROM markers m
        INNER JOIN videos v ON v.id = m.video_id
        WHERE m.id = ?
      `,
      [request.params.markerId]
    );
    const existing = (existingRows as any[])[0];

    if (!existing) {
      throw new HttpError(404, "Marcador nao encontrado");
    }

    const nextTime = body.time_ms ?? existing.time_ms;
    const nextTitle = body.title?.trim() ?? existing.title;
    const nextGroup = body.group_name === undefined ? existing.group_name : (body.group_name?.trim() || null);
    const nextKeywords = body.keywords === undefined ? existing.keywords : (body.keywords?.trim() || null);
    validateTimeAgainstDuration(nextTime, existing.duration_ms);

    try {
      await db.execute(
        `
          UPDATE markers
          SET time_ms = ?,
              title = ?,
              group_name = ?,
              keywords = ?,
              updated_at = ?
          WHERE id = ?
        `,
        [nextTime, nextTitle, nextGroup, nextKeywords, new Date().toISOString(), request.params.markerId]
      );
    } catch (error) {
      if (isUniqueError(error)) {
        throw new HttpError(409, "Marcador duplicado para o mesmo video");
      }
      throw error;
    }

    const [updatedRows] = await db.execute(
      `
        SELECT id, video_id, time_ms, title, group_name, keywords, created_at, updated_at
        FROM markers
        WHERE id = ?
      `,
      [request.params.markerId]
    );
    const updated = (updatedRows as MarkerRow[])[0];

    if (!updated) {
      throw new HttpError(500, "Falha ao atualizar marcador");
    }

    return updated;
  });

  app.get<{ Querystring: { folder?: string } }>("/api/groups", async (request) => {
    const folder = request.query.folder;
    if (folder) {
      const [rows] = await db.execute("SELECT name FROM marker_groups WHERE folder = ? ORDER BY name ASC", [folder]);
      return rows as { name: string }[];
    }
    const [rows] = await db.execute("SELECT name FROM marker_groups ORDER BY name ASC");
    return rows as { name: string }[];
  });

  app.post("/api/groups", async (request, reply) => {
    const body = createGroupBodySchema.parse(request.body);
    const nowIso = new Date().toISOString();
    try {
      await db.execute(
        "INSERT INTO marker_groups (id, name, folder, created_at) VALUES (?, ?, ?, ?)",
        [randomUUID(), body.name, body.folder ?? "Apogee", nowIso]
      );
      reply.status(201);
      return { name: body.name };
    } catch (error) {
      if (isUniqueError(error)) {
        throw new HttpError(409, "Grupo ja existe nesta pasta");
      }
      throw error;
    }
  });

  app.delete<{ Params: { name: string } }>("/api/groups/:name", async (request, reply) => {
    const groupName = request.params.name;
    const { deleteMarkers, folder } = deleteGroupQuerySchema.parse(request.query);
    const connection = await db.getConnection();

    try {
      await connection.beginTransaction();

      if (deleteMarkers === "true") {
        if (folder) {
          await connection.execute(`
              DELETE FROM markers 
              WHERE group_name = ? 
              AND video_id IN (SELECT id FROM videos WHERE path LIKE ?)
           `, [groupName, `${folder}/%`]);
        } else {
          await connection.execute("DELETE FROM markers WHERE group_name = ?", [groupName]);
        }
      } else {
        if (folder) {
          await connection.execute(`
              UPDATE markers SET group_name = NULL 
              WHERE group_name = ?
              AND video_id IN (SELECT id FROM videos WHERE path LIKE ?)
           `, [groupName, `${folder}/%`]);
        } else {
          await connection.execute("UPDATE markers SET group_name = NULL WHERE group_name = ?", [groupName]);
        }
      }

      const result = folder
        ? await connection.execute("DELETE FROM marker_groups WHERE name = ? AND folder = ?", [groupName, folder])
        : await connection.execute("DELETE FROM marker_groups WHERE name = ?", [groupName]);

      const affectedRows = (result[0] as any).affectedRows ?? 0;
      if (!affectedRows) {
        await connection.rollback();
        throw new HttpError(404, "Grupo nao encontrado");
      }

      await connection.commit();
      reply.status(204).send();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });

  app.get<{ Querystring: { folder?: string } }>("/api/markers", async (request) => {
    const folderPattern = request.query.folder ? `${request.query.folder}/%` : "%";
    const [markersRows] = await db.execute(`
      SELECT m.id, m.video_id, m.time_ms, m.title, m.group_name, m.keywords, m.created_at, m.updated_at, v.title as video_title, v.path as video_path, v.created_at as video_created_at, v.is_title_custom as video_is_title_custom
      FROM markers m
      JOIN videos v ON m.video_id = v.id
      WHERE v.path LIKE ?
      ORDER BY m.group_name ASC, m.created_at DESC
    `, [folderPattern]);
    const markers = markersRows as any[];

    return {
      items: markers.map((m) => ({
        id: m.id,
        video_id: m.video_id,
        time_ms: m.time_ms,
        title: m.title,
        group_name: m.group_name,
        keywords: m.keywords,
        created_at: m.created_at,
        updated_at: m.updated_at,
        video_title: m.video_title,
        video_path: m.video_path,
        video_created_at: m.video_created_at,
        video_is_title_custom: !!m.video_is_title_custom
      }))
    };
  });

  app.delete<{ Params: { markerId: string } }>("/api/markers/:markerId", async (request, reply) => {
    try {
      const [result] = await db.execute("DELETE FROM markers WHERE id = ?", [request.params.markerId]);
      const affectedRows = (result as any).affectedRows ?? 0;

      if (!affectedRows) {
        throw new HttpError(404, "Marcador nao encontrado");
      }

      reply.status(204).send();
    } catch (error) {
      console.error("Failed to delete marker:", error);
      throw error;
    }
  });

  app.route<{ Params: { "*": string } }>({
    method: ["GET", "HEAD", "OPTIONS"],
    url: "/media/*",
    handler: async (request, reply) => {
      await serveMediaFile({
        mediaRoot: config.mediaRoot,
        requestPath: request.params["*"],
        method: request.method,
        rangeHeader: request.headers.range,
        reply
      });
    }
  });

  app.post<{ Params: { id: string } }>("/api/videos/:id/watch", async (request, reply) => {
    const videoId = request.params.id;
    const ip = request.ip || "unknown";

    await assertVideoExists(db, videoId);

    if (!activeWatchers.has(videoId)) {
      activeWatchers.set(videoId, new Map());
    }

    const ipMap = activeWatchers.get(videoId)!;
    ipMap.set(ip, Date.now());

    reply.status(200).send({ success: true, ip });
  });

  app.get("/api/videos/watchers", async (request, reply) => {
    cleanupWatchers();

    const result: Record<string, string[]> = {};
    for (const [videoId, ipMap] of activeWatchers.entries()) {
      result[videoId] = Array.from(ipMap.keys());
    }

    return { data: result };
  });

  app.get("/api/folders", async () => {
    try {
      const entries = await readdir(config.mediaRoot, { withFileTypes: true });
      const folders = entries
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
        .filter(name => !name.startsWith('.') && name !== 'thumbnails');

      return folders.sort((a, b) => a.localeCompare(b, "pt-BR"));
    } catch (err) {
      console.error("[App] Failed to read subdirectories from MEDIA_ROOT:", err);
      return [];
    }
  });

  return app;
}
