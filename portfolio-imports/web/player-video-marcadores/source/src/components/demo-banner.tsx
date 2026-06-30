"use client";

import { resetDemoState } from "@/lib/demo/mock-store";

export function DemoBanner() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
    return null;
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
      <span className="font-semibold">Modo demonstração</span>
      {" — dados fictícios da Empresa Alpha. Alterações ficam salvas apenas neste navegador. "}
      <button
        type="button"
        onClick={() => {
          resetDemoState();
          window.location.reload();
        }}
        className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-200"
      >
        Restaurar dados iniciais
      </button>
    </div>
  );
}
