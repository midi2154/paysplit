'use client';

import Link from 'next/link';
import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/components/ui';

/* ------------------------------------------------------------------ */
/* Shared mobile form / layout primitives (App Design, 390px frames)   */
/* ------------------------------------------------------------------ */

export const COUNTRIES = [
  { code: 'NG', name: 'Nigeria', dial: '+234' },
  { code: 'GH', name: 'Ghana', dial: '+233' },
  { code: 'KE', name: 'Kenya', dial: '+254' },
  { code: 'ZA', name: 'South Africa', dial: '+27' },
  { code: 'GB', name: 'United Kingdom', dial: '+44' },
  { code: 'US', name: 'United States', dial: '+1' },
  { code: 'CA', name: 'Canada', dial: '+1' },
] as const;

export function dialFor(country: string): string {
  return COUNTRIES.find((item) => item.code === country)?.dial ?? '+234';
}

export const PAY_DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export function ordinal(day: number): string {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function MobileField({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[14px] font-medium text-[#344054]">
        {label}
        {optional ? <span className="ml-1 text-xs font-normal text-ink-600">(optional)</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs leading-relaxed text-ink-600">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const MobileInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function MobileInput({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'h-[50px] w-full rounded-xl border border-line bg-white px-4 text-[15px] text-ink-950 transition placeholder:text-[#9a9a9a] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-600',
          className,
        )}
        {...props}
      />
    );
  },
);

export const MobileSelect = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function MobileSelect({ className, children, ...props }, ref) {
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn(
          'h-[50px] w-full appearance-none rounded-xl border border-line bg-white pl-4 pr-10 text-[15px] text-ink-950 transition focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-600',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700"
        aria-hidden
      />
    </div>
  );
});

export function MobileButton({
  children,
  variant = 'primary',
  loading,
  disabled,
  icon,
  className,
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        variant === 'primary' && 'bg-brand-700 text-white hover:bg-brand-800',
        variant === 'secondary' && 'border border-line bg-white text-ink-950 hover:bg-ink-50',
        variant === 'danger' && 'bg-danger/10 text-danger hover:bg-danger/15',
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function MobileToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
  disabled,
  note,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  note?: string;
}) {
  return (
    <div className="mobile-card flex items-center justify-between gap-4 px-4 py-4">
      <label
        htmlFor={id}
        className={cn('min-w-0 flex-1', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}
      >
        <span className="block text-[14px] font-medium text-[#414141]">{label}</span>
        {description ? (
          <span id={`${id}-description`} className="mt-0.5 block text-xs leading-relaxed text-ink-600">
            {description}
          </span>
        ) : null}
        {note ? (
          <span id={`${id}-note`} className="mt-1 block text-[11px] font-medium text-ink-600">
            {note}
          </span>
        ) : null}
      </label>
      <span className="relative inline-flex h-5 w-[38px] shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.checked)}
          aria-describedby={
            [description ? `${id}-description` : null, note ? `${id}-note` : null]
              .filter(Boolean)
              .join(' ') || undefined
          }
        />
        <span
          className={cn(
            'absolute inset-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-700 peer-focus-visible:ring-offset-2',
            disabled ? 'bg-ink-200' : 'bg-ink-300 peer-checked:bg-brand-500',
          )}
          aria-hidden
        />
        <span
          className={cn(
            'absolute left-[3px] h-3.5 w-3.5 rounded-full bg-white shadow-sm transition',
            checked && !disabled && 'translate-x-[18px]',
          )}
          aria-hidden
        />
      </span>
    </div>
  );
}

export function MobileRow({
  href,
  onClick,
  icon,
  label,
  description,
  right,
  tone = 'default',
  disabled,
  ariaLabel,
}: {
  href?: string;
  onClick?: () => void;
  icon: ReactNode;
  label: string;
  description?: string;
  right?: ReactNode;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const content = (
    <>
      <span
        className={cn(
          'grid h-6 w-6 shrink-0 place-items-center',
          tone === 'danger' ? 'text-danger' : 'text-brand-500',
        )}
        aria-hidden
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block text-[15px] font-medium',
            tone === 'danger' ? 'text-danger' : 'text-ink-950',
          )}
        >
          {label}
        </span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">{description}</span>
        ) : null}
      </span>
      {right !== undefined ? (
        right
      ) : disabled ? (
        <span className="text-[11px] font-medium text-ink-600">Not available</span>
      ) : (
        <ChevronRight className="h-4 w-4 shrink-0 text-ink-500" aria-hidden />
      )}
    </>
  );

  const classes = cn(
    'flex w-full items-center gap-3 px-4 py-4 text-left transition',
    disabled
      ? 'cursor-not-allowed'
      : 'hover:bg-mist-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-700',
  );

  if (disabled) {
    return (
      <div className={classes} aria-disabled="true" aria-label={ariaLabel}>
        {content}
      </div>
    );
  }
  if (href) {
    return (
      <Link href={href} className={classes} aria-label={ariaLabel}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={classes} aria-label={ariaLabel}>
      {content}
    </button>
  );
}

export function MobileSectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="px-1 text-[16px] font-medium leading-5 text-ink-950">{children}</h2>;
}

export function MobileCardGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('mobile-card divide-y divide-line/70 overflow-hidden', className)}>
      {children}
    </div>
  );
}

/** Full-bleed #F7F7F7 canvas wrapper for the content below a MobileHeader. */
export function MobileCanvas({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'bg-mobile-canvas -mx-4 -mb-6 min-h-[calc(100vh-6rem)] px-4 pb-10 pt-1',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * App Design page header: transparent over the #F7F7F7 canvas, a 44px white
 * circular back button with a pale-blue ring, and either a centred 17px
 * medium title (main tabs such as Profile) or a left-aligned 18px semibold
 * title (sub-pages such as Account Details).
 */
export function MobilePageHeader({
  title,
  backHref = '/settings',
  centered = false,
  right,
}: {
  title: string;
  backHref?: string;
  centered?: boolean;
  right?: ReactNode;
}) {
  return (
    <header className="-mx-4 -mt-6 mb-2 flex h-[72px] items-center gap-3 bg-mobile-canvas px-4 pt-2">
      <Link
        href={backHref}
        aria-label="Back"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#d6edfd] bg-white text-ink-950 shadow-[0_2px_10px_rgba(23,25,24,0.06)] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      >
        <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
      </Link>
      <h1
        className={cn(
          'min-w-0 flex-1 truncate text-[#101828]',
          centered
            ? 'text-center text-[17px] font-medium'
            : 'text-[18px] font-semibold leading-6',
        )}
      >
        {title}
      </h1>
      {right ? (
        <span className="flex shrink-0 items-center">{right}</span>
      ) : centered ? (
        <span className="h-11 w-11 shrink-0" aria-hidden />
      ) : null}
    </header>
  );
}
