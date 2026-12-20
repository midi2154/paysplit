'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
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
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Manage Users', icon: Users },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

const operationsNav = [
  { href: '/admin/payins', label: 'Salary pay-ins', icon: WalletCards },
  { href: '/admin/salary', label: 'Salary transactions', icon: ReceiptText },
  { href: '/admin/reconciliation', label: 'Reconciliation', icon: Scale },
  { href: '/admin/audit', label: 'Audit log', icon: BookOpenCheck },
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (me.isError) router.replace('/admin/login');
    if (me.data && me.data.user.role !== 'admin') router.replace('/dashboard');
  }, [me.isError, me.data, router]);
  useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open && !menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setMenuOpen(false);
      }
    };
    const onPointer = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open, menuOpen]);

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
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="relative mx-auto flex h-[63px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          <div className="flex min-w-0 shrink-0 items-center gap-3">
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
                    'flex h-full items-center border-b-4 px-3 text-sm leading-[17px] transition',
                    active
                      ? 'border-brand-500 font-semibold text-ink-950'
                      : 'border-transparent font-normal text-ink-950 hover:text-brand-700',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/admin/users"
              aria-label="Search users"
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-[#464646] transition hover:bg-ink-50 sm:inline-flex"
            >
              <Search className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </Link>
            <Link
              href="/admin/audit"
              aria-label="Audit log"
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-[#464646] transition hover:bg-ink-50 sm:inline-flex"
            >
              <Bell className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            </Link>
            <div className="relative hidden sm:block" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((value) => !value)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Account menu for ${fullName}`}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm text-ink-950 transition hover:bg-ink-50"
              >
                <AdminAvatar name={fullName} size="sm" />
                <span className="max-w-[120px] truncate">{user.firstName}</span>
              </button>
              {menuOpen ? (
                <div
                  role="menu"
                  aria-label="Admin account"
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 rounded-2xl border border-line bg-white p-2 shadow-[0_12px_32px_rgba(16,24,40,0.12)]"
                >
                  <div className="border-b border-line px-3 pb-2.5 pt-2">
                    <p className="truncate text-sm font-medium text-ink-950">{fullName}</p>
                    <p className="truncate text-xs text-ink-600">{user.email}</p>
                  </div>
                  <div className="py-1">
                    {operationsNav.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition',
                          isActive(pathname, item)
                            ? 'bg-brand-50 font-medium text-brand-700'
                            : 'text-ink-700 hover:bg-ink-50',
                        )}
                      >
                        <item.icon className="h-4 w-4" aria-hidden />
                        {item.label}
                      </Link>
                    ))}
                  </div>
                  <div className="border-t border-line py-1">
                    <Link
                      href="/admin/settings"
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 transition hover:bg-ink-50"
                    >
                      <Settings className="h-4 w-4" aria-hidden /> Admin settings
                    </Link>
                    <Link
                      href="/dashboard"
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 transition hover:bg-ink-50"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden /> Customer app
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={signOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink-700 transition hover:bg-ink-50"
                    >
                      <LogOut className="h-4 w-4" aria-hidden /> Sign out
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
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

        {open ? (
          <div id="admin-mobile-nav" className="max-h-[calc(100vh-63px)] overflow-y-auto border-t border-line bg-white lg:hidden">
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

      <main id="main" className="mx-auto w-full max-w-[1440px] pb-8 pt-5">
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
      <ol className="flex flex-wrap items-center gap-2 text-sm leading-5">
        <li>
          <Link href="/admin" className="text-brand-700 hover:underline">
            Dashboard
          </Link>
        </li>
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-2">
            <span aria-hidden className="text-[#8A8A8A]">
              /
            </span>
            {item.href ? (
              <Link href={item.href} className="text-brand-700 hover:underline">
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
    <div className="flex flex-col gap-4 px-4 pb-5 pt-0 sm:flex-row sm:items-start sm:justify-between lg:px-9">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-normal leading-8 tracking-[0.005em] text-black">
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
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminMetric({
  label,
  value,
  hint,
  action,
  href,
  onClick,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const classes = cn(
    'flex min-h-[168px] min-w-0 flex-col rounded-[20px] px-5 pb-6 pt-5 text-left',
    'bg-[linear-gradient(180deg,#EAF6FF_0%,rgba(234,246,255,0)_100%)]',
    (href || onClick) && 'transition hover:brightness-[0.985] focus-visible:ring-2 focus-visible:ring-brand-700',
    className,
  );
  const content = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-base font-normal leading-[19px] text-ink-950">{label}</p>
        <ArrowRight className="h-[18px] w-[18px] shrink-0 text-[#464646]" strokeWidth={1.5} aria-hidden />
      </div>
      <p className="mt-1 flex h-20 shrink-0 items-center truncate text-[32px] font-semibold leading-[40px] tracking-[-0.01em] text-ink-950 tabular-nums">
        {value}
      </p>
      {hint || action ? (
        <div className="mt-1 flex min-h-[17px] items-center justify-between gap-3 text-sm leading-[17px] text-ink-600">
          {hint ? <span className="truncate">{hint}</span> : <span />}
          {action ? (
            <span className="shrink-0 text-sm font-medium text-brand-700">
              {href ? <span className="underline underline-offset-2">{action}</span> : action}
            </span>
          ) : null}
        </div>
      ) : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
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
        <div className="flex min-h-[41px] flex-wrap items-center justify-between gap-3 px-4 py-1">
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
          bodyClassName ?? 'px-4 py-3.5',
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
