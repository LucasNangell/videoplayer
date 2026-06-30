import { existsSync } from "node:fs";
import path from "node:path";
import { readFile, utils } from "xlsx";

const NORMALIZE_DIACRITICS_REGEX = /\p{Diacritic}/gu;

export interface VideoSheetMetadata {
  title: string | null;
  description: string | null;
  transcription_path: string | null;
  relativePath: string | null;
  baseNameKey: string;
}

export interface MetadataLookup {
  byRelativePath: Map<string, VideoSheetMetadata>;
  byBaseName: Map<string, VideoSheetMetadata>;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(NORMALIZE_DIACRITICS_REGEX, "")
    .replace(/[^a-z0-9]+/g, "_");
}

function toPosix(relativePath: string): string {
  return relativePath.split(path.sep).join("/");
}

function normalizeRelative(mediaRoot: string, absoluteVideoPath: string): string | null {
  const relative = path.relative(mediaRoot, absoluteVideoPath);
  if (!relative || relative.startsWith("..")) {
    return null;
  }
  return toPosix(relative);
}

function deriveTranscriptionPath(relativeVideoPath: string | null, legendValue: string | null): string | null {
  if (!legendValue) {
    return null;
  }

  const legendName = path.basename(legendValue.replace(/\\/g, "/"));
  if (!legendName) {
    return null;
  }

  const videoDir = relativeVideoPath ? path.posix.dirname(relativeVideoPath) : "";
  return path.posix.join(videoDir, "transcriptions", legendName);
}

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function loadMetadataFromSheet(sheetPath: string, mediaRoot: string): MetadataLookup {
  const empty: MetadataLookup = {
    byRelativePath: new Map(),
    byBaseName: new Map()
  };

  if (!existsSync(sheetPath)) {
    return empty;
  }

  const workbook = readFile(sheetPath, { cellNF: false, cellDates: false, cellText: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet) {
    return empty;
  }

  const rows = utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
    blankrows: false
  });

  const byRelativePath = new Map<string, VideoSheetMetadata>();
  const byBaseName = new Map<string, VideoSheetMetadata>();

  for (const row of rows) {
    const normalizedEntries = Object.entries(row).reduce<Record<string, string>>((acc, [key, value]) => {
      const normalizedKey = normalizeHeader(key);
      acc[normalizedKey] = normalizeText(value);
      return acc;
    }, {});

    const basePath = normalizedEntries["path"] ?? "";
    const videoName = normalizedEntries["video"] ?? normalizedEntries["arquivo"] ?? "";
    const title = normalizedEntries["titulo"] ?? "";
    const description = normalizedEntries["descricao"] ?? "";
    const legend = normalizedEntries["legenda"] ?? "";

    if (!videoName) {
      continue;
    }

    const absoluteVideoPath = path.resolve(basePath || mediaRoot, videoName);
    const relativePath = normalizeRelative(mediaRoot, absoluteVideoPath) ?? toPosix(videoName);
    const entry: VideoSheetMetadata = {
      title: title ? title : null,
      description: description ? description : null,
      transcription_path: deriveTranscriptionPath(relativePath, legend),
      relativePath,
      baseNameKey: path.basename(videoName).toLowerCase()
    };

    if (!byRelativePath.has(relativePath)) {
      byRelativePath.set(relativePath, entry);
    }

    if (!byBaseName.has(entry.baseNameKey)) {
      byBaseName.set(entry.baseNameKey, entry);
    }
  }

  return {
    byRelativePath,
    byBaseName
  };
}

export function resolveMetadataForPath(metadata: MetadataLookup, relativePath: string): VideoSheetMetadata | null {
  const fromPath = metadata.byRelativePath.get(relativePath);
  if (fromPath) {
    return fromPath;
  }

  const baseName = path.basename(relativePath).toLowerCase();
  return metadata.byBaseName.get(baseName) ?? null;
}
