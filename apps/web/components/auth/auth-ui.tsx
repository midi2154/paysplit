import Link from 'next/link';
import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, Check, Eye, EyeOff, Loader2, Star } from 'lucide-react';
import { Input } from '@/components/ui';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ */
/* Auth surface primitives (Web App auth modals + App Design frames)   */
/* ------------------------------------------------------------------ */

/**
 * Input styling shared by every auth field: 50px on phones (App Design),
 * 60px on desktop (Web App modal). Utilities win over `.field-input`
 * because Tailwind's utilities layer is emitted after components.
 */
export const authInputClass =
  'h-[50px] rounded-xl border border-[#E4E4E4] bg-white px-3.5 text-[15px] text-ink-950 shadow-[0_1px_2px_rgba(16,24,40,0.05)] placeholder:text-[#667085] focus:border-brand-700 focus:ring-2 focus:ring-brand-700/20 aria-[invalid=true]:border-danger lg:h-[60px] lg:border-[#D0D5DD] lg:text-base';

/**
 * Primary action. Uses brand-700 (not the Figma brand-500) so white text
 * clears WCAG 2.2 AA contrast (6.3:1 vs 2.6:1) — consistent with the
 * shared Button primary used across the app.
 */
export const authPrimaryButtonClass =
  'inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-base font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:h-[60px]';

export const authSecondaryButtonClass =
  'inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-[#D0D5DD] bg-white px-4 text-base font-medium text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:h-[60px]';

export const authLinkClass =
  'rounded-sm text-sm font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

/** Mobile top row: optional circular back button + optional right-hand link. */
export function AuthMobileHeader({
  backHref,
  right,
}: {
  backHref?: string;
  right?: ReactNode;
}) {
  if (!backHref) {
    return (
      <div className="mb-5 flex h-11 items-center justify-end lg:hidden">{right}</div>
    );
  }
  return (
    <div className="mb-5 flex h-11 items-center justify-between gap-3 lg:hidden">
      <Link
        href={backHref}
        aria-label="Back"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#D6EDFD] bg-white text-[#090F0B] shadow-[0_4px_18px_rgba(15,50,74,0.10)] transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </Link>
      {right ? <div className="min-w-0 text-right">{right}</div> : null}
    </div>
  );
}

/** "Don't have an account? Sign Up" mobile switch prompt. */
export function AuthSwitchPrompt({
  prompt,
  linkLabel,
  href,
}: {
  prompt: string;
  linkLabel: string;
  href: string;
}) {
  return (
    <p className="text-[14px] font-medium leading-5 text-[#0F324A]">
      {prompt}{' '}
      <Link
        href={href}
        className="rounded-sm font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        {linkLabel}
      </Link>
    </p>
  );
}

export function AuthField({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-sm font-medium leading-5 text-[#344054]"
      >
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs leading-relaxed text-[#475467]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-[13px] leading-5 text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Password input with the show/hide eye toggle from the frames. */
export const AuthPasswordInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>
>(function AuthPasswordInput({ className, ...props }, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        className={cn(authInputClass, 'pr-12', className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-[#475467] transition hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
      >
        {visible ? (
          <EyeOff className="h-[18px] w-[18px]" aria-hidden />
        ) : (
          <Eye className="h-[18px] w-[18px]" aria-hidden />
        )}
      </button>
    </div>
  );
});

export function AuthSubmitButton({
  loading,
  disabled,
  children,
  className,
}: {
  loading?: boolean;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className={cn(authPrimaryButtonClass, className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function AuthAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm leading-5 text-[#b42318]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

/** Gradient check badge with soft rays (Account Creation Success frames). */
export function AuthSuccessHero() {
  return (
    <div
      className="relative mx-auto flex h-[200px] w-full items-center justify-center overflow-hidden lg:h-[230px]"
      aria-hidden
    >
      <div
        className="absolute -inset-x-16 -top-24 bottom-0"
        style={{
          background:
            'repeating-conic-gradient(from 0deg at 50% 45%, rgba(223,223,223,0.45) 0deg 9deg, rgba(255,255,255,0) 9deg 30deg)',
          WebkitMaskImage:
            'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,1) 10%, rgba(0,0,0,0) 68%)',
          maskImage: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,1) 10%, rgba(0,0,0,0) 68%)',
        }}
      />
      <div className="relative grid h-[118px] w-[118px] place-items-center rounded-full border-[5px] border-white bg-gradient-to-b from-black to-brand-500 shadow-[0_10px_30px_rgba(51,167,245,0.3)] lg:h-[140px] lg:w-[140px]">
        <Check className="h-12 w-12 text-white lg:h-14 lg:w-14" strokeWidth={3.2} />
      </div>
    </div>
  );
}

export function AuthStepCard({
  step,
  title,
  description,
  active,
}: {
  step: string;
  title: string;
  description: string;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-[20px] border bg-white p-3 text-left lg:p-4',
        active ? 'border-[#C2E5FC]' : 'border-[#E4E4E4]',
      )}
    >
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium leading-none',
          active ? 'bg-brand-700 text-white' : 'bg-[#F0F1F5] text-[#475467]',
        )}
      >
        <Star
          className={cn('h-3 w-3', active ? 'fill-white text-white' : 'fill-[#98A2B3] text-[#98A2B3]')}
          aria-hidden
        />
        {step}
      </span>
      <p className="mt-3 text-[15px] font-semibold leading-5 text-ink-950 lg:text-base">
        {title}
      </p>
      <p className="mt-1 text-[13px] leading-5 text-[#475467] lg:text-sm">{description}</p>
    </div>
  );
}
