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
  CATEGORY_LABELS,
  formatBps,
  formatMinor,
  runAllocation,
  type Allocation,
  type EngineRule,
  type SplitRule,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useDashboard, useRules } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  ButtonLink,
  Dialog,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  cn,
} from '@/components/ui';

const tabs = [
  { key: undefined, label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'draft', label: 'Draft' },
] as const;

const segmentStyles = [
  'bg-brand-500',
  'bg-[#1ccfc7]',
  'bg-ink-950',
  'bg-brand-800',
  'bg-brand-600',
  'bg-brand-300',
  'bg-[#8b7cf6]',
];

const iconButtonClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-600 transition hover:bg-ink-50 hover:text-ink-950 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50';

function ruleAmount(rule: SplitRule): string {
  return rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value));
}

function ruleMethodLabel(rule: SplitRule): string {
  return rule.method === 'fixed' ? 'Fixed amount' : 'Percent of salary';
}

function categoryLabel(rule: SplitRule): string {
  if (!rule.destinationCategory) return '—';
  return CATEGORY_LABELS[rule.destinationCategory] ?? rule.destinationCategory;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not scheduled';
  const date = new Date(value.length <= 10 ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return 'Not scheduled';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(date);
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
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => onToggle(rule)}
        disabled={busy}
        aria-label={`${active ? 'Pause' : 'Activate'} ${rule.name}`}
        title={active ? 'Pause rule' : 'Activate rule'}
        className={iconButtonClass}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : active ? (
          <Pause className="h-4 w-4" aria-hidden />
        ) : (
          <Play className="h-4 w-4" aria-hidden />
        )}
      </button>
      <Link
        href={`/rules/${rule.id}?edit=1`}
        aria-label={`Edit ${rule.name}`}
        title="Edit rule"
        className={iconButtonClass}
      >
        <Pencil className="h-4 w-4" aria-hidden />
      </Link>
      <button
        type="button"
        onClick={() => onDelete(rule)}
        aria-label={`Delete ${rule.name}`}
        title="Delete rule"
        className={cn(iconButtonClass, 'hover:border-danger/30 hover:text-danger')}
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

