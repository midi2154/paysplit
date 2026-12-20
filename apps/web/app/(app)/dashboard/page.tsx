'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarClock,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  HeartPulse,
  Loader2,
  PiggyBank,
  Plane,
  PlayCircle,
  Plus,
  Search,
  TrendingUp,
  Upload,
  Wallet as WalletIcon,
} from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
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
import { MobileHome, type NoticeItem } from '@/components/dashboard/mobile-home';
import { PartitionRing, SplitCashFlowChart } from '@/components/dashboard/charts';
import {
  activityDate,
  buildActivityRows,
  compactMoney,
  filterActivityRows,
  greeting,
  heroDate,
  initials,
  mediumDate,
  partitionAmounts,
  shortDate,
  type ActivityFilter,
} from '@/components/dashboard/format';

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const walletThemes = [
  {
    gradient: 'from-[#EAFFED] to-[#EAFFED00]',
    iconBg: 'bg-[#0F9523]',
  },
  {
    gradient: 'from-[#FFEDE8] to-[#FFEDE800]',
    iconBg: 'bg-[#FC4F24]',
  },
  {
    gradient: 'from-[#F0E5FF] to-[#F0E5FF00]',
    iconBg: 'bg-[#8A38F5]',
  },
] as const;

function walletIcon(category: string) {
  switch (category) {
    case 'travel':
      return Plane;
    case 'emergency':
      return HeartPulse;
    case 'savings':
      return PiggyBank;
    case 'investment':
      return TrendingUp;
    case 'education':
      return GraduationCap;
    default:
      return WalletIcon;
  }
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

  const rows = useMemo(() => (data ? buildActivityRows(data) : []), [data]);
  const visibleRows = useMemo(
    () => filterActivityRows(rows, filter, query),
    [rows, filter, query],
  );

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
  const initialsText = initials(me.data?.user.firstName, me.data?.user.lastName);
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

  const partition = partitionAmounts(data);
  const fundStatus = data.canRunNow
    ? { label: 'Available', tone: 'success' as const }
    : data.salaryAwaited
      ? { label: 'Awaited', tone: 'warn' as const }
      : { label: 'Unavailable', tone: 'danger' as const };

  const latestExecution = data.recentExecutions[0];
  const allocatedPercent =
    latestExecution && BigInt(latestExecution.salaryAmount) > 0n
      ? Number((BigInt(latestExecution.totalAllocated) * 100n) / BigInt(latestExecution.salaryAmount))
      : null;
  const targetWallets = data.wallets.filter(
    (wallet) => wallet.targetAmount && BigInt(wallet.targetAmount) > 0n,
  ).length;

  const notices: NoticeItem[] = [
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
    <div>
      {/* Mobile (App Design 6291:8909 / 6699:10460 / 6279:7468) */}
      <MobileHome
        data={data}
        firstName={firstName}
        initialsText={initialsText}
        notices={notices}
        noticeIndex={noticeIndex}
        onNoticeIndexChange={setNoticeIndex}
        balanceHidden={balanceHidden}
        onToggleBalance={() => setBalanceHidden((hidden) => !hidden)}
        exporting={exporting}
        onExport={exportStatement}
        onRunNow={() => setRunNowOpen(true)}
        nextStep={nextStep ? { label: nextStep.label, href: nextStep.href } : null}
        completedSteps={completed}
        totalSteps={steps.length}
        rows={rows}
        filter={filter}
        onFilterChange={setFilter}
        query={query}
        onQueryChange={setQuery}
      />

      {/* Desktop (Web App design 6003:23263) */}
      <div className="hidden space-y-5 lg:block">
        {/* Hero ------------------------------------------------------- */}
        <section className="relative -mx-9 -mt-8 overflow-hidden bg-hero-glow px-9 pb-7 pt-8 text-white">
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" aria-hidden />
          <div className="relative mx-auto flex max-w-[1368px] flex-col gap-8">
            <div className="flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <h1 className="font-display text-[38px] font-normal leading-tight text-white">
                  {greeting()}
                  {firstName ? `, ${firstName}` : ''}!
                </h1>
                <p className="mt-2 text-base text-ink-300">
                  <span className="font-medium text-white">{weekdayLabel},</span>
                  {dateLabel}
                </p>
              </div>

              <div className="flex w-full flex-col gap-4 xl:w-[470px] xl:items-end">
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
                      {notice.action === 'Continue' ? 'View' : notice.action}
                      <ChevronRight className="h-4 w-4" aria-hidden />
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
                        className="flex h-6 w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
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
                      <Upload className="h-4 w-4" aria-hidden />
                    )}
                    Export
                  </button>
                  {data.canRunNow ? (
                    <Button
                      size="lg"
                      onClick={() => setRunNowOpen(true)}
                      icon={<PlayCircle className="h-4 w-4" />}
                    >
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
                <p className="font-display text-[50px] font-bold leading-none tracking-tight text-ink-950">
                  {balanceHidden ? '••••••' : formatMinor(partition.salaryBalance)}
                </p>
                <button
                  type="button"
                  onClick={() => setBalanceHidden((hidden) => !hidden)}
                  aria-pressed={balanceHidden}
                  aria-label={balanceHidden ? 'Show salary balance' : 'Hide salary balance'}
                  className="grid h-9 w-9 place-items-center rounded-lg text-ink-600 hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {balanceHidden ? <EyeOff className="h-7 w-7" /> : <Eye className="h-7 w-7" />}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-semibold tabular-nums text-ink-600">
                  {accountLabel ? `${accountLabel} ` : ''}
                  {salaryAccount?.accountName ?? ''}
                </span>
                <Link
                  href="/settings/salary-account"
                  className="font-medium text-brand-700 underline underline-offset-2"
                >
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
              {partition.inFlight > 0n ? (
                <p className="mt-2 text-xs text-ink-600">
                  In flight: {formatMinor(partition.inFlight)}
                </p>
              ) : null}
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <Link
                href="/splits"
                className="group flex h-[168px] flex-col justify-between rounded-2xl border border-[#D6EDFD] bg-gradient-to-b from-[#EAF6FF] to-[#EAF6FF00] p-5 transition hover:border-brand-300"
              >
                <span className="flex items-center justify-between gap-2 text-sm text-ink-950">
                  Split Allocation
                  <ChevronRight
                    className="h-4 w-4 text-ink-950 transition group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
                <span className="font-display text-[32px] font-bold leading-none tracking-tight text-ink-950">
                  {formatMinor(partition.allocated)}
                </span>
                <span className="flex items-center justify-between gap-2 text-xs text-ink-600">
                  <span>{data.onboarding.hasActiveRule ? 'Split rules running' : 'No set rule'}</span>
                  <span
                    className={cn(
                      'font-medium',
                      allocatedPercent !== null ? 'text-[#137A2A]' : 'text-ink-600',
                    )}
                  >
                    {allocatedPercent !== null ? `↑ ${allocatedPercent}% of Salary` : '—'}
                  </span>
                </span>
              </Link>

              <Link
                href="/wallets"
                className="group flex h-[168px] flex-col justify-between rounded-2xl border border-[#D6EDFD] bg-gradient-to-b from-[#EAF6FF] to-[#EAF6FF00] p-5 transition hover:border-brand-300"
              >
                <span className="flex items-center justify-between gap-2 text-sm text-ink-950">
                  Total in Wallets
                  <ChevronRight
                    className="h-4 w-4 text-ink-950 transition group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
                <span className="font-display text-[32px] font-bold leading-none tracking-tight text-ink-950">
                  {formatMinor(data.walletBalance)}
                </span>
                <span className="flex items-center justify-between gap-2 text-xs text-ink-600">
                  <span>Active wallets</span>
                  <span className="text-ink-950">
                    {data.wallets.length === 0
                      ? 'No wallet created'
                      : targetWallets > 0
                        ? `${targetWallets} Target wallet${targetWallets === 1 ? '' : 's'}`
                        : `${data.wallets.length} wallet${data.wallets.length === 1 ? '' : 's'}`}
                  </span>
                </span>
              </Link>

              <Link
                href="/splits"
                className="group flex h-[168px] flex-col justify-between rounded-2xl border border-[#D6EDFD] bg-gradient-to-b from-[#EAF6FF] to-[#EAF6FF00] p-5 transition hover:border-brand-300"
              >
                <span className="flex items-center justify-between gap-2 text-sm text-ink-950">
                  Expected Next Split Run
                  <ChevronRight
                    className="h-4 w-4 text-ink-950 transition group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
                <span className="font-display text-[32px] font-bold leading-none tracking-tight text-ink-950">
                  {mediumDate(data.nextExpectedSplitDate)}
                </span>
                <span className="flex items-center justify-between gap-2 text-xs text-ink-600">
                  <span>Fund Status:</span>
                  <Badge tone={fundStatus.tone}>{fundStatus.label}</Badge>
                </span>
              </Link>
            </div>
          </div>

          {/* Panels -------------------------------------------------- */}
          <div className="rounded-[32px] border border-line bg-white p-4">
            <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
              <div className="flex min-h-[460px] flex-col rounded-[20px] px-4 pb-4 pt-3">
                <SplitCashFlowChart
                  executions={data.recentExecutions}
                  periodLabel={data.periodLabel}
                />
              </div>

              <section className="flex flex-col gap-4 rounded-[24px] border border-line bg-[#f9f9f9] p-2">
                <div className="flex items-center justify-between px-4 pt-3">
                  <h2 className="text-lg text-ink-950">Salary Partition</h2>
                  <Link
                    href="/rules"
                    className="inline-flex items-center gap-1 text-base text-brand-700 hover:text-brand-800"
                  >
                    See rules
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-8 rounded-[20px] border border-line bg-white p-5">
                  <div className="flex justify-center">
                    <PartitionRing
                      walletAllocated={partition.walletAllocated}
                      beneficiaryAllocated={partition.beneficiaryAllocated}
                      remaining={partition.salaryBalance}
                      inFlight={partition.inFlight}
                      size={200}
                      centerLabel="Salary Remaining"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-7">
                      <Link
                        href="/wallets"
                        className="flex min-w-0 items-center gap-2.5 rounded-xl p-1 transition hover:bg-ink-50"
                      >
                        <span className="h-[38px] w-1 shrink-0 rounded-sm bg-brand-500" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-lg font-medium text-ink-950">
                            {formatMinor(partition.walletAllocated)}
                          </span>
                          <span className="block text-xs text-ink-600">Wallets</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-ink-600" aria-hidden />
                      </Link>
                      <Link
                        href="/beneficiaries"
                        className="flex min-w-0 items-center gap-2.5 rounded-xl p-1 transition hover:bg-ink-50"
                      >
                        <span className="h-[38px] w-1 shrink-0 rounded-sm bg-ink-950" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-lg font-medium text-ink-950">
                            {formatMinor(partition.beneficiaryAllocated)}
                          </span>
                          <span className="block text-xs text-ink-600">Beneficiaries</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-ink-600" aria-hidden />
                      </Link>
                    </div>
                    {partition.inFlight > 0n ? (
                      <Link
                        href="/transactions"
                        className="flex items-center gap-2.5 rounded-xl border-t border-line px-1 pt-2 text-xs text-ink-600 transition hover:bg-ink-50"
                      >
                        <span className="h-2 w-2 rounded-full bg-brand-300" aria-hidden />
                        In flight: {compactMoney(partition.inFlight)} ({formatMinor(partition.inFlight)})
                      </Link>
                    ) : null}
                  </div>
                </div>
              </section>
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_420px]">
              {/* Recent activity */}
              <section className="flex flex-col rounded-[24px] border border-line bg-[#f9f9f9] p-2">
                <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <h2 className="flex-1 text-lg text-ink-950">Recent Activity &amp; Splits</h2>
                  <label className="relative block w-full sm:w-[170px]">
                    <span className="sr-only">Search activity</span>
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                      aria-hidden
                    />
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Search"
                      className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                    />
                  </label>
                  <div
                    className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-[#e4e4e445] p-0.5"
                    role="group"
                    aria-label="Filter activity"
                  >
                    {(
                      [
                        ['all', 'All Transactions'],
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
                          'rounded-[10px] px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                          filter === value
                            ? 'bg-white text-ink-950 shadow-sm'
                            : 'text-ink-700 hover:text-ink-950',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-1 flex-col overflow-hidden rounded-[20px] border border-line bg-white">
                  <div className="hidden grid-cols-[minmax(0,1fr)_120px_110px_110px_110px_18px] items-center gap-4 border-b border-line px-4 py-3 text-xs text-ink-600 sm:grid">
                    <span>Destination / Rule</span>
                    <span>Category</span>
                    <span>Date</span>
                    <span>Status</span>
                    <span>Amount</span>
                    <span className="sr-only">Open</span>
                  </div>
                  {visibleRows.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
                      <p className="text-xl font-medium text-ink-950">No activity yet</p>
                      <p className="mt-1.5 text-[15px] text-ink-950">Activities will be displayed here.</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-line">
                      {visibleRows.slice(0, 5).map((row) => (
                        <li key={row.key}>
                          <Link
                            href={row.href}
                            className="grid grid-cols-1 gap-2 px-4 py-3 transition hover:bg-ink-50 sm:grid-cols-[minmax(0,1fr)_120px_110px_110px_110px_18px] sm:items-center sm:gap-4"
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-brand-50 text-brand-700" aria-hidden>
                                {row.split ? (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                ) : (
                                  <WalletIcon className="h-3.5 w-3.5" />
                                )}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate text-sm text-ink-950">{row.title}</span>
                                <span className="mt-0.5 block text-xs text-ink-600 sm:hidden">
                                  {row.category} · {activityDate(row.date)}
                                </span>
                              </span>
                            </span>
                            <span className="hidden sm:block">
                              <span className="inline-flex w-fit items-center rounded-lg border border-line bg-[#f9f9f9] px-3 py-1 text-sm text-ink-950">
                                {row.category}
                              </span>
                            </span>
                            <span className="hidden text-sm text-ink-950 sm:block">
                              {activityDate(row.date)}
                            </span>
                            <span className="hidden sm:block">
                              <StatusBadge status={row.status} />
                            </span>
                            <span
                              className={cn(
                                'text-sm font-medium tabular-nums sm:text-right',
                                row.positive ? 'text-[#137A2A]' : 'text-brand-700',
                              )}
                            >
                              {row.positive ? '+' : ''}
                              {row.amount}
                            </span>
                            <ChevronRight className="hidden h-4 w-4 text-ink-600 sm:block" aria-hidden />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-sm">
                    <span className="text-ink-600">
                      Showing {Math.min(visibleRows.length, 5)} of {visibleRows.length} activity{' '}
                      {visibleRows.length === 1 ? 'entry' : 'entries'}
                    </span>
                    <Link
                      href="/transactions"
                      className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                    >
                      View Full Ledger
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                </div>
              </section>

              {/* Wallets */}
              <section className="flex flex-col rounded-[24px] border border-line bg-[#f9f9f9] p-2">
                <div className="flex items-center justify-between px-4 py-3">
                  <h2 className="text-lg text-ink-950">Wallets</h2>
                  <Link
                    href="/wallets"
                    className="text-brand-700 hover:text-brand-800"
                    aria-label="Open wallets"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden />
                  </Link>
                </div>
                <div className="flex flex-1 flex-col rounded-[20px] border border-line bg-white p-3">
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
                    <ul className="flex flex-col [&>li+li]:-mt-3">
                      {data.wallets.slice(0, 3).map((wallet, index) => {
                        const theme = walletThemes[index % walletThemes.length];
                        const Icon = walletIcon(wallet.category);
                        return (
                          <li key={wallet.id} className="relative">
                            <Link
                              href={`/wallets/${wallet.id}`}
                              style={{ zIndex: 3 - index }}
                              className={cn(
                                'relative flex items-center justify-between gap-4 rounded-[22px] bg-gradient-to-b px-4 py-4 shadow-[0_4px_24px_rgba(0,0,0,0.06)] transition hover:brightness-[0.98]',
                                theme.gradient,
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                <span
                                  className={cn(
                                    'grid h-[39px] w-[39px] shrink-0 place-items-center rounded-md text-white',
                                    theme.iconBg,
                                  )}
                                  aria-hidden
                                >
                                  <Icon className="h-5 w-5" />
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-medium text-ink-950">
                                    {wallet.name}
                                  </span>
                                  <span className="block text-xs capitalize text-ink-600">
                                    {wallet.category}
                                  </span>
                                </span>
                              </span>
                              <span className="shrink-0 text-lg text-ink-950 tabular-nums">
                                {formatMinor(wallet.balance)}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            </div>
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
