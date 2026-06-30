"use client";

import { DraggableModal } from "./draggable-modal";
import { MarkerList } from "./marker-list";
import type { Marker } from "@/lib/types";
import { useState } from "react";

interface FloatingMarkersProps {
    markers: Marker[];
    activeMarkerId: string | null;
    onSelect: (marker: Marker) => void;
    onEdit: (marker: Marker) => void;
    onDelete: (marker: Marker) => void;
    visible: boolean;
    onClose: () => void;
}

export function FloatingMarkers({
    markers,
    activeMarkerId,
    onSelect,
    onEdit,
    onDelete,
    visible,
    onClose
}: FloatingMarkersProps) {
    const [filter, setFilter] = useState("");

    return (
        <DraggableModal
            id="floating_markers"
            title="Marcadores"
            initialPosition={{ x: window.innerWidth - 350, y: 100 }}
            visible={visible}
            onClose={onClose}
        >
            <div className="flex flex-col h-[60vh]">
                <div className="p-3 border-b border-slate-100 dark:border-slate-800">
                    <input
                        type="text"
                        placeholder="Filtrar..."
                        className="w-full text-sm px-2 py-1 border rounded bg-slate-50 border-slate-200 dark:bg-slate-800 dark:border-slate-700"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    />
                </div>
                <div className="flex-1 overflow-auto p-3">
                    <MarkerList
                        markers={markers}
                        activeMarkerId={activeMarkerId}
                        onSelect={onSelect}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        filter={filter}
                    />
                </div>
            </div>
        </DraggableModal>
    );
}
