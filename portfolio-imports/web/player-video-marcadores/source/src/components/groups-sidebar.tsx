"use client";

import { useMemo, useState, type DragEvent } from "react";

interface GroupsSidebarProps {
    groups: string[];
    selectedGroup: string | null;
    onSelectGroup: (group: string | null) => void;
    onMarkerDrop?: (markerId: string, targetGroup: string | null) => void | Promise<void>;
    onAddGroup?: (name: string) => void | Promise<void>;
    onDeleteGroup?: (name: string) => void | Promise<void>;
    groupCounts?: Record<string, number>;
    className?: string;
}

export function GroupsSidebar({ groups, selectedGroup, onSelectGroup, onMarkerDrop, onAddGroup, onDeleteGroup, groupCounts, className }: GroupsSidebarProps) {
    const sortedGroups = useMemo(() => {
        return [...groups].sort((a, b) => a.localeCompare(b));
    }, [groups]);

    const [dragOver, setDragOver] = useState<string | null>(null);
    const [adding, setAdding] = useState(false);
    const [newGroup, setNewGroup] = useState("");

    const handleDragOver = (event: DragEvent, group: string | null) => {
        event.preventDefault();
        setDragOver(group);
    };

    const handleDrop = async (event: DragEvent, group: string | null) => {
        event.preventDefault();
        const markerId = event.dataTransfer.getData("markerId");
        setDragOver(null);
        if (!markerId || !onMarkerDrop) return;
        await onMarkerDrop(markerId, group);
    };

    const handleDragLeave = () => setDragOver(null);

    const handleCreateGroup = async () => {
        if (!onAddGroup) return;
        const name = newGroup.trim();
        if (!name) return;
        await onAddGroup(name);
        setNewGroup("");
        setAdding(false);
    };

    return (
        <aside className={`flex flex-col bg-slate-50 dark:bg-slate-950 dark:border-slate-800 ${className}`}>
            <div className="border-b border-slate-200 dark:border-slate-800 p-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Grupos
                </h2>
                {onAddGroup && (
                    <div className="mt-3 space-y-2">
                        {adding ? (
                            <div className="flex items-center gap-2">
                                <input
                                    autoFocus
                                    value={newGroup}
                                    onChange={(e) => setNewGroup(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && handleCreateGroup()}
                                    className="flex-1 rounded-lg border border-slate-300 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                    placeholder="Nome do grupo"
                                />
                                <button
                                    onClick={handleCreateGroup}
                                    className="rounded-md bg-indigo-600 px-2 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                                >
                                    Salvar
                                </button>
                                <button
                                    onClick={() => { setAdding(false); setNewGroup(""); }}
                                    className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                                >
                                    Cancelar
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => setAdding(true)}
                                className="w-full rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                            >
                                + Novo grupo
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-2">
                <ul className="space-y-1">
                    <li>
                        <button
                            onClick={() => onSelectGroup(null)}
                            onDragOver={(event) => handleDragOver(event, null)}
                            onDrop={(event) => handleDrop(event, null)}
                            onDragLeave={handleDragLeave}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${selectedGroup === null
                                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300"
                                : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"} ${dragOver === null ? "" : "ring-2 ring-indigo-500 ring-inset"}`}
                        >
                            Todos
                        </button>
                    </li>
                    {sortedGroups.map((group) => (
                        <li key={group}>
                            <div className={`flex items-center gap-2 rounded-lg px-2 ${dragOver === group ? "ring-2 ring-indigo-500 ring-inset" : ""}`}>
                                <button
                                    onClick={() => onSelectGroup(group)}
                                    onDragOver={(event) => handleDragOver(event, group)}
                                    onDrop={(event) => handleDrop(event, group)}
                                    onDragLeave={handleDragLeave}
                                    className={`flex-1 text-left px-1 py-2 rounded-lg text-sm font-medium transition-colors ${selectedGroup === group
                                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
                                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                                >
                                    {group}
                                    {groupCounts?.[group] ? ` (${groupCounts[group]})` : ""}
                                </button>
                                {onDeleteGroup && (
                                    <button
                                        onClick={() => onDeleteGroup(group)}
                                        className="h-8 w-8 rounded-md border border-slate-300 text-slate-500 hover:border-rose-300 hover:text-rose-500 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-700 dark:hover:text-rose-400"
                                        title="Excluir grupo"
                                    >
                                        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4 mx-auto">
                                            <path d="M5 6h10m-8 0v8m4-8v8M7 6l.5-2h5L13 6m-6 0h6m-6 0v8.5c0 .8.7 1.5 1.5 1.5h3c.8 0 1.5-.7 1.5-1.5V6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            </div>
        </aside>
    );
}
