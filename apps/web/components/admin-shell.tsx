'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpenCheck,
  ClipboardList,
  Gauge,
  LogOut,
  Menu,
  ReceiptText,
  Scale,
  Settings,
  ShieldCheck,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { useMe } from '@/lib/hooks';
import { api } from '@/lib/api';
import { Logo } from './brand';
import { Button, cn, PageSkeleton } from './ui';

const nav = [
  { href: '/admin', label: 'Overview', icon: Gauge, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/payins', label: 'Salary pay-ins', icon: WalletCards },
  { href: '/admin/salary', label: 'Salary transactions', icon: ReceiptText },
  { href: '/admin/reconciliation', label: 'Reconciliation', icon: Scale },
  { href: '/admin/audit', label: 'Audit log', icon: BookOpenCheck },
  { href: '/admin/settings', label: 'Admin settings', icon: Settings },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const me = useMe();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (me.isError) router.replace('/admin/login');
    if (me.data && me.data.user.role !== 'admin') router.replace('/dashboard');
  }, [me.isError, me.data, router]);
  useEffect(() => setOpen(false), [pathname]);

  if (me.isLoading) {
    return (
      <div className="min-h-screen bg-mist-50 p-6 lg:p-10">
        <PageSkeleton />
      </div>
    );
  }
  if (!me.data || me.data.user.role !== 'admin') {
    return (
      <div className="grid min-h-screen place-items-center bg-mist-50 p-6">
        <div className="card p-8 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-brand-600" />
          <p className="mt-3 text-sm text-ink-600">Admin access is required.</p>
          <Button className="mt-4" onClick={() => router.replace('/admin/login')}>
            Admin sign in
          </Button>
        </div>
      </div>
    );
  }
  const user = me.data.user;

  const sidebar = (
    <div className="flex h-full flex-col bg-ink-950">
      <div className="flex items-center justify-between px-5 pb-6 pt-5">
        <div>
          <Logo light />
          <p className="mt-1 pl-[46px] text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-300">
            Admin console
          </p>
        </div>
        <button
          type="button"
          className="rounded-lg p-2 text-white/60 hover:bg-white/10 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mx-4 mb-5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
        <p className="flex items-center gap-2 text-xs font-semibold text-brand-200">
          <ShieldCheck className="h-4 w-4" /> Restricted access
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-white/45">
          All administrative actions are audit-logged.
        </p>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4 scrollbar-thin" aria-label="Admin">
        {nav.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                active ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white',
              )}
            >
              <item.icon className={cn('h-[18px] w-[18px]', active ? 'text-brand-300' : 'text-white/45')} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-white/55 hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to customer app
        </Link>
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-500/20 text-sm font-semibold text-brand-200">
            {user.firstName.slice(0, 1)}
            {user.lastName.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate text-xs text-white/45">{user.email}</p>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"
            aria-label="Sign out"
            onClick={async () => {
              await api.auth.logout().catch(() => undefined);
              router.replace('/admin/login');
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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] lg:block">{sidebar}</aside>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[290px] max-w-[85vw] shadow-2xl">{sidebar}</div>
        </div>
      ) : null}
      <div className="lg:pl-[268px]">
        <header className="sticky top-0 z-30 border-b border-ink-950/5 bg-mist-50/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
            <button
              type="button"
              className="rounded-lg p-2 text-ink-700 hover:bg-ink-950/5 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="inline-flex items-center gap-2 rounded-full border border-ink-950/10 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600" /> Administrator
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-600">
              <ClipboardList className="h-3.5 w-3.5" /> Every action is audited
            </span>
          </div>
        </header>
        <main id="main" className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
