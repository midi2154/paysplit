'use client';

import { useMemo } from 'react';
import {
  Download,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Transaction } from '@paysplit/shared';
import {
  TRANSACTION_STATUSES,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPES,
} from '@paysplit/shared';
import {
  TransactionMobileRow,
  transactionMonth,
} from '@/components/transaction-row';
import { Button, ErrorState, Input, Select, Skeleton, cn } from '@/components/ui';

export type HistoryDestinationFilter = '' | 'wallet_allocation' | 'beneficiary_transfer';

const destinationChips: Array<{ id: HistoryDestinationFilter; label: string }> = [
  { id: '', label: 'All' },
  { id: 'wallet_allocation', label: 'Wallets' },
  { id: 'beneficiary_transfer', label: 'Transfer' },
];

type MonthGroup = {
  key: string;
  label: string;
  items: Transaction[];
};

function groupByMonth(items: Transaction[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  const byKey = new Map<string, MonthGroup>();
  for (const item of items) {
    const { key, label } = transactionMonth(item.createdAt);
    let group = byKey.get(key);
    if (!group) {
      group = { key, label, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  // If the same month name appears for different years, disambiguate with the year.
  const counts = new Map<string, number>();
  for (const group of groups) counts.set(group.label, (counts.get(group.label) ?? 0) + 1);
  for (const group of groups) {
    if ((counts.get(group.label) ?? 0) > 1) {
      group.label = `${group.label} ${group.key.slice(0, 4)}`;
    }
  }
  return groups;
}

function EmptyHistoryIllustration() {
  return (
    <svg
      width="103"
      height="66"
      viewBox="0 0 103 66"
      fill="none"
      aria-hidden
      className="mx-auto"
    >
      <rect x="20.5" y="0.5" width="82" height="16" rx="2.5" fill="#F7F7F7" stroke="#E7E7E7" />
      <circle cx="30.5" cy="8.5" r="3.5" fill="#8C8C8C" />
      <rect x="39.5" y="7.5" width="32" height="2" rx="1" fill="#DADADA" />
      <rect x="0.5" y="25.5" width="82" height="15" rx="2.5" fill="#FFFFFF" stroke="#DEDEDE" />
      <circle cx="10.5" cy="33" r="3.5" fill="#6F6F6F" />
      <rect x="19.5" y="31.5" width="40" height="3" rx="1.5" fill="#8E8E8E" />
      <rect x="0.5" y="49.5" width="82" height="16" rx="2.5" fill="#F7F7F7" stroke="#E7E7E7" />
      <circle cx="10.5" cy="57.5" r="3.5" fill="#8C8C8C" />
      <rect x="19.5" y="56.5" width="32" height="2" rx="1" fill="#DADADA" />
    </svg>
  );
}

export function MobileHistory({
  searchInput,
  onSearchInput,
  type,
  onType,
  status,
  onStatus,
  from,
  onFrom,
  to,
  onTo,
  advancedOpen,
  onToggleAdvanced,
  items,
  isLoading,
  isError,
  onRetry,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  hasFilters,
  onClearFilters,
  onExport,
  exporting,
}: {
  searchInput: string;
  onSearchInput: (value: string) => void;
  type: string;
  onType: (value: string) => void;
  status: string;
  onStatus: (value: string) => void;
  from: string;
  onFrom: (value: string) => void;
  to: string;
  onTo: (value: string) => void;
  advancedOpen: boolean;
  onToggleAdvanced: () => void;
  items: Transaction[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
  onExport: () => void;
  exporting: boolean;
}) {
  const groups = useMemo(() => groupByMonth(items), [items]);
  const extraFilterCount = [status, from, to].filter(Boolean).length;

  return (
    <div className="-mx-4 -mt-6 min-h-screen bg-[#f7f7f7] pb-28 lg:hidden">
      <h1 className="sr-only">Transaction &amp; Splits History</h1>
      {/* White top block: search + filter chips + export (App Design 6279:7589) */}
      <div className="bg-white px-4 pb-5 pt-6">
        <div className="relative">
          <label htmlFor="mobile-history-search" className="sr-only">
            Search transactions
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-[19px] w-[19px] -translate-y-1/2 text-[#8e939e]"
            strokeWidth={1.75}
            aria-hidden
          />
          <input
            id="mobile-history-search"
            type="search"
            value={searchInput}
            onChange={(event) => onSearchInput(event.target.value)}
            placeholder="Search"
            autoComplete="off"
            className="h-10 w-full rounded-xl border border-line bg-white pl-11 pr-11 text-sm text-ink-950 placeholder:text-[#60635f] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
          />
          <button
            type="button"
            onClick={onToggleAdvanced}
            aria-expanded={advancedOpen}
            aria-controls="mobile-history-filters"
            aria-label="More filters"
            className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-600 transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            {extraFilterCount > 0 ? (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden />
            ) : null}
          </button>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filter by destination"
            className="flex h-10 items-center rounded-xl border border-line bg-[#f8f8f8] p-0.5"
          >
            {destinationChips.map((chip) => {
              const active = type === chip.id;
              return (
                <button
                  key={chip.id || 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onType(chip.id)}
                  className={cn(
                    'h-9 rounded-[10px] px-3.5 text-sm text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    active ? 'bg-white shadow-[0_0_1px_rgba(0,0,0,0.25)]' : 'hover:bg-white/60',
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onExport}
            disabled={exporting}
            aria-label="Export statement CSV"
            className="inline-flex h-[38px] w-[100px] shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Download className="h-4 w-4" aria-hidden />
            )}
            Export
          </button>
        </div>

        {advancedOpen ? (
          <div id="mobile-history-filters" className="mt-3 grid gap-2 rounded-xl border border-line bg-[#f9f9f9] p-3">
            <Select
              aria-label="Filter by transaction type"
              value={type}
              onChange={(event) => onType(event.target.value)}
              className="!h-10 !py-2 !text-sm"
            >
              <option value="">All types</option>
              {TRANSACTION_TYPES.map((value) => (
                <option key={value} value={value}>
                  {TRANSACTION_TYPE_LABELS[value]}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => onStatus(event.target.value)}
              className="!h-10 !py-2 !text-sm"
            >
              <option value="">All statuses</option>
              {TRANSACTION_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll('_', ' ')}
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-ink-600">
                From
                <Input
                  aria-label="From date"
                  type="date"
                  value={from}
                  onChange={(event) => onFrom(event.target.value)}
                  className="!h-10 !py-2 !text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-600">
                To
                <Input
                  aria-label="To date"
                  type="date"
                  value={to}
                  onChange={(event) => onTo(event.target.value)}
                  className="!h-10 !py-2 !text-sm"
                />
              </label>
            </div>
            {hasFilters ? (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex items-center gap-1 self-start text-xs font-semibold text-brand-700 hover:underline"
              >
                <X className="h-3.5 w-3.5" aria-hidden /> Clear filters
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Activity list grouped by month */}
      <div className="px-4 pb-4 pt-5">
        {isLoading ? (
          <div aria-busy="true" aria-label="Loading transactions" className="space-y-4">
            <Skeleton className="h-4 w-24" />
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <Skeleton className="h-8 w-8 rounded-[3px]" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-4 w-14 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="Could not load transactions"
            description="Check your connection and try again."
            onRetry={onRetry}
          />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-6 pt-36 text-center">
            <EmptyHistoryIllustration />
            <p className="mt-6 text-[22px] font-semibold leading-[1.2] text-[#8a8a8a]">
              {hasFilters ? 'No Matching Transaction' : 'No Transaction Yet'}
            </p>
            {hasFilters ? (
              <div className="mt-3">
                <p className="text-sm text-ink-600">Try adjusting your search or filters.</p>
                <Button variant="secondary" size="sm" className="mt-3" onClick={onClearFilters}>
                  Clear filters
                </Button>
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink-600">
                Activities will appear here after your first salary is split.
              </p>
            )}
          </div>
        ) : (
          <div>
            {groups.map((group, index) => (
              <section
                key={group.key}
                aria-label={`${group.label} transactions`}
                className={cn(
                  'pb-4',
                  index > 0 && 'pt-4',
                  index < groups.length - 1 && 'border-b border-[#e7e7e7]',
                )}
              >
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-medium leading-[17px] text-[#1f1f1f]">{group.label}</h2>
                  <span className="h-px flex-1 bg-[#e5e5e5]" aria-hidden />
                </div>
                <ul className="mt-3 space-y-4">
                  {group.items.map((transaction) => (
                    <li key={transaction.id}>
                      <TransactionMobileRow transaction={transaction} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {hasNextPage ? (
              <div className="pb-2 pt-2">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={isFetchingNextPage}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white text-sm font-medium text-ink-950 transition-colors hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60"
                >
                  {isFetchingNextPage ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : null}
                  {isFetchingNextPage ? 'Loading…' : 'Load more'}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
