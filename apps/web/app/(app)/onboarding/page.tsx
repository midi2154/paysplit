'use client';

import { useMe } from '@/lib/hooks';
import { ErrorState, PageSkeleton } from '@/components/ui';
import { DesktopProfileBasics } from '@/components/onboarding/desktop-profile-basics';
import { MobileProfileBasics } from '@/components/onboarding/mobile-profile-basics';

export default function OnboardingProfilePage() {
  const me = useMe();

  if (me.isLoading) return <PageSkeleton />;
  if (me.isError || !me.data) return <ErrorState onRetry={() => me.refetch()} />;

  return (
    <>
      <MobileProfileBasics data={me.data} />
      <DesktopProfileBasics data={me.data} />
    </>
  );
}
