import { create } from "zustand";
import { useEffect } from "react";

type Toast = { id: string; message: string; kind: "info" | "error" | "success" };

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => void;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push: (t) =>
    set((s) => ({
      toasts: [...s.toasts, { ...t, id: Math.random().toString(36).slice(2) }],
    })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(message: string, kind: Toast["kind"] = "info") {
  useToasts.getState().push({ message, kind });
}

export function ToastViewport() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);

  useEffect(() => {
    if (toasts.length === 0) return;
    const t = setTimeout(() => dismiss(toasts[0].id), 4500);
    return () => clearTimeout(t);
  }, [toasts, dismiss]);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`card px-3 py-2 text-sm shadow-lg flex items-start gap-2 ${
            t.kind === "error"
              ? "border-danger/60 text-danger"
              : t.kind === "success"
                ? "border-accent/60"
                : ""
          }`}
        >
          <span className="flex-1">{t.message}</span>
          <button
            onClick={() => dismiss(t.id)}
            className="text-fg-dim hover:text-fg"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
