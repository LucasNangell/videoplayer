"use client";

import type { SVGProps } from "react";
import { useEffect, useState } from "react";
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

function getHealthUrl(): string {
    if (typeof window === "undefined") return "/health";
    const { pathname } = window.location;
    if (pathname.startsWith("/apogee")) {
        return "/apogee/health";
    }
    return "/health";
}

async function checkApiHealth(): Promise<boolean> {
    try {
        const response = await fetch(getHealthUrl(), { cache: "no-store" });
        if (!response.ok) return false;
        const data = (await response.json()) as { status?: string };
        return data.status === "ok";
    } catch {
        return false;
    }
}

function ApiStatusIndicator({ online }: { online: boolean }) {
    if (online) {
        return (
            <span className="relative flex h-2 w-2" title="API conectada">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
        );
    }

    return (
        <span className="relative flex h-2 w-2" title="API desconectada">
            <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500/80" />
        </span>
    );
}

export function Header({ title = "Apogee", subtitle, queryInput, setQueryInput, onSearch, onToggleSidebar }: HeaderProps) {
    const [apiOnline, setApiOnline] = useState(true);

    useEffect(() => {
        let mounted = true;

        async function poll() {
            const ok = await checkApiHealth();
            if (mounted) setApiOnline(ok);
        }

        void poll();
        const interval = setInterval(poll, 10000);
        return () => {
            mounted = false;
            clearInterval(interval);
        };
    }, []);

    return (
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md transition-all duration-200 ease-in-out dark:border-slate-900/50 dark:bg-slate-950/80">
            <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                <div className="flex items-center gap-3">
                    {onToggleSidebar && (
                        <button
                            type="button"
                            onClick={onToggleSidebar}
                            className="rounded-md p-2 text-slate-500 transition-all duration-200 ease-in-out hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 xl:hidden"
                            aria-label="Abrir menu lateral"
                        >
                            <MenuIcon className="h-5 w-5" aria-hidden />
                        </button>
                    )}
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <ApiStatusIndicator online={apiOnline} />
                            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-slate-500">Apogee</p>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 transition-colors dark:text-slate-100">{title}</h1>
                        <p className="text-sm text-slate-500 transition-colors dark:text-slate-400">{subtitle}</p>
                    </div>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
                    <div className="group flex h-11 w-full items-center gap-3 rounded-full border border-slate-200/80 bg-white/80 px-4 shadow-sm ring-1 ring-transparent transition-all duration-200 ease-in-out focus-within:border-indigo-500/60 focus-within:ring-2 focus-within:ring-indigo-900/40 dark:border-slate-700/60 dark:bg-slate-900/60 sm:w-[420px]">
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
                            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-0 dark:text-slate-100 dark:placeholder:text-slate-500"
                        />
                        <button
                            type="button"
                            onClick={onSearch}
                            aria-label="Executar busca"
                            className="rounded-full p-2 text-slate-400 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:text-slate-700 dark:hover:text-slate-200"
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
