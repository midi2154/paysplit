'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { Inbox, Search } from 'lucide-react';
import type { Transaction } from '@paysplit/shared';
import {
  StatusPill,
  TransactionAmount,
  TransactionTableRow,
  TransactionTypeIcon,
} from '@/components/transaction-row';
import { ErrorState, Skeleton, cn } from '@/components/ui';
import { formatActivityDate, monthLabelFor } from './wallet-visual';

/* ------------------------------------------------------------------ */
/* Mobile activity row + month groups (App Design)                     */
/* ------------------------------------------------------------------ */

export function MobileActivityRow({ transaction }: { transaction: Transaction }) {
  return (
    <Link
      href={`/transactions/${transaction.id}`}
      className="flex items-center gap-2.5 rounded-xl px-1 py-2 transition hover:bg-mist-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
    >
      <TransactionTypeIcon type={transaction.type} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink-950">
          {transaction.destination}
        </span>
        <span className="mt-0.5 block text-xs text-ink-600">
          {formatActivityDate(transaction.createdAt)}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <TransactionAmount transaction={transaction} className="text-sm" />
        <StatusPill status={transaction.status} />
      </span>
    </Link>
  );
}

export function MonthGroupedActivity({ transactions }: { transactions: Transaction[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; items: Transaction[] }>();
    for (const transaction of transactions) {
      const { key, label } = monthLabelFor(transaction.createdAt);
      const existing = map.get(key);
      if (existing) existing.items.push(transaction);
      else map.set(key, { key, label, items: [transaction] });
    }
    return Array.from(map.values());
  }, [transactions]);

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.key} aria-label={group.label}>
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-medium text-ink-950">{group.label}</h3>
            <span aria-hidden className="h-px flex-1 bg-[#E5E5EA]" />
          </div>
          <div className="mt-2 space-y-1">
            {group.items.map((transaction) => (
              <MobileActivityRow key={transaction.id} transaction={transaction} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Mobile card body handling loading, error, empty and grouped data states. */
export function MobileActivityList({
  transactions,
  loading,
  error,
  onRetry,
  emptyTitle,
  emptyDescription,
}: {
  transactions: Transaction[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading activity">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-12 rounded-xl" />
        ))}
      </div>
    );
  }
  if (error) return <ErrorState onRetry={onRetry} />;
  if (!transactions.length) {
    return (
      <div className="flex flex-col items-center px-4 py-8 text-center">
        <span
          className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"
          aria-hidden
        >
          <Inbox className="h-5 w-5" />
        </span>
        <p className="mt-3 text-base font-medium text-ink-950">{emptyTitle}</p>
        <p className="mt-1 max-w-xs text-sm leading-relaxed text-ink-600">{emptyDescription}</p>
      </div>
    );
  }
  return <MonthGroupedActivity transactions={transactions} />;
}

/* ------------------------------------------------------------------ */
/* Desktop activity panel (Web App design)                             */
/* ------------------------------------------------------------------ */

type FlowFilter = 'all' | 'in' | 'out';

const MONEY_IN = new Set(['salary_in', 'wallet_to_salary', 'reversal']);
const MONEY_OUT = new Set(['wallet_allocation', 'beneficiary_transfer', 'fee']);

const FLOW_FILTERS: Array<{ value: FlowFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'in', label: 'Money in' },
  { value: 'out', label: 'Money out' },
];

export function DesktopActivityPanel({
  title,
  transactions,
  loading,
  error,
  onRetry,
  showSearch = true,
  showFilter = true,
  footerLabel,
  viewAllHref,
  emptyTitle = 'No activity yet',
  emptyDescription = 'Allocations and transfers will appear here.',
}: {
  title: string;
  transactions: Transaction[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  showSearch?: boolean;
  showFilter?: boolean;
  footerLabel?: string;
  viewAllHref?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const searchId = useId();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FlowFilter>('all');

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return transactions.filter((transaction) => {
      if (filter === 'in' && !MONEY_IN.has(transaction.type)) return false;
      if (filter === 'out' && !MONEY_OUT.has(transaction.type)) return false;
      if (!query) return true;
      return (
        transaction.reference.toLowerCase().includes(query) ||
        transaction.destination.toLowerCase().includes(query) ||
        transaction.description.toLowerCase().includes(query) ||
        transaction.source.toLowerCase().includes(query)
      );
    });
  }, [transactions, search, filter]);

  const hasLocalFilter = Boolean(search.trim()) || filter !== 'all';

  return (
    <section className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
      <div className="flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <h2 className="text-lg font-normal text-ink-950">{title}</h2>
        {showSearch || showFilter ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {showSearch ? (
              <div className="relative">
                <label htmlFor={searchId} className="sr-only">
                  Search activity
                </label>
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600"
                  aria-hidden
                />
                <input
                  id={searchId}
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search"
                  className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm text-ink-950 placeholder:text-ink-600 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 sm:w-[160px]"
                />
              </div>
            ) : null}
            {showFilter ? (
              <div
                role="group"
                aria-label="Filter by money flow"
                className="flex h-10 items-center rounded-xl border border-line bg-[#E4E4E445] p-0.5"
              >
                {FLOW_FILTERS.map((item) => {
                  const active = filter === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(item.value)}
                      className={cn(
                        'h-full rounded-lg px-3 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
                        active
                          ? 'bg-white font-medium text-ink-950 shadow-sm'
                          : 'text-ink-600 hover:text-ink-950',
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-white">
        {loading ? (
          <div className="space-y-2 p-3" aria-busy="true" aria-label="Loading activity">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-11 rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <div className="p-3">
            <ErrorState onRetry={onRetry} />
          </div>
        ) : filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr className="border-b border-line text-xs text-ink-600">
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Reference
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Destination
                  </th>
                  <th scope="col" className="hidden px-3.5 py-3 font-normal lg:table-cell">
                    Category
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Date
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Status
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Amount
                  </th>
                  <th scope="col" className="w-10 px-3.5 py-3">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((transaction) => (
                  <TransactionTableRow key={transaction.id} transaction={transaction} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span
              className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"
              aria-hidden
            >
              <Inbox className="h-5 w-5" />
            </span>
            <p className="mt-3 text-base font-medium text-ink-950">
              {hasLocalFilter ? 'No matching activity' : emptyTitle}
            </p>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-600">
              {hasLocalFilter ? 'Try a different search or filter.' : emptyDescription}
            </p>
          </div>
        )}
      </div>

      {loading ? null : (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-ink-600">
          <span>
            {footerLabel ??
              `Showing ${filtered.length} of ${transactions.length} activity ${
                transactions.length === 1 ? 'entry' : 'entries'
              }`}
          </span>
          {viewAllHref ? (
            <Link href={viewAllHref} className="font-medium text-brand-700 hover:underline">
              View all
            </Link>
          ) : null}
        </div>
      )}
    </section>
  );
}
