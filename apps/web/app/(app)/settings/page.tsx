'use client';

import { Suspense } from 'react';
import { useMe, useWallets } from '@/lib/hooks';
import { ErrorState, PageSkeleton } from '@/components/ui';
import { DesktopSettings } from '@/components/settings/desktop-settings';
import { MobileProfile } from '@/components/settings/mobile-profile';

export default function SettingsPage() {
  const me = useMe();
  const wallets = useWallets();

  if (me.isLoading) return <PageSkeleton />;
  if (me.isError || !me.data) return <ErrorState onRetry={() => me.refetch()} />;

  return (
    <>
      <Suspense fallback={null}>
        <MobileProfile data={me.data} />
      </Suspense>
      <DesktopSettings data={me.data} wallets={wallets.data} />
    </>
  );
}
