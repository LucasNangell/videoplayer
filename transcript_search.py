
import argparse
import glob
import json
import os
import re
import sqlite3
import sys
from typing import Dict, List, Optional, TypedDict

# Force UTF-8 stdout for Windows
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

from google import genai
from google.genai import types


# ==============================================================================
# CONFIGURAÇÕES
# ==============================================================================
API_KEY = (
    "AIzaSyA9agOf3ACidurFsp0c9BRbIqxW5YFeMko" # Chave do script funcional
    or os.getenv("GOOGLE_API_KEY")
    or os.getenv("GENAI_API_KEY")
    or os.getenv("API_KEY")
    or ""
)
MODEL_ID = os.getenv("GENAI_MODEL_ID") or "gemini-2.0-flash"
TRANSCRIPTS_DIR = os.getenv("TRANSCRIPTS_DIR") or r"G:\\Laboratorio\\Equipamentos\\Apogee Workflow\\Videos Meeting\\Transcriptions"
DEFAULT_DB_PATH = os.getenv("DB_PATH")
DEFAULT_MEDIA_ROOT = os.getenv("MEDIA_ROOT")


class TranscriptDoc(TypedDict):
    video_id: Optional[str]
    video_title: str
    transcript_file: str
    content: str


class SearchMatch(TypedDict):
    video_id: str
    video_title: str
    transcript_file: Optional[str]
    time_label: str
    time_ms: int
    subject: str
    raw_line: str


LINE_PATTERN = re.compile(
    r"^(?P<video_id>[^|]+)\|(?P<video_title>[^|]+)\|(?P<transcript>[^|]+)\|(?P<time>[0-9]{1,2}:[0-9]{2}:[0-9]{2})\|(?P<subject>.+)$"
)


SYSTEM_PROMPT = """
Você é um especialista em análise de transcrições de vídeos (PT-BR).
Receberá uma CONSULTA do usuário e o conteúdo de vários arquivos de transcrição.

TAREFA:
Localize todas as ocorrências relevantes do assunto pedido na CONSULTA dentro das transcrições.
Interprete o contexto para encontrar correspondências, mesmo que não sejam literais. E compreenda onde inicia o assunto e onde ele finaliza.
Considere sinônimos e contexto, mas evite falsos positivos. Se existirem resultados muito próximos um do outro (Menos de 2 minutos entre o fim de um e início de outro) devem ser considerados como um único match sendo o time inicial o do primeiro e o time final o do ultimo.

REGRAS:
1. Analise o contexto: procure por termos da consulta e sinônimos/conceitos relacionados.
2. Identifique o trecho: capture o timestamp inicial aproximado do bloco de conversa.
3. Ignore repetições consecutivas (mesmo assunto continuado no mesmo vídeo), mas liste se o assunto voltar depois.
4. Se o assunto aparecer em vários vídeos, liste todos. Lembre-se que se existirem resultados muito próximos um do outro (Menos de 2 minutos entre o fim de um e início de outro) devem ser considerados como um único match sendo o time inicial o do primeiro e o time final o do ultimo.
5. Seja preciso: só retorne se tiver evidência clara no texto.

FORMATO DE SAÍDA OBRIGATÓRIO (uma linha por ocorrência):
<video_id>|<video_title>|<transcript_file>|<HH:MM:SS>|<assunto encontrado>

REGRAS DE FORMATO:
- Use o video_id e o video_title exatamente como fornecidos no contexto.
- transcript_file deve ser exatamente o nome do arquivo informado no contexto.
- HH:MM:SS precisa ter duas casas para hora, minuto e segundo.
- assunto encontrado deve ter no máximo 12 palavras, sem aspas, sem markdown. Você deve criar um mine resumo do trecho do vídeo, resumindo nas 12 palavras sobre o que o trecho fala.
 - Não utilize markdown, listas, bullets, numeração ou blocos de código.
 - Apenas linhas separadas por pipes ("|") são permitidas.

CASOS ESPECIAIS:
- Se nada for encontrado, responda apenas: Nenhuma ocorrência encontrada para: <CONSULTA>
- Não adicione nenhum texto extra, cabeçalho ou markdown.
"""


