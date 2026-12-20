'use client';

import { Suspense, useEffect } from 'react';
import { useKyc, useMe } from '@/lib/hooks';
import { ErrorState, PageSkeleton } from '@/components/ui';
import { DesktopKyc } from '@/components/onboarding/desktop-kyc';
import { MobileKyc } from '@/components/onboarding/mobile-kyc';

export default function KycPage() {
  const me = useMe();
  const kycQuery = useKyc();
  const { refetch } = kycQuery;
  const status = kycQuery.data?.kyc.status;

  // Poll while the provider result is still open so pending / action-required states resolve.
  useEffect(() => {
    if (!status) return;
    if (!['in_progress', 'pending_review', 'action_required'].includes(status)) return;
    const timer = window.setInterval(() => {
      void refetch();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [status, refetch]);

  if (me.isLoading || kycQuery.isLoading) return <PageSkeleton />;
  if (me.isError || kycQuery.isError || !me.data || !kycQuery.data) {
    return <ErrorState onRetry={() => kycQuery.refetch()} />;
  }

  const { kyc, salaryAccount } = kycQuery.data;

  return (
    <>
      <Suspense fallback={null}>
        <MobileKyc
          data={me.data}
          kyc={kyc}
          salaryAccount={salaryAccount}
          refetchKyc={() => kycQuery.refetch()}
        />
      </Suspense>
      <DesktopKyc
        data={me.data}
        kyc={kyc}
        salaryAccount={salaryAccount}
        refetchKyc={() => kycQuery.refetch()}
      />
    </>
  );
}
