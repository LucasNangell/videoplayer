import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { HttpError } from "../http-error";

const execFileAsync = promisify(execFile);

export interface TranscriptSearchResult {
  video_id: string;
  video_title: string;
  transcript_file: string | null;
  time_label: string;
  time_ms: number;
  subject: string;
  raw_line?: string;
}

interface RunTranscriptSearchParams {
  query: string;
  dbPath?: string;
  mediaRoot?: string;
  transcriptsDir?: string;
  pythonBin?: string;
  scriptPath?: string;
  timeoutMs?: number;
}

function resolveScriptPath(customPath?: string): string {
  if (customPath) {
    return customPath;
  }
  return path.resolve(__dirname, "../../../../transcript_search.py");
}

function normalizeResult(item: Record<string, unknown>): TranscriptSearchResult | null {
  const videoId = String(item.video_id ?? "").trim();
  const videoTitle = String(item.video_title ?? "").trim();
  const transcriptFile = item.transcript_file ? String(item.transcript_file).trim() : null;
  const subject = String(item.subject ?? "").trim();
  const timeLabel = String(item.time_label ?? item.time ?? "").trim();
  const rawLine = typeof item.raw_line === "string" ? item.raw_line : undefined;

  const rawMs = Number(item.time_ms ?? item.timeMs ?? NaN);
  const timeMs = Number.isFinite(rawMs) ? Number(rawMs) : null;

  if (!videoId || !videoTitle || !timeLabel || timeMs === null) {
    return null;
  }

  return {
    video_id: videoId,
    video_title: videoTitle,
    transcript_file: transcriptFile,
    time_label: timeLabel,
    time_ms: timeMs,
    subject,
    raw_line: rawLine
  };
}

export async function runTranscriptSearch(params: RunTranscriptSearchParams): Promise<TranscriptSearchResult[]> {
  const pythonBin = params.pythonBin ?? process.env.PYTHON_BIN ?? process.env.PYTHON_PATH ?? "python";
  const scriptPath = resolveScriptPath(params.scriptPath);

  const args = [scriptPath, "--query", params.query, "--json"];
  if (params.dbPath) {
    args.push("--db-path", params.dbPath);
  }
  if (params.mediaRoot) {
    args.push("--media-root", params.mediaRoot);
  }
  if (params.transcriptsDir) {
    args.push("--transcripts-dir", params.transcriptsDir);
  }

  console.log("Executando script Python:", pythonBin, args.join(" "));

  try {
    const { stdout, stderr } = await execFileAsync(pythonBin, args, {
      env: { ...process.env },
      timeout: params.timeoutMs ?? 60000,
      maxBuffer: 8 * 1024 * 1024
    });

    if (stderr) {
      console.warn("Python stderr:", stderr);
    }

    console.log("Python stdout:", stdout);

    let payload: any;
    try {
      payload = JSON.parse(stdout);
    } catch (error) {
      throw new HttpError(502, "Falha ao interpretar retorno da IA");
    }

    if (payload?.error) {
      const message = String(payload.error);

      // Se a IA estiver em quota/limite, devolvemos lista vazia para não quebrar a UX,
      // mantendo o restante da página funcional.
      if (/quota|limite de uso|rate limit|resource_exhausted|429/i.test(message)) {
        return [];
      }

      throw new HttpError(502, message);
    }

    const items = Array.isArray(payload?.results) ? payload.results as Array<Record<string, unknown>> : [];
    const normalized = items
      .map((item: Record<string, unknown>) => normalizeResult(item))
      .filter((item): item is TranscriptSearchResult => Boolean(item));

    return normalized;
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : "Erro desconhecido ao executar busca de transcricoes";
    throw new HttpError(502, message);
  }
}
