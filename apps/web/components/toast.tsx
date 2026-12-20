'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
}
interface ToastApi {
  toast: (input: { kind?: ToastKind; title: string; description?: string }) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback(
    ({ kind = 'info', title, description }: { kind?: ToastKind; title: string; description?: string }) => {
      const id = Date.now() + Math.random();
      setItems((current) => [...current, { id, kind, title, description }]);
      window.setTimeout(() => {
        setItems((current) => current.filter((item) => item.id !== id));
      }, 5200);
    },
    [],
  );
  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-6 sm:items-end sm:px-0"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="animate-pop-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-ink-950/10 bg-white p-4 shadow-lg"
            role="status"
          >
            <span
              className={
                item.kind === 'success'
                  ? 'text-brand-700'
                  : item.kind === 'error'
                    ? 'text-danger'
                    : 'text-ink-600'
              }
            >
              {item.kind === 'success' ? (
                <CheckCircle2 className="h-5 w-5" aria-hidden />
              ) : item.kind === 'error' ? (
                <XCircle className="h-5 w-5" aria-hidden />
              ) : (
                <Info className="h-5 w-5" aria-hidden />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink-900">{item.title}</p>
              {item.description ? (
                <p className="mt-0.5 text-sm leading-snug text-ink-600">{item.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}
              className="rounded-md p-1 text-ink-600 hover:bg-mist-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
