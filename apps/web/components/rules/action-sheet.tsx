'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/components/ui';

export interface SheetAction {
  label: string;
  onSelect: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}

/**
 * Mobile action sheet from App Design 6579:12516 (Edit / Pause / Delete).
 * Keyboard accessible: focus moves into the sheet, Escape closes it, and focus
 * returns to the trigger on close.
 */
export function RuleActionSheet({
  open,
  onClose,
  title,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  actions: SheetAction[];
}) {
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement as HTMLElement | null;
    firstRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center" role="presentation">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-pop-in relative w-full max-w-md rounded-t-[24px] bg-white px-4 pb-6 pt-3 shadow-2xl"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-ink-200" aria-hidden />
        <ul className="divide-y divide-line/70">
          {actions.map((action, index) => (
            <li key={action.label}>
              <button
                ref={index === 0 ? firstRef : undefined}
                type="button"
                disabled={action.disabled}
                onClick={() => {
                  onClose();
                  action.onSelect();
                }}
                className={cn(
                  'w-full px-4 py-4 text-left text-base font-medium transition hover:bg-ink-50 focus-visible:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-50',
                  action.tone === 'danger' ? 'text-danger' : 'text-ink-700',
                )}
              >
                {action.label}
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-xl bg-ink-50 px-4 py-3 text-sm font-medium text-ink-700 transition hover:bg-ink-100"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