export default function RulesPage() {
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SplitRule | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
        .map((allocation: Allocation, index: number) => ({
          allocation,
          color: segmentStyles[index % segmentStyles.length],
        }))
        .filter((segment) => segment.allocation.allocated > 0n),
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
        ruleAmount(rule),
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

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + tabs.length) % tabs.length;
    setStatus(tabs[next].key);
    tabRefs.current[next]?.focus();
  };

  const nextRunDate = dashboard.data?.nextExpectedSplitDate ?? null;
  const isFirstRun = allRules.isSuccess && (allRules.data?.length ?? 0) === 0;
  const hasFilter = Boolean(query.trim()) || Boolean(status);
  const segmentWidth = (value: bigint) =>
    baselineMinor > 0n ? `${(Number(value) / Number(baselineMinor)) * 100}%` : '0%';

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-xs text-ink-600">
        <Link href="/dashboard" className="font-medium transition hover:text-ink-950">
          Dashboard
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <span aria-current="page" className="font-medium text-ink-950">
          Split Rules
        </span>
      </nav>

      <PageHeader
        title="Split Rules"
        description="Your instructions for each payday. Rules run in priority order; a destination can have only one rule."
        actions={
          <ButtonLink href="/rules/new" icon={<Plus className="h-4 w-4" aria-hidden />}>
            Add New Rule
          </ButtonLink>
        }
      />

      <section className="mb-5 overflow-hidden rounded-[28px] border border-line bg-white p-2">
        <div className="rounded-[22px] bg-gradient-to-b from-[#f3faff] to-white p-5 sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-600">
                Monthly Salary Baseline
              </p>
              <p className="mt-2 font-display text-[30px] font-semibold leading-none tabular-nums text-ink-950 sm:text-[40px]">
                {formatMinor(baselineMinor)}
              </p>
              <p className="mt-2 text-xs text-ink-600">
                {baselineMinor > 0n
                  ? `${dashboard.data?.periodLabel ?? 'This month'} salary received`
                  : 'No confirmed salary this month yet'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-10">
              <div>
                <p className="text-xs text-ink-600">Planned allocation</p>
                <p className="mt-1.5 font-display text-[22px] font-semibold leading-none tabular-nums text-ink-950 sm:text-[26px]">
                  {formatMinor(plannedAllocated)}
                </p>
                <p className="mt-1 text-[11px] text-ink-600">
                  {activeRules.length} active rule{activeRules.length === 1 ? '' : 's'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-600">Unallocated</p>
                <p className="mt-1.5 font-display text-[22px] font-semibold leading-none tabular-nums text-[#137333] sm:text-[26px]">
                  {formatMinor(plannedRemaining)}
                </p>
                <p className="mt-1 text-[11px] text-ink-600">Stays in your salary account</p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-ink-600">
              Allocation Progress:{' '}
              <span className="font-semibold text-ink-950">{progressPercent}% of Salary</span>
            </p>
            <p className="text-ink-600">
              <span className="tabular-nums">{formatMinor(plannedRemaining)}</span> unallocated
            </p>
          </div>

          <div
            className="mt-2.5 flex h-4 w-full overflow-hidden rounded-full bg-ink-100"
            role="img"
            aria-label={
              baselineMinor > 0n
                ? `${progressPercent}% of the salary baseline allocated across ${segments.length} active rule${
                    segments.length === 1 ? '' : 's'
                  }. ${formatMinor(plannedRemaining)} unallocated.`
                : 'No confirmed salary baseline yet.'
            }
          >
            {segments.map(({ allocation, color }) => (
              <span
                key={allocation.ruleId}
                className={cn('h-full first:rounded-l-full last:rounded-r-full', color)}
                style={{ width: segmentWidth(allocation.allocated), minWidth: '2px' }}
                title={`${allocation.ruleName}: ${formatMinor(allocation.allocated)}`}
              />
            ))}
            {plannedRemaining > 0n ? (
              <span
                className="h-full bg-ink-100 last:rounded-r-full"
                style={{ width: segmentWidth(plannedRemaining), minWidth: '2px' }}
              />
            ) : null}
          </div>

          {baselineMinor > 0n ? (
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-700">
              {segments.map(({ allocation, color }) => (
                <li key={allocation.ruleId} className="inline-flex min-w-0 items-center gap-2">
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', color)} aria-hidden />
                  <span className="truncate">{allocation.ruleName}</span>
                  <span className="shrink-0 tabular-nums text-ink-600">
                    {formatMinor(allocation.allocated)}
                  </span>
                </li>
              ))}
              <li className="inline-flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-ink-200" aria-hidden />
                <span>Unallocated</span>
              </li>
            </ul>
          ) : null}

          {skippedCount > 0 ? (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900" role="status">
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
        </div>
      </section>

      {rules.isLoading ? (
        <PageSkeleton />
      ) : rules.isError ? (
        <ErrorState onRetry={() => rules.refetch()} />
      ) : isFirstRun && !hasFilter ? (
        <EmptyState
          icon={<ListTree className="h-6 w-6" />}
          title="No split rules yet"
          description="A rule tells PaySplit how much to allocate to one wallet or beneficiary. Rules execute in priority order when salary is confirmed."
          action={
            <ButtonLink href="/rules/new" icon={<Plus className="h-4 w-4" aria-hidden />}>
              Create a split rule
            </ButtonLink>
          }
        />
      ) : (
        <section className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
          <div className="flex flex-col gap-3 px-3 py-3 xl:flex-row xl:items-center">
            <h2 className="text-lg text-ink-950">All Salary Rules</h2>
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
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
                  className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 sm:w-[210px]"
                />
              </label>
              <div
                role="tablist"
                aria-label="Filter rules"
                className="flex w-full items-center gap-0.5 rounded-xl border border-line bg-[#e4e4e445] p-0.5 sm:w-auto"
              >
                {tabs.map((tab, index) => (
                  <button
                    key={tab.label}
                    ref={(element) => {
                      tabRefs.current[index] = element;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={status === tab.key}
                    tabIndex={status === tab.key ? 0 : -1}
                    onClick={() => setStatus(tab.key)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                    className={cn(
                      'flex-1 rounded-lg px-3 py-2 text-sm transition sm:flex-none',
                      status === tab.key
                        ? 'bg-white font-medium text-ink-950 shadow-sm'
                        : 'text-ink-700 hover:text-ink-950',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="scrollbar-thin overflow-x-auto rounded-[20px] border border-line bg-white">
            {visibleRules.length === 0 ? (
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
                  <ButtonLink href="/rules/new" size="sm" icon={<Plus className="h-4 w-4" aria-hidden />}>
                    Add rule
                  </ButtonLink>
                </div>
              </div>
            ) : (
              <>
                <table className="hidden w-full min-w-[920px] border-collapse text-left md:table">
                  <thead>
                    <tr className="border-b border-line bg-[#fbfdff] text-xs text-ink-600">
                      <th scope="col" className="px-4 py-3 font-medium">
                        Rule name / Destination
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Category
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Priority / Type
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Amount
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Created / Next run
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visibleRules.map((rule) => (
                      <tr key={rule.id} className="transition hover:bg-ink-50/70">
                        <th scope="row" className="px-4 py-4 align-top font-normal">
                          <Link
                            href={`/rules/${rule.id}`}
                            className="font-medium text-ink-950 transition hover:text-brand-700"
                          >
                            {rule.name}
                          </Link>
                          <span className="mt-0.5 block text-xs text-ink-600">
                            {rule.destinationName ?? 'Destination removed'}
                          </span>
                        </th>
                        <td className="px-4 py-4 align-top text-sm text-ink-700">
                          {categoryLabel(rule)}
                        </td>
                        <td className="px-4 py-4 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium text-ink-950">
                              P{rule.priority}
                            </span>
                            <Badge tone="neutral">
                              {rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <span className="text-sm font-medium tabular-nums text-ink-950">
                            {ruleAmount(rule)}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-ink-600">
                            {ruleMethodLabel(rule)}
                          </span>
                          {rule.lastExecution ? (
                            <span className="mt-0.5 block text-[11px] text-ink-600">
                              Last {formatMinor(rule.lastExecution.allocated)}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-4 align-top">
                          <StatusBadge status={rule.status} />
                        </td>
                        <td className="px-4 py-4 align-top text-xs text-ink-600">
                          <span className="block font-medium text-ink-950">
                            {formatDate(rule.createdAt)}
                          </span>
                          <span className="mt-0.5 block">
                            {rule.status === 'active'
                              ? `Next ${formatDate(nextRunDate)}`
                              : 'Not scheduled'}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top">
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

                <ul className="divide-y divide-line md:hidden">
                  {visibleRules.map((rule) => (
                    <li key={rule.id} className="px-4 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/rules/${rule.id}`}
                            className="block truncate font-medium text-ink-950 transition hover:text-brand-700"
                          >
                            {rule.name}
                          </Link>
                          <p className="mt-0.5 truncate text-xs text-ink-600">
                            {rule.destinationName ?? 'Destination removed'}
                          </p>
                        </div>
                        <StatusBadge status={rule.status} />
                      </div>

                      <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <dt className="text-ink-600">Amount</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-ink-950">
                            {ruleAmount(rule)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-600">Priority / type</dt>
                          <dd className="mt-0.5 font-medium text-ink-950">
                            P{rule.priority} · {rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-600">Category</dt>
                          <dd className="mt-0.5 text-ink-950">{categoryLabel(rule)}</dd>
                        </div>
                        <div>
                          <dt className="text-ink-600">Created</dt>
                          <dd className="mt-0.5 text-ink-950">{formatDate(rule.createdAt)}</dd>
                        </div>
                      </dl>

                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
                        <span className="text-xs text-ink-600">
                          {rule.status === 'active'
                            ? `Next run ${formatDate(nextRunDate)}`
                            : 'Not scheduled'}
                        </span>
                        <RuleActions
                          rule={rule}
                          busy={busyId === rule.id}
                          onToggle={toggleRule}
                          onDelete={openDelete}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-xs text-ink-600">
            <span>
              Showing {visibleRules.length} of {rules.data?.length ?? 0}
              {status ? ` ${status}` : ''} rule{(rules.data?.length ?? 0) === 1 ? '' : 's'}
            </span>
            <Link
              href="/rules/new"
              className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Add rule
            </Link>
          </div>

          <div className="flex items-start gap-2.5 rounded-b-[20px] border-t border-line bg-white px-4 py-3 text-xs leading-relaxed text-ink-600">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
            <p>
              Priority 1 runs first. Equal priorities break by earliest creation. A rule that cannot be
              fully funded is skipped whole and later rules still run against the remaining balance.
            </p>
          </div>
        </section>
      )}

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
          <p className="mb-3 rounded-xl border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-red-700" role="alert">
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
