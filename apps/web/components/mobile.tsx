'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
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
        'relative -mx-4 -mt-6 mb-4 flex h-[88px] items-center gap-4 bg-white px-4 lg:hidden',
        className,
      )}
    >
      <Link
        href={backHref}
        aria-label="Back"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#d6edfd] bg-white text-ink-950 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-[20px] font-semibold leading-7 tracking-tight text-ink-950">
        {title}
      </h1>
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
  { href: '/dashboard', label: 'Home', match: ['/dashboard'] },
  { href: '/transactions', label: 'History', match: ['/transactions'] },
  {
    href: '/wallets',
    label: 'Destination',
    match: ['/wallets', '/beneficiaries'],
  },
  { href: '/rules', label: 'Split Rules', match: ['/rules'] },
] as const;

function TabIcon({ kind, active }: { kind: (typeof tabs)[number]['label']; active: boolean }) {
  if (kind === 'Home') {
    // Filled house with a door notch, as drawn in the App Design tab bar.
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M10.8 3.3a1.8 1.8 0 0 1 2.4 0l7 6.1c.5.44.8 1.08.8 1.75V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-4.3a1.3 1.3 0 0 0-2.6 0v4.3H4.5A1.5 1.5 0 0 1 3 19v-7.85c0-.67.3-1.31.8-1.75l7-6.1Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (kind === 'History') {
    // Ring with a filled centre dot.
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="6.5" fill="currentColor" />
        <circle
          cx="12"
          cy="12"
          r="9.2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="42 16"
          transform="rotate(-45 12 12)"
        />
      </svg>
    );
  }
  if (kind === 'Destination') {
    // Bank card: rounded rectangle with a stripe and two dots.
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" fill="currentColor" />
        <rect x="2.5" y="8" width="19" height="2" fill="#F7F7F7" />
        <circle cx="7" cy="15" r="1.2" fill="#F7F7F7" />
        <circle cx="11" cy="15" r="1.2" fill="#F7F7F7" />
      </svg>
    );
  }
  // Split Rules: a "Y" split with two dots.
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 13v3.5M12 13l-4.5-4.5M12 13l4.5-4.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="7.5" cy="7" r="2.2" fill="currentColor" />
      <circle cx="16.5" cy="7" r="2.2" fill="currentColor" />
      <circle cx="12" cy="17.5" r="2.2" fill="currentColor" />
      <circle cx="12" cy="12.5" r="2.2" fill={active ? '#ffffff' : '#f7f7f7'} />
    </svg>
  );
}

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
      className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-32px)] max-w-[358px] -translate-x-1/2 rounded-[40px] border border-white/80 bg-white/80 p-2 shadow-[0_8px_32px_rgba(0,0,0,0.10)] backdrop-blur-xl lg:hidden"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="flex items-center justify-between gap-0.5">
        {tabs.map((tab) => {
          const active = tab.match.some(
            (root) => pathname === root || pathname.startsWith(`${root}/`),
          );
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-[40px] text-[11px] leading-[13px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                active
                  ? 'bg-white font-medium text-brand-500 shadow-[0_0_1px_rgba(0,0,0,0.25)]'
                  : 'font-medium text-ink-500 hover:text-ink-800',
              )}
            >
              <span className={active ? 'text-brand-500' : 'text-[#555653]'}>
                <TabIcon kind={tab.label} active={active} />
              </span>
              <span className="max-w-full truncate px-1">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
