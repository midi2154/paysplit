'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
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
    timeZone: 'Africa/Lagos',
  }).format(date);
}

/** "Nov 21, 2025 | 12:00PM" style date-time used in the admin tables. */
export function formatShortDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const day = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(date);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Africa/Lagos',
  })
    .format(date)
    .replace(/\s/g, '');
  return `${day} | ${time}`;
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

/** Full country name for ISO-3166 alpha-2 codes we expect from the API. */
export function countryName(code: string | null | undefined): string {
  if (!code) return '—';
  const map: Record<string, string> = {
    NG: 'Nigeria',
    GH: 'Ghana',
    KE: 'Kenya',
    ZA: 'South Africa',
    US: 'United States',
    GB: 'United Kingdom',
    CA: 'Canada',
  };
  return map[code.toUpperCase()] ?? code.toUpperCase();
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
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizes = {
    xs: 'h-5 w-5 text-[9px]',
    sm: 'h-[23px] w-[23px] text-[10px]',
    md: 'h-10 w-10 text-xs',
    lg: 'h-16 w-16 text-xl',
    xl: 'h-[79px] w-[79px] text-2xl',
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
/* Status pill (admin design language)                                 */
/* ------------------------------------------------------------------ */

export type PillTone = 'success' | 'pending' | 'danger' | 'neutral' | 'info';

const pillTones: Record<PillTone, string> = {
  success: 'bg-[#EEF5F0] text-[#1E7A3A]',
  pending: 'bg-[#FFF4E5] text-[#8A4B0F]',
  danger: 'bg-[#F7EDED] text-[#A93226]',
  neutral: 'bg-[#F4F4F4] text-[#464646]',
  info: 'bg-[#EAF6FF] text-[#1f6493]',
};

export function AdminPill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: PillTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium leading-[14px]',
        pillTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function AdminStatusPill({ status, className }: { status: string; className?: string }) {
  const map: Record<string, { label: string; tone: PillTone }> = {
    success: { label: 'Success', tone: 'success' },
    successful: { label: 'Successful', tone: 'success' },
    allocated: { label: 'Allocated', tone: 'success' },
    confirmed: { label: 'Completed', tone: 'success' },
    approved: { label: 'Verified', tone: 'success' },
    active: { label: 'Active', tone: 'success' },
    pending: { label: 'Pending', tone: 'pending' },
    retrying: { label: 'Retrying', tone: 'pending' },
    unknown: { label: 'Awaiting confirmation', tone: 'pending' },
    in_progress: { label: 'In progress', tone: 'pending' },
    pending_review: { label: 'Pending review', tone: 'pending' },
    failed: { label: 'Failed', tone: 'danger' },
    rejected: { label: 'Rejected', tone: 'danger' },
    reversed: { label: 'Reversed', tone: 'pending' },
    skipped_insufficient_funds: { label: 'Skipped', tone: 'pending' },
    partially_completed: { label: 'Partially completed', tone: 'pending' },
    action_required: { label: 'Action required', tone: 'pending' },
    reverification_required: { label: 'Re-verification', tone: 'pending' },
    ignored: { label: 'Ignored', tone: 'neutral' },
    not_started: { label: 'Not started', tone: 'neutral' },
    paused: { label: 'Paused', tone: 'neutral' },
    draft: { label: 'Draft', tone: 'neutral' },
    deleted: { label: 'Deleted', tone: 'neutral' },
    deactivated: { label: 'Deactivated', tone: 'neutral' },
  };
  const entry = map[status] ?? { label: status.replaceAll('_', ' '), tone: 'neutral' as PillTone };
  return (
    <AdminPill tone={entry.tone} className={className}>
      {entry.label}
    </AdminPill>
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
    <div className={cn('relative w-full sm:w-[146px]', className)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#464646]"
        strokeWidth={1.75}
        aria-hidden
      />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm text-ink-950 transition placeholder:text-ink-600 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 [&::-webkit-search-cancel-button]:hidden"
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
        'inline-flex h-10 items-center rounded-xl border border-line bg-[#E4E4E445] p-[2px]',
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
              'inline-flex h-9 items-center whitespace-nowrap rounded-[10px] px-2.5 text-sm transition focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-1',
              active
                ? 'bg-white font-medium text-ink-950 shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                : 'text-ink-950 hover:bg-white/50',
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
              'whitespace-nowrap rounded-[11px] px-3.5 py-2 text-sm transition focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-1',
              active
                ? 'bg-[#EBEBEB] font-medium text-ink-950'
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
      <div className="flex min-h-[41px] flex-wrap items-center justify-between gap-3 px-4 py-1">
        <h2 className="text-[18px] font-normal leading-[22px] text-ink-950">{title}</h2>
        {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
      </div>
      <div className="min-w-0 flex-1 overflow-hidden rounded-[20px] border border-line bg-white">
        {children}
      </div>
      {footer ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 pb-0.5 pt-1.5 text-sm text-ink-600">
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
      className="inline-flex items-center gap-0.5 text-sm font-normal text-brand-700 hover:underline"
    >
      {children}
      <ArrowRight className="h-[18px] w-[18px] text-brand-500" aria-hidden />
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Pagination (Figma footer control)                                   */
/* ------------------------------------------------------------------ */

export function AdminPagination({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  const pages: Array<number | 'ellipsis'> = [];
  if (pageCount <= 6) {
    for (let index = 1; index <= pageCount; index += 1) pages.push(index);
  } else if (page <= 3) {
    pages.push(1, 2, 3, 4, 'ellipsis', pageCount);
  } else if (page >= pageCount - 2) {
    pages.push(1, 'ellipsis', pageCount - 3, pageCount - 2, pageCount - 1, pageCount);
  } else {
    pages.push(1, 'ellipsis', page - 1, page, page + 1, 'ellipsis', pageCount);
  }
  return (
    <nav aria-label="Pagination" className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        aria-label="Previous page"
        className="grid h-8 w-8 place-items-center rounded-full bg-[#F2F2F2] text-ink-700 transition hover:bg-ink-100 disabled:cursor-not-allowed disabled:bg-[#F9F9F9] disabled:text-ink-400"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
      </button>
      <div className="flex items-center">
        {pages.map((item, index) =>
          item === 'ellipsis' ? (
            <span key={`gap-${index}`} className="grid h-[33px] min-w-[33px] place-items-center text-sm text-ink-600">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onChange(item)}
              aria-current={item === page ? 'page' : undefined}
              aria-label={`Page ${item}`}
              className={cn(
                'grid h-[33px] min-w-[33px] place-items-center rounded-full px-2 text-sm transition',
                item === page
                  ? 'bg-ink-950 font-medium text-white'
                  : 'rounded-[4px] text-ink-950 hover:bg-ink-50',
              )}
            >
              {item}
            </button>
          ),
        )}
      </div>
      <button
        type="button"
        onClick={() => onChange(Math.min(pageCount, page + 1))}
        disabled={page >= pageCount}
        aria-label="Next page"
        className="grid h-8 w-8 place-items-center rounded-full bg-[#F2F2F2] text-ink-700 transition hover:bg-ink-100 disabled:cursor-not-allowed disabled:bg-[#F9F9F9] disabled:text-ink-400"
      >
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
      </button>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Table cell helpers                                                  */
/* ------------------------------------------------------------------ */

export const adminTheadClass = 'border-b border-line text-left bg-white';
export const adminThClass = 'whitespace-nowrap px-3.5 py-3.5 text-[13px] font-normal leading-[19px] text-ink-600';
export const adminTrClass = 'border-b border-line last:border-0 hover:bg-[#FBFDFF]';
export const adminTdClass = 'px-3.5 py-3.5 align-middle text-sm text-ink-950';

/* ------------------------------------------------------------------ */
/* Figma form primitives for the admin console                         */
/* ------------------------------------------------------------------ */

export function AdminField({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium leading-5 text-[#344054]">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs leading-relaxed text-ink-600">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 text-sm text-[#A93226]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const adminInputClass =
  'h-[60px] w-full rounded-xl border border-[#D0D5DD] bg-white px-3.5 text-base text-ink-950 shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition placeholder:text-[#667085] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:cursor-not-allowed disabled:border-[#D0D5DD] disabled:bg-[#F9F9F9] disabled:text-ink-700';
