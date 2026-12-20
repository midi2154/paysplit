'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Copy, Landmark } from 'lucide-react';
import type { SalaryAccount } from '@paysplit/shared';
import { useToast } from '@/components/toast';
import { StatusBadge } from '@/components/ui';
import { MobileButton, MobileCanvas, MobilePageHeader } from './mobile-ui';

export function MobileAccountDetails({ salaryAccount }: { salaryAccount: SalaryAccount | null }) {
  const { toast } = useToast();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const active = salaryAccount?.status === 'active';
  const number = active
    ? salaryAccount?.accountNumber ?? salaryAccount?.accountNumberMasked
    : salaryAccount?.accountNumberMasked;

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast({ kind: 'success', title: 'Copied to clipboard' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({
        kind: 'error',
        title: 'Could not copy',
        description: 'Select and copy the number manually.',
      });
    }
  };

  return (
    <div className="lg:hidden">
      <MobilePageHeader title="Account Details" backHref="/settings" />
      <MobileCanvas>
        {salaryAccount ? (
          <div className="mobile-card overflow-hidden">
            <div className="border-b border-[#ebf6fe] bg-gradient-to-b from-[#eaf6ff] to-[#eaf6ff]/0 px-4 pb-3 pt-4">
              <div className="flex items-center gap-3">
                <p className="text-[14px] leading-[20px] text-[#888888]">Account Number</p>
                {active && number ? (
                  <button
                    type="button"
                    onClick={() => copy(number)}
                    aria-label="Copy account number"
                    className="grid h-7 w-7 place-items-center rounded-lg text-black transition hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-brand-700" aria-hidden />
                    ) : (
                      <Copy className="h-[18px] w-[18px]" aria-hidden />
                    )}
                  </button>
                ) : null}
              </div>
              <p className="mt-1 break-all font-display text-[36px] font-semibold leading-[145%] tracking-tight tabular-nums text-black">
                {number ?? '••••••••••'}
              </p>
              {!active ? (
                <div className="mt-2">
                  <StatusBadge status={salaryAccount.status} />
                </div>
              ) : null}
            </div>
            <dl className="space-y-3 px-4 py-4">
              <div>
                <dt className="text-[14px] leading-[20px] text-[#888888]">Account Name</dt>
                <dd className="text-[16px] font-medium leading-[23px] text-black">
                  {salaryAccount.accountName ?? 'PaySplit collection account'}
                </dd>
              </div>
              <div>
                <dt className="text-[14px] leading-[20px] text-[#888888]">Bank Name</dt>
                <dd className="text-[16px] font-medium leading-[23px] text-black">
                  {salaryAccount.bankName ?? 'Bank pending'}
                </dd>
              </div>
              {salaryAccount.status === 'failed' && salaryAccount.failureReason ? (
                <div className="rounded-xl bg-danger/5 p-3 text-xs leading-relaxed text-danger">
                  {salaryAccount.failureReason}
                </div>
              ) : null}
              {salaryAccount.status === 'pending' ? (
                <div className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                  Your account number is being reserved by the provider. Check status on the salary
                  account screen.
                </div>
              ) : null}
            </dl>
          </div>
        ) : (
          <div className="mobile-card p-5 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <Landmark className="h-6 w-6" aria-hidden />
            </span>
            <h2 className="mt-3 text-base font-semibold text-ink-950">No salary account yet</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">
              Your dedicated collection account is provisioned after identity verification is
              approved.
            </p>
            <Link
              href="/onboarding/salary-account"
              className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
            >
              Go to salary account
            </Link>
          </div>
        )}
        {salaryAccount ? (
          <div className="mt-4">
            <MobileButton
              variant="secondary"
              onClick={() => router.push('/onboarding/salary-account')}
            >
              Manage salary account
            </MobileButton>
          </div>
        ) : null}
      </MobileCanvas>
    </div>
  );
}
