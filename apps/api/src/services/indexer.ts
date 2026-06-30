import { createHash } from "node:crypto";
import { readdir, stat, open } from "node:fs/promises";
import path from "node:path";
import { probeDurationMs } from "./duration";
import type { VideoType } from "../types";

const MP4_EXTENSIONS = new Set([".mp4", ".m4v", ".mov"]);
const HLS_EXTENSIONS = new Set([".m3u8"]);

export interface IndexedVideo {
  id: string;
  path: string;
  type: VideoType;
  title: string;
  duration_ms: number | null;
  size_bytes: number | null;
  description?: string | null;
  transcription_path?: string | null;
}

export type ProbeDurationFn = (absolutePath: string) => Promise<number | null>;

function toPosix(relativePath: string): string {
  return relativePath.split(path.sep).join("/");
}

function deriveTitle(relativePath: string): string {
  const parsed = path.parse(relativePath);
  const isHlsIndex = parsed.ext.toLowerCase() === ".m3u8" && parsed.name.toLowerCase() === "index";
  const baseName = isHlsIndex ? path.basename(parsed.dir || parsed.name) : parsed.name;
  const normalized = baseName.replace(/[._-]+/g, " ").trim();
  return normalized.length > 0 ? normalized : path.basename(relativePath);
}

async function makeStableId(type: VideoType, absolutePath: string): Promise<string> {
  try {
    const fileStat = await stat(absolutePath);
    const size = fileStat.size;

    const fd = await open(absolutePath, "r");
    const buffer = Buffer.alloc(8192);
    const { bytesRead } = await fd.read(buffer, 0, 8192, 0);
    await fd.close();

    const actualBuffer = bytesRead < 8192 ? buffer.subarray(0, bytesRead) : buffer;

    return createHash("sha1")
      .update(actualBuffer)
      .update(size.toString()) // include the size to separate tiny videos with the same header
      .digest("hex");
  } catch (error) {
    // Fallback just in case file is unreadable but exists in directory
    return createHash("sha1")
      .update(`${type}:${absolutePath.toLowerCase()}`)
      .digest("hex");
  }
}

async function walk(
  mediaRoot: string,
  currentDir: string,
  probeDuration: ProbeDurationFn,
  items: IndexedVideo[]
): Promise<void> {
  const entries = await readdir(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const absolutePath = path.join(currentDir, entry.name);

    if (entry.isDirectory()) {
      await walk(mediaRoot, absolutePath, probeDuration, items);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    let type: VideoType | null = null;

    if (MP4_EXTENSIONS.has(ext)) {
      type = "mp4";
    } else if (HLS_EXTENSIONS.has(ext)) {
      type = "hls";
    }

    if (!type) {
      continue;
    }

    const stats = await stat(absolutePath);
    const relative = toPosix(path.relative(mediaRoot, absolutePath));
    const duration = await probeDuration(absolutePath);
    const stableId = await makeStableId(type, absolutePath);

    items.push({
      id: stableId,
      path: relative,
      type,
      title: deriveTitle(relative),
      duration_ms: duration,
      size_bytes: Number.isFinite(stats.size) ? stats.size : null
    });
  }
}

export async function scanMediaLibrary(
  mediaRoot: string,
  probeDuration: ProbeDurationFn = probeDurationMs
): Promise<IndexedVideo[]> {
  const items: IndexedVideo[] = [];
  await walk(mediaRoot, mediaRoot, probeDuration, items);
  return items.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
}
