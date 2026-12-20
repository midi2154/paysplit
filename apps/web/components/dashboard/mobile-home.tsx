'use client';

import { useRef, useState } from 'react';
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
  Split,
  Wallet,
} from 'lucide-react';
import {
  formatMinor,
  type DashboardSummary,
} from '@paysplit/shared';
import { Badge, ButtonLink, StatusBadge, cn } from '@/components/ui';
import { PartitionRing, SplitCashFlowChart } from './charts';
import {
  activityDate,
  compactMoney,
  filterActivityRows,
  mediumDate,
  partitionAmounts,
  shortDate,
  type ActivityFilter,
  type ActivityRow,
} from './format';

export interface NoticeItem {
  title: string;
  body: string;
  href: string;
  action: string;
}

export interface MobileHomeProps {
  data: DashboardSummary;
  firstName?: string;
  initialsText: string;
  notices: NoticeItem[];
  noticeIndex: number;
  onNoticeIndexChange: (index: number) => void;
  balanceHidden: boolean;
  onToggleBalance: () => void;
  exporting: boolean;
  onExport: () => void;
  onRunNow: () => void;
  nextStep: { label: string; href: string } | null;
  completedSteps: number;
  totalSteps: number;
  rows: ActivityRow[];
  filter: ActivityFilter;
  onFilterChange: (filter: ActivityFilter) => void;
  query: string;
  onQueryChange: (query: string) => void;
}

function mobileHeroDate(date = new Date()): { weekday: string; rest: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const day = Number(read('day'));
  const suffix =
    day % 100 >= 11 && day % 100 <= 13
      ? 'th'
      : day % 10 === 1
        ? 'st'
        : day % 10 === 2
          ? 'nd'
          : day % 10 === 3
            ? 'rd'
            : 'th';
  return {
    weekday: `${read('weekday')},`,
    rest: `${read('month')} ${day}${suffix}, ${read('year')}`,
  };
}

