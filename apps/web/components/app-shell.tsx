'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Split,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useMe, useNotifications } from '@/lib/hooks';
import { api } from '@/lib/api';
import { Logo } from './brand';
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

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const notifications = useNotifications(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (me.isError && (me.error as any)?.status === 401) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [me.isError, me.error, pathname, router]);

  useEffect(() => {
    setMobileOpen(false);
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
  const salaryAccount = me.data.salaryAccount;

  const mobileMenu = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <Logo />
        <button
          type="button"
          className="rounded-lg p-2 text-ink-600 hover:bg-ink-50"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {salaryAccount?.status === 'active' ? (
        <div className="mx-4 mt-4 rounded-xl border border-line bg-ink-50 p-3">
          <div className="flex items-center gap-2 text-ink-600">
            <Building2 className="h-3.5 w-3.5" aria-hidden />
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em]">
              Salary account
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-ink-950">
            {salaryAccount.bankName ?? 'Collection account'}
          </p>
          <p className="text-xs tabular-nums text-ink-600">
            {salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked}
          </p>
        </div>
      ) : (
        <Link
          href="/onboarding"
          className="mx-4 mt-4 flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2.5 text-xs font-semibold text-brand-700"
        >
          <Sparkles className="h-4 w-4" /> Finish onboarding
          <ChevronRight className="ml-auto h-4 w-4" />
        </Link>
      )}

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5 scrollbar-thin" aria-label="Main">
        <div className="space-y-0.5">
          {primaryNav.map((item) => (
            <Link
              key={`m-${item.href}`}
              href={item.href}
              className={cn(
                'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition',
                isActive(pathname, item.href)
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-ink-700 hover:bg-ink-50',
              )}
            >
              {item.label}
              {isActive(pathname, item.href) ? (
                <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden />
              ) : null}
            </Link>
          ))}
        </div>
        <div>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-500">
            Account
          </p>
          <div className="space-y-0.5">
            {secondaryNav.map((item) => (
              <Link
                key={`m-${item.href}`}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  isActive(pathname, item.href)
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-ink-700 hover:bg-ink-50',
                )}
              >
                <item.icon className="h-[18px] w-[18px]" aria-hidden />
                {item.label}
              </Link>
            ))}
            {user.role === 'admin' ? (
              <Link
                href="/admin"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50"
              >
                <ShieldCheck className="h-[18px] w-[18px]" aria-hidden />
                Admin console
              </Link>
            ) : null}
          </div>
        </div>
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
            {user.firstName.slice(0, 1)}
            {user.lastName.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink-950">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate text-xs text-ink-600">{user.email}</p>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-ink-500 hover:bg-ink-50 hover:text-ink-950"
            aria-label="Sign out"
            onClick={async () => {
              await api.auth.logout().catch(() => undefined);
              queryClient.clear();
              router.replace('/login');
            }}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-40 border-b border-line bg-white print:hidden">
        <div className="mx-auto flex h-[63px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          <div className="flex min-w-0 items-center gap-2 lg:w-[216px]">
            <button
              type="button"
              className="rounded-lg p-2 text-ink-700 hover:bg-ink-50 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Logo />
          </div>

          <nav className="hidden h-[63px] items-end lg:flex" aria-label="Primary">
            {primaryNav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-full items-center border-b-4 px-3 pt-1 text-sm transition',
                    active
                      ? 'border-brand-500 font-semibold text-ink-950'
                      : 'border-transparent text-ink-950 hover:text-brand-600',
                  )}
                >
                  {item.label}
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
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              ) : null}
            </Link>
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((value) => !value)}
                className="flex h-10 items-center gap-2 rounded-xl border border-line px-3 hover:bg-ink-50"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
              >
                <span className="grid h-[23px] w-[23px] place-items-center rounded-full bg-brand-50 text-[10px] font-semibold text-brand-700">
                  {user.firstName.slice(0, 1)}
                  {user.lastName.slice(0, 1)}
                </span>
                <span className="hidden text-sm text-ink-950 sm:block">{user.firstName}</span>
                <ChevronDown className="hidden h-4 w-4 text-ink-600 sm:block" aria-hidden />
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
                    onClick={async () => {
                      await api.auth.logout().catch(() => undefined);
                      queryClient.clear();
                      router.replace('/login');
                    }}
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

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div
            className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="animate-pop-in absolute inset-y-0 left-0 w-[300px] max-w-[85vw] shadow-2xl">
            {mobileMenu}
          </div>
        </div>
      ) : null}

      <main
        id="main"
        className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-9 lg:py-8 print:max-w-none print:p-0"
      >
        {children}
      </main>
    </div>
  );
}