def hhmmss_to_ms(value: str) -> Optional[int]:
    parts = value.strip().split(":")
    if len(parts) != 3:
        return None
    try:
        hours, minutes, seconds = [int(part) for part in parts]
        return max(0, (hours * 3600 + minutes * 60 + seconds) * 1000)
    except ValueError:
        return None


def parse_model_response(raw_text: str) -> List[SearchMatch]:
    matches: List[SearchMatch] = []
    seen: set[tuple[str, int, str]] = set()

    cleaned_text = strip_code_fences(raw_text or "")

    for raw_line in cleaned_text.splitlines():
        candidate = clean_candidate_line(raw_line)
        if candidate is None:
            continue

        parsed = parse_candidate_line(candidate)
        if parsed is None:
            continue

        dedup_key = (parsed["video_id"], parsed["time_ms"], parsed["subject"])
        if dedup_key in seen:
            continue
        seen.add(dedup_key)

        matches.append(parsed)

    return matches


def strip_code_fences(text: str) -> str:
    lines: List[str] = []
    in_fence = False
    for raw_line in text.splitlines():
        striped = raw_line.strip()
        if striped.startswith("```"):
            in_fence = not in_fence
            continue
        lines.append(raw_line)
    return "\n".join(lines)


def clean_candidate_line(raw_line: str) -> Optional[str]:
    line = raw_line.strip()
    if not line:
        return None

    plain = normalize_ascii_lower(line)
    if plain.startswith("nenhuma ocorrencia") or plain.startswith("nenhuma ocorrencia encontrada") or plain.startswith("nenhuma ocorrencia para") or "nenhuma ocorrencia" in plain:
        return None

    line = re.sub(r"^[\-*\u2022]\s*", "", line)
    line = re.sub(r"^\d+[\.)]\s*", "", line)
    line = re.sub(r"\s*\|\s*", "|", line)
    return line.strip()


def normalize_ascii_lower(text: str) -> str:
    try:
        import unicodedata

        return (
            unicodedata.normalize("NFD", text)
            .encode("ascii", "ignore")
            .decode("ascii")
            .lower()
        )
    except Exception:
        return text.lower()


def normalize_time_label(value: str) -> Optional[str]:
    match = re.search(r"(\d{1,2}):(\d{2}):(\d{2})", value)
    if not match:
        return None

    try:
        hours = int(match.group(1))
        minutes = int(match.group(2))
        seconds = int(match.group(3))
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}"
    except ValueError:
        return None


def trim_subject(text: str, max_words: int = 12) -> str:
    words = text.split()
    if len(words) <= max_words:
        return " ".join(words).strip()
    return " ".join(words[:max_words]).strip()


def parse_candidate_line(line: str) -> Optional[SearchMatch]:
    match = LINE_PATTERN.match(line)
    if match:
        time_label = normalize_time_label(match.group("time"))
        if not time_label:
            return None

        time_ms = hhmmss_to_ms(time_label)
        if time_ms is None:
            return None

        return {
            "video_id": match.group("video_id").strip(),
            "video_title": match.group("video_title").strip(),
            "transcript_file": match.group("transcript").strip(),
            "time_label": time_label,
            "time_ms": time_ms,
            "subject": trim_subject(match.group("subject").strip()),
            "raw_line": line,
        }

    parts = [part.strip() for part in line.split("|") if part.strip()]
    if len(parts) == 4:
        video_id, video_title, time_text, subject = parts
        transcript_file: Optional[str] = None
    elif len(parts) >= 5:
        video_id, video_title, transcript_file, time_text, subject = parts[:5]
    else:
        alt_parts = re.split(r"\s*[-;]\s*", line)
        alt_parts = [part.strip() for part in alt_parts if part.strip()]
        if len(alt_parts) >= 5:
            video_id, video_title, transcript_file, time_text, subject = alt_parts[:5]
        elif len(alt_parts) == 4:
            video_id, video_title, time_text, subject = alt_parts
            transcript_file = None
        else:
            return None

    if not video_id or not video_title:
        return None

    time_label = normalize_time_label(time_text)
    if not time_label:
        return None

    time_ms = hhmmss_to_ms(time_label)
    if time_ms is None:
        return None

    return {
        "video_id": video_id,
        "video_title": video_title,
        "transcript_file": transcript_file if transcript_file else None,
        "time_label": time_label,
        "time_ms": time_ms,
        "subject": trim_subject(subject),
        "raw_line": line,
    }


