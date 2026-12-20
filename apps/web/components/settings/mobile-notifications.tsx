'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { MobileCanvas, MobilePageHeader } from './mobile-ui';

function NotifySwitch({
  id,
  label,
  description,
  checked,
  onChange,
  disabled,
  note,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  note?: string;
}) {
  return (
    <div className="mobile-card flex items-center justify-between gap-3 px-4 py-4">
      <label
        htmlFor={id}
        className={disabled ? 'min-w-0 flex-1 cursor-not-allowed' : 'min-w-0 flex-1 cursor-pointer'}
      >
        <span className="block text-[15px] font-normal leading-5 text-ink-950">{label}</span>
        <span id={`${id}-description`} className="mt-0.5 block text-[11px] leading-snug text-ink-600">
          {description}
        </span>
        {note ? (
          <span id={`${id}-note`} className="mt-0.5 block text-[11px] font-medium text-ink-600">
            {note}
          </span>
        ) : null}
      </label>
      <span className="relative inline-flex h-[22px] w-[41px] shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.checked)}
          aria-describedby={`${id}-description${note ? ` ${id}-note` : ''}`}
        />
        <span
          className="absolute inset-0 rounded-full bg-ink-200 transition peer-checked:bg-brand-500 peer-disabled:opacity-60 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-700 peer-focus-visible:ring-offset-2"
          aria-hidden
        />
        <span
          className="absolute left-[1px] h-[20px] w-[20px] rounded-full bg-white shadow-sm transition peer-checked:translate-x-[19px]"
          aria-hidden
        />
      </span>
    </div>
  );
}

export function MobileNotifications({
  preferences,
}: {
  preferences: { notifyTransactions: boolean; notifySummaries: boolean };
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [notifyTransactions, setNotifyTransactions] = useState(preferences.notifyTransactions);
  const [notifySummaries, setNotifySummaries] = useState(preferences.notifySummaries);
  const [saving, setSaving] = useState<'transactions' | 'summaries' | null>(null);

  useEffect(() => {
    setNotifyTransactions(preferences.notifyTransactions);
    setNotifySummaries(preferences.notifySummaries);
  }, [preferences.notifyTransactions, preferences.notifySummaries]);

  const update = async (
    which: 'transactions' | 'summaries',
    next: { notifyTransactions: boolean; notifySummaries: boolean },
  ) => {
    const previous = { notifyTransactions, notifySummaries };
    setNotifyTransactions(next.notifyTransactions);
    setNotifySummaries(next.notifySummaries);
    setSaving(which);
    try {
      await api.profile.notifications(next);
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Notification preference saved' });
    } catch (error) {
      setNotifyTransactions(previous.notifyTransactions);
      setNotifySummaries(previous.notifySummaries);
      toast({
        kind: 'error',
        title: 'Could not save preference',
        description: errorMessage(error),
      });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="lg:hidden">
      <MobilePageHeader title="Notification" backHref="/settings" />
      <MobileCanvas>
        <div className="space-y-3">
          <NotifySwitch
            id="mobile-notify-push"
            label="Push Notification"
            description="Not available in this build."
            checked={false}
            disabled
          />
          <NotifySwitch
            id="mobile-notify-sms"
            label="SMS Notification"
            description="Not available in this build."
            checked={false}
            disabled
          />
          <NotifySwitch
            id="mobile-notify-transactions"
            label="Email Notification"
            description="Salary received, split results, receipts and failed transfers."
            checked={notifyTransactions}
            disabled={saving !== null}
            onChange={(checked) =>
              update('transactions', { notifyTransactions: checked, notifySummaries })
            }
          />
          <NotifySwitch
            id="mobile-notify-summaries"
            label="Email Summaries"
            description="Upcoming salary reminders and monthly split summaries."
            checked={notifySummaries}
            disabled={saving !== null}
            onChange={(checked) =>
              update('summaries', { notifyTransactions, notifySummaries: checked })
            }
          />
        </div>
        <p className="mt-4 px-1 text-xs leading-relaxed text-ink-600">
          Security and verification notices are always sent. Email preferences save as soon as you
          change them.
        </p>
      </MobileCanvas>
    </div>
  );
}
