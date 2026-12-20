'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  Landmark,
  RefreshCw,
  Share2,
} from 'lucide-react';
import type { KycVerification, MeResponse, SalaryAccount } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { MobileHeader } from '@/components/mobile';
import { Badge, CopyButton, InfoRow, StatusBadge, cn } from '@/components/ui';
import { MobileButton, MobileCanvas } from '@/components/settings/mobile-ui';
import { SetupChecklist } from './setup-checklist';

export function MobileSalaryAccount({
  me,
  kyc,
  salaryAccount,
  walletCount,
  beneficiaryCount,
  ruleCount,
}: {
  me: MeResponse;
  kyc: KycVerification;
  salaryAccount: SalaryAccount | null;
  walletCount: number;
  beneficiaryCount: number;
  ruleCount: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [working, setWorking] = useState<'refresh' | 'provision' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const active = salaryAccount?.status === 'active';
  const pending = salaryAccount?.status === 'pending';
  const failed = salaryAccount?.status === 'failed';
  const profileComplete = Boolean(me.profile.country && me.profile.phone);

  const run = async (action: 'refresh' | 'provision') => {
    setWorking(action);
    setError(null);
    try {
      if (action === 'refresh') await api.kyc.refresh();
      else await api.kyc.provision();
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Salary account refreshed' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="lg:hidden">
      <MobileHeader title="Salary Account" backHref="/dashboard" />
      <MobileCanvas>
        {kyc.status !== 'approved' ? (
          <div className="mobile-card p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <AlertTriangle className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-semibold text-ink-950">
                    Identity verification is required first
                  </h2>
                  <StatusBadge status={kyc.status} />
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">
                  We can only reserve a dedicated account after KYC approval. Your status is
                  currently{' '}
                  <strong className="capitalize text-ink-950">
                    {kyc.status.replaceAll('_', ' ')}
                  </strong>
                  .
                </p>
              </div>
            </div>
            <MobileButton className="mt-4" onClick={() => router.push('/onboarding/kyc')}>
              Continue verification
            </MobileButton>
          </div>
        ) : (
          <div className="space-y-4">
            {error ? (
              <div
                className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            {salaryAccount ? (
              <div id="mobile-salary-account" className="mobile-card overflow-hidden">
                <div
                  className={cn(
                    'relative border-b border-line p-4',
                    active
                      ? 'bg-hero-glow text-white'
                      : failed
                        ? 'bg-gradient-to-b from-red-50 to-white'
                        : 'bg-gradient-to-b from-brand-50 to-white',
                  )}
                >
                  {active ? (
                    <div
                      className="pointer-events-none absolute inset-0 bg-grid opacity-30"
                      aria-hidden
                    />
                  ) : null}
                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <p
                        className={cn(
                          'text-[11px] font-semibold uppercase tracking-[0.14em]',
                          active ? 'text-brand-300' : failed ? 'text-red-700' : 'text-brand-700',
                        )}
                      >
                        Dedicated salary collection account
                      </p>
                      <Badge
                        tone={active ? 'success' : failed ? 'danger' : 'pending'}
                        className={cn('w-fit capitalize', active && 'bg-white/10 text-brand-100')}
                        dot
                      >
                        {salaryAccount.status}
                      </Badge>
                    </div>
                    <p
                      className={cn(
                        'mt-3 break-all font-display text-[32px] font-semibold leading-tight tracking-tight tabular-nums',
                        active ? 'text-white' : 'text-ink-950',
                      )}
                    >
                      {active
                        ? (salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked)
                        : (salaryAccount.accountNumberMasked ?? '••••••••••')}
                    </p>
                    <p className={cn('mt-1 text-sm', active ? 'text-white/80' : 'text-ink-700')}>
                      {salaryAccount.accountName ?? 'PaySplit collection account'}
                    </p>
                    <p className={cn('mt-0.5 text-sm', active ? 'text-white/60' : 'text-ink-600')}>
                      {salaryAccount.bankName ?? 'Bank pending'}
                    </p>
                    {active ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <CopyButton
                          value={`${salaryAccount.accountNumber ?? ''}\n${salaryAccount.bankName ?? ''}\n${salaryAccount.accountName ?? ''}`}
                          label="Copy account details"
                        />
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                          onClick={async () => {
                            const text = `My PaySplit salary account:\n${salaryAccount.accountNumber}\n${salaryAccount.bankName}\n${salaryAccount.accountName}`;
                            if (navigator.share) {
                              await navigator
                                .share({ title: 'PaySplit salary account', text })
                                .catch(() => undefined);
                            } else {
                              await navigator.clipboard.writeText(text);
                              toast({ kind: 'success', title: 'Copied account details' });
                            }
                          }}
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden /> Share
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="p-4">
                  <dl>
                    <InfoRow
                      label="Provider"
                      value={<span className="capitalize">{salaryAccount.provider}</span>}
                    />
                    <InfoRow label="Bank code" value={salaryAccount.bankCode ?? '—'} />
                    <InfoRow
                      label="Created"
                      value={new Intl.DateTimeFormat('en-GB', {
                        dateStyle: 'medium',
                        timeZone: 'Africa/Lagos',
                      }).format(new Date(salaryAccount.createdAt))}
                    />
                    <InfoRow label="Status" value={<StatusBadge status={salaryAccount.status} />} />
                  </dl>

                  {pending ? (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                      <Clock3 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <div>
                        <p className="font-semibold">Provisioning is in progress</p>
                        <p className="mt-0.5 text-xs">
                          The provider is reserving your account number. Refresh in a moment.
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {failed ? (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <div>
                        <p className="font-semibold">Provisioning did not complete</p>
                        <p className="mt-0.5 text-xs text-ink-700">
                          {salaryAccount.failureReason ?? 'Try again or contact support.'}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-4 space-y-2">
                    {!active ? (
                      <MobileButton
                        variant="secondary"
                        onClick={() => run('refresh')}
                        loading={working === 'refresh'}
                        icon={<RefreshCw className="h-4 w-4" aria-hidden />}
                      >
                        Refresh status
                      </MobileButton>
                    ) : null}
                    {failed ? (
                      <MobileButton
                        onClick={() => run('provision')}
                        loading={working === 'provision'}
                      >
                        Retry provisioning
                      </MobileButton>
                    ) : null}
                    {active ? (
                      <MobileButton onClick={() => router.push('/dashboard')}>
                        Go to dashboard
                      </MobileButton>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mobile-card border-brand-100 bg-gradient-to-b from-brand-50 to-white p-4">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-brand-100">
                  <Landmark className="h-6 w-6" aria-hidden />
                </span>
                <p className="mt-3 text-base font-semibold text-ink-950">
                  Provision your salary account
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">
                  Your KYC is approved. We can now reserve a dedicated account with the payment
                  provider.
                </p>
                <MobileButton
                  className="mt-4"
                  onClick={() => run('provision')}
                  loading={working === 'provision'}
                >
                  Provision account
                </MobileButton>
              </div>
            )}

            <SetupChecklist
              profileComplete={profileComplete}
              salaryAccountStatus={salaryAccount?.status}
              walletCount={walletCount}
              beneficiaryCount={beneficiaryCount}
              ruleCount={ruleCount}
              salaryAnchorId="mobile-salary-account"
            />

            <div className="mobile-card p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist-100 text-ink-600">
                  <Building2 className="h-5 w-5" aria-hidden />
                </span>
                <div className="text-xs leading-relaxed text-ink-600">
                  <p className="text-sm font-semibold text-ink-950">How salary is confirmed</p>
                  <p className="mt-1">
                    A bank transfer into this account produces a signed provider webhook. PaySplit
                    records the salary in the ledger first, then runs your active rules. Duplicate
                    webhook deliveries are ignored, and a payment can only create one automatic
                    split.
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-brand-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Funds remain spendable in
                    your wallet at the provider.
                  </p>
                  <p className="mt-2">
                    Need the admin test pay-in instead? See{' '}
                    <Link href="/rules" className="font-semibold text-brand-700 hover:underline">
                      activate a rule
                    </Link>{' '}
                    and ask an administrator to run a sandbox pay-in.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </MobileCanvas>
    </div>
  );
}
