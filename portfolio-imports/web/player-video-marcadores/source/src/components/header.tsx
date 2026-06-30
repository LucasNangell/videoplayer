"use client";

import type { SVGProps } from "react";
import { ModeToggle } from "./mode-toggle";

interface HeaderProps {
    title?: string;
    subtitle: string;
    queryInput: string;
    setQueryInput: (value: string) => void;
    onSearch: () => void;
    onToggleSidebar?: () => void;
}

function MenuIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h18M3 6h18M3 18h18" />
        </svg>
    );
}

function SearchIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
            <circle cx="11" cy="11" r="6.5" />
            <path strokeLinecap="round" d="M16.2 16.2 21 21" />
        </svg>
    );
}

export function Header({ title = "Biblioteca de Vídeos", subtitle, queryInput, setQueryInput, onSearch, onToggleSidebar }: HeaderProps) {
    return (
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/70 backdrop-blur-md shadow-[0_1px_0_rgba(148,163,184,0.25)] dark:border-slate-800/70 dark:bg-slate-900/70 dark:shadow-[0_1px_0_rgba(0,0,0,0.5)] transition-colors duration-300">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                <div className="flex items-center gap-3">
                    {onToggleSidebar && (
                        <button
                            type="button"
                            onClick={onToggleSidebar}
                            className="xl:hidden rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition"
                            aria-label="Abrir menu lateral"
                        >
                            <MenuIcon className="h-5 w-5" aria-hidden />
                        </button>
                    )}
                    <div className="space-y-1">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 transition-colors">Vídeos da Pasta</p>
                        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 transition-colors">{title}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 transition-colors">{subtitle}</p>
                    </div>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
                    <div className="group flex h-11 w-full items-center gap-3 rounded-full border border-slate-200/80 bg-white/80 px-4 shadow-sm ring-1 ring-transparent transition duration-300 ease-out focus-within:ring-indigo-200 dark:border-slate-700/80 dark:bg-slate-800/80 dark:focus-within:ring-indigo-500 sm:w-[420px]">
                        <SearchIcon className="h-4 w-4 text-slate-400 dark:text-slate-500" aria-hidden />
                        <input
                            value={queryInput}
                            onChange={(event) => setQueryInput(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                    onSearch();
                                }
                            }}
                            placeholder="Buscar por assunto, nome do arquivo..."
                            aria-label="Buscar vídeos"
                            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
                        />
                        <button
                            type="button"
                            onClick={onSearch}
                            aria-label="Executar busca"
                            className="rounded-full p-2 text-slate-400 transition hover:text-slate-700 dark:hover:text-slate-200"
                        >
                            <SearchIcon className="h-4 w-4" aria-hidden />
                        </button>
                    </div>

                    <ModeToggle />
                </div>
            </div>
        </header>
    );
}
