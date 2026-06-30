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
            const container = activeElement.closest(".overflow-y-auto");
            if (container) {
                const containerRect = container.getBoundingClientRect();
                const elementRect = activeElement.getBoundingClientRect();
                const relativeTop = elementRect.top - containerRect.top;
                const targetScrollTop = container.scrollTop + relativeTop - (containerRect.height / 2) + (elementRect.height / 2);
                container.scrollTo({
                    top: targetScrollTop,
                    behavior: "smooth"
                });
            } else {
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
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-400">
                {filter ? "Nenhum marcador encontrado." : "Nenhum marcador ainda. Pause o video e clique em \"Adicionar marcador\"."}
            </div>
        );
    }

    const renderMarkerItem = (marker: Marker) => {
        const active = marker.id === activeMarkerId;
        return (
            <li
                key={marker.id}
                data-marker-id={marker.id}
                className={`marker-timeline-item ${active ? "marker-timeline-item-active" : ""}`}
            >
                <div
                    draggable={draggableItems}
                    onDragStart={(event) => {
                        if (!draggableItems) return;
                        event.dataTransfer.setData("markerId", marker.id);
                    }}
                    className={`flex items-center gap-1 rounded-xl border p-3 transition-all duration-200 ease-in-out ${active
                        ? "border-indigo-400/60 bg-indigo-500/20 shadow-sm"
                        : "border-slate-700/60 bg-slate-800/60 hover:border-slate-600"
                        }`}
                >
                    <button
                        type="button"
                        onClick={() => onSelect(marker)}
                        className="flex flex-1 items-center gap-1 text-left"
                    >
                        <p className={`flex-1 break-words text-[11px] font-medium ${active ? "text-indigo-100" : "text-slate-200"}`}>{marker.title}</p>
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            {formatTimeMs(marker.time_ms)}
                        </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                        <button
                            type="button"
                            onClick={() => onEdit(marker)}
                            aria-label="Editar marcador"
                            className="flex h-5 w-5 items-center justify-center rounded-md border border-slate-600 text-slate-400 transition-all duration-200 ease-in-out hover:bg-slate-700"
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
                            className="flex h-5 w-5 items-center justify-center rounded-md border border-rose-800/50 text-rose-400 transition-all duration-200 ease-in-out hover:bg-rose-900/20"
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

    const listContent = (items: Marker[]) => (
        <ul className="marker-timeline space-y-2 pl-1">{items.map(renderMarkerItem)}</ul>
    );

    if (!groupByGroup) {
        return (
            <div ref={listRef}>
                {listContent(filteredMarkers)}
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
                    <h3 className="mb-2 border-b border-slate-700 pb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                        {groupName}
                    </h3>
                    {listContent(groups[groupName])}
                </div>
            ))}
        </div>
    );
}
