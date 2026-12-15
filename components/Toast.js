"use client";

// Small confirmation messages ("Lead saved") that fade out on their own.
// Pages call useToast().show(message) after an action has already succeeded;
// the toast is display-only and never affects the action itself.
import { createContext, useCallback, useContext, useRef, useState } from "react";
import Icon from "@/components/Icons";

const ToastContext = createContext({ show: () => {} });

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback((message, tone = "success") => {
    if (!message) return;
    const id = ++nextId.current;
    setToasts((list) => [...list.slice(-2), { id, message, tone }]);
    setTimeout(() => dismiss(id), 3500);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end lg:bottom-6">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-[0_12px_40px_rgba(15,23,42,0.3)] animate-[toast-in_180ms_ease-out]">
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${t.tone === "error" ? "bg-red-500" : "bg-emerald-500"}`}>
              <Icon name={t.tone === "error" ? "close" : "check"} size={14} strokeWidth={2.4} />
            </span>
            <p className="min-w-0 flex-1">{t.message}</p>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-slate-400 hover:text-white">
              <Icon name="close" size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