function greetingForNow(date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Africa/Lagos',
    }).format(date),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function MobileHome({
  data,
  firstName,
  initialsText,
  notices,
  noticeIndex,
  onNoticeIndexChange,
  balanceHidden,
  onToggleBalance,
  exporting,
  onExport,
  onRunNow,
  nextStep,
  completedSteps,
  totalSteps,
  rows,
  filter,
  onFilterChange,
  query,
  onQueryChange,
}: MobileHomeProps) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);

  const partition = partitionAmounts(data);
  const salaryAccount = data.salaryAccount;
  const accountReady = salaryAccount?.status === 'active';
  const accountLabel = salaryAccount
    ? salaryAccount.accountNumberMasked ??
      (salaryAccount.accountNumber
        ? `••••••${salaryAccount.accountNumber.slice(-4)}`
        : 'Collection account')
    : 'Account not provisioned';
  const fundStatus = data.canRunNow
    ? { label: 'Available', tone: 'success' as const }
    : data.salaryAwaited
      ? { label: 'Awaited', tone: 'warn' as const }
      : { label: 'Unavailable', tone: 'danger' as const };
  const activeWallets = data.wallets.length;
  const targetWallets = data.wallets.filter(
    (wallet) => wallet.targetAmount && BigInt(wallet.targetAmount) > 0n,
  ).length;
  const latestExecution = data.recentExecutions[0];
  const allocatedPercent =
    latestExecution && BigInt(latestExecution.salaryAmount) > 0n
      ? Number((BigInt(latestExecution.totalAllocated) * 100n) / BigInt(latestExecution.salaryAmount))
      : null;
  const notice = notices[noticeIndex] ?? notices[0];
  const { weekday, rest } = mobileHeroDate();
  const visibleRows = filterActivityRows(rows, filter, query);
  const filters: Array<[ActivityFilter, string]> = [
    ['all', 'All'],
    ['wallets', 'Wallets'],
    ['beneficiaries', 'Beneficiaries'],
    ['splits', 'Splits'],
  ];

  const scrollToSlide = (index: number) => {
    const container = carouselRef.current;
    if (!container) return;
    const child = container.children[index] as HTMLElement | undefined;
    if (!child) return;
    container.scrollTo({ left: Math.max(0, child.offsetLeft - 16), behavior: 'smooth' });
    setSlide(index);
  };

  const onCarouselScroll = () => {
    const container = carouselRef.current;
    if (!container) return;
    const anchor = container.scrollLeft + 16;
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    Array.from(container.children).forEach((child, index) => {
      const element = child as HTMLElement;
      const distance = Math.abs(element.offsetLeft - anchor);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    setSlide(nearest);
  };

  const slides = [
    {
      key: 'balance',
      label: accountReady ? 'Salary Account Balance' : 'Unallocated Balance',
      content: (
        <div className="mobile-card flex min-h-[155px] flex-col p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-ink-950">
              {accountReady ? 'Salary Account Balance' : 'Unallocated Balance'}
            </p>
            {!accountReady ? (
              <Link
                href="/settings/salary-account"
                className="text-xs font-medium text-brand-700 underline underline-offset-2"
              >
                Configure
              </Link>
            ) : null}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <p className="font-display text-[32px] font-bold leading-none tracking-tight text-ink-950">
              {balanceHidden ? '••••••' : formatMinor(partition.salaryBalance)}
            </p>
            <button
              type="button"
              onClick={onToggleBalance}
              aria-pressed={balanceHidden}
              aria-label={balanceHidden ? 'Show salary balance' : 'Hide salary balance'}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-700 hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {balanceHidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate font-semibold text-ink-600">
              {accountReady
                ? `${accountLabel}${salaryAccount?.accountName ? ` ${salaryAccount.accountName}` : ''}`
                : `Direct deposit${salaryAccount?.bankName ? ` via ${salaryAccount.bankName}` : ' to your salary account'}`}
            </span>
            <Link
              href="/settings/salary-account"
              className="shrink-0 font-medium text-brand-700 underline underline-offset-2"
            >
              View Account Details
            </Link>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-600">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden />
            Next salary expected {shortDate(data.nextExpectedSalaryDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'split',
      label: 'Split Allocation',
      content: (
        <Link href="/splits" className="mobile-card flex min-h-[155px] flex-col p-4 transition hover:border-brand-200">
          <span className="flex items-center justify-between gap-2 text-sm text-ink-950">
            Split Allocation
            <ChevronRight className="h-4 w-4 text-ink-950" aria-hidden />
          </span>
          <span className="mt-3 font-display text-[32px] font-bold leading-none tracking-tight text-ink-950">
            {formatMinor(partition.allocated)}
          </span>
          <span className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-600">
            <span>{data.onboarding.hasActiveRule ? 'Split rules running' : 'No set rule'}</span>
            <span className={cn('font-medium', allocatedPercent !== null ? 'text-[#137A2A]' : 'text-ink-600')}>
              {allocatedPercent !== null ? `↑ ${allocatedPercent}% of Salary` : '—'}
            </span>
          </span>
        </Link>
      ),
    },
    {
      key: 'wallets',
      label: 'Total In Wallets',
      content: (
        <Link href="/wallets" className="mobile-card flex min-h-[155px] flex-col p-4 transition hover:border-brand-200">
          <span className="flex items-center justify-between gap-2 text-sm text-ink-950">
            Total In Wallets
            <ChevronRight className="h-4 w-4 text-ink-950" aria-hidden />
          </span>
          <span className="mt-3 font-display text-[32px] font-bold leading-none tracking-tight text-ink-950">
            {formatMinor(data.walletBalance)}
          </span>
          <span className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-600">
            <span>Active wallets</span>
            <span className="text-ink-950">
              {activeWallets === 0
                ? 'No wallet created'
                : targetWallets > 0
                  ? `${targetWallets} Target wallet${targetWallets === 1 ? '' : 's'}`
                  : `${activeWallets} wallet${activeWallets === 1 ? '' : 's'}`}
            </span>
          </span>
        </Link>
      ),
    },
    {
      key: 'next',
      label: 'Next Split Run',
      content: (
        <Link href="/splits" className="mobile-card flex min-h-[155px] flex-col p-4 transition hover:border-brand-200">
          <span className="flex items-center justify-between gap-2 text-sm text-ink-950">
            Next Split Run
            <ChevronRight className="h-4 w-4 text-ink-950" aria-hidden />
          </span>
          <span className="mt-3 font-display text-[32px] font-bold leading-none tracking-tight text-ink-950">
            {mediumDate(data.nextExpectedSplitDate)}
          </span>
          <span className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-600">
            <span>Fund Status</span>
            <Badge tone={fundStatus.tone}>{fundStatus.label}</Badge>
          </span>
        </Link>
      ),
    },
  ];

  return (
    <div className="-mx-4 -mt-6 bg-mobile-canvas pb-10 lg:hidden">
      {/* Dark full-bleed hero (App Design 6291:8909) */}
      <section className="relative overflow-hidden bg-hero-glow px-4 pb-[118px] pt-8 text-white">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" aria-hidden />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-300 to-[#F7C5BF] text-xs font-semibold text-ink-950 ring-2 ring-white/20"
                aria-hidden
              >
                {initialsText}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-bold leading-tight text-white">
                  {greetingForNow()}
                  {firstName ? `, ${firstName}` : ''}!
                </p>
                <p className="mt-0.5 truncate text-xs text-white/70">
                  <span className="font-medium">{weekday}</span> {rest}
                </p>
              </div>
            </div>
            <Link
              href="/notifications"
              aria-label={
                data.unreadNotifications > 0
                  ? `Notifications, ${data.unreadNotifications} unread`
                  : 'Notifications'
              }
              className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/10 backdrop-blur transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              <Bell className="h-5 w-5" aria-hidden />
              {data.unreadNotifications > 0 ? (
                <span
                  className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-[#0b0b0b]"
                  aria-hidden
                />
              ) : null}
            </Link>
          </div>

          {/* Notification card */}
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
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
            <p className="mt-3 text-sm leading-relaxed text-white">{notice.body}</p>
            <div className="mt-4 flex items-center gap-1.5" role="tablist" aria-label="Notifications">
              {notices.map((item, index) => (
                <button
                  key={item.title}
                  type="button"
                  role="tab"
                  aria-selected={index === noticeIndex}
                  aria-label={`Show notification ${index + 1}: ${item.title}`}
                  onClick={() => onNoticeIndexChange(index)}
                  className="flex h-6 w-7 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  <span
                    className={cn(
                      'h-[3px] rounded-full transition-all',
                      index === noticeIndex ? 'w-[15px] bg-brand-500' : 'w-[6px] bg-[#17415D]',
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Primary actions */}
          <div className="mb-4 mt-4 flex items-center justify-center gap-2">
            {data.canRunNow ? (
              <>
                <button
                  type="button"
                  onClick={onRunNow}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <PlayCircle className="h-4 w-4" aria-hidden />
                  Run Now
                </button>
                <button
                  type="button"
                  onClick={onExport}
                  disabled={exporting}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-sm text-white transition hover:bg-white/15 disabled:opacity-60"
                >
                  {exporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <ArrowLeftRight className="h-4 w-4" aria-hidden />
                  )}
                  Export
                </button>
              </>
            ) : (
              <Link
                href="/wallets/new"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Plus className="h-4 w-4" aria-hidden />
                Create Wallet
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="-mt-[118px] space-y-4 px-4">
        {/* Balance carousel */}
        <section aria-label="Account summary">
          <div
            ref={carouselRef}
            onScroll={onCarouselScroll}
            className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1"
          >
            {slides.map((entry, index) => (
              <div
                key={entry.key}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${slides.length}: ${entry.label}`}
                className="w-[calc(100%-32px)] shrink-0 snap-start"
              >
                {entry.content}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-center gap-2" role="tablist" aria-label="Summary cards">
            {slides.map((entry, index) => (
              <button
                key={entry.key}
                type="button"
                role="tab"
                aria-selected={slide === index}
                aria-label={`Show ${entry.label}`}
                onClick={() => scrollToSlide(index)}
                className="flex h-5 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span
                  className={cn(
                    'h-1 rounded-full transition-all',
                    slide === index ? 'w-5 bg-brand-500' : 'w-2 bg-ink-300',
                  )}
                />
              </button>
            ))}
          </div>
        </section>

        {/* Onboarding banner */}
        {nextStep ? (
          <Link
            href={nextStep.href}
            className="flex items-center gap-3 rounded-2xl border border-[#D6EDFD] bg-gradient-to-r from-white via-white to-brand-50 p-4 transition hover:border-brand-300"
          >
            <Image
              src="/figma/onboarding-doc.png"
              alt=""
              width={28}
              height={34}
              className="h-[34px] w-7 shrink-0 object-contain"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-brand-700">Complete Onboarding</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">
                {completedSteps}/{totalSteps} complete · Next: {nextStep.label}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-brand-700" aria-hidden />
          </Link>
        ) : null}

        {/* KYC attention */}
        {data.kyc.status === 'action_required' ||
        data.kyc.status === 'rejected' ||
        data.kyc.status === 'pending_review' ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-amber-950">
                  Verification: {data.kyc.status.replaceAll('_', ' ')}
                </p>
                <p className="mt-0.5 text-sm text-amber-900">
                  {data.kyc.failureReason ??
                    data.kyc.nextStep ??
                    'Continue your verification to unlock money movement.'}
                </p>
                <ButtonLink href="/onboarding/kyc" size="sm" variant="secondary" className="mt-3">
                  Review verification
                </ButtonLink>
              </div>
            </div>
          </div>
        ) : null}

        {/* Salary Partition */}
        <section className="mobile-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base text-ink-950">Salary Partition</h2>
            <Link
              href="/rules"
              className="inline-flex items-center gap-1 text-sm text-brand-700 hover:text-brand-800"
            >
              See Rules
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="mt-3 rounded-2xl border border-line p-4">
            <div className="flex justify-center">
              <PartitionRing
                walletAllocated={partition.walletAllocated}
                beneficiaryAllocated={partition.beneficiaryAllocated}
                remaining={partition.salaryBalance}
                inFlight={partition.inFlight}
                size={200}
                centerLabel="Spend Account Remainder"
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                href="/wallets"
                className="flex min-w-0 items-center gap-2 rounded-xl p-1 transition hover:bg-ink-50"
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
                className="flex min-w-0 items-center gap-2 rounded-xl p-1 transition hover:bg-ink-50"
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
                className="mt-2 flex items-center gap-2 rounded-xl border-t border-line px-1 pt-3 text-xs text-ink-600 transition hover:bg-ink-50"
              >
                <span className="h-2 w-2 rounded-full bg-brand-300" aria-hidden />
                In flight: {compactMoney(partition.inFlight)} ({formatMinor(partition.inFlight)})
              </Link>
            ) : null}
          </div>
        </section>

        {/* Cash flow chart */}
        <section className="mobile-card p-4">
          <SplitCashFlowChart
            executions={data.recentExecutions}
            periodLabel={data.periodLabel}
            compact
          />
        </section>

        {/* Recent activity */}
        <section className="mobile-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base text-ink-950">Recent Activity &amp; Splits</h2>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-sm text-brand-700 hover:text-brand-800"
            >
              View all
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <label className="relative mt-3 block">
            <span className="sr-only">Search activity</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search"
              className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </label>

          <div className="no-scrollbar -mx-1 mt-3 flex gap-1 overflow-x-auto px-1">
            {filters.map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => onFilterChange(value)}
                aria-pressed={filter === value}
                className={cn(
                  'shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  filter === value
                    ? 'bg-ink-950 text-white'
                    : 'bg-[#f5f5f5] text-ink-700 hover:text-ink-950',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {visibleRows.length === 0 ? (
            <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-4 py-8 text-center">
              <p className="text-base font-medium text-ink-950">No activity yet</p>
              <p className="mt-1 text-sm text-ink-600">Activities will be displayed here.</p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {visibleRows.slice(0, 6).map((row) => (
                <li key={row.key}>
                  <Link
                    href={row.href}
                    className="flex items-center gap-3 py-3 transition hover:bg-ink-50/60"
                  >
                    <span
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                        row.split
                          ? 'bg-ink-950 text-white'
                          : 'bg-brand-50 text-brand-700',
                      )}
                      aria-hidden
                    >
                      {row.split ? <Split className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink-950">
                        {row.title}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-600">
                        {row.category} · {activityDate(row.date)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={cn(
                          'text-sm font-medium tabular-nums',
                          row.positive ? 'text-[#137A2A]' : 'text-ink-950',
                        )}
                      >
                        {row.positive ? '+' : ''}
                        {row.amount}
                      </span>
                      <StatusBadge status={row.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link
            href="/transactions"
            className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
          >
            View Full Ledger
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </section>
      </div>
    </div>
  );
}
