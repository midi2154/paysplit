'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  CalendarClock,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  PlayCircle,
  Plus,
  Search,
  Wallet,
} from 'lucide-react';
import {
  formatMinor,
  TRANSACTION_TYPE_LABELS,
  type ExecutionStatus,
  type TransactionStatus,
} from '@paysplit/shared';
import { useDashboard, useMe } from '@/lib/hooks';
import { api } from '@/lib/api';
import { RunNowDialog } from '@/components/run-now-dialog';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  ButtonLink,
  ErrorState,
  PageSkeleton,
  StatusBadge,
  cn,
} from '@/components/ui';

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

function ordinal(day: number): string {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

function heroDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const day = Number(read('day'));
  return `${read('weekday')}, ${read('month')} ${ordinal(day)}, ${read('year')}`;
}

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Africa/Lagos',
    }).format(new Date()),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function shortDate(value: string | null, withYear = false): string {
  if (!value) return 'Not set';
  const parsed = new Date(withYear ? value : `${value}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: withYear ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: withYear ? 'Africa/Lagos' : 'UTC',
  }).format(parsed);
}

function activityDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type ActivityFilter = 'all' | 'wallets' | 'beneficiaries' | 'splits';

interface ActivityRow {
  key: string;
  href: string;
  title: string;
  category: string;
  date: string;
  status: TransactionStatus | ExecutionStatus;
  amount: string;
  wallet: boolean;
  beneficiary: boolean;
  split: boolean;
}

export default function DashboardPage() {
  const dashboard = useDashboard();
  const me = useMe();
  const { toast } = useToast();
  const [runNowOpen, setRunNowOpen] = useState(false);
  const [balanceHidden, setBalanceHidden] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [noticeIndex, setNoticeIndex] = useState(0);
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [query, setQuery] = useState('');

  const data = dashboard.data;

  const rows = useMemo<ActivityRow[]>(() => {
    if (!data) return [];
    const transactions: ActivityRow[] = data.recentTransactions.map((transaction) => ({
      key: transaction.id,
      href: `/transactions/${transaction.id}`,
      title: transaction.destination || transaction.description,
      category: TRANSACTION_TYPE_LABELS[transaction.type],
      date: transaction.createdAt,
      status: transaction.status,
      amount: formatMinor(transaction.amount),
      wallet: transaction.type === 'wallet_allocation',
      beneficiary: transaction.type === 'beneficiary_transfer',
      split: false,
    }));
    const executions: ActivityRow[] = data.recentExecutions.map((execution) => ({
      key: `execution-${execution.id}`,
      href: `/splits/${execution.id}`,
      title: `Salary split · ${execution.trigger.replaceAll('_', ' ')}`,
      category: 'Split execution',
      date: execution.createdAt,
      status: execution.status,
      amount: formatMinor(execution.totalAllocated),
      wallet: false,
      beneficiary: false,
      split: true,
    }));
    return [...transactions, ...executions].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [data]);

  const visibleRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'wallets' && !row.wallet) return false;
      if (filter === 'beneficiaries' && !row.beneficiary) return false;
      if (filter === 'splits' && !row.split) return false;
      if (!needle) return true;
      return `${row.title} ${row.category} ${row.amount}`.toLowerCase().includes(needle);
    });
  }, [rows, filter, query]);

  if (dashboard.isLoading) return <PageSkeleton />;
  if (dashboard.isError || !data) {
    return (
      <ErrorState
        title="We could not load your dashboard"
        description="Check your connection and try again."
        onRetry={() => dashboard.refetch()}
      />
    );
  }

  const firstName = me.data?.user.firstName;
  const todayLabel = heroDate();
  const todayComma = todayLabel.indexOf(',');
  const weekdayLabel = todayLabel.slice(0, todayComma);
  const dateLabel = todayLabel.slice(todayComma + 1);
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
  const salaryAccount = data.salaryAccount;
  const accountReady = salaryAccount?.status === 'active';
  const accountLabel = salaryAccount
    ? salaryAccount.accountNumberMasked ??
      (salaryAccount.accountNumber
        ? `••••••${salaryAccount.accountNumber.slice(-4)}`
        : 'Collection account')
    : null;

  const salaryBalance = BigInt(data.salaryBalance);
  const allocated = BigInt(data.totalAllocated);
  const inFlight = BigInt(data.inFlight);
  const partitionTotal = allocated + salaryBalance + inFlight;
  const remainingPercent =
    partitionTotal > 0n ? Number((salaryBalance * 100n) / partitionTotal) : null;

  const fundStatus = data.canRunNow
    ? { label: 'Available', tone: 'success' as const }
    : data.salaryAwaited
      ? { label: 'Awaited', tone: 'warn' as const }
      : { label: 'Unavailable', tone: 'danger' as const };

  const notices = [
    {
      title: 'Notification',
      body: nextStep
        ? `Welcome to PaySplit. Your next step is to ${nextStep.label.toLowerCase()}.`
        : 'Welcome to PaySplit. Your salary account is set up and your rules are running.',
      href: nextStep?.href ?? '/wallets',
      action: nextStep ? 'Continue' : 'View wallets',
    },
    {
      title: 'Sandbox environment',
      body: 'No real money moves. Salary pay-ins and transfers run against provider sandboxes.',
      href: '/settings',
      action: 'Settings',
    },
    {
      title: 'Verification',
      body:
        data.kyc.status === 'approved'
          ? 'Your identity verification is approved.'
          : 'Complete identity verification to unlock splitting and get a dedicated account number.',
      href: '/onboarding/kyc',
      action: data.kyc.status === 'approved' ? 'Review' : 'Continue',
    },
  ];
  const notice = notices[noticeIndex] ?? notices[0];

  async function exportStatement() {
    setExporting(true);
    try {
      const now = new Date();
      const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const to = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate(),
      ).padStart(2, '0')}`;
      await api.statements.download(from, to, 'csv');
      toast({ kind: 'success', title: 'Statement downloaded' });
    } catch {
      toast({
        kind: 'error',
        title: 'Could not export statement',
        description: 'Try again in a moment.',
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Hero ------------------------------------------------------- */}
      <section className="relative -mx-4 -mt-6 overflow-hidden bg-hero-glow px-4 pb-7 pt-8 text-white sm:-mx-6 sm:px-6 lg:-mx-9 lg:-mt-8 lg:px-9">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" aria-hidden />
        <div className="relative mx-auto flex max-w-[1368px] flex-col gap-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="font-display text-[32px] font-normal leading-tight text-white sm:text-[38px]">
                {greeting()}
                {firstName ? `, ${firstName}` : ''}!
              </h1>
              <p className="mt-2 text-sm text-ink-300 sm:text-base">
                <span className="font-medium text-white">{weekdayLabel},</span>
                {dateLabel}
              </p>
            </div>

            <div className="flex w-full flex-col gap-4 lg:w-[470px] lg:items-end">
              <div className="w-full rounded-[20px] border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm sm:w-[360px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm text-white">
                    <Bell className="h-4 w-4" aria-hidden />
                    {notice.title}
                  </span>
                  <Link
                    href={notice.href}
                    className="inline-flex items-center gap-1 text-sm text-brand-400 hover:text-brand-300"
                  >
                    {notice.action}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
                <p className="mt-3 text-[15px] leading-7 text-white">{notice.body}</p>
                <div className="mt-4 flex items-center gap-1.5" role="tablist" aria-label="Notifications">
                  {notices.map((item, index) => (
                    <button
                      key={item.title}
                      type="button"
                      role="tab"
                      aria-selected={index === noticeIndex}
                      aria-label={`Show notification ${index + 1}: ${item.title}`}
                      onClick={() => setNoticeIndex(index)}
                      className="flex h-6 w-8 items-center justify-center rounded-full"
                    >
                      <span
                        className={cn(
                          'h-1 rounded-full transition-all',
                          index === noticeIndex ? 'w-10 bg-brand-500' : 'w-2 bg-brand-900',
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={exportStatement}
                  disabled={exporting}
                  className="inline-flex h-[60px] items-center justify-center gap-2 rounded-xl bg-black/20 px-5 text-sm text-white ring-1 ring-white/10 backdrop-blur transition hover:bg-black/30 disabled:opacity-60"
                >
                  {exporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <ArrowLeftRight className="h-4 w-4" aria-hidden />
                  )}
                  Export
                </button>
                {data.canRunNow ? (
                  <Button size="lg" onClick={() => setRunNowOpen(true)} icon={<PlayCircle className="h-4 w-4" />}>
                    Run Now
                  </Button>
                ) : (
                  <ButtonLink href="/wallets/new" size="lg" icon={<Plus className="h-4 w-4" />}>
                    Create Wallet
                  </ButtonLink>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1368px] space-y-5">
        {/* Onboarding banner --------------------------------------- */}
        {nextStep ? (
          <div className="flex flex-col gap-4 rounded-[20px] border border-brand-500/50 bg-gradient-to-r from-white via-white to-brand-50 p-5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <Image
                src="/figma/onboarding-doc.png"
                alt=""
                width={38}
                height={48}
                className="h-12 w-[38px] shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="bg-gradient-to-r from-brand-500 to-ink-950 bg-clip-text text-base font-semibold text-transparent">
                  Complete Onboarding
                </p>
                <p className="mt-0.5 text-sm leading-6 text-ink-900">
                  {completed}/{steps.length} complete · Next: {nextStep.label}
                </p>
              </div>
            </div>
            <ButtonLink href={nextStep.href} className="shrink-0">
              Complete Onboarding
              <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          </div>
        ) : null}

        {/* KYC attention ------------------------------------------- */}
        {data.kyc.status === 'action_required' ||
        data.kyc.status === 'rejected' ||
        data.kyc.status === 'pending_review' ? (
          <div className="flex flex-col gap-3 rounded-[20px] border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-amber-950">
                  Verification: {data.kyc.status.replaceAll('_', ' ')}
                </p>
                <p className="mt-0.5 text-sm text-amber-900">
                  {data.kyc.failureReason ??
                    data.kyc.nextStep ??
                    'Continue your verification to unlock money movement.'}
                </p>
              </div>
            </div>
            <ButtonLink href="/onboarding/kyc" size="sm" variant="secondary">
              Review verification
            </ButtonLink>
          </div>
        ) : null}

        {/* Financial metrics --------------------------------------- */}
        <div className="grid items-end gap-6 xl:grid-cols-[428px_1fr]">
          <div className="pt-2">
            <p className="text-base text-ink-950">Salary Account Balance</p>
            <div className="mt-3 flex items-center gap-3">
              <p className="font-display text-[40px] font-bold leading-none tracking-tight text-ink-950 sm:text-[50px]">
                {balanceHidden ? '••••••' : formatMinor(salaryBalance)}
              </p>
              <button
                type="button"
                onClick={() => setBalanceHidden((hidden) => !hidden)}
                aria-pressed={balanceHidden}
                aria-label={balanceHidden ? 'Show salary balance' : 'Hide salary balance'}
                className="grid h-9 w-9 place-items-center rounded-lg text-ink-600 hover:bg-ink-50 hover:text-ink-950"
              >
                {balanceHidden ? <EyeOff className="h-6 w-6" /> : <Eye className="h-6 w-6" />}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="tabular-nums text-ink-600">
                {accountLabel ? `${accountLabel} ` : ''}
                {salaryAccount?.accountName ?? ''}
              </span>
              <Link href="/settings/salary-account" className="font-medium text-brand-700 underline underline-offset-2">
                View Account Details
              </Link>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-600">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden />
              Next salary expected {shortDate(data.nextExpectedSalaryDate)}
              <span className="text-ink-600">(estimated)</span>
            </p>
            {!accountReady ? (
              <p className="mt-2 text-xs text-amber-700">
                {data.kyc.status === 'approved'
                  ? 'Your dedicated account is being provisioned — refresh to check again.'
                  : 'Complete identity verification to provision your collection account.'}
              </p>
            ) : null}
            {BigInt(data.inFlight) > 0n ? (
              <p className="mt-2 text-xs text-ink-600">In flight: {formatMinor(data.inFlight)}</p>
            ) : null}
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Link
              href="/splits"
              className="group flex h-[168px] flex-col justify-between rounded-[20px] bg-gradient-to-b from-[#eaf6ff] to-[#eaf6ff00] p-5"
            >
              <span className="flex items-center justify-between gap-2 text-base text-ink-950">
                Split Allocation
                <ChevronRight className="h-4 w-4 text-ink-950 transition group-hover:translate-x-0.5" aria-hidden />
              </span>
              <span className="font-display text-[30px] font-semibold leading-none text-ink-950">
                {formatMinor(allocated)}
              </span>
              <span className="flex items-center justify-between gap-2 text-sm text-ink-600">
                {data.onboarding.hasActiveRule ? 'Active rules' : 'No set rule'}
                <span className={data.onboarding.hasActiveRule ? 'text-success' : 'text-ink-600'}>
                  {data.onboarding.hasActiveRule ? 'Running' : '—'}
                </span>
              </span>
            </Link>

            <Link
              href="/wallets"
              className="group flex h-[168px] flex-col justify-between rounded-[20px] bg-gradient-to-b from-[#eaf6ff] to-[#eaf6ff00] p-5"
            >
              <span className="flex items-center justify-between gap-2 text-base text-ink-950">
                Total in Wallets
                <ChevronRight className="h-4 w-4 text-ink-950 transition group-hover:translate-x-0.5" aria-hidden />
              </span>
              <span className="font-display text-[30px] font-semibold leading-none text-ink-950">
                {formatMinor(data.walletBalance)}
              </span>
              <span className="flex items-center justify-between gap-2 text-sm text-ink-600">
                Active wallets
                <span className="text-ink-950">
                  {data.wallets.length === 0
                    ? 'No wallet created'
                    : `${data.wallets.length} wallet${data.wallets.length === 1 ? '' : 's'}`}
                </span>
              </span>
            </Link>

            <Link
              href="/splits"
              className="group flex h-[168px] flex-col justify-between rounded-[20px] bg-gradient-to-b from-[#eaf6ff] to-[#eaf6ff00] p-5"
            >
              <span className="flex items-center justify-between gap-2 text-base text-ink-950">
                Expected Next Split Run
                <ChevronRight className="h-4 w-4 text-ink-950 transition group-hover:translate-x-0.5" aria-hidden />
              </span>
              <span className="font-display text-[30px] font-semibold leading-none text-ink-950">
                {data.nextExpectedSplitDate ? shortDate(data.nextExpectedSplitDate) : '—'}
              </span>
              <span className="flex items-center justify-between gap-2 text-sm text-ink-600">
                Fund Status:
                <Badge tone={fundStatus.tone}>{fundStatus.label}</Badge>
              </span>
            </Link>
          </div>
        </div>

        {/* Panels -------------------------------------------------- */}
        <div className="rounded-[32px] border border-line bg-white p-4">
          <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
            <CashFlowPanel executions={data.recentExecutions} periodLabel={data.periodLabel} />
            <PartitionPanel
              allocated={allocated}
              remaining={salaryBalance}
              inFlight={inFlight}
              remainingPercent={remainingPercent}
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_420px]">
            <section className="flex flex-col rounded-[24px] border border-line bg-[#f9f9f9] p-2">
              <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
                <h2 className="flex-1 text-lg text-ink-950">Recent Activity &amp; Splits</h2>
                <label className="relative block w-full lg:w-[170px]">
                  <span className="sr-only">Search activity</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search"
                    className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-[#e4e4e445] p-0.5">
                  {(
                    [
                      ['all', 'All'],
                      ['wallets', 'Wallets'],
                      ['beneficiaries', 'Beneficiaries'],
                      ['splits', 'Splits'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFilter(value)}
                      aria-pressed={filter === value}
                      className={cn(
                        'rounded-lg px-2.5 py-2 text-sm transition',
                        filter === value ? 'bg-white text-ink-950 shadow-sm' : 'text-ink-700 hover:text-ink-950',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-hidden rounded-[20px] border border-line bg-white">
                <div className="hidden grid-cols-[minmax(0,1fr)_140px_100px_120px] gap-4 border-b border-line px-4 py-3 text-xs text-ink-600 sm:grid">
                  <span>Destination / Rule</span>
                  <span>Category</span>
                  <span>Date</span>
                  <span className="text-right">Amount / Status</span>
                </div>
                {visibleRows.length === 0 ? (
                  <div className="flex h-[139px] flex-col items-center justify-center px-4 text-center">
                    <p className="text-xl font-medium text-ink-950">No activity yet</p>
                    <p className="mt-1.5 text-[15px] text-ink-950">Activities will be displayed here.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {visibleRows.slice(0, 6).map((row) => (
                      <li key={row.key}>
                        <Link
                          href={row.href}
                          className="grid grid-cols-1 gap-2 px-4 py-3 transition hover:bg-ink-50 sm:grid-cols-[minmax(0,1fr)_140px_100px_120px] sm:items-center sm:gap-4"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-ink-950">{row.title}</span>
                            <span className="mt-0.5 block text-xs text-ink-600 sm:hidden">
                              {row.category} · {activityDate(row.date)}
                            </span>
                          </span>
                          <span className="hidden truncate text-xs text-ink-600 sm:block">{row.category}</span>
                          <span className="hidden text-xs text-ink-600 sm:block">{activityDate(row.date)}</span>
                          <span className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                            <span className="text-sm font-medium tabular-nums text-ink-950">{row.amount}</span>
                            <StatusBadge status={row.status} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section className="flex flex-col rounded-[24px] border border-line bg-[#f9f9f9] p-2">
              <div className="flex items-center justify-between px-4 py-3">
                <h2 className="text-lg text-ink-950">Wallets</h2>
                <Link href="/wallets" className="text-brand-700 hover:text-brand-800" aria-label="Open wallets">
                  <ChevronRight className="h-5 w-5" aria-hidden />
                </Link>
              </div>
              <div className="flex flex-1 flex-col rounded-[20px] border border-line bg-white p-2">
                {data.wallets.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
                    <p className="text-xl font-medium text-ink-950">No wallet yet</p>
                    <p className="mt-1.5 text-[15px] text-ink-950">
                      You have no wallet to display yet. Create a wallet
                    </p>
                    <ButtonLink href="/wallets/new" size="sm" className="mt-4">
                      Create Wallet
                    </ButtonLink>
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {data.wallets.slice(0, 3).map((wallet) => (
                      <li key={wallet.id}>
                        <Link
                          href={`/wallets/${wallet.id}`}
                          className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-ink-50"
                        >
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                            <Wallet className="h-4 w-4" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink-950">{wallet.name}</span>
                            <span className="block text-xs capitalize text-ink-600">{wallet.category}</span>
                          </span>
                          <span className="text-sm font-medium tabular-nums text-ink-950">
                            {formatMinor(wallet.balance)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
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

/* ------------------------------------------------------------------ */
/* Panels                                                              */
/* ------------------------------------------------------------------ */

function CashFlowPanel({
  executions,
  periodLabel,
}: {
  executions: Array<{ id: string; createdAt: string; totalAllocated: string }>;
  periodLabel: string;
}) {
  const ordered = [...executions].reverse();
  const points = ordered.map((execution) => Number(BigInt(execution.totalAllocated)));
  const max = points.length ? Math.max(...points, 1) : 1;
  const width = 640;
  const height = 240;
  const chartLeft = 44;
  const chartBottom = height - 32;
  const step = points.length > 1 ? (width - chartLeft - 16) / (points.length - 1) : 0;

  const coords = points.map((value, index) => ({
    x: chartLeft + index * step,
    y: chartBottom - (value / max) * (chartBottom - 24),
  }));
  const line = coords.map((point) => `${point.x},${point.y}`).join(' ');

  return (
    <section className="flex min-h-[460px] flex-col gap-5 rounded-[20px] px-4 pb-4 pt-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base text-ink-950">Salary Allocation &amp; Split Cash Flow</h2>
          <p className="mt-3 font-display text-[32px] font-medium leading-none text-ink-950">
            {formatMinor(BigInt(executions.reduce((sum, execution) => sum + BigInt(execution.totalAllocated), 0n)))}
          </p>
          <p className="mt-1.5 text-xs text-ink-600">Across your last {executions.length || 0} split execution{executions.length === 1 ? '' : 's'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-sm text-ink-950">
            <span className="inline-flex items-center gap-2">
              <span className="h-[7px] w-[7px] rounded-full bg-brand-500" aria-hidden />
              Wallets
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-[7px] w-[7px] rounded-full bg-ink-950" aria-hidden />
              Beneficiaries
            </span>
          </div>
          <span className="rounded-xl border border-line bg-[#faf9f6] px-4 py-2.5 text-sm text-ink-950">
            {periodLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-1 gap-3">
        <div className="flex w-8 flex-col justify-between py-1 text-[10px] text-ink-600" aria-hidden>
          {[max, Math.round(max * 0.66), Math.round(max * 0.33), 0].map((value, index) => (
            <span key={index} className="text-right tabular-nums">
              {formatMinor(BigInt(Math.max(0, Math.round(value))), { decimals: false, grouping: false })}
            </span>
          ))}
        </div>
        <div className="relative flex-1 overflow-hidden rounded-bl-lg border-b border-l border-line">
          {[0.25, 0.5, 0.75].map((ratio) => (
            <div
              key={ratio}
              className="absolute inset-x-0 border-t border-dashed border-line"
              style={{ top: `${ratio * 100}%` }}
              aria-hidden
            />
          ))}
          {coords.length === 0 ? (
            <div className="flex h-full items-center justify-center px-4 text-center text-sm text-ink-600">
              No salary received yet — your cash flow will appear after the first split.
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-full w-full"
              role="img"
              aria-label={`Split cash flow across ${coords.length} executions`}
              preserveAspectRatio="none"
            >
              {coords.length > 1 ? (
                <>
                  <polygon points={`${coords[0].x},${chartBottom} ${line} ${coords[coords.length - 1].x},${chartBottom}`} fill="rgba(51,167,245,0.14)" />
                  <polyline points={line} fill="none" stroke="#33a7f5" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
                </>
              ) : null}
              {coords.map((point, index) => (
                <circle key={index} cx={point.x} cy={point.y} r="4.5" fill="#33a7f5" stroke="white" strokeWidth="2" />
              ))}
            </svg>
          )}
        </div>
      </div>

      <div className="flex justify-between gap-2 pl-11 text-[11px] text-ink-600">
        {ordered.length === 0 ? (
          <span>No executions yet</span>
        ) : (
          ordered.map((execution) => (
            <span key={execution.id} className="truncate">
              {activityDate(execution.createdAt)}
            </span>
          ))
        )}
      </div>
    </section>
  );
}

function RingSegment({
  radius,
  circumference,
  offset,
  length,
  color,
}: {
  radius: number;
  circumference: number;
  offset: number;
  length: number;
  color: string;
}) {
  return (
    <circle
      cx="100"
      cy="100"
      r={radius}
      fill="none"
      stroke={color}
      strokeWidth="16"
      strokeDasharray={`${length} ${Math.max(0, circumference - length)}`}
      strokeDashoffset={-offset}
      transform="rotate(-90 100 100)"
    />
  );
}

function PartitionPanel({
  allocated,
  remaining,
  inFlight,
  remainingPercent,
}: {
  allocated: bigint;
  remaining: bigint;
  inFlight: bigint;
  remainingPercent: number | null;
}) {
  const total = allocated + remaining + inFlight;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const arc = (value: bigint) => (total > 0n ? (Number(value) / Number(total)) * circumference : 0);
  const allocatedArc = arc(allocated);
  const inFlightArc = arc(inFlight);
  const remainingArc = arc(remaining);

  return (
    <section className="flex flex-col gap-4 rounded-[24px] border border-line bg-[#f9f9f9] p-2">
      <div className="flex items-center justify-between px-4 pt-3">
        <h2 className="text-lg text-ink-950">Salary Partition</h2>
        <Link href="/rules" className="inline-flex items-center gap-1 text-base text-brand-700 hover:text-brand-800">
          See rules
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-8 rounded-[20px] border border-line bg-white p-5">
        <div className="flex justify-center">
          <div className="relative h-[200px] w-[200px]">
            <svg viewBox="0 0 200 200" className="h-full w-full" role="img" aria-label={`Salary remaining ${formatMinor(remaining)}`}>
              <circle cx="100" cy="100" r={radius} fill="none" stroke="#ebebeb" strokeWidth="16" />
              {remainingArc > 0 ? (
                <RingSegment radius={radius} circumference={circumference} offset={0} length={remainingArc} color="#171918" />
              ) : null}
              {allocatedArc > 0 ? (
                <RingSegment radius={radius} circumference={circumference} offset={remainingArc} length={allocatedArc} color="#33a7f5" />
              ) : null}
              {inFlightArc > 0 ? (
                <RingSegment radius={radius} circumference={circumference} offset={remainingArc + allocatedArc} length={inFlightArc} color="#85caf9" />
              ) : null}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
              <span className="text-[10px] font-medium text-ink-950">Salary Remaining</span>
              <span className="font-display text-[22px] font-semibold text-ink-950">{formatMinor(remaining)}</span>
              <span className="text-[10px] text-success">
                {remainingPercent === null ? '—' : `${remainingPercent}%`} Left
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Link href="/splits" className="flex items-center gap-3 rounded-xl px-1 py-1.5 hover:bg-ink-50">
            <span className="h-[38px] w-1 rounded-sm bg-brand-500" aria-hidden />
            <span className="flex-1">
              <span className="block text-lg font-medium text-ink-950">{formatMinor(allocated)}</span>
              <span className="block text-xs text-ink-600">Allocated to wallets &amp; beneficiaries</span>
            </span>
            <ChevronRight className="h-4 w-4 text-ink-600" aria-hidden />
          </Link>
          <Link href="/settings/salary-account" className="flex items-center gap-3 rounded-xl px-1 py-1.5 hover:bg-ink-50">
            <span className="h-[38px] w-1 rounded-sm bg-ink-950" aria-hidden />
            <span className="flex-1">
              <span className="block text-lg font-medium text-ink-950">{formatMinor(remaining)}</span>
              <span className="block text-xs text-ink-600">Remaining in salary account</span>
            </span>
            <ChevronRight className="h-4 w-4 text-ink-600" aria-hidden />
          </Link>
          {inFlight > 0n ? (
            <Link href="/transactions" className="flex items-center gap-3 rounded-xl px-1 py-1.5 hover:bg-ink-50">
              <span className="h-[38px] w-1 rounded-sm bg-brand-300" aria-hidden />
              <span className="flex-1">
                <span className="block text-lg font-medium text-ink-950">{formatMinor(inFlight)}</span>
                <span className="block text-xs text-ink-600">In flight</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-600" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
