"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatTimeMs } from "@/lib/format";
import { normalizeString } from "@/lib/string-utils";
import {
    createGroup,
    deleteGroup,
    fetchGroups,
    updateMarker,
    type MarkerWithVideo
} from "@/lib/api";

interface GlobalMarkersSidebarProps {
    markers: MarkerWithVideo[];
    className?: string;
    disableGrouping?: boolean;
    groupByVideo?: boolean;
}

function SearchIcon(props: React.SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
            <circle cx="11" cy="11" r="6.5" />
            <path strokeLinecap="round" d="M16.2 16.2 21 21" />
        </svg>
    );
}

export function GlobalMarkersSidebar(props: GlobalMarkersSidebarProps) {
    const { markers, className } = props;
    const [filter, setFilter] = useState("");
    const [groups, setGroups] = useState<{ name: string }[]>([]);
    const [isAddingGroup, setIsAddingGroup] = useState(false);
    const [newGroupName, setNewGroupName] = useState("");
    const [dragOverGroup, setDragOverGroup] = useState<string | null>(null);

    useEffect(() => {
        loadGroups();
    }, []);

    async function loadGroups() {
        try {
            const data = await fetchGroups();
            setGroups(data);
        } catch (error) {
            console.error(error);
        }
    }

    async function handleAddGroup() {
        if (!newGroupName.trim()) return;
        try {
            await createGroup(newGroupName.trim());
            setNewGroupName("");
            setIsAddingGroup(false);
            loadGroups();
        } catch (error) {
            alert(error instanceof Error ? error.message : "Erro ao criar grupo");
        }
    }

    async function handleDeleteGroup(name: string) {
        const markersInGroup = markers.filter(m => m.group_name === name);
        let deleteMarkers = false;

        if (markersInGroup.length > 0) {
            const deleteBoth = window.confirm(`O grupo "${name}" possui ${markersInGroup.length} marcadores.\n\nDeseja excluir também os marcadores do grupo? Clique em "Cancelar" para manter os marcadores (eles ficarão sem grupo).`);
            deleteMarkers = deleteBoth;
        } else {
            if (!window.confirm(`Excluir grupo "${name}"?`)) return;
        }

        try {
            await deleteGroup(name, deleteMarkers);
            loadGroups();
            window.location.reload();
        } catch (error) {
            alert(error instanceof Error ? error.message : "Erro ao excluir grupo");
        }
    }

    const onDragStart = (e: React.DragEvent, markerId: string) => {
        e.dataTransfer.setData("markerId", markerId);
    };

    const onDragOver = (e: React.DragEvent, groupName: string | null) => {
        e.preventDefault();
        setDragOverGroup(groupName);
    };

    const onDrop = async (e: React.DragEvent, groupName: string | null) => {
        e.preventDefault();
        setDragOverGroup(null);
        const markerId = e.dataTransfer.getData("markerId");
        if (!markerId) return;

        try {
            await updateMarker(markerId, { group_name: groupName });
            window.location.reload();
        } catch (error) {
            alert(error instanceof Error ? error.message : "Erro ao mover marcador");
        }
    };

    const filtered = useMemo(() => {
        if (!filter.trim()) return markers;
        const lower = normalizeString(filter);
        return markers.filter(
            (m) =>
                normalizeString(m.title).includes(lower) ||
                normalizeString(m.video_title).includes(lower)
        );
    }, [markers, filter]);

    return (
        <aside className={`flex flex-col bg-slate-50 dark:bg-slate-950 dark:border-slate-800 ${className}`}>
            <div className="border-b border-slate-200 dark:border-slate-800 p-4">
                <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                        {markers.length}
                    </span>
                    Todos os Marcadores
                </h2>

                <div className="relative group">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 group-focus-within:text-indigo-500">
                        <SearchIcon className="h-4 w-4" />
                    </div>
                    <input
                        type="text"
                        placeholder="Buscar marcador..."
                        className="block w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    />
                </div>

                {!props.groupByVideo && (
                    <div className="mt-4">
                        {isAddingGroup ? (
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    autoFocus
                                    placeholder="Nome do grupo..."
                                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                                    value={newGroupName}
                                    onChange={e => setNewGroupName(e.target.value)}
                                    onKeyDown={e => e.key === "Enter" && handleAddGroup()}
                                />
                                <button
                                    onClick={handleAddGroup}
                                    className="rounded bg-indigo-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-indigo-700"
                                >
                                    Add
                                </button>
                                <button
                                    onClick={() => setIsAddingGroup(false)}
                                    className="text-[10px] text-slate-500 hover:text-slate-700"
                                >
                                    Cancelar
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => setIsAddingGroup(true)}
                                className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                            >
                                <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3">
                                    <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
                                </svg>
                                Novo Grupo
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
                {filtered.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-100 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
                        {filter ? "Nenhum marcador encontrado." : "Nenhum marcador criado ainda."}
                    </div>
                ) : (
                    <div className="space-y-6">
                        {(() => {
                            if (props.groupByVideo) {
                                const videoGroups = filtered.reduce((acc: Record<string, { path: string; title: string; markers: MarkerWithVideo[] }>, marker: MarkerWithVideo) => {
                                    const videoPath = marker.video_path || "Desconhecido";
                                    if (!acc[videoPath]) {
                                        const displayTitle = marker.video_is_title_custom ? (marker.video_title || videoPath) : videoPath;
                                        acc[videoPath] = {
                                            path: videoPath,
                                            title: displayTitle,
                                            markers: []
                                        };
                                    }
                                    acc[videoPath].markers.push(marker);
                                    return acc;
                                }, {} as Record<string, { path: string; title: string; markers: MarkerWithVideo[] }>);

                                const sortedVideoPaths = Object.keys(videoGroups).sort((a: string, b: string) => {
                                    return a.localeCompare(b);
                                });

                                return sortedVideoPaths.map((videoPath) => (
                                    <div key={videoPath}>
                                        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1 dark:text-slate-400 dark:border-slate-700">
                                            {videoGroups[videoPath].title}
                                        </h3>
                                        <ul className="space-y-3">
                                            {videoGroups[videoPath].markers.sort((a: MarkerWithVideo, b: MarkerWithVideo) => a.time_ms - b.time_ms).map((marker: MarkerWithVideo) => (
                                                <li key={marker.id}>
                                                    <div
                                                        draggable
                                                        onDragStart={(e) => onDragStart(e, marker.id)}
                                                        className="cursor-grab active:cursor-grabbing"
                                                    >
                                                        <MarkerItem marker={marker} hideVideoTitle />
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ));
                            }

                            if (props.disableGrouping) {
                                return (
                                    <ul className="space-y-3">
                                        {filtered.map((marker: MarkerWithVideo) => (
                                            <li key={marker.id}>
                                                <div
                                                    draggable
                                                    onDragStart={(e) => onDragStart(e, marker.id)}
                                                    className="cursor-grab active:cursor-grabbing"
                                                >
                                                    <MarkerItem marker={marker} />
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                );
                            }

                            const markerGroups = filtered.reduce((acc: Record<string, MarkerWithVideo[]>, marker: MarkerWithVideo) => {
                                const groupName = marker.group_name || "Sem Grupo";
                                if (!acc[groupName]) {
                                    acc[groupName] = [];
                                }
                                acc[groupName].push(marker);
                                return acc;
                            }, {} as Record<string, MarkerWithVideo[]>);

                            groups.forEach((g: { name: string }) => {
                                if (!markerGroups[g.name]) {
                                    markerGroups[g.name] = [];
                                }
                            });

                            const sortedGroupNames = Object.keys(markerGroups).sort((a: string, b: string) => {
                                if (a === "Sem Grupo") return 1;
                                if (b === "Sem Grupo") return -1;
                                return a.localeCompare(b);
                            });

                            return sortedGroupNames.map((groupName) => {
                                const isSemGrupo = groupName === "Sem Grupo";
                                const isRegistered = groups.some(g => g.name === groupName);
                                const sortedMarkers = markerGroups[groupName].sort((a: MarkerWithVideo, b: MarkerWithVideo) => a.title.localeCompare(b.title));

                                return (
                                    <div
                                        key={groupName}
                                        onDragOver={(e) => onDragOver(e, isSemGrupo ? null : groupName)}
                                        onDrop={(e) => onDrop(e, isSemGrupo ? null : groupName)}
                                        className={`rounded-lg transition-colors pb-2 ${dragOverGroup === (isSemGrupo ? null : groupName) ? "bg-indigo-50 dark:bg-indigo-500/10 ring-2 ring-indigo-500 ring-inset" : ""}`}
                                    >
                                        <div className="flex items-center justify-between border-b border-slate-200 pb-1 mb-2 dark:border-slate-700">
                                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                {groupName} {markerGroups[groupName].length > 0 && `(${markerGroups[groupName].length})`}
                                            </h3>
                                            {isRegistered && (
                                                <button
                                                    onClick={() => handleDeleteGroup(groupName)}
                                                    className="text-slate-400 hover:text-rose-500 transition-colors"
                                                    title="Excluir grupo"
                                                >
                                                    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3">
                                                        <path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z" clipRule="evenodd" />
                                                    </svg>
                                                </button>
                                            )}
                                        </div>
                                        <ul className="space-y-3 min-h-[20px]">
                                            {sortedMarkers.length === 0 && (
                                                <li className="text-[10px] text-slate-400 italic text-center py-2">Grupo vazio</li>
                                            )}
                                            {sortedMarkers.map((marker: MarkerWithVideo) => (
                                                <li
                                                    key={marker.id}
                                                    draggable
                                                    onDragStart={(e) => onDragStart(e, marker.id)}
                                                    className="cursor-grab active:cursor-grabbing"
                                                >
                                                    <MarkerItem marker={marker} />
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                );
                            });
                        })()}
                    </div>
                )}
            </div>
        </aside>
    );
}

function MarkerItem({ marker, hideVideoTitle }: { marker: MarkerWithVideo; hideVideoTitle?: boolean }) {
    const videoName = marker.video_is_title_custom ? (marker.video_title || marker.video_path) : marker.video_path;

    return (
        <Link
            href={`/video?id=${marker.video_id}&t=${marker.time_ms}`}
            className="group block rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-indigo-200 hover:ring-1 hover:ring-indigo-200 dark:bg-slate-900 dark:border-slate-700 dark:hover:border-indigo-500/50 dark:hover:ring-indigo-500/50"
        >
            <p className="line-clamp-2 text-xs font-medium text-slate-900 group-hover:text-indigo-700 dark:text-slate-200 dark:group-hover:text-indigo-400">
                {marker.title}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                {!hideVideoTitle && <span className="truncate max-w-[140px]" title={videoName}>{videoName}</span>}
                <span className="shrink-0 font-mono font-medium rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    {formatTimeMs(marker.time_ms)}
                </span>
            </div>
        </Link>
    );
}
