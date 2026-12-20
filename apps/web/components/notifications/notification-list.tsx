'use client';

import Link from 'next/link';
import {
  Bell,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Clock3,
  Landmark,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Split,
  Wallet,
} from 'lucide-react';
import type { Notification, NotificationType } from '@paysplit/shared';
import { Badge, cn } from '@/components/ui';

/* ------------------------------------------------------------------ */
/* Icon + tone mapping                                                 */
/* ------------------------------------------------------------------ */

const iconMap: Record<NotificationType, typeof Bell> = {
  verification: ShieldCheck,
  salary_received: Landmark,
  split_executed: Split,
  split_partial: Split,
  transfer_failed: ShieldAlert,
  transfer_retrying: ShieldAlert,
  transfer_receipt: Receipt,
  upcoming_split: CalendarClock,
  monthly_summary: CalendarDays,
  limit_exceeded: ShieldAlert,
  security: ShieldAlert,
  wallet_moved: Wallet,
  admin_payin: Landmark,
};

const alertTypes = new Set<NotificationType>([
  'transfer_failed',
  'transfer_retrying',
  'limit_exceeded',
  'security',
]);

export function NotificationGlyph({
  type,
  size = 32,
  square = false,
}: {
  type: NotificationType;
  size?: number;
  square?: boolean;
}) {
  const Icon = iconMap[type] ?? Bell;
  const alert = alertTypes.has(type);
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center',
        square ? 'rounded-xl' : 'rounded-full',
        alert ? 'bg-[#ffeded] text-danger' : 'bg-brand-50 text-brand-700',
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Icon style={{ width: Math.round(size * 0.55), height: Math.round(size * 0.55) }} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Date grouping                                                       */
/* ------------------------------------------------------------------ */

function lagosDayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Africa/Lagos',
  }).format(date);
}

function dayLabelFor(key: string, todayKey: string, yesterdayKey: string): string {
  if (key === todayKey) return 'Today';
  if (key === yesterdayKey) return 'Yesterday';
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${key}T12:00:00Z`));
}

export interface NotificationGroup {
  key: string;
  label: string;
  items: Notification[];
}

export function groupNotifications(items: Notification[]): NotificationGroup[] {
  const now = new Date();
  const todayKey = lagosDayKey(now);
  const yesterdayKey = lagosDayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const groups = new Map<string, NotificationGroup>();
  for (const item of sorted) {
    const key = lagosDayKey(new Date(item.createdAt));
    let group = groups.get(key);
    if (!group) {
      group = { key, label: dayLabelFor(key, todayKey, yesterdayKey), items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return Array.from(groups.values());
}

export function notificationTime(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

/* ------------------------------------------------------------------ */
/* Mobile card (App Design 6579:13919)                                 */
/* ------------------------------------------------------------------ */

export function NotificationCardMobile({
  notification,
  onMarkRead,
  onOpen,
}: {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onOpen: (notification: Notification) => void;
}) {
  const unread = !notification.readAt;
  return (
    <article
      className={cn(
        'rounded-2xl bg-white p-3 transition',
        unread && 'ring-1 ring-brand-100',
      )}
    >
      <div className="flex gap-3">
        <NotificationGlyph type={notification.type} size={32} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {notification.link ? (
              <Link
                href={notification.link}
                onClick={() => onOpen(notification)}
                className={cn(
                  'text-base leading-tight hover:underline',
                  unread ? 'font-semibold text-[#323232]' : 'font-medium text-ink-800',
                )}
              >
                {notification.title}
              </Link>
            ) : (
              <h3
                className={cn(
                  'text-base leading-tight',
                  unread ? 'font-semibold text-[#323232]' : 'font-medium text-ink-800',
                )}
              >
                {notification.title}
              </h3>
            )}
            {unread ? (
              <>
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-hidden />
                <span className="sr-only">Unread notification</span>
              </>
            ) : null}
          </div>
          <p className="mt-1.5 text-sm font-medium leading-snug text-ink-600">
            {notification.body}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {notification.link ? (
              <Link
                href={notification.link}
                onClick={() => onOpen(notification)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                Open
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ) : null}
            {unread ? (
              <button
                type="button"
                onClick={() => onMarkRead(notification.id)}
                className="text-xs font-medium text-ink-600 underline-offset-2 hover:text-ink-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Mark read
              </button>
            ) : null}
            <time dateTime={notification.createdAt} className="sr-only">
              {notificationTime(notification.createdAt)}
            </time>
          </div>
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Desktop row                                                         */
/* ------------------------------------------------------------------ */

export function NotificationRowDesktop({
  notification,
  onMarkRead,
  onOpen,
}: {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onOpen: (notification: Notification) => void;
}) {
  const unread = !notification.readAt;
  return (
    <article
      className={cn(
        'relative flex flex-col gap-3 border-b border-line p-4 last:border-0 sm:flex-row sm:items-start sm:gap-4 sm:p-5',
        unread && 'bg-brand-50/40',
      )}
    >
      {unread ? (
        <span className="absolute inset-y-4 left-0 w-0.5 rounded-r-full bg-brand-500" aria-hidden />
      ) : null}
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
        <NotificationGlyph type={notification.type} size={40} square />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink-950">{notification.title}</h3>
            {unread ? <Badge tone="success">New</Badge> : null}
            {unread ? <span className="sr-only">Unread notification</span> : null}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">{notification.body}</p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-500">
            <Clock3 className="h-3.5 w-3.5" aria-hidden />
            <time dateTime={notification.createdAt}>{notificationTime(notification.createdAt)}</time>
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pl-[52px] sm:w-auto sm:flex-col sm:items-end sm:justify-start sm:pl-0">
        {notification.link ? (
          <Link
            href={notification.link}
            onClick={() => onOpen(notification)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
          >
            Open <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        ) : null}
        {unread ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-600 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            onClick={() => onMarkRead(notification.id)}
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden />
            Mark read
          </button>
        ) : null}
      </div>
    </article>
  );
}
