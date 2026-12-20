'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, CircleDot, CreditCard, Home, Split } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ */
/* Mobile (App Design, 390px frames) shared chrome                     */
/* ------------------------------------------------------------------ */

/**
 * iOS-style page header from the App Design frames: a centred title with an
 * optional circular back button. Hidden at `lg` where the desktop shell takes
 * over. Negative margins cancel the AppShell main padding so the bar is
 * full-bleed on phones.
 */
export function MobileHeader({
  title,
  backHref,
  right,
  className,
}: {
  title: string;
  backHref?: string;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'relative -mx-4 -mt-6 mb-4 flex h-14 items-center gap-2 bg-white px-4 lg:hidden',
        className,
      )}
    >
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Back"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white text-ink-900 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
        </Link>
      ) : (
        <span className="h-10 w-10 shrink-0" aria-hidden />
      )}
      <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-medium text-ink-950">
        {title}
      </h1>
      <span className="flex h-10 w-10 shrink-0 items-center justify-end">{right}</span>
    </header>
  );
}

/** Secondary-screen mobile header with a back link and left-aligned title. */
export function MobileBackHeader({
  title,
  backHref,
  right,
  className,
}: {
  title: string;
  backHref: string;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'relative -mx-4 -mt-6 mb-4 flex h-14 items-center gap-3 bg-white px-4 lg:hidden',
        className,
      )}
    >
      <Link
        href={backHref}
        aria-label="Back"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white text-ink-900 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-[17px] font-medium text-ink-950">{title}</h1>
      {right ? <span className="flex shrink-0 items-center">{right}</span> : null}
    </header>
  );
}

/** Blue pill primary action used across the mobile frames. */
export function MobilePrimaryLink({
  href,
  children,
  icon,
  className,
}: {
  href?: string;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  const classes = cn(
    'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[15px] font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2',
    className,
  );
  if (href) {
    return (
      <Link href={href} className={classes}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <span className={classes}>
      {icon}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Bottom tab bar                                                      */
/* ------------------------------------------------------------------ */

const tabs = [
  { href: '/dashboard', label: 'Home', icon: Home, match: ['/dashboard'] },
  { href: '/transactions', label: 'History', icon: CircleDot, match: ['/transactions'] },
  {
    href: '/wallets',
    label: 'Destination',
    icon: CreditCard,
    match: ['/wallets', '/beneficiaries'],
  },
  { href: '/rules', label: 'Split Rules', icon: Split, match: ['/rules'] },
] as const;

const tabRoots = ['/dashboard', '/transactions', '/wallets', '/beneficiaries', '/rules'];

/** Only the four primary tab roots show the floating bar (detail screens don't). */
export function showMobileTabBar(pathname: string): boolean {
  return tabRoots.includes(pathname);
}

/**
 * Floating glass pill navigation from the App Design frames: Home, History,
 * Destination, Split Rules. Fixed above the safe-area inset on phones only.
 */
export function MobileBottomNav() {
  const pathname = usePathname();
  if (!showMobileTabBar(pathname)) return null;

  return (
    <nav
      aria-label="Mobile primary"
      className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-32px)] max-w-[358px] -translate-x-1/2 rounded-[40px] border border-white/70 bg-white/80 p-2 shadow-[0_12px_40px_rgba(0,0,0,0.18)] backdrop-blur-xl lg:hidden"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="flex items-center justify-between gap-1">
        {tabs.map((tab) => {
          const active = tab.match.some(
            (root) => pathname === root || pathname.startsWith(`${root}/`),
          );
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[40px] text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                active
                  ? 'bg-white text-brand-500 shadow-[0_4px_14px_rgba(0,0,0,0.10)]'
                  : 'text-ink-500 hover:text-ink-800',
              )}
            >
              <Icon
                className={cn('h-[22px] w-[22px]', active && 'fill-brand-500/15')}
                strokeWidth={active ? 2.2 : 1.8}
                aria-hidden
              />
              <span className="max-w-full truncate px-1">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
