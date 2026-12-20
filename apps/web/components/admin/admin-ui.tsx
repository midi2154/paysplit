'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

/** Format a minor-unit amount, showing kobo only when present. */
export function formatMoney(value: string | bigint | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  try {
    const minor = typeof value === 'bigint' ? value : BigInt(value);
    const hasFraction = minor % 100n !== 0n;
    const negative = minor < 0n;
    const abs = negative ? -minor : minor;
    const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const frac = abs % 100n;
    const body = hasFraction ? `${whole}.${frac.toString().padStart(2, '0')}` : whole;
    return `${negative ? '-' : ''}₦${body}`;
  } catch {
    return '—';
  }
}

/** "Nov 21, 2025" style date. */
export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/** "21 Nov 2025, 12:00" style date-time in Lagos time. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Lagos',
  }).format(date);
}

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

export function ordinal(value: number): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

export function AdminAvatar({
  name,
  size = 'md',
  className,
}: {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    xs: 'h-5 w-5 text-[9px]',
    sm: 'h-[23px] w-[23px] text-[10px]',
    md: 'h-10 w-10 text-xs',
    lg: 'h-[79px] w-[79px] text-2xl',
  } as const;
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-brand-50 font-semibold uppercase text-brand-700',
        sizes[size],
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Search input                                                        */
/* ------------------------------------------------------------------ */

export function AdminSearch({
  value,
  onChange,
  placeholder = 'Search',
  label,
  id,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
  id?: string;
  className?: string;
}) {
  const inputId = id ?? `admin-search-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className={cn('relative w-full sm:w-[180px]', className)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-600"
        aria-hidden
      />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-line bg-white pl-10 pr-3 text-sm text-ink-950 transition placeholder:text-ink-400 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 [&::-webkit-search-cancel-button]:hidden"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented filter                                                    */
/* ------------------------------------------------------------------ */

export function AdminSegmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex min-h-10 flex-wrap items-center rounded-xl border border-line bg-[#E4E4E445] p-0.5',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-9 whitespace-nowrap rounded-[10px] px-3 text-[13px] transition focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-1',
              active
                ? 'bg-white font-medium text-ink-950 shadow-sm ring-1 ring-black/5'
                : 'text-ink-600 hover:text-ink-950',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

export function AdminTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % options.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + options.length) % options.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = options.length - 1;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-0 rounded-[14px] bg-[#F9F9F9] p-[3px]',
        className,
      )}
    >
      {options.map((option, index) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'whitespace-nowrap rounded-xl px-3 py-2 text-sm transition focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-1',
              active
                ? 'bg-black/5 font-medium text-ink-950 ring-1 ring-white'
                : 'text-ink-600 hover:text-ink-950',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panel shell matching the admin Figma                                */
/* ------------------------------------------------------------------ */

export function AdminTablePanel({
  title,
  action,
  footer,
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col rounded-[24px] border border-line bg-[#F9F9F9] p-2',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
        <h2 className="text-[18px] font-normal leading-[22px] text-ink-950">{title}</h2>
        {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
      </div>
      <div className="min-w-0 flex-1 overflow-hidden rounded-[20px] border border-line bg-white">
        {children}
      </div>
      {footer ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-1 pt-2 text-sm text-ink-600">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

export function AdminPanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
    >
      {children}
      <ArrowRight className="h-[18px] w-[18px]" aria-hidden />
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Table cell helpers                                                  */
/* ------------------------------------------------------------------ */

export const adminTheadClass = 'border-b border-line text-left';
export const adminThClass = 'px-4 py-3 text-[13px] font-normal text-ink-600';
export const adminTrClass = 'border-b border-line last:border-0 hover:bg-[#FBFDFF]';
export const adminTdClass = 'px-4 py-4 align-middle text-sm text-ink-950';
