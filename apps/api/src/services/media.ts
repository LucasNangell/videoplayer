import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream";
import type { FastifyReply } from "fastify";
import { lookup as lookupMime } from "mime-types";
import { HttpError } from "../http-error";

interface ByteRange {
  start: number;
  end: number;
}

function decodeMediaPath(requestPath: string): string {
  return requestPath
    .split("/")
    .map((segment) => decodeURIComponent(segment))
    .join(path.sep);
}

function resolveSafePath(mediaRoot: string, requestPath: string): string {
  const decoded = decodeMediaPath(requestPath);

  if (!decoded || decoded.includes("\0")) {
    throw new HttpError(400, "Caminho de midia invalido");
  }

  const root = path.resolve(mediaRoot);
  const resolved = path.resolve(root, decoded);

  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new HttpError(400, "Tentativa de acesso fora do diretorio permitido");
  }

  return resolved;
}

function parseByteRange(rangeHeader: string, size: number): ByteRange | null {
  const [unit, value] = rangeHeader.split("=");
  if (!unit || !value || unit.trim().toLowerCase() !== "bytes") {
    return null;
  }

  const firstPart = value.split(",")[0]?.trim();
  if (!firstPart) {
    return null;
  }

  const [startText, endText] = firstPart.split("-");
  let start: number;
  let end: number;

  if (!startText) {
    const suffixLength = Number.parseInt(endText, 10);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
      return null;
    }

    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number.parseInt(startText, 10);
    end = endText ? Number.parseInt(endText, 10) : size - 1;

    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      return null;
    }

    if (start < 0 || end < start) {
      return null;
    }

    end = Math.min(end, size - 1);
  }

  if (start >= size) {
    return null;
  }

  return { start, end };
}

function contentTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".m3u8") {
    return "application/vnd.apple.mpegurl; charset=utf-8";
  }

  if (ext === ".ts") {
    return "video/mp2t";
  }

  return lookupMime(filePath) || "application/octet-stream";
}

function cacheControlFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".m3u8") {
    return "no-cache";
  }

  if (ext === ".ts" || ext === ".m4s") {
    return "public, max-age=60";
  }

  return "public, max-age=3600";
}

export async function serveMediaFile(options: {
  mediaRoot: string;
  requestPath: string;
  method: string;
  rangeHeader?: string;
  reply: FastifyReply;
}): Promise<void> {
  const { mediaRoot, requestPath, rangeHeader, reply, method } = options;
  const absolutePath = resolveSafePath(mediaRoot, requestPath);

  let stats;
  try {
    stats = await stat(absolutePath);
  } catch {
    throw new HttpError(404, "Arquivo de midia nao encontrado");
  }

  if (!stats.isFile()) {
    throw new HttpError(404, "Arquivo de midia nao encontrado");
  }

  const contentType = contentTypeFor(absolutePath);
  const cacheControl = cacheControlFor(absolutePath);
  const ext = path.extname(absolutePath).toLowerCase();
  const supportsRange = ext !== ".m3u8";
  const isHead = method.toUpperCase() === "HEAD";

  const baseHeaders = {
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    "Accept-Ranges": supportsRange ? "bytes" : "none",
    "Last-Modified": stats.mtime.toUTCString(),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Range, Accept, Origin"
  } as Record<string, string>;

  function streamToReply(statusCode: number, headers: Record<string, string>, start?: number, end?: number) {
    const stream = createReadStream(
      absolutePath,
      start !== undefined && end !== undefined ? { start, end } : undefined
    );

    reply.hijack();
    reply.raw.writeHead(statusCode, headers);

    if (isHead) {
      reply.raw.end();
      stream.destroy();
      return;
    }

    pipeline(stream, reply.raw, (error) => {
      if (error) {
        reply.log.error({ error, absolutePath }, "Falha ao enviar arquivo de midia");
        reply.raw.destroy(error as Error);
      }
    });
  }

  if (!supportsRange || !rangeHeader) {
    streamToReply(200, {
      ...baseHeaders,
      "Content-Length": String(stats.size)
    });
    return;
  }

  const parsedRange = parseByteRange(rangeHeader, stats.size);
  if (!parsedRange) {
    streamToReply(416, {
      ...baseHeaders,
      "Content-Range": `bytes */${stats.size}`
    });
    return;
  }

  const contentLength = parsedRange.end - parsedRange.start + 1;

  streamToReply(206, {
    ...baseHeaders,
    "Content-Range": `bytes ${parsedRange.start}-${parsedRange.end}/${stats.size}`,
    "Content-Length": String(contentLength)
  }, parsedRange.start, parsedRange.end);
}
