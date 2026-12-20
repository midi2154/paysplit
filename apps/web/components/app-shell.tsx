'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  Split,
  Users,
  Wallet,
} from 'lucide-react';
import { useMe, useNotifications } from '@/lib/hooks';
import { api } from '@/lib/api';
import { Logo } from './brand';
import { MobileBottomNav, showMobileTabBar } from './mobile';
import { Button, PageSkeleton, cn } from './ui';

const primaryNav = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/transactions', label: 'Transactions' },
  { href: '/wallets', label: 'Destination' },
  { href: '/rules', label: 'Split Rules' },
];

const secondaryNav = [
  { href: '/wallets', label: 'Wallets', icon: Wallet },
  { href: '/beneficiaries', label: 'Beneficiaries', icon: Users },
  { href: '/splits', label: 'Split history', icon: Split },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/settings', label: 'Settings', icon: Settings },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Dashboard dark hero backgrounds from the Web App (1440px) and App Design
 * (390px) frames: black → #111111 horizon, a deep teal wash rising from the
 * bottom, and a soft blue glow behind the notification carousel. Injected once
 * here so only the customer app shell carries it (no shared CSS edits).
 */
const HERO_CSS = `
.ps-hero-web {
  background-color: #0b0b0b;
  background-image:
    radial-gradient(52% 90% at 50% 118%, rgba(51, 167, 245, 0.34) 0%, rgba(51, 167, 245, 0.14) 42%, rgba(51, 167, 245, 0) 76%),
    radial-gradient(34% 70% at 100% 10%, rgba(51, 167, 245, 0.10) 0%, rgba(51, 167, 245, 0) 70%),
    linear-gradient(90deg, #000000 0%, #050505 30%, #0c0c0c 68%, #111111 100%);
}
.ps-hero-web::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
  background-size: 44px 44px;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 40%, #000 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 40%, #000 100%);
}
.ps-hero-mobile {
  background-color: #0a1620;
  background-image:
    radial-gradient(60% 48% at 8% 100%, rgba(51, 167, 245, 0.30) 0%, rgba(51, 167, 245, 0.10) 48%, rgba(51, 167, 245, 0) 78%),
    radial-gradient(52% 44% at 76% 80%, rgba(12, 40, 62, 0.92) 0%, rgba(12, 40, 62, 0) 74%),
    linear-gradient(180deg, #010203 0%, #050809 22%, #071720 55%, #0a2231 100%);
}
.ps-hero-mobile::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
  background-size: 34px 34px;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 55%, #000 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 55%, #000 100%);
}
.ps-hero-card {
  background:
    radial-gradient(90% 120% at 12% 0%, rgba(51, 167, 245, 0.20) 0%, rgba(51, 167, 245, 0.05) 46%, rgba(51, 167, 245, 0) 75%),
    linear-gradient(140deg, rgba(9, 29, 42, 0.92) 0%, rgba(6, 20, 30, 0.90) 48%, rgba(2, 6, 9, 0.94) 100%);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.ps-hero-card-stack {
  background: linear-gradient(180deg, rgba(14, 42, 62, 0.55) 0%, rgba(8, 24, 36, 0.35) 100%);
  border: 1px solid rgba(255, 255, 255, 0.05);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.25);
}
.ps-glass-toggle {
  background: rgba(255, 255, 255, 0.07);
}
`;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const notifications = useNotifications(true);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (me.isError && (me.error as any)?.status === 401) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [me.isError, me.error, pathname, router]);

  useEffect(() => {
    setAccountOpen(false);
  }, [pathname]);

  if (me.isLoading) {
    return (
      <div className="min-h-screen bg-surface p-6 lg:p-10">
        <PageSkeleton />
      </div>
    );
  }
  if (!me.data) {
    return (
      <div className="grid min-h-screen place-items-center bg-surface p-6">
        <div className="card max-w-md p-8 text-center">
          <p className="text-sm text-ink-600">Your session has expired.</p>
          <Button className="mt-4" onClick={() => router.replace('/login')}>
            Sign in again
          </Button>
        </div>
      </div>
    );
  }
  const user = me.data.user;
  const unread = notifications.data?.items.length ?? 0;
  const withTabBar = showMobileTabBar(pathname);

  const signOut = async () => {
    await api.auth.logout().catch(() => undefined);
    queryClient.clear();
    router.replace('/login');
  };

  return (
    <div className="min-h-screen bg-surface">
      <style dangerouslySetInnerHTML={{ __html: HERO_CSS }} />
      {/* Desktop top navigation (Web App design). Phones use the floating tab bar. */}
      <header className="sticky top-0 z-40 hidden border-b border-line bg-white print:hidden lg:block">
        <div className="mx-auto flex h-[63px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          <div className="flex min-w-0 items-center lg:w-[216px]">
            <Logo />
          </div>

          <nav className="hidden h-[63px] items-stretch lg:flex" aria-label="Primary">
            {primaryNav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex items-center px-3 text-sm transition',
                    active
                      ? 'font-semibold text-ink-950'
                      : 'text-ink-900 hover:text-brand-700',
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      'absolute inset-x-3 bottom-0 h-[3px] rounded-t-full',
                      active ? 'bg-brand-500' : 'bg-transparent',
                    )}
                    aria-hidden
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-3 lg:w-[216px]">
            <Link
              href="/transactions"
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line text-ink-900 hover:bg-ink-50 sm:flex"
              aria-label="Search transactions"
            >
              <Search className="h-5 w-5" />
            </Link>
            <Link
              href="/notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line text-ink-900 hover:bg-ink-50"
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
            >
              <Bell className="h-5 w-5" />
              {unread > 0 ? (
                <span
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white"
                  aria-hidden
                />
              ) : null}
            </Link>
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((value) => !value)}
                className="flex h-10 items-center gap-2 rounded-xl border border-line py-0 pl-3 pr-3 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
              >
                <span className="grid h-[23px] w-[23px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-300 to-[#F7C5BF] text-[10px] font-semibold text-ink-950">
                  {user.firstName.slice(0, 1)}
                  {user.lastName.slice(0, 1)}
                </span>
                <span className="hidden max-w-[88px] truncate text-sm text-ink-950 sm:block">
                  {user.firstName}
                </span>
              </button>
              {accountOpen ? (
                <div
                  className="animate-pop-in absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white shadow-lg"
                  role="menu"
                >
                  <div className="border-b border-line px-4 py-3">
                    <p className="text-sm font-semibold text-ink-950">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="truncate text-xs text-ink-600">{user.email}</p>
                  </div>
                  {secondaryNav.map((item) => (
                    <Link
                      key={`menu-${item.href}`}
                      href={item.href}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-700 hover:bg-ink-50"
                      role="menuitem"
                    >
                      <item.icon className="h-4 w-4 text-ink-500" aria-hidden />
                      {item.label}
                    </Link>
                  ))}
                  {user.role === 'admin' ? (
                    <Link
                      href="/admin"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-700 hover:bg-ink-50"
                      role="menuitem"
                    >
                      <ShieldCheck className="h-4 w-4 text-ink-500" aria-hidden />
                      Admin console
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    className="flex w-full items-center gap-2.5 border-t border-line px-4 py-2.5 text-left text-sm text-danger hover:bg-red-50"
                    role="menuitem"
                    onClick={signOut}
                  >
                    <LogOut className="h-4 w-4" aria-hidden />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        {!user.emailVerified ? (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 sm:px-6 lg:px-9">
            Verify your email to continue onboarding.{' '}
            <Link href="/verify-email" className="underline">
              Resend verification
            </Link>
          </div>
        ) : null}
      </header>

      {!user.emailVerified ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 lg:hidden">
          Verify your email to continue onboarding.{' '}
          <Link href="/verify-email" className="underline">
            Resend verification
          </Link>
        </div>
      ) : null}

      <main
        id="main"
        className={cn(
          'mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-9 lg:py-6 print:max-w-none print:p-0',
          withTabBar && 'pb-28 lg:pb-6',
        )}
      >
        {children}
      </main>

      <MobileBottomNav />
    </div>
  );
}
