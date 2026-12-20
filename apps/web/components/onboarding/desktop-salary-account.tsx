'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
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
import { OnboardingSteps } from '@/components/onboarding-steps';
import { SetupChecklist } from './setup-checklist';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CopyButton,
  InfoRow,
  StatusBadge,
  cn,
} from '@/components/ui';

export function DesktopSalaryAccount({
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
    <div className="hidden lg:block">
      <div className="mb-5">
        <h1 className="font-display text-[24px] font-normal leading-8 text-ink-950">
          Your salary account
        </h1>
        <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-sm">
          <Link href="/dashboard" className="font-medium text-brand-700 hover:underline">
            Dashboard
          </Link>
          <span className="text-ink-400" aria-hidden>
            /
          </span>
          <span className="text-ink-600" aria-current="page">
            Onboarding
          </span>
        </nav>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
          This dedicated collection account is where your employer pays salary. Share it once;
          PaySplit takes it from there.
        </p>
      </div>

      <OnboardingSteps
        current={active ? 'account' : 'kyc'}
        steps={['profile', 'kyc', 'account']}
      />

      <div className="mx-auto max-w-4xl space-y-5">
        {kyc.status !== 'approved' ? (
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <AlertTriangle className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-ink-950">
                    Identity verification is required first
                  </h2>
                  <StatusBadge status={kyc.status} />
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">
                  We can only reserve a dedicated account after KYC approval. Your status is currently{' '}
                  <strong className="capitalize text-ink-950">
                    {kyc.status.replaceAll('_', ' ')}
                  </strong>
                  .
                </p>
                <ButtonLink href="/onboarding/kyc" className="mt-4" size="sm">
                  Continue verification
                </ButtonLink>
              </div>
            </div>
          </Card>
        ) : (
          <>
            {error ? (
              <div
                className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            {salaryAccount ? (
              <div id="salary-account">
              <Card className="overflow-hidden">
                <div
                  className={cn(
                    'relative border-b border-line p-5 sm:p-6',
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
                  <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-[11px] font-semibold uppercase tracking-[0.16em]',
                          active ? 'text-brand-300' : failed ? 'text-red-700' : 'text-brand-700',
                        )}
                      >
                        Dedicated salary collection account
                      </p>
                      <p
                        className={cn(
                          'mt-3 break-all font-display text-3xl font-semibold leading-tight tracking-tight tabular-nums sm:text-4xl',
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
                    </div>
                    <Badge
                      tone={active ? 'success' : failed ? 'danger' : 'pending'}
                      className={cn('w-fit capitalize', active && 'bg-white/10 text-brand-100')}
                      dot
                    >
                      {salaryAccount.status}
                    </Badge>
                  </div>
                  {active ? (
                    <div className="relative mt-5 flex flex-wrap gap-2">
                      <CopyButton
                        value={`${salaryAccount.accountNumber ?? ''}\n${salaryAccount.bankName ?? ''}\n${salaryAccount.accountName ?? ''}`}
                        label="Copy account details"
                      />
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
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

                <div className="p-5 sm:p-6">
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
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                      <Clock3 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <div>
                        <p className="font-semibold">Provisioning is in progress</p>
                        <p className="mt-0.5">
                          The provider is reserving your account number. Refresh in a moment.
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {failed ? (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <div>
                        <p className="font-semibold">Provisioning did not complete</p>
                        <p className="mt-0.5 text-ink-700">
                          {salaryAccount.failureReason ?? 'Try again or contact support.'}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    {!active ? (
                      <Button
                        variant="secondary"
                        onClick={() => run('refresh')}
                        loading={working === 'refresh'}
                        icon={<RefreshCw className="h-4 w-4" />}
                      >
                        Refresh status
                      </Button>
                    ) : null}
                    {failed ? (
                      <Button onClick={() => run('provision')} loading={working === 'provision'}>
                        Retry provisioning
                      </Button>
                    ) : null}
                    {active ? (
                      <ButtonLink href="/dashboard" icon={<ArrowRight className="h-4 w-4" />}>
                        Go to dashboard
                      </ButtonLink>
                    ) : null}
                  </div>
                </div>
              </Card>
              </div>
            ) : (
              <Card className="border-brand-100 bg-gradient-to-b from-brand-50 to-white p-5 sm:p-6">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-brand-100">
                    <Landmark className="h-6 w-6" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold text-ink-950">
                      Provision your salary account
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-600">
                      Your KYC is approved. We can now reserve a dedicated account with the payment
                      provider.
                    </p>
                  </div>
                  <Button onClick={() => run('provision')} loading={working === 'provision'}>
                    Provision account
                  </Button>
                </div>
              </Card>
            )}

            <SetupChecklist
              profileComplete={profileComplete}
              salaryAccountStatus={salaryAccount?.status}
              walletCount={walletCount}
              beneficiaryCount={beneficiaryCount}
              ruleCount={ruleCount}
            />

            <Card className="p-5 sm:p-6">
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
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
