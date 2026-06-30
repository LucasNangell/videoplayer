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

const GROUP_COLORS = [
    "bg-indigo-500",
    "bg-cyan-500",
    "bg-emerald-500",
    "bg-violet-500",
    "bg-amber-500",
    "bg-rose-500"
];

function groupColor(name: string): string {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return GROUP_COLORS[Math.abs(hash) % GROUP_COLORS.length];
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

export function GroupsSidebar({ groups, selectedGroup, onSelectGroup, onMarkerDrop, onAddGroup, onDeleteGroup, groupCounts, className }: GroupsSidebarProps) {
    const [collapsed, setCollapsed] = useState(false);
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
        <aside
            className={`flex shrink-0 flex-col border-slate-800/60 bg-slate-900/60 transition-all duration-300 ease-in-out ${collapsed ? "w-16" : "w-64"} ${className ?? ""}`}
        >
            <div className="border-b border-slate-800/60 p-3">
                <div className="flex items-center justify-between">
                    {!collapsed && (
                        <h2 className="text-base font-semibold text-slate-100">Grupos</h2>
                    )}
                    <button
                        type="button"
                        onClick={() => setCollapsed((c) => !c)}
                        className="ml-auto rounded-lg p-1.5 text-slate-400 transition-all duration-200 ease-in-out hover:bg-slate-800 hover:text-slate-200"
                        aria-label={collapsed ? "Expandir grupos" : "Recolher grupos"}
                    >
                        <ChevronIcon collapsed={collapsed} />
                    </button>
                </div>
                {onAddGroup && !collapsed && (
                    <div className="mt-3 space-y-2">
                        {adding ? (
                            <div className="flex items-center gap-2">
                                <input
                                    autoFocus
                                    value={newGroup}
                                    onChange={(e) => setNewGroup(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && handleCreateGroup()}
                                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-100 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40"
                                    placeholder="Nome do grupo"
                                />
                                <button
                                    onClick={handleCreateGroup}
                                    className="rounded-xl bg-indigo-600 px-2 py-1 text-xs font-semibold text-white transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-indigo-700"
                                >
                                    Salvar
                                </button>
                                <button
                                    onClick={() => { setAdding(false); setNewGroup(""); }}
                                    className="text-xs text-slate-400 transition-colors hover:text-slate-200"
                                >
                                    Cancelar
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => setAdding(true)}
                                className="w-full rounded-xl border border-dashed border-slate-700 px-3 py-2 text-xs font-medium text-slate-400 transition-all duration-200 ease-in-out hover:border-slate-600 hover:bg-slate-800"
                            >
                                + Novo grupo
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden p-2">
                <ul className="space-y-1">
                    <li>
                        {collapsed ? (
                            <button
                                type="button"
                                onClick={() => onSelectGroup(null)}
                                onDragOver={(event) => handleDragOver(event, null)}
                                onDrop={(event) => handleDrop(event, null)}
                                onDragLeave={handleDragLeave}
                                title="Todos"
                                className={`flex w-full items-center justify-center rounded-xl p-2 transition-all duration-200 ease-in-out ${selectedGroup === null
                                    ? "bg-indigo-500/20"
                                    : "hover:bg-slate-800"} ${dragOver === null ? "" : "ring-2 ring-indigo-500 ring-inset"}`}
                            >
                                <span className="h-3 w-3 rounded-full bg-slate-500" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => onSelectGroup(null)}
                                onDragOver={(event) => handleDragOver(event, null)}
                                onDrop={(event) => handleDrop(event, null)}
                                onDragLeave={handleDragLeave}
                                className={`w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition-all duration-200 ease-in-out ${selectedGroup === null
                                    ? "bg-indigo-500/20 text-indigo-300"
                                    : "text-slate-300 hover:bg-slate-800"} ${dragOver === null ? "" : "ring-2 ring-indigo-500 ring-inset"}`}
                            >
                                Todos
                            </button>
                        )}
                    </li>
                    {sortedGroups.map((group) => (
                        <li key={group}>
                            {collapsed ? (
                                <button
                                    type="button"
                                    onClick={() => onSelectGroup(group)}
                                    onDragOver={(event) => handleDragOver(event, group)}
                                    onDrop={(event) => handleDrop(event, group)}
                                    onDragLeave={handleDragLeave}
                                    title={`${group}${groupCounts?.[group] ? ` (${groupCounts[group]})` : ""}`}
                                    className={`flex w-full items-center justify-center rounded-xl p-2 transition-all duration-200 ease-in-out ${selectedGroup === group
                                        ? "bg-indigo-500/20"
                                        : "hover:bg-slate-800"} ${dragOver === group ? "ring-2 ring-indigo-500 ring-inset" : ""}`}
                                >
                                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ${groupColor(group)}`}>
                                        {group.charAt(0).toUpperCase()}
                                    </span>
                                </button>
                            ) : (
                                <div className={`flex items-center gap-2 rounded-xl px-2 ${dragOver === group ? "ring-2 ring-indigo-500 ring-inset" : ""}`}>
                                    <button
                                        type="button"
                                        onClick={() => onSelectGroup(group)}
                                        onDragOver={(event) => handleDragOver(event, group)}
                                        onDrop={(event) => handleDrop(event, group)}
                                        onDragLeave={handleDragLeave}
                                        className={`flex-1 rounded-xl px-1 py-2 text-left text-sm font-medium transition-all duration-200 ease-in-out ${selectedGroup === group
                                            ? "bg-indigo-500/20 text-indigo-200"
                                            : "text-slate-300 hover:bg-slate-800"}`}
                                    >
                                        {group}
                                        {groupCounts?.[group] ? ` (${groupCounts[group]})` : ""}
                                    </button>
                                    {onDeleteGroup && (
                                        <button
                                            type="button"
                                            onClick={() => onDeleteGroup(group)}
                                            className="h-8 w-8 rounded-md border border-slate-700 text-slate-400 transition-all duration-200 ease-in-out hover:border-rose-700 hover:text-rose-400"
                                            title="Excluir grupo"
                                        >
                                            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="mx-auto h-4 w-4">
                                                <path d="M5 6h10m-8 0v8m4-8v8M7 6l.5-2h5L13 6m-6 0h6m-6 0v8.5c0 .8.7 1.5 1.5 1.5h3c.8 0 1.5-.7 1.5-1.5V6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        </button>
                                    )}
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            </div>
        </aside>
    );
}
