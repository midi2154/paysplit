'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BookOpenCheck,
  ChevronRight,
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
import { Button, Card, cn, PageSkeleton } from './ui';

const nav = [
  { href: '/admin', label: 'Overview', short: 'Overview', icon: Gauge, exact: true },
  { href: '/admin/users', label: 'Manage users', short: 'Users', icon: Users },
  { href: '/admin/payins', label: 'Salary pay-ins', short: 'Pay-ins', icon: WalletCards },
  { href: '/admin/salary', label: 'Salary transactions', short: 'Salary', icon: ReceiptText },
  { href: '/admin/reconciliation', label: 'Reconciliation', short: 'Reconciliation', icon: Scale },
  { href: '/admin/audit', label: 'Audit log', short: 'Audit', icon: BookOpenCheck },
  { href: '/admin/settings', label: 'Admin settings', short: 'Settings', icon: Settings },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (me.isError) router.replace('/admin/login');
    if (me.data && me.data.user.role !== 'admin') router.replace('/dashboard');
  }, [me.isError, me.data, router]);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (me.isLoading) {
    return (
      <div className="min-h-screen bg-surface p-6 lg:p-10">
        <PageSkeleton />
      </div>
    );
  }
  if (!me.data || me.data.user.role !== 'admin') {
    return (
      <div className="grid min-h-screen place-items-center bg-surface p-6">
        <Card className="p-8 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-brand-500" aria-hidden />
          <p className="mt-3 text-sm text-ink-600">Admin access is required.</p>
          <Button className="mt-4" onClick={() => router.replace('/admin/login')}>
            Admin sign in
          </Button>
        </Card>
      </div>
    );
  }
  const user = me.data.user;
  const initials = `${user.firstName.slice(0, 1)}${user.lastName.slice(0, 1)}`.toUpperCase();

  const signOut = async () => {
    await api.auth.logout().catch(() => undefined);
    queryClient.clear();
    router.replace('/admin/login');
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-9">
          <div className="flex shrink-0 items-center gap-3">
            <Logo />
            <span className="hidden rounded-full border border-line bg-mist-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-600 sm:inline-flex">
              Admin
            </span>
          </div>

          <nav className="hidden flex-1 items-center justify-center lg:flex" aria-label="Admin">
            {nav.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-[68px] items-center px-3 text-sm font-medium transition',
                    active ? 'text-ink-950' : 'text-ink-600 hover:text-ink-950',
                  )}
                >
                  {item.short}
                  {active ? (
                    <span
                      className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-brand-500"
                      aria-hidden
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2.5 lg:ml-0">
            <span className="hidden items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink-600 2xl:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-500" aria-hidden /> Audited
            </span>
            <Link
              href="/dashboard"
              className="hidden items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-600 hover:bg-ink-50 hover:text-ink-950 xl:inline-flex"
            >
              Customer app <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            <Link
              href="/dashboard"
              aria-label="Open customer app"
              className="hidden rounded-lg p-2 text-ink-600 hover:bg-ink-50 hover:text-ink-950 lg:inline-flex xl:hidden"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
            <div className="hidden items-center gap-2.5 rounded-full border border-line py-1 pl-1 pr-3 sm:flex">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                {initials}
              </span>
              <span className="hidden leading-tight xl:block">
                <span className="block text-xs font-semibold text-ink-950">
                  {user.firstName} {user.lastName}
                </span>
                <span className="block text-[11px] text-ink-600">Administrator</span>
              </span>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="hidden rounded-lg p-2 text-ink-600 hover:bg-ink-50 hover:text-ink-950 lg:inline-flex"
              aria-label="Sign out of admin"
            >
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              className="rounded-lg p-2 text-ink-700 hover:bg-ink-50 lg:hidden"
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? 'Close admin menu' : 'Open admin menu'}
              aria-expanded={open}
              aria-controls="admin-mobile-nav"
            >
              {open ? (
                <X className="h-5 w-5" aria-hidden />
              ) : (
                <Menu className="h-5 w-5" aria-hidden />
              )}
            </button>
          </div>
        </div>

        {open ? (
          <div id="admin-mobile-nav" className="border-t border-line bg-white lg:hidden">
            <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
              <nav className="grid gap-1" aria-label="Admin mobile">
                {nav.map((item) => {
                  const active = item.exact
                    ? pathname === item.href
                    : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                        active ? 'bg-brand-50 text-brand-700' : 'text-ink-700 hover:bg-ink-50',
                      )}
                    >
                      <item.icon className="h-[18px] w-[18px]" aria-hidden />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-3 border-t border-line pt-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-950">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="truncate text-xs text-ink-600">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden /> Sign out
                  </button>
                </div>
                <Link
                  href="/dashboard"
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-600 hover:text-ink-950"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> Back to customer app
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </header>

      <main id="main" className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-9 lg:py-8">
        {children}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admin page building blocks                                          */
/* ------------------------------------------------------------------ */

export function AdminBreadcrumb({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-ink-600">
        <li>
          <Link href="/admin" className="hover:text-ink-950">
            Dashboard
          </Link>
        </li>
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-ink-400" aria-hidden />
            {item.href ? (
              <Link href={item.href} className="hover:text-ink-950">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-ink-950">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function AdminPageHeader({
  title,
  description,
  breadcrumb,
  actions,
}: {
  title: string;
  description?: string;
  breadcrumb?: Array<{ label: string; href?: string }>;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {breadcrumb ? <AdminBreadcrumb items={breadcrumb} /> : null}
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] font-semibold tracking-tight text-ink-950 sm:text-[30px]">
            {title}
          </h1>
          {description ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-600">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function AdminMetric({
  label,
  value,
  hint,
  icon,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-ink-600">{label}</p>
        {icon ? (
          <span
            className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600"
            aria-hidden
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight text-ink-950 tabular-nums sm:text-[30px]">
        {value}
      </p>
      {hint ? <div className="mt-2 text-xs leading-relaxed text-ink-600">{hint}</div> : null}
    </Card>
  );
}

export function AdminPanel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink-950">{title}</h2>
            {description ? <p className="mt-0.5 text-sm text-ink-600">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className={cn('px-5 py-4', bodyClassName)}>{children}</div>
    </Card>
  );
}

export function AdminTable({
  children,
  minWidth = 820,
  className,
}: {
  children: ReactNode;
  minWidth?: number;
  className?: string;
}) {
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className={cn('w-full text-left text-sm', className)} style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}
