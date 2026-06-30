import type { SVGProps } from "react";

interface SearchInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    ariaLabel?: string;
}

function SearchIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
            <circle cx="11" cy="11" r="6.5" />
            <path strokeLinecap="round" d="M16.2 16.2 21 21" />
        </svg>
    );
}

export function SearchInput({
    value,
    onChange,
    placeholder = "Buscar...",
    ariaLabel = "Buscar",
}: SearchInputProps) {
    return (
        <div className="group mt-3 flex h-9 w-full items-center gap-2 rounded-full border border-slate-200/80 bg-white/80 px-3 shadow-sm ring-1 ring-transparent transition duration-300 ease-out focus-within:ring-indigo-200 dark:border-slate-700/80 dark:bg-slate-800/80 dark:focus-within:ring-indigo-500">
            <SearchIcon className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden />
            <input
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
                aria-label={ariaLabel}
                className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {value && (
                <button
                    type="button"
                    onClick={() => onChange("")}
                    aria-label="Limpar busca"
                    className="rounded-full p-1 text-slate-400 transition hover:text-slate-700 dark:hover:text-slate-200"
                >
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
                        <path d="M5 5l10 10M5 15L15 5" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                </button>
            )}
        </div>
    );
}
