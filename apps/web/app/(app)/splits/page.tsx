'use client';

import Link from 'next/link';
import { ArrowRight, Split as SplitIcon } from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useSplits } from '@/lib/hooks';
import { MobileBackHeader } from '@/components/mobile';
import { StatusPill, formatTransactionDate } from '@/components/transaction-row';
import {
  ButtonLink,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  Skeleton,
} from '@/components/ui';

function AmountCell({ value }: { value: string }) {
  return <span className="whitespace-nowrap tabular-nums text-ink-950">{formatMinor(value)}</span>;
}

export default function SplitsPage() {
  const splits = useSplits();

  return (
    <div>
      {/* ------------------------------------------------------------------ */}
      {/* Mobile App Design: stacked execution cards                          */}
      {/* ------------------------------------------------------------------ */}
      <div className="-mx-4 -mt-6 min-h-screen bg-mobile-canvas px-4 pb-10 pt-6 lg:hidden">
        <MobileBackHeader title="Split history" backHref="/dashboard" />

        {splits.isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading split executions">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="mobile-card space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-8" />
                  <Skeleton className="h-8" />
                  <Skeleton className="h-8" />
                  <Skeleton className="h-8" />
                </div>
              </div>
            ))}
          </div>
        ) : splits.isError ? (
          <ErrorState
            title="Could not load split history"
            description="Check your connection and try again."
            onRetry={() => splits.refetch()}
          />
        ) : splits.data!.items.length === 0 ? (
          <EmptyState
            icon={<SplitIcon className="h-6 w-6" />}
            title="No split executions yet"
            description="A split runs automatically when salary is confirmed, or manually with Run Now. Executions and their breakdowns will appear here."
            action={
              <ButtonLink href="/dashboard" variant="secondary">
                Go to dashboard
              </ButtonLink>
            }
          />
        ) : (
          <ul className="space-y-3">
            {splits.data!.items.map((execution) => (
              <li key={execution.id}>
                <Link
                  href={`/splits/${execution.id}`}
                  className="mobile-card block p-4 transition-colors active:bg-black/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink-950">
                        {formatTransactionDate(execution.createdAt)}
                      </p>
                      <p className="mt-0.5 text-xs capitalize text-ink-600">
                        {execution.trigger} · Cycle {execution.payCycleKey}
                      </p>
                    </div>
                    <StatusPill status={execution.status} short />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-ink-600">Salary base</dt>
                      <dd className="mt-0.5 text-sm font-medium tabular-nums text-ink-950">
                        {formatMinor(execution.salaryAmount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-ink-600">Allocated</dt>
                      <dd className="mt-0.5 text-sm font-medium tabular-nums text-ink-950">
                        {formatMinor(execution.totalAllocated)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-ink-600">To wallets</dt>
                      <dd className="mt-0.5 text-sm font-medium tabular-nums text-ink-950">
                        {formatMinor(execution.totalWallet)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-ink-600">Beneficiaries</dt>
                      <dd className="mt-0.5 text-sm font-medium tabular-nums text-ink-950">
                        {formatMinor(execution.totalBeneficiary)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[11px] uppercase tracking-wide text-ink-600">
                        Remaining in salary account
                      </dt>
                      <dd className="mt-0.5 text-sm font-medium tabular-nums text-ink-950">
                        {formatMinor(execution.remainderAmount)}
                      </dd>
                    </div>
                  </dl>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                    View breakdown <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Desktop Web App design                                              */}
      {/* ------------------------------------------------------------------ */}
      <div className="hidden lg:block">
        <PageHeader
          title="Split history"
          description="Each execution is a separate record from the rules that produced it. Breakdowns include every requested and allocated amount."
          actions={
            <ButtonLink href="/dashboard" variant="secondary">
              Dashboard
            </ButtonLink>
          }
        />
        {splits.isLoading ? (
          <PageSkeleton />
        ) : splits.isError ? (
          <ErrorState onRetry={() => splits.refetch()} />
        ) : splits.data!.items.length === 0 ? (
          <EmptyState
            icon={<SplitIcon className="h-6 w-6" />}
            title="No split executions yet"
            description="A split runs automatically when salary is confirmed, or manually with Run Now. Executions and their breakdowns will appear here."
            action={
              <ButtonLink href="/dashboard" variant="secondary">
                Go to dashboard
              </ButtonLink>
            }
          />
        ) : (
          <section
            aria-labelledby="split-history-heading"
            className="rounded-[32px] border border-line bg-white p-4"
          >
            <div className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-2 pt-2">
                <h2
                  id="split-history-heading"
                  className="text-[18px] font-normal leading-[22px] text-ink-950"
                >
                  Execution history
                </h2>
                <p className="text-sm text-ink-600">
                  {splits.data!.items.length}{' '}
                  {splits.data!.items.length === 1 ? 'execution' : 'executions'}
                </p>
              </div>

              <div className="overflow-hidden rounded-[20px] border border-line bg-white">
                <div className="overflow-x-auto scrollbar-thin">
                  <table className="w-full min-w-[880px] border-collapse text-left">
                    <caption className="sr-only">
                      Split execution history with date, trigger, status and allocation totals
                    </caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-[#555653]">
                          Date
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-[#555653]">
                          Trigger
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                          Status
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-right text-xs font-normal text-[#555653]">
                          Salary base
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-right text-xs font-normal text-[#555653]">
                          Wallets
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-right text-xs font-normal text-[#555653]">
                          Beneficiaries
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-right text-xs font-normal text-[#555653]">
                          Remaining
                        </th>
                        <th scope="col" className="pr-3 text-right">
                          <span className="sr-only">Breakdown</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {splits.data!.items.map((execution) => (
                        <tr
                          key={execution.id}
                          className="group border-b border-line transition-colors last:border-0 hover:bg-mist-50"
                        >
                          <td className="px-3.5 py-3">
                            <Link
                              href={`/splits/${execution.id}`}
                              className="text-sm text-ink-950 transition-colors group-hover:text-brand-700"
                            >
                              {formatTransactionDate(execution.createdAt)}
                            </Link>
                            <p className="mt-0.5 text-xs text-ink-600">Cycle {execution.payCycleKey}</p>
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="inline-flex whitespace-nowrap rounded-lg border border-line bg-[#f9f9f9] px-3 py-[5px] text-sm capitalize text-ink-950">
                              {execution.trigger}
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            <StatusPill status={execution.status} />
                          </td>
                          <td className="px-3.5 py-3 text-right text-sm">
                            <AmountCell value={execution.salaryAmount} />
                          </td>
                          <td className="px-3.5 py-3 text-right text-sm">
                            <AmountCell value={execution.totalWallet} />
                          </td>
                          <td className="px-3.5 py-3 text-right text-sm">
                            <AmountCell value={execution.totalBeneficiary} />
                          </td>
                          <td className="px-3.5 py-3 text-right text-sm">
                            <AmountCell value={execution.remainderAmount} />
                          </td>
                          <td className="pr-3 text-right">
                            <Link
                              href={`/splits/${execution.id}`}
                              aria-label={`View breakdown for ${formatTransactionDate(execution.createdAt)}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#464646] transition-colors hover:bg-mist-100 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                            >
                              <ArrowRight className="h-4 w-4" aria-hidden />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
