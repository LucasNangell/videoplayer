import { useState } from "react";
import { formatTimeMs, parseTimestampInput } from "@/lib/format";

interface ImportMarkersModalProps {
    open: boolean;
    onClose: () => void;
    onImport: (markers: { time_ms: number; group_name: string | null; title: string }[]) => Promise<void>;
}

interface ParsedMarker {
    originalLine: string;
    timeInput: string;
    groupInput: string;
    titleInput: string;
    parsedTimeMs: number | null;
    valid: boolean;
    id: string; // temp id for list management
}

export function ImportMarkersModal({ open, onClose, onImport }: ImportMarkersModalProps) {
    const [text, setText] = useState("");
    const [step, setStep] = useState<"input" | "preview">("input");
    const [parsedList, setParsedList] = useState<ParsedMarker[]>([]);
    const [importing, setImporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!open) return null;

    function parseText(input: string) {
        const lines = input.split("\n");
        const result: ParsedMarker[] = [];

        for (const line of lines) {
            if (!line.trim()) continue;

            // Try splitting by tab (Excel) or pipe |
            let parts = line.split("\t");
            if (parts.length < 2) {
                parts = line.split("|");
            }

            // Expected formats:
            // 1. Time | Group | Title
            // 2. Time | Title  (Group is null)

            let timeStr = "";
            let groupStr = "";
            let titleStr = "";

            if (parts.length >= 3) {
                timeStr = parts[0].trim();
                groupStr = parts[1].trim();
                titleStr = parts.slice(2).join(" ").trim();
            } else if (parts.length === 2) {
                timeStr = parts[0].trim();
                titleStr = parts[1].trim();
            } else {
                // Fallback or invalid?
                // Maybe entire line is title? No, need time.
                // Assume invalid for now
                timeStr = parts[0].trim();
            }

            const parsedTime = parseTimestampInput(timeStr);
            const valid = parsedTime !== null && titleStr.length > 0;

            result.push({
                originalLine: line,
                timeInput: timeStr,
                groupInput: groupStr,
                titleInput: titleStr,
                parsedTimeMs: parsedTime,
                valid,
                id: Math.random().toString(36).substring(7),
            });
        }
        return result;
    }

    function handlePreview() {
        const list = parseText(text);
        if (list.length === 0) {
            setError("Nenhum marcador identificado.");
            return;
        }
        setParsedList(list);
        setStep("preview");
        setError(null);
    }

    function handleRemoveItem(id: string) {
        setParsedList((current) => current.filter((item) => item.id !== id));
    }

    async function handleConfirmImport() {
        const validMarkers = parsedList.filter((p) => p.valid);
        if (validMarkers.length === 0) {
            setError("Nenhum marcador valido para importar.");
            return;
        }

        setImporting(true);
        setError(null);

        try {
            const payload = validMarkers.map((p) => ({
                time_ms: p.parsedTimeMs!,
                group_name: p.groupInput || null,
                title: p.titleInput,
            }));

            await onImport(payload);
            onClose();
            // Reset state
            setText("");
            setStep("input");
            setParsedList([]);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Falha ao importar marcadores.";
            setError(msg);
        } finally {
            setImporting(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
        >
            <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl flex flex-col max-h-[90vh] dark:bg-slate-900 dark:shadow-black/50 dark:border dark:border-slate-800">
                <h2 className="text-xl font-semibold text-slate-900 mb-2 dark:text-slate-100">Importar Marcadores</h2>

                {step === "input" ? (
                    <>
                        <p className="text-sm text-slate-600 mb-4 dark:text-slate-400">
                            Cole abaixo sua lista de marcadores. Formatos aceitos:<br />
                            <code className="bg-slate-100 px-1 rounded dark:bg-slate-800 dark:text-slate-200">Tempo | Grupo | Titulo</code> ou <code className="bg-slate-100 px-1 rounded dark:bg-slate-800 dark:text-slate-200">Tempo | Titulo</code><br />
                            (Pode usar TAB ao inves de | para colar do Excel)
                        </p>
                        <textarea
                            className="flex-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-none min-h-[300px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:focus:ring-brand-900"
                            placeholder={"01:20 | Introducao\n05:30 | Modulo 1 | Conceitos Basicos"}
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                        />
                    </>
                ) : (
                    <div className="flex-1 overflow-hidden flex flex-col">
                        <p className="text-sm text-slate-600 mb-4 dark:text-slate-400">
                            Revise os marcadores identificados. Itens invalidos nao serao importados.
                        </p>
                        <div className="flex-1 overflow-y-auto border rounded-lg border-slate-200 dark:border-slate-700">
                            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                <thead className="bg-slate-50 sticky top-0 dark:bg-slate-800">
                                    <tr>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase dark:text-slate-400">Tempo</th>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase dark:text-slate-400">Grupo</th>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase dark:text-slate-400">Titulo</th>
                                        <th className="px-3 py-2 text-right text-xs font-medium text-slate-500 uppercase dark:text-slate-400">Acao</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-slate-200 dark:bg-slate-900 dark:divide-slate-700">
                                    {parsedList.map((item) => (
                                        <tr key={item.id} className={!item.valid ? "bg-rose-50 dark:bg-rose-900/10" : "dark:text-slate-200"}>
                                            <td className="px-3 py-2 text-sm whitespace-nowrap text-slate-900 dark:text-slate-200">
                                                {item.valid ? formatTimeMs(item.parsedTimeMs!) : <span className="text-rose-600 font-medium dark:text-rose-400">{item.timeInput} (Inv)</span>}
                                            </td>
                                            <td className="px-3 py-2 text-sm whitespace-nowrap text-slate-500 dark:text-slate-400">
                                                {item.groupInput || "-"}
                                            </td>
                                            <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-200">
                                                {!item.titleInput ? <span className="text-rose-600 font-medium dark:text-rose-400">Sem Titulo</span> : item.titleInput}
                                            </td>
                                            <td className="px-3 py-2 text-right text-sm">
                                                <button
                                                    onClick={() => handleRemoveItem(item.id)}
                                                    className="text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400"
                                                    title="Remover"
                                                >
                                                    <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                                    </svg>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="mt-2 text-xs text-slate-500 text-right dark:text-slate-400">
                            {parsedList.filter(p => p.valid).length} validos de {parsedList.length} encontrados.
                        </div>
                    </div>
                )}

                {error ? <p className="mt-3 text-sm text-rose-600 dark:text-rose-400">{error}</p> : null}

                <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                        onClick={() => {
                            if (step === "preview") {
                                setStep("input");
                                setError(null);
                            } else {
                                onClose();
                            }
                        }}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                        {step === "preview" ? "Voltar" : "Cancelar"}
                    </button>

                    {step === "input" ? (
                        <button
                            onClick={handlePreview}
                            disabled={!text.trim()}
                            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                            Visualizar Importacao
                        </button>
                    ) : (
                        <button
                            onClick={handleConfirmImport}
                            disabled={importing || parsedList.filter(p => p.valid).length === 0}
                            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                            {importing ? "Importando..." : "Confirmar Importacao"}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
