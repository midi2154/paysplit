'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpenCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Scale,
  Search,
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
import { AdminAvatar } from './admin/admin-ui';

const primaryNav = [
  { href: '/admin', label: 'Overview', short: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Manage Users', short: 'Manage Users', icon: Users },
  { href: '/admin/settings', label: 'Settings', short: 'Settings', icon: Settings },
];

const operationsNav = [
  { href: '/admin/payins', label: 'Salary pay-ins', short: 'Pay-ins', icon: WalletCards },
  { href: '/admin/salary', label: 'Salary transactions', short: 'Salary', icon: ReceiptText },
  { href: '/admin/reconciliation', label: 'Reconciliation', short: 'Reconciliation', icon: Scale },
  { href: '/admin/audit', label: 'Audit log', short: 'Audit', icon: BookOpenCheck },
];

const allNav = [...primaryNav, ...operationsNav];

function isActive(pathname: string, item: { href: string; exact?: boolean }) {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}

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
  const fullName = `${user.firstName} ${user.lastName}`.trim();

  const signOut = async () => {
    await api.auth.logout().catch(() => undefined);
    queryClient.clear();
    router.replace('/admin/login');
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
        <div className="relative mx-auto flex h-[63px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          <div className="flex shrink-0 items-center gap-3">
            <Logo />
          </div>

          <nav
            className="absolute left-1/2 top-0 hidden h-full -translate-x-1/2 items-center lg:flex"
            aria-label="Admin primary"
          >
            {primaryNav.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-full items-center border-b-[3px] px-3 text-sm transition',
                    active
                      ? 'border-brand-500 font-semibold text-ink-950'
                      : 'border-transparent font-normal text-ink-700 hover:text-ink-950',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/admin/users"
              aria-label="Search users"
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line text-ink-950 transition hover:bg-ink-50 sm:inline-flex"
            >
              <Search className="h-5 w-5" aria-hidden />
            </Link>
            <Link
              href="/admin/audit"
              aria-label="Audit log"
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line text-ink-950 transition hover:bg-ink-50 sm:inline-flex"
            >
              <Bell className="h-5 w-5" aria-hidden />
            </Link>
            <Link
              href="/admin/settings"
              aria-label="Admin settings"
              className="hidden h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm text-ink-950 transition hover:bg-ink-50 sm:inline-flex"
            >
              <AdminAvatar name={fullName} size="sm" />
              <span className="max-w-[120px] truncate">{user.firstName}</span>
            </Link>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line text-ink-700 transition hover:bg-ink-50 lg:hidden"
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

        <nav
          aria-label="Admin operations"
          className="hidden border-t border-line lg:block"
        >
          <div className="mx-auto flex h-10 max-w-[1440px] items-center gap-5 px-9 text-[13px]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-600">
              Operations
            </span>
            {operationsNav.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-10 items-center border-b-2 transition',
                    active
                      ? 'border-brand-500 font-semibold text-ink-950'
                      : 'border-transparent text-ink-600 hover:text-ink-950',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/dashboard"
              className="ml-auto inline-flex items-center gap-1 text-ink-600 hover:text-ink-950"
            >
              Customer app <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </nav>

        {open ? (
          <div id="admin-mobile-nav" className="border-t border-line bg-white lg:hidden">
            <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
              <nav className="grid gap-1" aria-label="Admin mobile">
                {allNav.map((item) => {
                  const active = isActive(pathname, item);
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
                    <AdminAvatar name={fullName} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-950">{fullName}</p>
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

      <main id="main" className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-9 lg:py-5">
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
      <ol className="flex flex-wrap items-center gap-2 text-sm">
        <li>
          <Link href="/admin" className="font-medium text-brand-700 hover:underline">
            Dashboard
          </Link>
        </li>
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-2">
            <span aria-hidden className="text-ink-400">
              /
            </span>
            {item.href ? (
              <Link href={item.href} className="font-medium text-brand-700 hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink-600">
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
    <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-normal leading-8 tracking-[0.005em] text-ink-950">
          {title}
        </h1>
        {breadcrumb ? (
          <div className="mt-2">
            <AdminBreadcrumb items={breadcrumb} />
          </div>
        ) : null}
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminMetric({
  label,
  value,
  hint,
  href,
  onClick,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const classes = cn(
    'flex min-h-[168px] flex-col rounded-[20px] p-5 text-left',
    'bg-[linear-gradient(180deg,#EAF6FF_0%,rgba(234,246,255,0)_100%)]',
    className,
  );
  const content = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[16px] font-normal leading-[19px] text-ink-950">{label}</p>
        <ArrowRight className="h-[18px] w-[18px] shrink-0 text-ink-950" aria-hidden />
      </div>
      <div className="mt-4 flex flex-1 flex-col justify-center">
        <p className="text-[32px] font-semibold leading-[40px] tracking-[-0.01em] text-ink-950 tabular-nums">
          {value}
        </p>
      </div>
      {hint ? <div className="mt-3 text-sm leading-[17px] text-ink-600">{hint}</div> : null}
    </>
  );
  if (href) {
    return (
      <Link
        href={href}
        className={cn(classes, 'transition hover:brightness-[0.99] focus-visible:ring-2 focus-visible:ring-brand-700')}
      >
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(classes, 'transition hover:brightness-[0.99] focus-visible:ring-2 focus-visible:ring-brand-700')}
      >
        {content}
      </button>
    );
  }
  return <div className={classes}>{content}</div>;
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
    <section className={cn('rounded-[24px] border border-line bg-[#F9F9F9] p-2', className)}>
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
          <div>
            <h2 className="text-[18px] font-normal leading-[22px] text-ink-950">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-ink-600">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div
        className={cn(
          'overflow-hidden rounded-[20px] border border-line bg-white',
          bodyClassName ?? 'px-5 py-4',
        )}
      >
        {children}
      </div>
    </section>
  );
}

export function AdminTable({
  children,
  minWidth = 820,
  className,
  caption,
}: {
  children: ReactNode;
  minWidth?: number;
  className?: string;
  caption?: string;
}) {
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className={cn('w-full text-left text-sm', className)} style={{ minWidth }}>
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}
