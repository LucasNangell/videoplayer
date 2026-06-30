"use client";

export interface ToastItem {
  id: string;
  type: "success" | "error";
  message: string;
}

interface ToastHostProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-[340px] max-w-[90vw] flex-col gap-3">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => onDismiss(toast.id)}
          className={`group relative overflow-hidden rounded-xl px-4 py-3 text-left text-sm shadow-lg ring-1 ring-slate-200/70 backdrop-blur-lg transition duration-300 ease-out animate-[toastIn_0.35s_ease_forwards] hover:-translate-y-0.5 hover:shadow-xl ${
            toast.type === "success"
              ? "bg-white/85 text-emerald-900 ring-emerald-200/70"
              : "bg-white/85 text-rose-900 ring-rose-200/70"
          }`}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/0 via-white/30 to-white/0 opacity-0 transition duration-300 group-hover:opacity-70" />
          {toast.message}
        </button>
      ))}
    </div>
  );
}
