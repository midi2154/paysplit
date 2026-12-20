'use client';

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight,
  ListTree,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Target,
  Trash2,
} from 'lucide-react';
import {
  runAllocation,
  type Allocation,
  type EngineRule,
  type SplitRule,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useDashboard, useRules } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { MobileHeader } from '@/components/mobile';
import {
  Button,
  ButtonLink,
  Dialog,
  ErrorState,
  Skeleton,
  StatusBadge,
  cn,
} from '@/components/ui';
import { AllocationBar, MobileAllocationTiles } from '@/components/rules/allocation-bar';
import {
  formatCreatedAt,
  formatRuleMinor,
  ruleAmountLabel,
  ruleCategoryLabel,
  ruleMethodShortLabel,
} from '@/components/rules/shared';

const tabs = [
  { key: undefined, label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
] as const;

function FilterTabs({
  value,
  onChange,
  label,
}: {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  label: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + tabs.length) % tabs.length;
    onChange(tabs[next].key);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex items-center rounded-xl border border-line bg-[#E4E4E445] p-0.5"
    >
      {tabs.map((tab, index) => {
        const selected = value === tab.key;
        return (
          <button
            key={tab.label}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-current={selected ? 'page' : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.key)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'h-[36px] rounded-[10px] px-3 text-sm transition focus-visible:ring-2 focus-visible:ring-brand-500',
              selected
                ? 'bg-white font-medium text-ink-950 shadow-sm'
                : 'text-ink-700 hover:text-ink-950',
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function RuleActions({
  rule,
  busy,
  onToggle,
  onDelete,
}: {
  rule: SplitRule;
  busy: boolean;
  onToggle: (rule: SplitRule) => void;
  onDelete: (rule: SplitRule) => void;
}) {
  const active = rule.status === 'active';
  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => onToggle(rule)}
        disabled={busy}
        aria-label={`${active ? 'Pause' : 'Activate'} ${rule.name}`}
        title={active ? 'Pause rule' : 'Activate rule'}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-700 transition hover:bg-ink-100 hover:text-ink-950 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden />
        ) : active ? (
          <Pause className="h-[18px] w-[18px]" aria-hidden />
        ) : (
          <Play className="h-[18px] w-[18px]" aria-hidden />
        )}
      </button>
      <Link
        href={`/rules/${rule.id}?edit=1`}
        aria-label={`Edit ${rule.name}`}
        title="Edit rule"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-700 transition hover:bg-ink-100 hover:text-ink-950 focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Pencil className="h-[18px] w-[18px]" aria-hidden />
      </Link>
      <button
        type="button"
        onClick={() => onDelete(rule)}
        aria-label={`Delete ${rule.name}`}
        title="Delete rule"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-danger transition hover:bg-danger/10 focus-visible:ring-2 focus-visible:ring-danger"
      >
        <Trash2 className="h-[18px] w-[18px]" aria-hidden />
      </button>
    </div>
  );
}

function MobileRuleCard({ rule }: { rule: SplitRule }) {
  return (
    <Link
      href={`/rules/${rule.id}`}
      className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E4E4]/70 bg-white px-2.5 py-4 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-brand-700"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink-950">{rule.name}</span>
        <span className="mt-1 block truncate text-xs text-[#9E9E9E]">
          {rule.destinationName ?? 'Destination removed'}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {rule.status !== 'active' ? (
          <span className="rounded-full bg-ink-100 px-2 py-1 text-[11px] font-medium capitalize text-ink-700">
            {rule.status}
          </span>
        ) : null}
        <span className="rounded-full bg-[#EEF5F0] px-2 py-1 text-xs font-medium text-[#589E67]">
          {ruleMethodShortLabel(rule)}
        </span>
        <ChevronRight className="h-[18px] w-[18px] text-ink-300" aria-hidden />
      </span>
    </Link>
  );
}

export default function RulesPage() {
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SplitRule | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const dashboard = useDashboard();
  const allRules = useRules();
  const rules = useRules(status);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const baselineMinor = useMemo(() => {
    if (!dashboard.data) return 0n;
    try {
      return BigInt(dashboard.data.salaryReceivedPeriod);
    } catch {
      return 0n;
    }
  }, [dashboard.data]);

  const activeRules = useMemo(
    () => (allRules.data ?? []).filter((rule) => rule.status === 'active'),
    [allRules.data],
  );

  const projection = useMemo(() => {
    if (baselineMinor <= 0n || activeRules.length === 0) return null;
    const engineRules: EngineRule[] = activeRules.map((rule) => ({
      id: rule.id,
      name: rule.name,
      method: rule.method,
      value: BigInt(rule.value),
      priority: rule.priority,
      createdAt: rule.createdAt,
      destinationType: rule.destinationType,
      destinationId: rule.destinationId,
    }));
    try {
      return runAllocation({ salaryMinor: baselineMinor, rules: engineRules });
    } catch {
      return null;
    }
  }, [activeRules, baselineMinor]);

  const segments = useMemo(
    () =>
      (projection?.allocations ?? [])
        .filter((allocation: Allocation) => allocation.allocated > 0n)
        .map((allocation: Allocation) => ({
          id: allocation.ruleId,
          name: allocation.ruleName,
          allocated: allocation.allocated,
        })),
    [projection],
  );

  const skippedCount =
    projection?.allocations.filter((allocation) => allocation.status === 'skipped_insufficient_funds')
      .length ?? 0;
  const plannedAllocated = projection?.totalAllocated ?? 0n;
  const plannedRemaining = projection?.remainderMinor ?? baselineMinor;
  const progressPercent =
    baselineMinor > 0n ? Number((plannedAllocated * 100n) / baselineMinor) : 0;

  const visibleRules = useMemo(() => {
    const list = rules.data ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((rule) =>
      [
        rule.name,
        rule.destinationName ?? '',
        rule.destinationCategory ?? '',
        rule.destinationType,
        rule.method,
        rule.status,
        String(rule.priority),
        ruleAmountLabel(rule),
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [rules.data, query]);

  const toggleRule = async (rule: SplitRule) => {
    setBusyId(rule.id);
    try {
      if (rule.status === 'active') {
        await api.rules.pause(rule.id);
      } else {
        await api.rules.activate(rule.id);
      }
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: rule.status === 'active' ? 'Rule paused' : 'Rule activated',
        description:
          rule.status === 'active'
            ? 'Future split executions will skip this rule.'
            : 'It will run on the next confirmed salary split.',
      });
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Could not update the rule',
        description: errorMessage(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const openDelete = (rule: SplitRule) => {
    setDeleteError(null);
    setDeleteTarget(rule);
  };

  const removeRule = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.rules.remove(deleteTarget.id);
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Rule deleted',
        description: 'Historical executions, transactions and receipts remain available.',
      });
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const isFirstRun = allRules.isSuccess && (allRules.data?.length ?? 0) === 0;
  const hasFilter = Boolean(query.trim()) || Boolean(status);
  const totalCount = rules.data?.length ?? 0;

  const allocationWarnings = (
    <>
      {skippedCount > 0 ? (
        <p
          className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900"
          role="status"
        >
          {skippedCount} active rule{skippedCount === 1 ? '' : 's'} cannot be fully funded from this
          baseline and would be skipped whole. Lower the amount or add salary.
        </p>
      ) : null}
      {baselineMinor > 0n && activeRules.length === 0 ? (
        <p className="mt-3 text-xs text-ink-600">
          No active rules yet.{' '}
          <Link href="/rules/new" className="font-medium text-brand-700 hover:underline">
            Add a rule
          </Link>{' '}
          to start allocating each payday.
        </p>
      ) : null}
    </>
  );

  return (
    <div className="-mx-4 bg-mobile-canvas px-4 pb-10 lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-0">
      <MobileHeader title="Split Rules" />

      {/* ---------------------------- Mobile (App Design 6334:11769) ---------------------------- */}
      <div className="lg:hidden">
        <section
          aria-label="Allocation progress"
          className="rounded-[20px] border border-[#D6EDFD]/60 bg-gradient-to-b from-[#EAF6FF] to-transparent p-4"
        >
          <AllocationBar
            segments={segments}
            baselineMinor={baselineMinor}
            remainderMinor={plannedRemaining}
            percent={progressPercent}
            variant="mobile"
          />
          <MobileAllocationTiles
            baselineMinor={baselineMinor}
            allocatedMinor={plannedAllocated}
            remainderMinor={plannedRemaining}
          />
          {allocationWarnings}
        </section>

        <section aria-labelledby="mobile-rules-heading" className="mt-8">
          <h2 id="mobile-rules-heading" className="text-sm font-medium text-ink-950">
            Salary Rules
          </h2>
          <div className="mt-3 flex items-center justify-between gap-3">
            <FilterTabs value={status} onChange={setStatus} label="Filter salary rules" />
            <Link
              href="/rules/new"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add New Rule
            </Link>
          </div>

          <div className="mt-3">
            {rules.isLoading ? (
              <div className="space-y-3" aria-busy="true" aria-label="Loading rules">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-[68px] rounded-xl" />
                ))}
              </div>
            ) : rules.isError ? (
              <ErrorState onRetry={() => rules.refetch()} />
            ) : visibleRules.length === 0 ? (
              <div className="mobile-card flex flex-col items-center px-5 py-8 text-center">
                <span
                  className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600"
                  aria-hidden
                >
                  {isFirstRun && !hasFilter ? (
                    <ListTree className="h-5 w-5" />
                  ) : (
                    <Search className="h-5 w-5" />
                  )}
                </span>
                <p className="mt-3 text-sm font-medium text-ink-950">
                  {isFirstRun && !hasFilter
                    ? 'No split rules yet'
                    : status
                      ? `No ${status} rules`
                      : 'No rules to show'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">
                  {isFirstRun && !hasFilter
                    ? 'A rule tells PaySplit how much to send to one wallet or beneficiary on payday.'
                    : 'Switch to another filter or create a new rule.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {visibleRules.map((rule) => (
                  <li key={rule.id}>
                    <MobileRuleCard rule={rule} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* ---------------------------- Desktop (Web App design 6057:29667) ---------------------------- */}
      <div className="hidden lg:block">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="font-display text-[30px] font-normal leading-8 tracking-[0.002em] text-ink-950">Split Rules</h1>
            <nav aria-label="Breadcrumb" className="mt-2 flex items-center gap-2 text-sm">
              <Link href="/dashboard" className="text-brand-700 transition hover:text-brand-800">
                Dashboard
              </Link>
              <span className="text-ink-400" aria-hidden>
                /
              </span>
              <span aria-current="page" className="text-ink-600">
                Split Rules
              </span>
            </nav>
          </div>
          <ButtonLink
            href="/rules/new"
            className="h-12 rounded-xl !bg-brand-700 px-5 text-white hover:!bg-brand-800"
            icon={<Plus className="h-4 w-4" aria-hidden />}
          >
            Add New Rule
          </ButtonLink>
        </div>

        <section
          aria-label="Allocation summary"
          className="mt-4 overflow-hidden rounded-[32px] border border-line bg-white px-4 pb-5 pt-4"
        >
          <div className="rounded-[20px] bg-gradient-to-b from-[#EAF6FF] to-white p-6 xl:p-[30px]">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs text-[#555653]">Monthly Salary Baseline</p>
                <p className="mt-1.5 font-display text-[30px] font-semibold leading-none tabular-nums text-ink-950">
                  {formatRuleMinor(baselineMinor)}
                </p>
                <p className="mt-2 text-xs text-ink-500">
                  {baselineMinor > 0n
                    ? `${dashboard.data?.periodLabel ?? 'This month'} salary received`
                    : 'No confirmed salary this month yet'}
                </p>
              </div>
              <div className="flex flex-wrap gap-8 sm:gap-12">
                <div>
                  <p className="text-xs text-[#555653]">Total Allocated</p>
                  <p className="mt-1.5 text-lg font-semibold leading-tight tabular-nums text-ink-950">
                    {formatRuleMinor(plannedAllocated)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#555653]">Spend Account Remainder</p>
                  <p className="mt-1.5 text-lg font-semibold leading-tight tabular-nums text-[#0F9523]">
                    {formatRuleMinor(plannedRemaining)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <AllocationBar
                segments={segments}
                baselineMinor={baselineMinor}
                remainderMinor={plannedRemaining}
                percent={progressPercent}
                variant="desktop"
              />
            </div>
            {allocationWarnings}
          </div>
        </section>

        {isFirstRun && !hasFilter ? (
          <section className="mt-4 rounded-[28px] border border-line bg-[#F9F9F9] p-2">
            <div className="flex flex-col items-center justify-center rounded-[20px] border border-line bg-white px-6 py-12 text-center">
              <span
                className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"
                aria-hidden
              >
                <ListTree className="h-5 w-5" />
              </span>
              <p className="mt-4 text-xl font-medium text-ink-950">No split rules yet</p>
              <p className="mt-1.5 max-w-md text-sm text-ink-600">
                A rule tells PaySplit how much to allocate to one wallet or beneficiary. Rules execute
                in priority order when salary is confirmed.
              </p>
              <ButtonLink
                href="/rules/new"
                className="mt-5 !bg-brand-700 text-white hover:!bg-brand-800"
                icon={<Plus className="h-4 w-4" aria-hidden />}
              >
                Add New Rule
              </ButtonLink>
            </div>
          </section>
        ) : (
          <section
            aria-labelledby="all-rules-heading"
            className="mt-4 rounded-[28px] border border-line bg-[#F9F9F9] p-2"
          >
            <div className="flex items-center gap-3 px-4 py-2">
              <h2 id="all-rules-heading" className="flex-1 text-lg font-normal text-ink-950">
                All Salary Rules
              </h2>
              <label className="relative block">
                <span className="sr-only">Search split rules</span>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                  aria-hidden
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search"
                  className="h-10 w-[146px] rounded-xl border border-line bg-[#f9f9f9] pl-9 pr-3 text-sm text-ink-950 placeholder:text-ink-500 transition focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                />
              </label>
              <FilterTabs value={status} onChange={setStatus} label="Filter salary rules" />
            </div>

            <div className="mt-2 overflow-hidden rounded-[20px] border border-line bg-white">
              {rules.isLoading ? (
                <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading rules">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-11 rounded-xl" />
                  ))}
                </div>
              ) : rules.isError ? (
                <div className="p-4">
                  <ErrorState onRetry={() => rules.refetch()} />
                </div>
              ) : visibleRules.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <span
                    className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"
                    aria-hidden
                  >
                    <Search className="h-5 w-5" />
                  </span>
                  <p className="mt-4 text-xl font-medium text-ink-950">
                    {query.trim()
                      ? 'No rules match your search'
                      : status
                        ? `No ${status} rules`
                        : 'No rules to show'}
                  </p>
                  <p className="mt-1.5 max-w-sm text-sm text-ink-600">
                    {query.trim()
                      ? 'Try a different name, destination, category or priority.'
                      : 'Create a rule, or switch to another filter to see the rest of your rules.'}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {query.trim() ? (
                      <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                        Clear search
                      </Button>
                    ) : null}
                    <ButtonLink
                      href="/rules/new"
                      size="sm"
                      className="!bg-brand-700 text-white hover:!bg-brand-800"
                      icon={<Plus className="h-4 w-4" aria-hidden />}
                    >
                      Add rule
                    </ButtonLink>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] border-collapse text-left">
                    <thead>
                      <tr className="h-[46px] border-b border-line text-xs text-[#555653]">
                        <th scope="col" className="w-[23%] px-3.5 font-normal">
                          Rule Name
                        </th>
                        <th scope="col" className="w-[22%] px-3.5 font-normal">
                          Destination
                        </th>
                        <th scope="col" className="w-[13%] px-3.5 font-normal">
                          Method
                        </th>
                        <th scope="col" className="w-[17%] px-3.5 font-normal">
                          Date Created
                        </th>
                        <th scope="col" className="w-[15%] px-3.5 font-normal">
                          Allocated This Month
                        </th>
                        <th scope="col" className="w-[10%] px-3.5 text-right font-normal">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRules.map((rule) => (
                        <tr
                          key={rule.id}
                          className="h-[50px] border-b border-line last:border-0 transition hover:bg-ink-50/60"
                        >
                          <th scope="row" className="px-3.5 py-2 text-left font-normal">
                            <span className="flex min-w-0 items-center gap-2">
                              <Link
                                href={`/rules/${rule.id}`}
                                className="truncate text-sm text-ink-950 transition hover:text-brand-700"
                              >
                                {rule.name}
                              </Link>
                              {rule.status !== 'active' ? (
                                <StatusBadge status={rule.status} />
                              ) : null}
                            </span>
                          </th>
                          <td className="px-3.5 py-2 text-sm text-ink-950">
                            <span
                              className="block truncate"
                              title={[
                                rule.destinationName ?? 'Destination removed',
                                rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary',
                                rule.destinationCategory ? ruleCategoryLabel(rule) : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            >
                              {rule.destinationName ?? 'Destination removed'}
                            </span>
                          </td>
                          <td
                            className="px-3.5 py-2 text-sm text-ink-950 tabular-nums"
                            title={rule.method === 'fixed' ? 'Fixed amount' : 'Percentage of salary'}
                          >
                            {ruleAmountLabel(rule)}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2 text-sm text-ink-950">
                            {formatCreatedAt(rule.createdAt)}
                          </td>
                          <td className="px-3.5 py-2 text-sm font-medium text-ink-950 tabular-nums">
                            {rule.lastExecution
                              ? formatRuleMinor(rule.lastExecution.allocated)
                              : '—'}
                          </td>
                          <td className="px-3.5 py-2">
                            <RuleActions
                              rule={rule}
                              busy={busyId === rule.id}
                              onToggle={toggleRule}
                              onDelete={openDelete}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm text-ink-600">
              <span>
                Showing {visibleRules.length} of {totalCount}
                {status ? ` ${status}` : ''} salary rule{totalCount === 1 ? '' : 's'}
              </span>
              <Link
                href="/rules/new"
                className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden /> Add rule
              </Link>
            </div>

            <div className="flex items-start gap-2.5 rounded-b-[20px] border-t border-line bg-white px-4 py-3 text-xs leading-relaxed text-ink-600">
              <Target className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
              <p>
                Priority 1 runs first. Equal priorities break by earliest creation. A rule that cannot
                be fully funded is skipped whole and later rules still run against the remaining
                balance.
              </p>
            </div>
          </section>
        )}
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Delete this rule?"
        description="Future splits will not use it. Historical executions, transactions and receipts stay available."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Keep rule
            </Button>
            <Button variant="danger" onClick={removeRule} loading={deleting}>
              Delete rule
            </Button>
          </>
        }
      >
        {deleteError ? (
          <p
            className="mb-3 rounded-xl border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {deleteError}
          </p>
        ) : null}
        <p className="text-sm text-ink-600">
          Deletion is soft: the rule is removed from future runs but its history is retained.
          {deleteTarget ? (
            <>
              {' '}
              You are deleting <span className="font-medium text-ink-950">{deleteTarget.name}</span>.
            </>
          ) : null}
        </p>
      </Dialog>
    </div>
  );
}
