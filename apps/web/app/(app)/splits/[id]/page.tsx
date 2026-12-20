'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, CalendarClock, Info, Users, Wallet } from 'lucide-react';
import { formatBps, formatMinor } from '@paysplit/shared';
import { useSplit } from '@/lib/hooks';
import { MobileBackHeader } from '@/components/mobile';
import { StatusPill, formatTransactionDate } from '@/components/transaction-row';
import {
  Badge,
  Card,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
  StatCard,
} from '@/components/ui';

export default function SplitDetailPage() {
  const params = useParams<{ id: string }>();
  const split = useSplit(params.id);

  if (split.isLoading) return <PageSkeleton />;
  if (split.isError || !split.data) return <ErrorState onRetry={() => split.refetch()} />;

  const execution = split.data;
  const itemCountLabel = `${execution.items.length} ${execution.items.length === 1 ? 'rule' : 'rules'}`;

  return (
    <div className="mx-auto max-w-5xl">
      {/* ------------------------------------------------------------------ */}
      {/* Mobile App Design: stacked cards                                    */}
      {/* ------------------------------------------------------------------ */}
      <div className="-mx-4 -mt-6 min-h-screen bg-mobile-canvas px-4 pb-10 pt-6 lg:hidden">
        <MobileBackHeader title="Split execution" backHref="/splits" />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs capitalize text-ink-600">
            {execution.trigger} execution · {execution.payCycleKey}
          </p>
          <StatusPill status={execution.status} short />
        </div>
        <p className="mt-1 text-xs text-ink-600">
          Started {formatTransactionDate(execution.createdAt)}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-3">
          {[
            { label: 'Salary base', value: execution.salaryAmount },
            { label: 'Allocated', value: execution.totalAllocated },
            { label: 'To wallets', value: execution.totalWallet },
            { label: 'Remaining', value: execution.remainderAmount },
          ].map((stat) => (
            <div key={stat.label} className="mobile-card p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-600">
                {stat.label}
              </p>
              <p className="mt-1.5 text-[17px] font-semibold leading-tight tabular-nums text-ink-950">
                {formatMinor(stat.value)}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-2 px-1 text-[11px] text-ink-600">
          Remaining stays in the salary account.
        </p>

        <section aria-labelledby="mobile-allocation-heading" className="mt-5">
          <div className="flex items-end justify-between gap-2 px-0.5">
            <div>
              <h2 id="mobile-allocation-heading" className="text-base font-semibold text-ink-950">
                Allocation breakdown
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-600">
                Skipped rules are recorded whole with requested and available amounts.
              </p>
            </div>
            <p className="shrink-0 text-xs text-ink-600">{itemCountLabel}</p>
          </div>

          {execution.items.length === 0 ? (
            <p className="mobile-card mt-3 p-4 text-sm text-ink-600">
              No allocations were recorded for this execution.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {execution.items.map((item) => (
                <li key={item.id} className="mobile-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-[#f9f9f9] text-xs font-semibold text-ink-700">
                        {item.priority}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink-950">{item.ruleName}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-600">
                          {item.destinationType === 'wallet' ? (
                            <Wallet className="h-3.5 w-3.5" aria-hidden />
                          ) : (
                            <Users className="h-3.5 w-3.5" aria-hidden />
                          )}
                          {item.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'} ·{' '}
                          {item.destinationName}
                        </p>
                      </div>
                    </div>
                    <StatusPill status={item.status} short />
                  </div>

                  {item.reason ? (
                    <p className="mt-2.5 inline-block rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
                      {item.reason}
                    </p>
                  ) : null}

                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#f9f9f9] p-2.5">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-ink-600">Requested</dt>
                      <dd className="mt-0.5 text-xs font-medium tabular-nums text-ink-950">
                        {formatMinor(item.requested)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-ink-600">Available</dt>
                      <dd className="mt-0.5 text-xs tabular-nums text-ink-600">
                        {formatMinor(item.availableAtEvaluation)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-ink-600">Allocated</dt>
                      <dd className="mt-0.5 text-xs font-semibold tabular-nums text-ink-950">
                        {formatMinor(item.allocated)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                    <span className="text-ink-600">
                      {item.method === 'fixed' ? 'Fixed' : 'Percentage'}{' '}
                      <span className="font-medium text-ink-950">
                        {item.method === 'fixed' ? formatMinor(item.value) : formatBps(Number(item.value))}
                      </span>
                    </span>
                    {item.transactionId ? (
                      <Link
                        href={`/transactions/${item.transactionId}`}
                        className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                      >
                        View transaction <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                      </Link>
                    ) : (
                      <span className="text-ink-600">No transaction</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mobile-card mt-5 p-4" aria-labelledby="mobile-execution-details-heading">
          <h2 id="mobile-execution-details-heading" className="text-sm font-semibold text-ink-950">
            Execution details
          </h2>
          <dl className="mt-2">
            <InfoRow
              label="Execution id"
              value={<span className="break-all font-mono text-[11px]">{execution.id}</span>}
            />
            <InfoRow
              label="Salary payment"
              value={
                <Link href={`/salary-payments/${execution.salaryPaymentId}`} className="link text-xs text-brand-700">
                  Open salary payment
                </Link>
              }
            />
            <InfoRow
              label="Trigger"
              value={
                <Badge tone="neutral" className="capitalize">
                  {execution.trigger}
                </Badge>
              }
            />
            <InfoRow label="Pay cycle" value={execution.payCycleKey} />
            <InfoRow
              label="Completed"
              value={execution.completedAt ? formatTransactionDate(execution.completedAt) : 'Pending'}
            />
          </dl>
        </section>

        <p className="mt-4 flex items-start gap-2 px-1 text-xs leading-relaxed text-ink-600">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
          Requested is the rule&apos;s instruction. Available is what remained when its turn arrived.
          Allocated is what was actually committed. Percentage rules use the original salary base.
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Desktop Web App design                                              */}
      {/* ------------------------------------------------------------------ */}
      <div className="hidden lg:block">
        <Link
          href="/splits"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Split history
        </Link>
        <PageHeader
          eyebrow={`${execution.trigger} execution · ${execution.payCycleKey}`}
          title="Split execution"
          description={`Started ${formatTransactionDate(execution.createdAt)}`}
          actions={<StatusPill status={execution.status} />}
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Salary base" value={formatMinor(execution.salaryAmount)} />
          <StatCard label="Allocated" value={formatMinor(execution.totalAllocated)} />
          <StatCard label="To wallets" value={formatMinor(execution.totalWallet)} />
          <StatCard
            label="Remaining in salary account"
            value={formatMinor(execution.remainderAmount)}
          />
        </div>

        <section
          aria-labelledby="allocation-breakdown-heading"
          className="mt-6 rounded-[32px] border border-line bg-white p-4"
        >
          <div className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
            <div className="flex flex-wrap items-start justify-between gap-2 px-4 pb-2 pt-2">
              <div>
                <h2
                  id="allocation-breakdown-heading"
                  className="text-[18px] font-normal leading-[22px] text-ink-950"
                >
                  Allocation breakdown
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-600">
                  A skipped rule is recorded whole with its requested and available amounts. Pending
                  transfers are not counted as successful.
                </p>
              </div>
              <p className="text-sm text-ink-600">{itemCountLabel}</p>
            </div>

            <div className="overflow-hidden rounded-[20px] border border-line bg-white">
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[960px] border-collapse text-left">
                  <caption className="sr-only">
                    Allocation breakdown with priority, rule, method, requested, available, allocated
                    and status
                  </caption>
                  <thead>
                    <tr className="border-b border-line">
                      <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-[#555653]">
                        Priority
                      </th>
                      <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-[#555653]">
                        Rule / destination
                      </th>
                      <th scope="col" className="px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                        Method
                      </th>
                      <th scope="col" className="px-3.5 py-3.5 text-right text-xs font-normal text-[#555653]">
                        Requested
                      </th>
                      <th scope="col" className="px-3.5 py-3.5 text-right text-xs font-normal text-[#555653]">
                        Available
                      </th>
                      <th scope="col" className="px-3.5 py-3.5 text-right text-xs font-normal text-[#555653]">
                        Allocated
                      </th>
                      <th scope="col" className="px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                        Status
                      </th>
                      <th scope="col" className="px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                        Transaction
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {execution.items.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-sm text-ink-600">
                          No allocations were recorded for this execution.
                        </td>
                      </tr>
                    ) : (
                      execution.items.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-line align-top transition-colors last:border-0 hover:bg-mist-50"
                        >
                          <td className="px-3.5 py-3.5">
                            <span className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-[#f9f9f9] text-xs font-semibold text-ink-700">
                              {item.priority}
                            </span>
                          </td>
                          <td className="px-3.5 py-3.5">
                            <p className="text-sm font-medium text-ink-950">{item.ruleName}</p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-600">
                              {item.destinationType === 'wallet' ? (
                                <Wallet className="h-3.5 w-3.5" aria-hidden />
                              ) : (
                                <Users className="h-3.5 w-3.5" aria-hidden />
                              )}
                              {item.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'} ·{' '}
                              {item.destinationName}
                            </p>
                            {item.reason ? (
                              <p className="mt-1.5 inline-block rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
                                {item.reason}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3.5 py-3.5 text-xs">
                            {item.method === 'fixed' ? 'Fixed' : 'Percentage'}
                            <span className="mt-0.5 block text-sm font-medium text-ink-950">
                              {item.method === 'fixed'
                                ? formatMinor(item.value)
                                : formatBps(Number(item.value))}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3.5 text-right text-sm tabular-nums text-ink-950">
                            {formatMinor(item.requested)}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3.5 text-right text-sm tabular-nums text-ink-600">
                            {formatMinor(item.availableAtEvaluation)}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3.5 text-right text-sm font-semibold tabular-nums text-ink-950">
                            {formatMinor(item.allocated)}
                          </td>
                          <td className="px-3.5 py-3.5">
                            <StatusPill status={item.status} />
                          </td>
                          <td className="px-3.5 py-3.5">
                            {item.transactionId ? (
                              <Link
                                href={`/transactions/${item.transactionId}`}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                              >
                                View <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                              </Link>
                            ) : (
                              <span className="text-xs text-ink-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <dl>
              <InfoRow
                label="Execution id"
                value={<span className="break-all font-mono text-xs">{execution.id}</span>}
              />
              <InfoRow
                label="Salary payment"
                value={
                  <Link
                    href={`/salary-payments/${execution.salaryPaymentId}`}
                    className="link text-xs text-brand-700"
                  >
                    Open salary payment
                  </Link>
                }
              />
              <InfoRow
                label="Trigger"
                value={
                  <Badge tone="neutral" className="capitalize">
                    {execution.trigger}
                  </Badge>
                }
              />
              <InfoRow label="Pay cycle" value={execution.payCycleKey} />
              <InfoRow
                label="Completed"
                value={execution.completedAt ? formatTransactionDate(execution.completedAt) : 'Pending'}
              />
            </dl>
          </Card>
          <Card className="p-5 text-xs leading-relaxed text-ink-600">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
              <CalendarClock className="h-4 w-4 text-brand-500" aria-hidden /> How to read this breakdown
            </div>
            <p className="mt-3">
              Requested is the rule&apos;s instruction. Available is what remained when its turn
              arrived. Allocated is what was actually committed. Percentage rules use the original
              salary base, even after earlier rules have run.
            </p>
            <p className="mt-3 inline-flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden />
              Failed or skipped items never count as successful allocations. Any unallocated amount
              stays in the salary account.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
