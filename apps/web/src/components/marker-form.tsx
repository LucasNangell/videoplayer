"use client";

import { useEffect, useMemo, useState } from "react";
import { formatTimeMs, parseTimestampInput } from "@/lib/format";

export type MarkerModalMode = "create" | "edit";

interface MarkerFormProps {
    mode: MarkerModalMode;
    initialTitle: string;
    initialTimeMs: number;
    initialGroup?: string | null;
    initialKeywords?: string | null;
    existingGroups: string[];
    onClose: () => void;
    onSubmit: (payload: { title: string; time_ms: number; group_name: string | null; keywords: string | null }) => Promise<void>;
}

export function MarkerForm({
    mode,
    initialTitle,
    initialTimeMs,
    initialGroup,
    initialKeywords,
    existingGroups,
    onClose,
    onSubmit
}: MarkerFormProps) {
    const [title, setTitle] = useState(initialTitle);
    const [timeInput, setTimeInput] = useState(formatTimeMs(initialTimeMs));
    const [group, setGroup] = useState(initialGroup ?? "");
    const [keywords, setKeywords] = useState(initialKeywords ?? "");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setTitle(initialTitle);
        setTimeInput(formatTimeMs(initialTimeMs));
        setGroup(initialGroup ?? "");
        setKeywords(initialKeywords ?? "");
        setError(null);
        setSaving(false);
    }, [initialTitle, initialTimeMs, initialGroup, initialKeywords]);

    const titleLabel = useMemo(() => (mode === "create" ? "Novo marcador" : "Editar marcador"), [mode]);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const nextTitle = title.trim();
        if (nextTitle.length < 2 || nextTitle.length > 120) {
            setError("Titulo deve ter entre 2 e 120 caracteres.");
            return;
        }

        const parsedTime = parseTimestampInput(timeInput);
        if (parsedTime === null || parsedTime < 0) {
            setError("Informe um tempo valido (mm:ss ou hh:mm:ss).");
            return;
        }

        setSaving(true);
        setError(null);

        const nextGroup = group.trim() || null;
        const nextKeywords = keywords.trim() || null;

        try {
            await onSubmit({ title: nextTitle, time_ms: parsedTime, group_name: nextGroup, keywords: nextKeywords });
            onClose();
        } catch (submitError) {
            const message = submitError instanceof Error ? submitError.message : "Falha ao salvar marcador";
            setError(message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <form
            className="w-full h-full bg-white p-5 overflow-y-auto dark:bg-slate-900"
            onSubmit={handleSubmit}
        >
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{titleLabel}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Defina titulo, grupo e timestamp do marcador.</p>

            <label className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200" htmlFor="marker-title">
                Titulo
            </label>
            <input
                id="marker-title"
                name="marker-title"
                autoFocus={mode === "create"}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                placeholder="Ex.: Revisao de conceitos"
                minLength={2}
                maxLength={120}
                required
            />

            <label className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200" htmlFor="marker-group">
                Grupo (Opcional)
            </label>
            <input
                id="marker-group"
                name="marker-group"
                value={group}
                onChange={(event) => setGroup(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                placeholder="Ex.: Modulo 1"
                maxLength={100}
                list="group-suggestions"
            />
            <datalist id="group-suggestions">
                {existingGroups.map((g) => (
                    <option key={g} value={g} />
                ))}
            </datalist>

            <label className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200" htmlFor="marker-keywords">
                Palavras-chave (Opcional)
            </label>
            <textarea
                id="marker-keywords"
                name="marker-keywords"
                value={keywords}
                onChange={(event) => setKeywords(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y min-h-[60px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                placeholder="Ex.: react, hooks, state"
                maxLength={500}
            />

            <label className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200" htmlFor="marker-time">
                Tempo (mm:ss ou hh:mm:ss)
            </label>
            <input
                id="marker-time"
                name="marker-time"
                value={timeInput}
                onChange={(event) => setTimeInput(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                placeholder="01:20"
                required
            />

            {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}

            <div className="mt-5 flex items-center justify-end gap-2">
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {saving ? "Salvando..." : "Salvar"}
                </button>
            </div>
        </form >
    );
}
