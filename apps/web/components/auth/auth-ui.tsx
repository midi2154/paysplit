import Link from 'next/link';
import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, Check, Eye, EyeOff, Loader2, Star } from 'lucide-react';
import { Input } from '@/components/ui';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ */
/* Auth surface primitives (Web App auth modals + App Design frames)   */
/* ------------------------------------------------------------------ */

/**
 * Input styling shared by every auth field.
 * - Phone (App Design): 50px tall, 12px radius, #EDEDED border, 16px text.
 * - Desktop (Web App modal): 60px tall, 12px radius, #D0D5DD border, 16px text.
 * Utilities win over `.field-input` because Tailwind's utilities layer is
 * emitted after components.
 */
export const authInputClass =
  '!h-[50px] w-full rounded-xl border border-[#EDEDED] bg-white px-3.5 text-base text-ink-950 placeholder:text-[#667085] focus:border-brand-700 focus:ring-2 focus:ring-brand-700/20 aria-[invalid=true]:border-danger lg:!h-[60px] lg:border-[#D0D5DD] lg:shadow-[0_1px_2px_rgba(16,24,40,0.05)]';

/**
 * Primary action. Uses brand-700 (not the Figma brand-500) so white text
 * clears WCAG 2.2 AA contrast (6.3:1 vs 2.6:1) — consistent with the
 * shared Button primary used across the app.
 */
export const authPrimaryButtonClass =
  'inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-base font-medium leading-6 text-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:h-[60px]';

export const authSecondaryButtonClass =
  'inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-[#D0D5DD] bg-white px-4 text-base font-medium text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:h-[60px]';

export const authLinkClass =
  'rounded-sm text-sm font-medium leading-5 text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

/**
 * Mobile top row (App Design): 44px circular back button on the left and an
 * optional right-aligned prompt. Vertically centred against the 44px button.
 * Desktop modals use the centred mark + close X in the layout instead.
 */
export function AuthMobileHeader({
  backHref,
  right,
}: {
  backHref?: string;
  right?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex h-11 items-center gap-3 lg:hidden',
        backHref ? 'justify-between' : 'items-start justify-end',
      )}
    >
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Back"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#D6EDFD] bg-white text-[#090F0B] shadow-[0_4px_18px_rgba(15,50,74,0.10)] transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
        </Link>
      ) : null}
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
        className="mb-2 block text-sm font-medium leading-5 text-[#344054] lg:mb-1.5"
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
        className={cn(authInputClass, '!pr-12', className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-[#464646] transition hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:right-2"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
      >
        {visible ? (
          <EyeOff className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        ) : (
          <Eye className="h-5 w-5" strokeWidth={1.5} aria-hidden />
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

/** Mobile/desktop page title + supporting line used at the top of auth screens. */
export function AuthHeading({
  title,
  subtitle,
  className,
  large,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  className?: string;
  /** Mobile "Create Account" title is 24px semibold; other screens use 20px. */
  large?: boolean;
}) {
  return (
    <div className={cn('mt-3 text-center lg:mb-5 lg:mt-4', className)}>
      <h1
        className={cn(
          'font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-7 lg:tracking-normal',
          large ? 'text-[24px]' : 'text-[20px]',
        )}
      >
        {title}
      </h1>
      {subtitle ? (
        <p className="mx-auto mt-1 max-w-[340px] text-[14px] leading-5 text-[#475467] lg:max-w-none">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

/** Gradient check badge with soft rays (Account Creation Success frames). */
export function AuthSuccessHero({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative mx-auto flex h-[200px] w-full items-center justify-center overflow-hidden lg:h-[230px]',
        className,
      )}
      aria-hidden
    >
      <div
        className="absolute -inset-x-16 -top-28 bottom-0"
        style={{
          background:
            'repeating-conic-gradient(from 0deg at 50% 48%, rgba(226,226,226,0.55) 0deg 10deg, rgba(255,255,255,0) 10deg 24deg)',
          WebkitMaskImage:
            'radial-gradient(ellipse 58% 62% at 50% 48%, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 70%)',
          maskImage:
            'radial-gradient(ellipse 58% 62% at 50% 48%, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 70%)',
        }}
      />
      <div className="relative grid h-[118px] w-[118px] place-items-center rounded-full border-[5px] border-white bg-gradient-to-b from-[#0f2a3a] via-[#1c5c86] to-[#33a7f5] shadow-[0_10px_30px_rgba(51,167,245,0.35)] ring-1 ring-white/80 lg:h-[140px] lg:w-[140px]">
        <Check className="h-12 w-12 text-white lg:h-14 lg:w-14" strokeWidth={3.4} aria-hidden />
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
        'rounded-[20px] border bg-white p-3 text-left lg:px-4 lg:py-3',
        active ? 'border-[#C2E5FC]' : 'border-[#E4E4E4]',
      )}
    >
      <span
        className={cn(
          'inline-flex h-[30px] items-center gap-2.5 rounded-full px-3 text-[12px] font-normal leading-none lg:h-8 lg:tracking-[0.3px]',
          active ? 'bg-brand-700 text-white' : 'bg-[#F0F1F5] text-[#9A9BA0]',
        )}
      >
        <Star
          className={cn(
            'h-3.5 w-3.5',
            active ? 'fill-white text-white' : 'fill-[#9A9BA0] text-[#9A9BA0]',
          )}
          aria-hidden
        />
        {step}
      </span>
      <p className="mt-2.5 text-base font-semibold leading-5 tracking-[0.3px] text-[#121212] lg:mt-2 lg:text-[18px]">
        {title}
      </p>
      <p className="mt-1.5 text-sm leading-6 text-[#4F4E55] lg:mt-1 lg:leading-5">{description}</p>
    </div>
  );
}
