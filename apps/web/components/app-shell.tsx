'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Building2,
  ChevronRight,
  LayoutDashboard,
  ListTree,
  LogOut,
  Menu,
  ReceiptText,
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
import { Button, cn, PageSkeleton } from './ui';

const customerNav = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/wallets', label: 'Wallets', icon: Wallet },
  { href: '/beneficiaries', label: 'Beneficiaries', icon: Users },
  { href: '/rules', label: 'Split rules', icon: ListTree },
  { href: '/splits', label: 'Split history', icon: Split },
  { href: '/transactions', label: 'Transactions', icon: ReceiptText },
];

const secondaryNav = [
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/settings', label: 'Settings', icon: Settings },
];

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onClick,
}: {
  href: string;
  label: string;
  icon: any;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
        active
          ? 'bg-white/10 text-white'
          : 'text-white/65 hover:bg-white/5 hover:text-white',
      )}
    >
      <Icon className={cn('h-[18px] w-[18px]', active ? 'text-brand-300' : 'text-white/60 group-hover:text-white/70')} aria-hidden />
      {label}
      {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden /> : null}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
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
      <div className="min-h-screen bg-mist-50 p-6 lg:p-10">
        <PageSkeleton />
      </div>
    );
  }
  if (!me.data) {
    return (
      <div className="grid min-h-screen place-items-center bg-mist-50 p-6">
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

  const sidebar = (
    <div className="flex h-full flex-col bg-ink-950">
      <div className="flex items-center justify-between px-5 pb-6 pt-5">
        <Logo light />
        <button
          type="button"
          className="rounded-lg p-2 text-white/60 hover:bg-white/10 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {salaryAccount?.status === 'active' ? (
        <div className="mx-4 mb-5 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center gap-2 text-white/50">
            <Building2 className="h-3.5 w-3.5" aria-hidden />
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em]">Salary account</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-white">
            {salaryAccount.bankName ?? 'Collection account'}
          </p>
          <p className="text-xs tabular-nums text-white/60">
            {salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked}
          </p>
        </div>
      ) : (
        <Link
          href="/onboarding"
          className="mx-4 mb-5 flex items-center gap-2 rounded-xl border border-brand-400/20 bg-brand-500/10 px-3 py-2.5 text-xs font-semibold text-brand-200 hover:bg-brand-500/15"
        >
          <Sparkles className="h-4 w-4" /> Finish onboarding
          <ChevronRight className="ml-auto h-4 w-4" />
        </Link>
      )}

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4 scrollbar-thin" aria-label="Main">
        <div>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
            Money
          </p>
          <div className="space-y-0.5">
            {customerNav.map((item) => (
              <NavLink
                key={item.href}
                {...item}
                active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                onClick={() => setMobileOpen(false)}
              />
            ))}
          </div>
        </div>
        <div>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
            Account
          </p>
          <div className="space-y-0.5">
            {secondaryNav.map((item) => (
              <NavLink
                key={item.href}
                {...item}
                active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                onClick={() => setMobileOpen(false)}
              />
            ))}
            {user.role === 'admin' ? (
              <NavLink
                href="/admin"
                label="Admin console"
                icon={ShieldCheck}
                active={pathname.startsWith('/admin')}
                onClick={() => setMobileOpen(false)}
              />
            ) : null}
          </div>
        </div>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-500/20 text-sm font-semibold text-brand-200">
            {user.firstName.slice(0, 1)}
            {user.lastName.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate text-xs text-white/60">{user.email}</p>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"
            aria-label="Sign out"
            onClick={async () => {
              await api.auth.logout().catch(() => undefined);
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
    <div className="min-h-screen bg-mist-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="animate-pop-in absolute inset-y-0 left-0 w-[290px] max-w-[85vw] shadow-2xl">{sidebar}</div>
        </div>
      ) : null}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-ink-950/5 bg-mist-50/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
            <button
              type="button"
              className="rounded-lg p-2 text-ink-700 hover:bg-ink-950/5 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-xs text-ink-600 sm:flex">
              <span className="inline-flex h-2 w-2 rounded-full bg-brand-500" aria-hidden />
              Sandbox environment — no real money moves
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <Link
                href="/notifications"
                className="relative rounded-xl p-2.5 text-ink-700 hover:bg-ink-950/5"
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
              >
                <Bell className="h-5 w-5" />
                {unread > 0 ? (
                  <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                ) : null}
              </Link>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((value) => !value)}
                  className="flex items-center gap-2 rounded-xl p-1.5 pr-2 hover:bg-ink-950/5"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-ink-950 text-xs font-semibold text-white">
                    {user.firstName.slice(0, 1)}
                    {user.lastName.slice(0, 1)}
                  </span>
                  <span className="hidden text-sm font-medium text-ink-800 sm:block">{user.firstName}</span>
                </button>
                {accountOpen ? (
                  <div
                    className="animate-pop-in absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-ink-950/10 bg-white shadow-xl"
                    role="menu"
                  >
                    <div className="border-b border-ink-950/5 px-4 py-3">
                      <p className="text-sm font-semibold text-ink-950">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="truncate text-xs text-ink-600">{user.email}</p>
                    </div>
                    <Link href="/settings" className="block px-4 py-2.5 text-sm text-ink-700 hover:bg-mist-50" role="menuitem">
                      Profile & settings
                    </Link>
                    <button
                      type="button"
                      className="block w-full px-4 py-2.5 text-left text-sm text-danger hover:bg-red-50"
                      role="menuitem"
                      onClick={async () => {
                        await api.auth.logout().catch(() => undefined);
                        router.replace('/login');
                      }}
                    >
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          {!user.emailVerified ? (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 sm:px-6 lg:px-10">
              Verify your email to continue onboarding.{' '}
              <Link href="/verify-email" className="underline">
                Resend verification
              </Link>
            </div>
          ) : null}
        </header>
        <main id="main" className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
