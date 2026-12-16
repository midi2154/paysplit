'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, Clock3, Landmark, RefreshCw, Share2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useKyc } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { OnboardingSteps } from '@/components/onboarding-steps';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CopyButton,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';

export default function SalaryAccountPage() {
  const kycQuery = useKyc();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [working, setWorking] = useState<'refresh' | 'provision' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (kycQuery.isLoading) return <PageSkeleton />;
  if (kycQuery.isError || !kycQuery.data) return <ErrorState onRetry={() => kycQuery.refetch()} />;

  const { kyc, salaryAccount } = kycQuery.data;
  const active = salaryAccount?.status === 'active';
  const pending = salaryAccount?.status === 'pending';
  const failed = salaryAccount?.status === 'failed';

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
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Onboarding"
        title="Your salary account"
        description="This dedicated collection account is where your employer pays salary. Share it once; PaySplit takes it from there."
      />
      <OnboardingSteps current={active ? 'account' : 'kyc'} />

      {kyc.status !== 'approved' ? (
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
            <div>
              <p className="text-sm font-semibold">Identity verification is required first</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">
                We can only reserve a dedicated account after KYC approval. Your status is currently{' '}
                <strong>{kyc.status.replaceAll('_', ' ')}</strong>.
              </p>
              <ButtonLink href="/onboarding/kyc" className="mt-4" size="sm">
                Continue verification
              </ButtonLink>
            </div>
          </div>
        </Card>
      ) : (
        <div className="space-y-5">
          {error ? (
            <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
              {error}
            </div>
          ) : null}

          {salaryAccount ? (
            <Card className="overflow-hidden">
              <div className="relative bg-hero-glow p-6 text-white">
                <div className="bg-grid absolute inset-0 opacity-30" aria-hidden />
                <div className="relative flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-300">
                      Dedicated salary collection account
                    </p>
                    <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">
                      {active ? salaryAccount.accountNumber : salaryAccount.accountNumberMasked ?? '—'}
                    </p>
                    <p className="mt-1 text-sm text-white/70">{salaryAccount.accountName ?? 'PaySplit collection account'}</p>
                    <p className="mt-0.5 text-sm text-white/50">{salaryAccount.bankName ?? 'Bank pending'}</p>
                  </div>
                  <Badge
                    tone={active ? 'success' : failed ? 'danger' : 'pending'}
                    className={active ? 'bg-brand-400/20 text-brand-100' : ''}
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
                          await navigator.share({ title: 'PaySplit salary account', text }).catch(() => undefined);
                        } else {
                          await navigator.clipboard.writeText(text);
                          toast({ kind: 'success', title: 'Copied account details' });
                        }
                      }}
                    >
                      <Share2 className="h-3.5 w-3.5" /> Share
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="p-6">
                <dl>
                  <InfoRow label="Provider" value={<span className="capitalize">{salaryAccount.provider}</span>} />
                  <InfoRow label="Bank code" value={salaryAccount.bankCode ?? '—'} />
                  <InfoRow
                    label="Created"
                    value={new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Lagos' }).format(
                      new Date(salaryAccount.createdAt),
                    )}
                  />
                  <InfoRow label="Status" value={<StatusBadge status={salaryAccount.status} />} />
                </dl>

                {pending ? (
                  <div className="mt-4 flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                    <Clock3 className="mt-0.5 h-4 w-4" />
                    <div>
                      <p className="font-semibold">Provisioning is in progress</p>
                      <p className="mt-0.5">The provider is reserving your account number. Refresh in a moment.</p>
                    </div>
                  </div>
                ) : null}
                {failed ? (
                  <div className="mt-4 flex items-start gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4" />
                    <div>
                      <p className="font-semibold">Provisioning did not complete</p>
                      <p className="mt-0.5">{salaryAccount.failureReason ?? 'Try again or contact support.'}</p>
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
          ) : (
            <Card className="p-6">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <Landmark className="h-6 w-6" />
                </span>
                <div className="flex-1">
                  <p className="text-base font-semibold">Provision your salary account</p>
                  <p className="mt-1 text-sm text-ink-600">
                    Your KYC is approved. We can now reserve a dedicated account with the payment provider.
                  </p>
                </div>
                <Button onClick={() => run('provision')} loading={working === 'provision'}>
                  Provision account
                </Button>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <div className="flex items-start gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-mist-100 text-ink-600">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="text-xs leading-relaxed text-ink-600">
                <p className="text-sm font-semibold text-ink-900">How salary is confirmed</p>
                <p className="mt-1">
                  A bank transfer into this account produces a signed provider webhook. PaySplit records the
                  salary in the ledger first, then runs your active rules. Duplicate webhook deliveries are
                  ignored, and a payment can only create one automatic split.
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-brand-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Funds remain spendable in your wallet at the provider.
                </p>
                <p className="mt-2">
                  Need the admin test pay-in instead? See{' '}
                  <Link href="/rules" className="link">activate a rule</Link> and ask an administrator to run a sandbox pay-in.
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
