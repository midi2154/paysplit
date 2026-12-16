'use client';

import Link from 'next/link';
import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Copy,
  Inbox,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { formatMinor, type ExecutionStatus, type ItemStatus, type KycStatus, type RuleStatus, type TransactionStatus } from '@paysplit/shared';
import { useToast } from './toast';

import { cn } from '@/lib/cn';
export { cn };

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary:
    'bg-brand-600 text-white shadow-sm hover:bg-brand-700 focus-visible:ring-brand-500 disabled:bg-brand-600/50',
  secondary:
    'border border-ink-950/10 bg-white text-ink-900 shadow-sm hover:bg-mist-100 focus-visible:ring-brand-500',
  ghost: 'text-ink-700 hover:bg-ink-950/5 focus-visible:ring-brand-500',
  danger: 'bg-danger text-white shadow-sm hover:bg-danger/90 focus-visible:ring-danger',
  dark: 'bg-ink-950 text-white shadow-sm hover:bg-ink-900 focus-visible:ring-brand-400',
};
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm rounded-lg gap-1.5',
  md: 'h-11 px-4 text-sm rounded-xl gap-2',
  lg: 'h-12 px-5 text-[15px] rounded-xl gap-2',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading, icon, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition disabled:cursor-not-allowed disabled:opacity-70',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  children,
  variant = 'primary',
  size = 'md',
  className,
  icon,
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition',
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  optional,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  optional?: boolean;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="field-label">
        {label}
        {optional ? <span className="ml-1 text-xs font-normal text-ink-600">(optional)</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs leading-relaxed text-ink-600">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn('field-input', className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select ref={ref} className={cn('field-input appearance-none pr-9', className)} {...props}>
        {children}
      </select>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn('field-input min-h-[96px]', className)} {...props} />;
  },
);

export function MoneyInput({
  id,
  value,
  onChange,
  placeholder = '0.00',
  disabled,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-ink-600">
        ₦
      </span>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value.replace(/[^\d.,]/g, ''))}
        placeholder={placeholder}
        className="field-input pl-8 text-[17px] font-semibold tabular-nums"
        aria-describedby={`${id}-hint`}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cards & layout                                                      */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'li';
}) {
  return <Tag className={cn('card', className)}>{children}</Tag>;
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold text-ink-950 sm:text-[28px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold text-ink-950">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-ink-600">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: 'default' | 'brand' | 'dark';
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-5',
        tone === 'dark'
          ? 'border-white/10 bg-ink-900 text-white'
          : tone === 'brand'
            ? 'border-brand-200 bg-brand-50 text-ink-950'
            : 'border-ink-950/5 bg-white text-ink-950 shadow-card',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            'text-xs font-semibold uppercase tracking-[0.12em]',
            tone === 'dark' ? 'text-brand-200' : 'text-ink-600',
          )}
        >
          {label}
        </p>
        {icon ? (
          <span className={cn('rounded-lg p-1.5', tone === 'dark' ? 'bg-white/10' : 'bg-mist-100')}>
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[26px] font-semibold leading-none tracking-tight tabular-nums">{value}</p>
      {hint ? (
        <div className={cn('mt-2 text-xs leading-relaxed', tone === 'dark' ? 'text-white/60' : 'text-ink-600')}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-950/15 bg-white/60 px-6 py-14 text-center">
      <div className="mb-4 rounded-2xl bg-brand-50 p-3 text-brand-700" aria-hidden>
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-ink-950">{title}</h3>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-600">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-danger/20 bg-danger/5 p-5" role="alert">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
        <div className="flex-1">
          <p className="text-sm font-semibold text-ink-950">{title}</p>
          {description ? <p className="mt-0.5 text-sm text-ink-700">{description}</p> : null}
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
            >
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges & status                                                     */
/* ------------------------------------------------------------------ */

type BadgeTone = 'neutral' | 'success' | 'pending' | 'danger' | 'warn' | 'info' | 'brand';
const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-mist-100 text-ink-700',
  success: 'bg-brand-50 text-brand-800',
  pending: 'bg-amber-50 text-amber-800',
  danger: 'bg-red-50 text-red-700',
  warn: 'bg-amber-50 text-amber-800',
  info: 'bg-sky-50 text-sky-800',
  brand: 'bg-ink-950 text-white',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
  dot,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold',
        badgeTones[tone],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: TransactionStatus | ExecutionStatus | ItemStatus | KycStatus | RuleStatus | string }) {
  const map: Record<string, { label: string; tone: BadgeTone }> = {
    success: { label: 'Successful', tone: 'success' },
    successful: { label: 'Successful', tone: 'success' },
    allocated: { label: 'Allocated', tone: 'success' },
    pending: { label: 'Pending', tone: 'pending' },
    retrying: { label: 'Retrying', tone: 'pending' },
    unknown: { label: 'Awaiting confirmation', tone: 'pending' },
    failed: { label: 'Failed', tone: 'danger' },
    reversed: { label: 'Reversed', tone: 'warn' },
    skipped_insufficient_funds: { label: 'Skipped — insufficient funds', tone: 'warn' },
    partially_completed: { label: 'Partially completed', tone: 'warn' },
    approved: { label: 'Approved', tone: 'success' },
    rejected: { label: 'Rejected', tone: 'danger' },
    in_progress: { label: 'In progress', tone: 'pending' },
    pending_review: { label: 'Pending review', tone: 'pending' },
    action_required: { label: 'Action required', tone: 'warn' },
    not_started: { label: 'Not started', tone: 'neutral' },
    reverification_required: { label: 'Re-verification required', tone: 'warn' },
    active: { label: 'Active', tone: 'success' },
    paused: { label: 'Paused', tone: 'neutral' },
    draft: { label: 'Draft', tone: 'info' },
    deleted: { label: 'Deleted', tone: 'neutral' },
  };
  const entry = map[status] ?? { label: status.replaceAll('_', ' '), tone: 'neutral' as BadgeTone };
  return (
    <Badge tone={entry.tone} dot>
      {entry.label}
    </Badge>
  );
}

export function Money({ value, className }: { value: string | bigint | null | undefined; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{value === null || value === undefined ? '—' : formatMinor(value)}</span>;
}

/* ------------------------------------------------------------------ */
/* Progress, copy, dialog                                              */
/* ------------------------------------------------------------------ */

export function Progress({ value, max, label }: { value: bigint; max: bigint; label?: string }) {
  const percent = max > 0n ? Math.min(100, Number((value * 100n) / max)) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-ink-600">
        <span>{label ?? 'Progress'}</span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <div
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-950/10"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progress'}
      >
        <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          toast({ kind: 'success', title: 'Copied to clipboard' });
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          toast({ kind: 'error', title: 'Could not copy', description: 'Select and copy the value manually.' });
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-ink-950/10 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:bg-mist-100"
      aria-label={label}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-brand-600" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : label}
    </button>
  );
}


export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center" role="presentation">
      <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        tabIndex={-1}
        className="animate-pop-in relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="dialog-title" className="text-lg font-semibold text-ink-950">
          {title}
        </h2>
        {description ? <p className="mt-1 text-sm leading-relaxed text-ink-600">{description}</p> : null}
        <div className="mt-4">{children}</div>
        {footer ? <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}

export function InlineLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">
      {children} <ChevronRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-ink-950/5 py-3 last:border-0">
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd className="text-right text-sm font-medium text-ink-950">{value}</dd>
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-600">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {label}
    </span>
  );
}
