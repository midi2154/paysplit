'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { MobileHeader } from '@/components/mobile';
import { MobileCanvas, MobileToggleRow } from './mobile-ui';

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
      <MobileHeader title="Notification" backHref="/settings" />
      <MobileCanvas>
        <div className="space-y-3">
          <MobileToggleRow
            id="mobile-notify-transactions"
            label="Transaction Emails"
            description="Salary received, split results, receipts and failed transfers."
            checked={notifyTransactions}
            disabled={saving !== null}
            onChange={(checked) =>
              update('transactions', { notifyTransactions: checked, notifySummaries })
            }
          />
          <MobileToggleRow
            id="mobile-notify-summaries"
            label="Summary Emails"
            description="Upcoming salary reminders and monthly split summaries."
            checked={notifySummaries}
            disabled={saving !== null}
            onChange={(checked) =>
              update('summaries', { notifyTransactions, notifySummaries: checked })
            }
          />
          <MobileToggleRow
            id="mobile-notify-push"
            label="Push Notification"
            checked={false}
            disabled
            note="Not available in this build."
          />
          <MobileToggleRow
            id="mobile-notify-sms"
            label="SMS Notification"
            checked={false}
            disabled
            note="Not available in this build."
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
