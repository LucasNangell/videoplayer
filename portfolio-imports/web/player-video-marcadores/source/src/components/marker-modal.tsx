"use client";

import { MarkerForm, type MarkerModalMode } from "./marker-form";

export type { MarkerModalMode };

interface MarkerModalProps {
  open: boolean;
  mode: MarkerModalMode;
  initialTitle: string;
  initialTimeMs: number;
  initialGroup?: string | null;
  initialKeywords?: string | null;
  existingGroups: string[];
  onClose: () => void;
  onSubmit: (payload: { title: string; time_ms: number; group_name: string | null; keywords: string | null }) => Promise<void>;
}

export function MarkerModal({
  open,
  mode,
  initialTitle,
  initialTimeMs,
  initialGroup,
  initialKeywords,
  existingGroups,
  onClose,
  onSubmit
}: MarkerModalProps) {
  if (!open) {
    return null;
  }

  const titleLabel = mode === "create" ? "Novo marcador" : "Editar marcador";

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={titleLabel}
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] dark:bg-slate-900 dark:shadow-black/50 dark:border dark:border-slate-800">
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
      </div>
    </div>
  );
}
