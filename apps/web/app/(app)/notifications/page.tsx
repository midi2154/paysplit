'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import type { Notification } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useNotifications } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { MobileBackHeader } from '@/components/mobile';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageSkeleton,
  cn,
} from '@/components/ui';
import {
  NotificationCardMobile,
  NotificationRowDesktop,
  groupNotifications,
} from '@/components/notifications/notification-list';

type Filter = 'all' | 'unread' | 'read';

const filterOptions: Array<{ key: Filter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'read', label: 'Read' },
];

function FilterTabs({
  value,
  onChange,
  counts,
  showCounts = false,
}: {
  value: Filter;
  onChange: (filter: Filter) => void;
  counts: Record<Filter, number>;
  showCounts?: boolean;
}) {
  return (
    <div
      className="inline-flex w-fit rounded-xl border border-line bg-[#E4E4E445] p-0.5"
      role="group"
      aria-label="Filter notifications"
    >
      {filterOptions.map((entry) => {
        const active = value === entry.key;
        return (
          <button
            key={entry.key}
            type="button"
            onClick={() => onChange(entry.key)}
            aria-pressed={active}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              active
                ? 'bg-white text-ink-950 shadow-sm'
                : 'text-ink-700 hover:text-ink-950',
            )}
          >
            {entry.label}
            {showCounts ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                  active ? 'bg-brand-50 text-brand-700' : 'bg-mist-100 text-ink-600',
                )}
              >
                {counts[entry.key]}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export default function NotificationsPage() {
  const notifications = useNotifications(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [working, setWorking] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const items = notifications.data?.items ?? [];
  const unread = items.filter((item) => !item.readAt).length;
  const counts: Record<Filter, number> = {
    all: items.length,
    unread,
    read: items.length - unread,
  };

  const visible = useMemo(() => {
    if (filter === 'unread') return items.filter((item) => !item.readAt);
    if (filter === 'read') return items.filter((item) => item.readAt);
    return items;
  }, [items, filter]);

  const groups = useMemo(() => groupNotifications(visible), [visible]);

  const markRead = async (id: string) => {
    try {
      await api.notifications.read(id);
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (error) {
      toast({
        kind: 'error',
        title: 'Could not update notification',
        description: errorMessage(error),
      });
    }
  };

  const handleOpen = (notification: Notification) => {
    if (!notification.readAt) {
      void markRead(notification.id);
    }
  };

  const markAll = async () => {
    setWorking(true);
    try {
      await api.notifications.readAll();
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'All notifications marked read' });
    } catch (error) {
      toast({
        kind: 'error',
        title: 'Could not update notifications',
        description: errorMessage(error),
      });
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="-mx-4 bg-[#f7f7f7] px-4 pb-10 lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-0">
      {/* Mobile header + filter tabs (App Design 6579:13919) */}
      <MobileBackHeader title="Notifications" backHref="/dashboard" />
      <div className="-mx-4 -mt-4 bg-white px-4 pb-5 pt-2 lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <FilterTabs value={filter} onChange={setFilter} counts={counts} />
          <button
            type="button"
            onClick={markAll}
            disabled={working || unread === 0}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-700 disabled:text-ink-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden />
            Mark all read
          </button>
        </div>
      </div>

      <div className="pt-5 lg:pt-0">
        <div className="lg:mx-auto lg:max-w-3xl">
          {/* Desktop header */}
          <div className="mb-5 hidden lg:block">
            <h1 className="font-display text-[30px] font-semibold leading-tight text-ink-950">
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
              <div className="mb-4 hidden flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:flex">
                <FilterTabs
                  value={filter}
                  onChange={setFilter}
                  counts={counts}
                  showCounts
                />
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
                  title={filter === 'read' ? 'Nothing read yet' : "You're all caught up"}
                  description={
                    filter === 'read'
                      ? 'Notifications you open or mark as read will appear here.'
                      : 'There are no unread notifications right now.'
                  }
                  action={
                    <Button variant="secondary" size="sm" onClick={() => setFilter('all')}>
                      View all notifications
                    </Button>
                  }
                />
              ) : (
                <>
                  {/* Mobile grouped cards */}
                  <div className="space-y-5 lg:hidden">
                    {groups.map((group) => (
                      <section key={group.key} aria-label={group.label}>
                        <h2 className="mb-2.5 text-base font-medium text-[#323232]">
                          {group.label}
                        </h2>
                        <div className="space-y-3">
                          {group.items.map((notification) => (
                            <NotificationCardMobile
                              key={notification.id}
                              notification={notification}
                              onMarkRead={(id) => void markRead(id)}
                              onOpen={handleOpen}
                            />
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>

                  {/* Desktop grouped list */}
                  <div className="hidden space-y-5 lg:block">
                    {groups.map((group) => (
                      <section key={group.key} aria-label={group.label}>
                        <h2 className="mb-2 text-sm font-medium text-ink-600">{group.label}</h2>
                        <Card className="overflow-hidden">
                          {group.items.map((notification) => (
                            <NotificationRowDesktop
                              key={notification.id}
                              notification={notification}
                              onMarkRead={(id) => void markRead(id)}
                              onOpen={handleOpen}
                            />
                          ))}
                        </Card>
                      </section>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
