'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellRing,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Clock3,
  Landmark,
  ShieldAlert,
  Split,
  Wallet,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useNotifications } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageSkeleton,
  cn,
} from '@/components/ui';

const icons: Record<string, any> = {
  verification: ShieldAlert,
  salary_received: Landmark,
  split_executed: Split,
  split_partial: Split,
  transfer_failed: ShieldAlert,
  transfer_retrying: ShieldAlert,
  transfer_receipt: Wallet,
  upcoming_split: BellRing,
  monthly_summary: CalendarDays,
  security: ShieldAlert,
  wallet_moved: Wallet,
  admin_payin: Landmark,
  limit_exceeded: ShieldAlert,
};

export default function NotificationsPage() {
  const notifications = useNotifications(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [working, setWorking] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const markAll = async () => {
    setWorking(true);
    try {
      await api.notifications.readAll();
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'All notifications marked read' });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not update notifications', description: errorMessage(error) });
    } finally {
      setWorking(false);
    }
  };

  const items = notifications.data?.items ?? [];
  const unread = items.filter((item) => !item.readAt).length;
  const visible = filter === 'unread' ? items.filter((item) => !item.readAt) : items;

  const filters = [
    { key: 'all' as const, label: 'All', count: items.length },
    { key: 'unread' as const, label: 'Unread', count: unread },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5">
        <h1 className="font-display text-[26px] font-semibold leading-tight text-ink-950 sm:text-[30px]">
          Notifications
        </h1>
        <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-xs">
          <Link href="/dashboard" className="font-medium text-brand-700 hover:underline">
            Dashboard
          </Link>
          <span className="text-ink-400" aria-hidden>
            /
          </span>
          <span className="text-ink-600" aria-current="page">
            Notifications
          </span>
        </nav>
      </div>

      {notifications.isLoading ? (
        <PageSkeleton />
      ) : notifications.isError ? (
        <ErrorState onRetry={() => notifications.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="You will be notified about verification results, salary receipts, split outcomes and transfer failures."
        />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="inline-flex w-fit rounded-xl border border-line bg-white p-1"
              role="group"
              aria-label="Filter notifications"
            >
              {filters.map((entry) => {
                const active = filter === entry.key;
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => setFilter(entry.key)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                      active
                        ? 'bg-brand-500 text-white shadow-sm'
                        : 'text-ink-600 hover:bg-ink-50 hover:text-ink-950',
                    )}
                  >
                    {entry.label}
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                        active ? 'bg-white/20 text-white' : 'bg-mist-100 text-ink-600',
                      )}
                    >
                      {entry.count}
                    </span>
                  </button>
                );
              })}
            </div>
            <Button
              variant="secondary"
              onClick={markAll}
              loading={working}
              disabled={unread === 0}
              icon={<CheckCheck className="h-4 w-4" />}
            >
              Mark all read
            </Button>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              icon={<CheckCheck className="h-6 w-6" />}
              title="You're all caught up"
              description="There are no unread notifications right now."
              action={
                <Button variant="secondary" size="sm" onClick={() => setFilter('all')}>
                  View all notifications
                </Button>
              }
            />
          ) : (
            <Card className="overflow-hidden">
              {visible.map((notification) => {
                const Icon = icons[notification.type] ?? Bell;
                const unreadItem = !notification.readAt;
                return (
                  <article
                    key={notification.id}
                    className={cn(
                      'relative flex flex-col gap-3 border-b border-line p-4 last:border-0 sm:flex-row sm:items-start sm:gap-4 sm:p-5',
                      unreadItem && 'bg-brand-50/40',
                    )}
                  >
                    {unreadItem ? (
                      <span
                        className="absolute inset-y-4 left-0 w-0.5 rounded-r-full bg-brand-500"
                        aria-hidden
                      />
                    ) : null}
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                      <span
                        className={cn(
                          'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                          unreadItem ? 'bg-brand-50 text-brand-600' : 'bg-mist-100 text-ink-500',
                        )}
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-semibold text-ink-950">{notification.title}</h2>
                          {unreadItem ? <Badge tone="success">New</Badge> : null}
                          {unreadItem ? <span className="sr-only">Unread notification</span> : null}
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-ink-600">{notification.body}</p>
                        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-500">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden />
                          <time dateTime={notification.createdAt}>
                            {new Intl.DateTimeFormat('en-GB', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                              timeZone: 'Africa/Lagos',
                            }).format(new Date(notification.createdAt))}
                          </time>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pl-[52px] sm:w-auto sm:flex-col sm:items-end sm:justify-start sm:pl-0">
                      {notification.link ? (
                        <Link
                          href={notification.link}
                          onClick={async () => {
                            if (!notification.readAt) {
                              await api.notifications.read(notification.id).catch(() => undefined);
                              await queryClient.invalidateQueries({ queryKey: ['notifications'] });
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                        >
                          Open <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      ) : null}
                      {unreadItem ? (
                        <button
                          type="button"
                          className="text-[11px] font-medium text-ink-600 hover:text-ink-950"
                          onClick={async () => {
                            await api.notifications.read(notification.id);
                            await queryClient.invalidateQueries({ queryKey: ['notifications'] });
                          }}
                        >
                          Mark read
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
