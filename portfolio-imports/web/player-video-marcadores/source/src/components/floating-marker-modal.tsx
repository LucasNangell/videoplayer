"use client";

import { DraggableModal } from "./draggable-modal";
import { MarkerForm, type MarkerModalMode } from "./marker-form";

interface FloatingMarkerModalProps {
    open: boolean;
    mode: MarkerModalMode;
    initialTitle: string;
    initialTimeMs: number;
    initialGroup?: string | null;
    initialKeywords?: string | null;
    existingGroups: string[];
    onClose: () => void;
    onSubmit: (payload: { title: string; time_ms: number; group_name: string | null; keywords: string | null }) => Promise<void>;
    visible: boolean;
}

export function FloatingMarkerModal({
    open,
    mode,
    initialTitle,
    initialTimeMs,
    initialGroup,
    initialKeywords,
    existingGroups,
    onClose,
    onSubmit,
    visible
}: FloatingMarkerModalProps) {
    if (!open) return null;

    const titleLabel = mode === "create" ? "Novo marcador" : "Editar marcador";

    return (
        <DraggableModal
            id="floating_marker_modal"
            title={titleLabel}
            initialPosition={{ x: 100, y: 100 }}
            visible={visible}
            onClose={onClose}
        >
            <MarkerForm
                mode={mode}
                initialTitle={initialTitle}
                initialTimeMs={initialTimeMs}
                initialGroup={initialGroup}
                initialKeywords={initialKeywords}
                existingGroups={existingGroups}
                onClose={onClose}
                onSubmit={onSubmit}
            />
        </DraggableModal>
    );
}
