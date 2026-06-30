"use client";

import { useEffect, useRef, useState } from "react";

interface Position {
    x: number;
    y: number;
}

interface DraggableModalProps {
    id: string; // Key for localStorage persistence
    title: string;
    initialPosition?: Position;
    onClose: () => void;
    children: React.ReactNode;
    visible: boolean;
}

export function DraggableModal({
    id,
    title,
    initialPosition = { x: 50, y: 50 },
    onClose,
    children,
    visible,
}: DraggableModalProps) {
    const [position, setPosition] = useState<Position>(initialPosition);
    const modalRef = useRef<HTMLDivElement>(null);
    const isDragging = useRef(false);
    const dragOffset = useRef({ x: 0, y: 0 });

    // Load position from localStorage on mount
    useEffect(() => {
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem(`modal_pos_${id}`);
            if (saved) {
                try {
                    setPosition(JSON.parse(saved));
                } catch (e) {
                    console.error("Failed to parse modal position", e);
                }
            }
        }
    }, [id]);

    // Save position to localStorage when it changes (debounced or on drag end would be better, but simple is okay for now)
    // Actually, let's save on mouse up to avoid excessive writes
    const savePosition = (pos: Position) => {
        localStorage.setItem(`modal_pos_${id}`, JSON.stringify(pos));
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (modalRef.current) {
            // Only allow dragging from the header
            if ((e.target as HTMLElement).closest(".modal-header")) {
                isDragging.current = true;
                const rect = modalRef.current.getBoundingClientRect();
                dragOffset.current = {
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top,
                };
                e.preventDefault(); // Prevent text selection
            }
        }
    };

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (isDragging.current) {
                const newX = e.clientX - dragOffset.current.x;
                const newY = e.clientY - dragOffset.current.y;

                // Simple bounds checking (optional, maybe keep it within viewport)
                // For now, raw coordinates.
                setPosition({ x: newX, y: newY });
            }
        };

        const handleMouseUp = () => {
            if (isDragging.current) {
                isDragging.current = false;
                savePosition(position); // Save final position
            }
        };

        if (visible) {
            window.addEventListener("mousemove", handleMouseMove);
            window.addEventListener("mouseup", handleMouseUp);
        }

        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, [visible, position, id]); // dependency on position is okay for the save closure, but for move it's fine since ref is used for state? No, setPosition uses value.

    // Wait, if I use `position` in `savePosition` inside `handleMouseUp`, I need it to be fresh.
    // The effect re-runs when `position` changes, re-binding listeners. This is okay but slightly inefficient.
    // Better to use a ref for current position if we want to avoid re-binding, but simple React state is fine for this scale.

    if (!visible) return null;

    return (
        <div
            ref={modalRef}
            style={{
                position: "fixed",
                left: position.x,
                top: position.y,
                zIndex: 50, // High z-index to be on top of video in fullscreen
            }}
            className="flex flex-col w-80 max-h-[80vh] bg-white rounded-lg shadow-2xl border border-slate-200 dark:bg-slate-900 dark:border-slate-700 overflow-hidden"
        >
            <div
                className="modal-header flex items-center justify-between p-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 cursor-move select-none"
                onMouseDown={handleMouseDown}
            >
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
                <button
                    onClick={onClose}
                    className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-4 h-4" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>
            <div className="flex-1 overflow-auto p-0 bg-white dark:bg-slate-900">
                {children}
            </div>
        </div>
    );
}
