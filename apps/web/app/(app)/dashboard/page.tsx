'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock3,
  Landmark,
  PlayCircle,
  Plus,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { formatMinor, PAY_CYCLE_TIMEZONE_DEFAULT } from '@paysplit/shared';
import { useDashboard, useMe } from '@/lib/hooks';
import { RunNowDialog } from '@/components/run-now-dialog';
import { CopyButton } from '@/components/ui';
import { TransactionRow } from '@/components/transaction-row';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  Progress,
  SectionHeading,
  StatCard,
  StatusBadge,
  cn,
} from '@/components/ui';

function formatDateLabel(date: string | null): string {
  if (!date) return 'Not set';
  const parsed = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(parsed);
}

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }).format(
      new Date(),
    ),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const dashboard = useDashboard();
  const me = useMe();
  const [runNowOpen, setRunNowOpen] = useState(false);

  if (dashboard.isLoading) return <PageSkeleton />;
  if (dashboard.isError || !dashboard.data) {
    return (
      <ErrorState
        title="We could not load your dashboard"
        description="Check your connection and try again."
        onRetry={() => dashboard.refetch()}
      />
    );
  }
  const data = dashboard.data;
  const firstName = me.data?.user.firstName;
  const steps = [
    { done: data.onboarding.emailVerified, label: 'Verify your email', href: '/verify-email' },
    { done: data.onboarding.profileComplete, label: 'Add country and phone', href: '/onboarding' },
    { done: data.onboarding.kycApproved, label: 'Complete identity verification', href: '/onboarding/kyc' },
    {
      done: data.onboarding.salaryAccountActive,
      label: 'Activate your salary account',
      href: '/onboarding/salary-account',
    },
    { done: data.onboarding.hasWallet, label: 'Create a savings wallet', href: '/wallets/new' },
    { done: data.onboarding.hasActiveRule, label: 'Activate a split rule', href: '/rules/new' },
  ];
  const completed = steps.filter((step) => step.done).length;
  const nextStep = steps.find((step) => !step.done);
  const inFlight = BigInt(data.inFlight);
  const salaryAccount = data.salaryAccount;
  const accountReady = salaryAccount?.status === 'active';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${data.periodLabel} · ${PAY_CYCLE_TIMEZONE_DEFAULT}`}
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description="Your salary, allocations and wallet balances at a glance. Expected dates are estimates — only a confirmed payment can trigger a split."
        actions={
          <>
            {data.canRunNow ? (
              <Button onClick={() => setRunNowOpen(true)} icon={<PlayCircle className="h-4 w-4" />}>
                Run Now
              </Button>
            ) : (
              <ButtonLink href="/rules/new" variant="secondary" icon={<Plus className="h-4 w-4" />}>
                New rule
              </ButtonLink>
            )}
            <ButtonLink href="/transactions" variant="secondary">
              Transactions
            </ButtonLink>
          </>
        }
      />

      {nextStep ? (
        <Card className="border-brand-200 bg-gradient-to-br from-brand-50 via-white to-white p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-950">
                  Finish onboarding · {completed}/{steps.length} complete
                </p>
                <p className="mt-0.5 text-sm text-ink-600">Next: {nextStep.label}</p>
              </div>
            </div>
            <Link
              href={nextStep.href}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-brand-500"
              style={{ width: `${Math.round((completed / steps.length) * 100)}%` }}
            />
          </div>
        </Card>
      ) : null}

      {data.kyc.status === 'action_required' ||
      data.kyc.status === 'rejected' ||
      data.kyc.status === 'pending_review' ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-semibold text-amber-950">Verification: {data.kyc.status.replaceAll('_', ' ')}</p>
              <p className="mt-0.5 text-sm text-amber-900">
                {data.kyc.failureReason ?? data.kyc.nextStep ?? 'Continue your verification to unlock money movement.'}
              </p>
            </div>
          </div>
          <ButtonLink href="/onboarding/kyc" size="sm" variant="secondary">
            Review verification
          </ButtonLink>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Salary account balance"
          value={formatMinor(data.salaryBalance)}
          tone="dark"
          icon={<Landmark className="h-4 w-4 text-brand-300" />}
          hint={
            inFlight > 0n ? (
              <span className="inline-flex items-center gap-1.5 text-brand-200">
                <Clock3 className="h-3.5 w-3.5" /> {formatMinor(inFlight)} in flight
              </span>
            ) : (
              'Available to allocate'
            )
          }
        />
        <StatCard
          label={`Salary received · ${data.periodLabel}`}
          value={formatMinor(data.salaryReceivedPeriod)}
          icon={<Banknote className="h-4 w-4 text-brand-700" />}
          hint="Confirmed pay-ins only. Internal allocations are not income."
        />
        <StatCard
          label="Total successfully allocated"
          value={formatMinor(data.totalAllocated)}
          icon={<Target className="h-4 w-4 text-brand-700" />}
          hint="Across all split executions"
        />
        <StatCard
          label="Wallet balance"
          value={formatMinor(data.walletBalance)}
          icon={<Wallet className="h-4 w-4 text-brand-700" />}
          hint={`${data.wallets.length} wallet${data.wallets.length === 1 ? '' : 's'}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Your salary account"
              description="Share these details with your employer or payroll department."
              action={<Badge tone={accountReady ? 'success' : 'pending'} dot>{salaryAccount?.status ?? 'not provisioned'}</Badge>}
            />
            {salaryAccount ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <div className="rounded-2xl border border-ink-950/5 bg-mist-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">
                    {salaryAccount.bankName ?? 'Collection account'}
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">
                    {salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked}
                  </p>
                  <p className="mt-1 text-sm text-ink-700">{salaryAccount.accountName}</p>
                  {salaryAccount.failureReason ? (
                    <p className="mt-2 text-xs text-danger">{salaryAccount.failureReason}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
                  <CopyButton
                    value={`${salaryAccount.accountNumber ?? ''}\n${salaryAccount.bankName ?? ''}\n${salaryAccount.accountName ?? ''}`}
                    label="Copy details"
                  />
                  <Link href="/settings/salary-account" className="link text-sm">
                    Manage account
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-ink-950/15 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold">No salary account yet</p>
                  <p className="mt-0.5 text-sm text-ink-600">
                    {data.kyc.status === 'approved'
                      ? 'Your account is being provisioned. Refresh to check again.'
                      : 'Complete identity verification to provision your dedicated collection account.'}
                  </p>
                </div>
                <ButtonLink
                  href={data.kyc.status === 'approved' ? '/onboarding/salary-account' : '/onboarding/kyc'}
                  size="sm"
                >
                  {data.kyc.status === 'approved' ? 'Check status' : 'Start KYC'}
                </ButtonLink>
              </div>
            )}

            <div className="mt-5 grid gap-3 border-t border-ink-950/5 pt-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-mist-100 text-ink-600">
                  <CalendarClock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs text-ink-600">Next expected salary date</p>
                  <p className="text-sm font-semibold">
                    {formatDateLabel(data.nextExpectedSalaryDate)}{' '}
                    <span className="text-xs font-normal text-ink-600">(estimated)</span>
                  </p>
                  {data.salaryAwaited ? (
                    <p className="mt-1 text-xs text-amber-700">Salary still awaited — no split has run for this cycle.</p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-mist-100 text-ink-600">
                  <PlayCircle className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs text-ink-600">Next expected split date</p>
                  <p className="text-sm font-semibold">{formatDateLabel(data.nextExpectedSplitDate)}</p>
                  <p className="mt-1 text-xs text-ink-600">Only a confirmed salary payment triggers a split.</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Recent split activity"
              action={<Link href="/splits" className="link text-sm">View all</Link>}
            />
            {data.recentExecutions.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="No salary received yet"
                  description="When a confirmed salary lands in your collection account, your active rules will run automatically and appear here."
                  action={
                    <ButtonLink href="/rules" variant="secondary" size="sm">
                      Review split rules
                    </ButtonLink>
                  }
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {data.recentExecutions.map((execution) => (
                  <Link
                    key={execution.id}
                    href={`/splits/${execution.id}`}
                    className="block rounded-xl border border-ink-950/5 p-4 transition hover:border-brand-200 hover:bg-brand-50/30"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          Salary {formatMinor(execution.salaryAmount)} · {execution.trigger}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-600">
                          {new Intl.DateTimeFormat('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Africa/Lagos',
                          }).format(new Date(execution.createdAt))}
                        </p>
                      </div>
                      <StatusBadge status={execution.status} />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-ink-600">Allocated</p>
                        <p className="mt-0.5 font-semibold tabular-nums">{formatMinor(execution.totalAllocated)}</p>
                      </div>
                      <div>
                        <p className="text-ink-600">Wallets</p>
                        <p className="mt-0.5 font-semibold tabular-nums">{formatMinor(execution.totalWallet)}</p>
                      </div>
                      <div>
                        <p className="text-ink-600">Remainder</p>
                        <p className="mt-0.5 font-semibold tabular-nums">{formatMinor(execution.remainderAmount)}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Recent transactions"
              action={<Link href="/transactions" className="link text-sm">View all</Link>}
            />
            {data.recentTransactions.length === 0 ? (
              <p className="mt-4 rounded-xl bg-mist-50 p-4 text-sm text-ink-600">
                No transactions yet. Salary receipts, allocations and transfers will appear here.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-ink-950/5">
                {data.recentTransactions.map((transaction) => (
                  <TransactionRow key={transaction.id} transaction={transaction} />
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Wallets"
              action={<Link href="/wallets" className="link text-sm">Manage</Link>}
            />
            {data.wallets.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Wallet className="h-6 w-6" />}
                  title="No wallets yet"
                  description="Create a wallet for savings, rent, bills or any goal. Targets are optional and never lock funds."
                  action={
                    <ButtonLink href="/wallets/new" size="sm">
                      Create wallet
                    </ButtonLink>
                  }
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {data.wallets.slice(0, 4).map((wallet) => (
                  <Link
                    key={wallet.id}
                    href={`/wallets/${wallet.id}`}
                    className="block rounded-xl border border-ink-950/5 p-3.5 hover:border-brand-200 hover:bg-brand-50/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
                          <Wallet className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold">{wallet.name}</p>
                          <p className="text-[11px] capitalize text-ink-600">{wallet.category}</p>
                        </div>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">{formatMinor(wallet.balance)}</p>
                    </div>
                    {wallet.targetAmount ? (
                      <div className="mt-3">
                        <Progress
                          value={BigInt(wallet.balance)}
                          max={BigInt(wallet.targetAmount)}
                          label={`Target ${formatMinor(wallet.targetAmount)}`}
                        />
                      </div>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="bg-ink-950 p-5 text-white">
              <div className="flex items-center gap-2 text-brand-300">
                <Sparkles className="h-4 w-4" />
                <p className="text-xs font-semibold uppercase tracking-[0.14em]">Run Now</p>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                {data.canRunNow
                  ? 'You have unallocated salary funds. Review the allocation preview before confirming.'
                  : 'Run Now becomes available when confirmed salary remains unallocated and you have active rules.'}
              </p>
              <Button
                className="mt-4 w-full bg-brand-500 hover:bg-brand-400"
                disabled={!data.canRunNow}
                onClick={() => setRunNowOpen(true)}
                icon={<PlayCircle className="h-4 w-4" />}
              >
                Review Run Now
              </Button>
              <Link href="/rules" className="mt-3 flex items-center justify-between text-xs text-white/50 hover:text-white">
                Manage split rules <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading title="Onboarding" description={`${completed} of ${steps.length} complete`} />
            <ul className="mt-4 space-y-2.5">
              {steps.map((step) => (
                <li key={step.label} className="flex items-center gap-2.5 text-sm">
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-ink-600/40" aria-hidden />
                  )}
                  <span className={cn('flex-1', step.done ? 'text-ink-600 line-through decoration-ink-950/20' : 'text-ink-900')}>
                    {step.label}
                  </span>
                  {!step.done ? (
                    <Link href={step.href} className="text-xs font-semibold text-brand-700 hover:underline">
                      Start
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <RunNowDialog
        open={runNowOpen}
        onClose={() => setRunNowOpen(false)}
        salaryPaymentId={data.runNowPaymentId}
      />
    </div>
  );
}