def format_genai_error(error: Exception) -> str:
    message = str(error)

    try:
        from google.genai.errors import ClientError  # type: ignore

        if isinstance(error, ClientError):
            details = getattr(error, "response", None) or getattr(error, "message", "")
            text = str(details) if details else message

            lowered = text.lower()
            if "resource_exhausted" in lowered or "quota" in lowered or "rate limit" in lowered or "429" in lowered:
                return "Limite de uso da IA atingido. Aguarde alguns minutos ou ajuste a quota/chave."  # friendly user-facing

            return text or "Falha ao consultar IA"
    except Exception:
        pass

    return message or "Falha ao consultar IA"


def normalize_text(text: str) -> str:
    return "\n".join([line for line in text.splitlines() if line.strip()])


def load_transcripts_from_db(db_path: str, media_root: Optional[str]) -> List[TranscriptDoc]:
    if not db_path or not os.path.exists(db_path):
        return []

    try:
        conn = sqlite3.connect(db_path)
    except Exception:
        return []

    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id, title, transcription_path
        FROM videos
        WHERE transcription_path IS NOT NULL AND transcription_path != ''
        """
    )
    rows = cursor.fetchall()
    conn.close()

    transcripts: List[TranscriptDoc] = []
    for video_id, title, transcription_path in rows:
        if not transcription_path:
            continue

        if media_root:
            transcription_full = os.path.join(media_root, transcription_path.replace("/", os.sep))
        else:
            transcription_full = transcription_path

        transcript_file = os.path.basename(transcription_full)
        if not os.path.exists(transcription_full):
            continue

        try:
            with open(transcription_full, "r", encoding="utf-8") as handle:
                content = normalize_text(handle.read())
                transcripts.append(
                    {
                        "video_id": str(video_id),
                        "video_title": str(title or transcript_file),
                        "transcript_file": transcript_file,
                        "content": content,
                    }
                )
        except Exception:
            continue

    return transcripts


def load_transcripts_from_dir(directory: str) -> List[TranscriptDoc]:
    transcripts: List[TranscriptDoc] = []
    if not directory or not os.path.isdir(directory):
        return transcripts

    for path in glob.glob(os.path.join(directory, "*.txt")):
        transcript_file = os.path.basename(path)
        try:
            with open(path, "r", encoding="utf-8") as handle:
                content = normalize_text(handle.read())
                base_name = os.path.splitext(transcript_file)[0]
                transcripts.append(
                    {
                        "video_id": base_name,
                        "video_title": base_name,
                        "transcript_file": transcript_file,
                        "content": content,
                    }
                )
        except Exception:
            continue

    return transcripts


def build_prompt(query: str, docs: List[TranscriptDoc]) -> str:
    chunks = [f"CONSULTA DO USUÁRIO: \"{query}\"", SYSTEM_PROMPT, "CONTEÚDO DAS TRANSCRIÇÕES:"]
    for doc in docs:
        chunks.append(
            "\n".join(
                [
                    "--- TRANSCRICAO ---",
                    f"VIDEO_ID: {doc['video_id'] or 'N/A'}",
                    f"VIDEO_TITLE: {doc['video_title']}",
                    f"TRANSCRIPT_FILE: {doc['transcript_file']}",
                    "CONTEUDO:",
                    doc["content"],
                ]
            )
        )
    return "\n\n".join(chunks)


def search_transcripts(
    query: str,
    *,
    transcripts_dir: Optional[str] = None,
    db_path: Optional[str] = None,
    media_root: Optional[str] = None,
) -> Dict[str, object]:
    transcripts: List[TranscriptDoc] = []

    transcripts.extend(load_transcripts_from_db(db_path or "", media_root))

    if not transcripts:
        transcripts.extend(load_transcripts_from_dir(transcripts_dir or TRANSCRIPTS_DIR))

    if not transcripts:
        return {"results": [], "raw_response": "", "error": "Nenhuma transcrição encontrada."}

    if "SUA_CHAVE" in API_KEY or not API_KEY:
        return {"results": [], "raw_response": "", "error": "API Key ausente."}

    try:
        client = genai.Client(api_key=API_KEY)
        prompt = build_prompt(query, transcripts)

        response = client.models.generate_content(
            model=MODEL_ID,
            contents=prompt,
            config=types.GenerateContentConfig(temperature=0.2),
        )

        raw_text = response.text or ""
        parsed = parse_model_response(raw_text)

        return {"results": parsed, "raw_response": raw_text, "error": None}
    except Exception as error:
        return {"results": [], "raw_response": "", "error": format_genai_error(error)}


def run_search_agent():
    print("\n🔍 --- BUSCA EM TRANSCRIÇÕES (GEMINI 2.0) ---")
    print(f"Diretório padrão: {TRANSCRIPTS_DIR}")

    consulta = input("\nDigite o termo ou assunto para pesquisar: ").strip()
    if not consulta:
        print("Consulta vazia. Saindo.")
        return

    result = search_transcripts(consulta, transcripts_dir=TRANSCRIPTS_DIR, db_path=DEFAULT_DB_PATH, media_root=DEFAULT_MEDIA_ROOT)

    if result.get("error"):
        print(f"❌ {result['error']}")
        return

    print("\n" + "=" * 50)
    print(f"RESULTADOS PARA: {consulta}")
    print("=" * 50 + "\n")

    if result["results"]:
        for item in result["results"]:
            print(f"{item['video_id']}|{item['video_title']}|{item['transcript_file']}|{item['time_label']}|{item['subject']}")
    else:
        print(f"Nenhuma ocorrência encontrada para: {consulta}")


def main():
    parser = argparse.ArgumentParser(description="Busca semântica em transcrições de vídeo")
    parser.add_argument("--query", "-q", help="Assunto ou termo para buscar")
    parser.add_argument("--json", action="store_true", help="Retorna o resultado em JSON")
    parser.add_argument("--transcripts-dir", help="Diretório com arquivos .txt de transcrição")
    parser.add_argument("--db-path", help="Caminho para o banco SQLite com metadados")
    parser.add_argument("--media-root", help="Diretório raiz dos vídeos e transcrições")

    args = parser.parse_args()

    if not args.query:
        run_search_agent()
        return


    media_root = args.media_root or DEFAULT_MEDIA_ROOT
    transcripts_dir = args.transcripts_dir or TRANSCRIPTS_DIR

    # Se transcripts_dir for o padrão hardcoded E tivermos um media_root válido,
    # tentamos derivar o caminho correto para garantir portabilidade.
    if transcripts_dir == TRANSCRIPTS_DIR and media_root:
        potential_dir = os.path.join(media_root, "Transcriptions")
        if os.path.exists(potential_dir):
            transcripts_dir = potential_dir

    search_result = search_transcripts(
        args.query,
        transcripts_dir=transcripts_dir,
        db_path=args.db_path or DEFAULT_DB_PATH,
        media_root=media_root,
    )

    payload = {
        "query": args.query,
        "results": search_result.get("results", []),
        "raw_response": search_result.get("raw_response", ""),
        "error": search_result.get("error"),
    }

    if args.json:
        print(json.dumps(payload, ensure_ascii=False))
        return

    if payload["error"]:
        print(f"❌ {payload['error']}")
        return

    if not payload["results"]:
        print(f"Nenhuma ocorrência encontrada para: {args.query}")
        return

    for item in payload["results"]:
        print(f"{item['video_id']}|{item['video_title']}|{item['transcript_file']}|{item['time_label']}|{item['subject']}")


if __name__ == "__main__":
    main()
