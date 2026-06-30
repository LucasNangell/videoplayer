"use client";

import { normalizeString } from "@/lib/string-utils";
import { formatTimeMs } from "@/lib/format";
import type { Marker } from "@/lib/types";
import { useMemo, useEffect, useRef } from "react";

interface MarkerListProps {
    markers: Marker[];
    activeMarkerId: string | null;
    onSelect: (marker: Marker) => void;
    onEdit: (marker: Marker) => void;
    onDelete: (marker: Marker) => void;
    filter?: string;
    draggableItems?: boolean;
    groupByGroup?: boolean;
}

export function MarkerList({
    markers,
    activeMarkerId,
    onSelect,
    onEdit,
    onDelete,
    filter,
    draggableItems,
    groupByGroup = true
}: MarkerListProps) {
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!activeMarkerId || !listRef.current) return;
        const activeElement = listRef.current.querySelector(`[data-marker-id="${activeMarkerId}"]`) as HTMLElement;
        if (activeElement) {
            // Find the scrollable container (the one with overflow-y-auto)
            const container = activeElement.closest(".overflow-y-auto");
            if (container) {
                const containerRect = container.getBoundingClientRect();
                const elementRect = activeElement.getBoundingClientRect();

                // Calculate the position relative to the container
                const relativeTop = elementRect.top - containerRect.top;
                const targetScrollTop = container.scrollTop + relativeTop - (containerRect.height / 2) + (elementRect.height / 2);

                container.scrollTo({
                    top: targetScrollTop,
                    behavior: "smooth"
                });
            } else {
                // Fallback if container not found, but try to avoid window scroll
                activeElement.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        }
    }, [activeMarkerId]);

    const filteredMarkers = useMemo(() => {
        if (!filter?.trim()) return markers;
        const lower = normalizeString(filter);
        return markers.filter((m) => normalizeString(m.title).includes(lower));
    }, [markers, filter]);

    if (filteredMarkers.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
                {filter ? "Nenhum marcador encontrado." : "Nenhum marcador ainda. Pause o video e clique em \"Adicionar marcador\"."}
            </div>
        );
    }

    const renderMarkerItem = (marker: Marker) => {
        const active = marker.id === activeMarkerId;
        return (
            <li key={marker.id} data-marker-id={marker.id}>
                <div
                    draggable={draggableItems}
                    onDragStart={(event) => {
                        if (!draggableItems) return;
                        event.dataTransfer.setData("markerId", marker.id);
                    }}
                    className={`flex items-center gap-1 rounded-xl border p-3 ${active
                        ? "border-brand-500 bg-brand-50 shadow-sm dark:bg-indigo-500/20 dark:border-indigo-400 dark:text-indigo-100"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600"
                        }`}
                >
                    <button
                        type="button"
                        onClick={() => onSelect(marker)}
                        className="flex flex-1 items-center gap-1 text-left"
                    >
                        <p className={`flex-1 text-[11px] font-medium text-slate-900 break-words ${active ? "dark:text-indigo-100" : "dark:text-slate-200"}`}>{marker.title}</p>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 shrink-0 dark:text-slate-400">
                            {formatTimeMs(marker.time_ms)}
                        </span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => onEdit(marker)}
                            aria-label="Editar marcador"
                            className="flex h-5 w-5 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-slate-700"
                        >
                            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
                                <path
                                    d="M4 13.5 13.5 4c.3-.3.8-.3 1.1 0l1.4 1.4c.3.3.3.8 0 1.1L6.5 16H4v-2.5Z"
                                    strokeWidth="1.6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </button>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onDelete(marker);
                            }}
                            aria-label="Remover marcador"
                            className="flex h-5 w-5 items-center justify-center rounded-md border border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800/50 dark:text-rose-400 dark:hover:bg-rose-900/20"
                        >
                            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
                                <path
                                    d="M5 6h10m-8 0v8m4-8v8M7 6l.5-2h5L13 6m-6 0h6m-6 0v8.5c0 .8.7 1.5 1.5 1.5h3c.8 0 1.5-.7 1.5-1.5V6"
                                    strokeWidth="1.6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </button>
                    </div>
                </div>
            </li>
        );
    };

    if (!groupByGroup) {
        return (
            <div ref={listRef}>
                <ul className="space-y-2">{filteredMarkers.map(renderMarkerItem)}</ul>
            </div>
        );
    }

    const groups = filteredMarkers.reduce((acc, marker) => {
        const groupName = marker.group_name || "Sem Grupo";
        if (!acc[groupName]) {
            acc[groupName] = [];
        }
        acc[groupName].push(marker);
        return acc;
    }, {} as Record<string, Marker[]>);

    const sortedGroupNames = Object.keys(groups).sort((a, b) => {
        if (a === "Sem Grupo") return 1;
        if (b === "Sem Grupo") return -1;
        return a.localeCompare(b);
    });

    return (
        <div ref={listRef} className="space-y-6">
            {sortedGroupNames.map((groupName) => (
                <div key={groupName}>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1 dark:text-slate-400 dark:border-slate-700">
                        {groupName}
                    </h3>
                    <ul className="space-y-2">
                        {groups[groupName].map(renderMarkerItem)}
                    </ul>
                </div>
            ))}
        </div>
    );
}
