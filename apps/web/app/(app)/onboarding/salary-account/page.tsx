'use client';

import { useBeneficiaries, useKyc, useMe, useRules, useWallets } from '@/lib/hooks';
import { ErrorState, PageSkeleton } from '@/components/ui';
import { DesktopSalaryAccount } from '@/components/onboarding/desktop-salary-account';
import { MobileSalaryAccount } from '@/components/onboarding/mobile-salary-account';

export default function SalaryAccountPage() {
  const me = useMe();
  const kycQuery = useKyc();
  const wallets = useWallets();
  const beneficiaries = useBeneficiaries();
  const rules = useRules();

  if (me.isLoading || kycQuery.isLoading) return <PageSkeleton />;
  if (me.isError || kycQuery.isError || !me.data || !kycQuery.data) {
    return <ErrorState onRetry={() => kycQuery.refetch()} />;
  }

  const { kyc, salaryAccount } = kycQuery.data;
  const walletCount = wallets.data?.length ?? 0;
  const beneficiaryCount =
    beneficiaries.data?.filter((beneficiary) => !beneficiary.removedAt).length ?? 0;
  const ruleCount = rules.data?.length ?? 0;

  return (
    <>
      <MobileSalaryAccount
        me={me.data}
        kyc={kyc}
        salaryAccount={salaryAccount}
        walletCount={walletCount}
        beneficiaryCount={beneficiaryCount}
        ruleCount={ruleCount}
      />
      <DesktopSalaryAccount
        me={me.data}
        kyc={kyc}
        salaryAccount={salaryAccount}
        walletCount={walletCount}
        beneficiaryCount={beneficiaryCount}
        ruleCount={ruleCount}
      />
    </>
  );
}
