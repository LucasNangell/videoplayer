"use client";

import { useMemo } from "react";

interface FoldersSidebarProps {
    folders: string[];
    selectedFolder: string | null;
    onSelectFolder: (folder: string | null) => void;
    className?: string;
}

export function FoldersSidebar({ folders, selectedFolder, onSelectFolder, className }: FoldersSidebarProps) {
    const sortedFolders = useMemo(() => {
        return [...folders].sort((a, b) => a.localeCompare(b));
    }, [folders]);

    return (
        <aside className={`flex flex-col bg-slate-50 dark:bg-slate-950 dark:border-slate-800 ${className}`}>
            <div className="border-b border-slate-200 dark:border-slate-800 p-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Pastas
                </h2>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
                <ul className="space-y-1">
                    <li>
                        <button
                            onClick={() => onSelectFolder(null)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${selectedFolder === null
                                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300"
                                : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                        >
                            Todas as Pastas
                        </button>
                    </li>
                    {sortedFolders.map((folder) => (
                        <li key={folder}>
                            <div className="flex items-center gap-2 rounded-lg px-2">
                                <button
                                    onClick={() => onSelectFolder(folder)}
                                    className={`flex-1 text-left px-1 py-2 rounded-lg text-sm font-medium transition-colors ${selectedFolder === folder
                                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
                                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                                >
                                    {folder}
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            </div>
        </aside>
    );
}
