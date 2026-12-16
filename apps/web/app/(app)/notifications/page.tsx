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
  PageHeader,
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

  const unread = notifications.data?.items.filter((item) => !item.readAt).length ?? 0;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        description="Salary receipts, split outcomes, transfer updates and security notices."
        actions={
          <Button variant="secondary" onClick={markAll} loading={working} disabled={unread === 0} icon={<CheckCheck className="h-4 w-4" />}>
            Mark all read
          </Button>
        }
      />
      {notifications.isLoading ? (
        <PageSkeleton />
      ) : notifications.isError ? (
        <ErrorState onRetry={() => notifications.refetch()} />
      ) : notifications.data!.items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="You will be notified about verification results, salary receipts, split outcomes and transfer failures."
        />
      ) : (
        <Card className="divide-y divide-ink-950/5">
          {notifications.data!.items.map((notification) => {
            const Icon = icons[notification.type] ?? Bell;
            return (
              <div
                key={notification.id}
                className={cn('flex items-start gap-3 p-4 sm:p-5', !notification.readAt && 'bg-brand-50/30')}
              >
                <span
                  className={cn(
                    'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                    notification.readAt ? 'bg-mist-100 text-ink-600' : 'bg-brand-50 text-brand-700',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink-950">{notification.title}</p>
                    {!notification.readAt ? <Badge tone="brand">New</Badge> : null}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">{notification.body}</p>
                  <p className="mt-1 text-[11px] text-ink-600">
                    {new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(
                      new Date(notification.createdAt),
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  {notification.link ? (
                    <Link
                      href={notification.link}
                      onClick={async () => {
                        if (!notification.readAt) {
                          await api.notifications.read(notification.id).catch(() => undefined);
                          await queryClient.invalidateQueries({ queryKey: ['notifications'] });
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                    >
                      Open <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                  {!notification.readAt ? (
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
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
