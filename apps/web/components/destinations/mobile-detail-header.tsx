'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { cn } from '@/lib/cn';

export type MobileMenuItem = {
  label: string;
  onSelect: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
};

/** Overflow menu (Edit / Move / Delete) for mobile detail screens. */
export function MobileMoreMenu({
  items,
  label = 'More actions',
}: {
  items: MobileMenuItem[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('touchstart', onPointer);
    const first = menuRef.current?.querySelector<HTMLButtonElement>('button:not([disabled])');
    first?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('touchstart', onPointer);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid h-10 w-10 place-items-center rounded-full text-ink-900 transition hover:bg-black/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      >
        <MoreVertical className="h-5 w-5" aria-hidden />
      </button>
      {open ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          className="animate-pop-in absolute right-0 top-11 z-50 w-48 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.14)]"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                'flex min-h-[44px] w-full items-center rounded-xl px-3 text-left text-base font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 disabled:cursor-not-allowed disabled:opacity-50',
                item.tone === 'danger'
                  ? 'text-[#a93226] hover:bg-red-50'
                  : 'text-ink-800 hover:bg-ink-50',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Mobile secondary-screen header: circular back button, title, optional menu. */
export function MobileDetailHeader({
  title,
  backHref,
  menu,
}: {
  title: string;
  backHref: string;
  menu?: ReactNode;
}) {
  return (
    <header className="-mx-4 -mt-6 mb-4 flex h-[76px] items-center gap-4 bg-mobile-canvas px-4 lg:hidden">
      <Link
        href={backHref}
        aria-label="Back"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-brand-100 bg-white text-ink-900 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-xl font-semibold text-ink-950">{title}</h1>
      {menu ? <div className="flex shrink-0 items-center">{menu}</div> : null}
    </header>
  );
}
