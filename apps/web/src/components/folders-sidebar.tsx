"use client";

import { useMemo, useState } from "react";

interface FoldersSidebarProps {
    folders: string[];
    selectedFolder: string | null;
    onSelectFolder: (folder: string | null) => void;
    className?: string;
}

function FolderIcon({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
        </svg>
    );
}

function ChevronIcon({ collapsed }: { collapsed: boolean }) {
    return (
        <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            className={`h-4 w-4 transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`}
        >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5 7 10l5 5" />
        </svg>
    );
}

export function FoldersSidebar({ folders, selectedFolder, onSelectFolder, className }: FoldersSidebarProps) {
    const [collapsed, setCollapsed] = useState(false);
    const sortedFolders = useMemo(() => {
        return [...folders].sort((a, b) => a.localeCompare(b));
    }, [folders]);

    return (
        <aside
            className={`flex shrink-0 flex-col border-slate-800/60 bg-slate-900/60 transition-all duration-300 ease-in-out ${collapsed ? "w-16" : "w-64"} ${className ?? ""}`}
        >
            <div className="flex items-center justify-between border-b border-slate-800/60 p-3">
                {!collapsed && (
                    <h2 className="text-base font-semibold text-slate-100">Pastas</h2>
                )}
                <button
                    type="button"
                    onClick={() => setCollapsed((c) => !c)}
                    className="ml-auto rounded-lg p-1.5 text-slate-400 transition-all duration-200 ease-in-out hover:bg-slate-800 hover:text-slate-200"
                    aria-label={collapsed ? "Expandir pastas" : "Recolher pastas"}
                >
                    <ChevronIcon collapsed={collapsed} />
                </button>
            </div>
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-2">
                <ul className="space-y-1">
                    <li>
                        {collapsed ? (
                            <button
                                type="button"
                                onClick={() => onSelectFolder(null)}
                                title="Todas as Pastas"
                                className={`group relative flex w-full items-center justify-center rounded-xl p-2 transition-all duration-200 ease-in-out ${selectedFolder === null
                                    ? "bg-indigo-500/20 text-indigo-300"
                                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"}`}
                            >
                                <FolderIcon className="h-5 w-5 bg-gradient-to-br from-slate-400 to-slate-600" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => onSelectFolder(null)}
                                className={`w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition-all duration-200 ease-in-out ${selectedFolder === null
                                    ? "bg-indigo-500/20 text-indigo-300"
                                    : "text-slate-300 hover:bg-slate-800"}`}
                            >
                                Todas as Pastas
                            </button>
                        )}
                    </li>
                    {sortedFolders.map((folder) => (
                        <li key={folder}>
                            {collapsed ? (
                                <button
                                    type="button"
                                    onClick={() => onSelectFolder(folder)}
                                    title={folder}
                                    className={`group relative flex w-full items-center justify-center rounded-xl p-2 transition-all duration-200 ease-in-out ${selectedFolder === folder
                                        ? "bg-indigo-500/20 text-indigo-300"
                                        : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"}`}
                                >
                                    <FolderIcon className="h-5 w-5" />
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => onSelectFolder(folder)}
                                    className={`w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition-all duration-200 ease-in-out ${selectedFolder === folder
                                        ? "bg-indigo-500/20 text-indigo-200"
                                        : "text-slate-300 hover:bg-slate-800"}`}
                                >
                                    {folder}
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </div>
        </aside>
    );
}
