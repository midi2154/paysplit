'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Filter,
  Loader2,
  ReceiptText,
  Search,
  X,
} from 'lucide-react';
import {
  TRANSACTION_STATUSES,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPES,
  type TransactionQuery,
} from '@paysplit/shared';
import { api, errorMessage, saveBlob } from '@/lib/api';
import { useToast } from '@/components/toast';
import { TransactionTableRow } from '@/components/transaction-row';
import { MobileHistory } from '@/components/transactions/mobile-history';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageSkeleton,
  Select,
  Skeleton,
  cn,
} from '@/components/ui';

const PAGE_SIZE = 10;

const destinationTabs = [
  { id: 'all', label: 'All', type: '' },
  { id: 'wallets', label: 'Wallet', type: 'wallet_allocation' },
  { id: 'beneficiaries', label: 'Beneficiary', type: 'beneficiary_transfer' },
];

function paginationItems(current: number, count: number): Array<number | 'gap'> {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index);
  const wanted = new Set(
    [0, count - 1, current - 1, current, current + 1].filter((n) => n >= 0 && n < count),
  );
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((n, index) => {
    if (index > 0 && n - sorted[index - 1]! > 1) out.push('gap');
    out.push(n);
  });
  return out;
}

function TransactionsPageInner() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') ?? '');
  const [search, setSearch] = useState(() => (searchParams.get('search') ?? '').trim());
  const [type, setType] = useState(() => searchParams.get('type') ?? '');
  const [status, setStatus] = useState(() => searchParams.get('status') ?? '');
  const [from, setFrom] = useState(() => searchParams.get('from') ?? '');
  const [to, setTo] = useState(() => searchParams.get('to') ?? '');
  const [walletId, setWalletId] = useState(() => searchParams.get('walletId') ?? '');
  const [beneficiaryId, setBeneficiaryId] = useState(() => searchParams.get('beneficiaryId') ?? '');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [downloading, setDownloading] = useState<'csv' | 'pdf' | null>(null);
  const [page, setPage] = useState(0);
  const [loadingNext, setLoadingNext] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo<Partial<TransactionQuery>>(
    () => ({
      limit: PAGE_SIZE,
      ...(type ? { type: type as TransactionQuery['type'] } : {}),
      ...(status ? { status: status as TransactionQuery['status'] } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(search ? { search } : {}),
      ...(walletId ? { walletId } : {}),
      ...(beneficiaryId ? { beneficiaryId } : {}),
    }),
    [type, status, from, to, search, walletId, beneficiaryId],
  );

  const filterKey = JSON.stringify(filters);

  const query = useInfiniteQuery({
    queryKey: ['transactions-infinite', filters],
    queryFn: ({ pageParam }) =>
      api.transactions.list({ ...filters, cursor: pageParam as string | undefined }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  useEffect(() => {
    setPage(0);
  }, [filterKey]);

  const pages = query.data?.pages ?? [];
  const pageCount = pages.length;
  const safePage = Math.min(page, Math.max(0, pageCount - 1));
  const pageItems = pages[safePage]?.items ?? [];
  const allItems = pages.flatMap((p) => p.items);
  const hasFilters = Boolean(type || status || from || to || search || walletId || beneficiaryId);
  const activeTabId = destinationTabs.find((tab) => tab.type === type)?.id ?? null;

  const statementPeriod = () => {
    const today = new Date();
    const start = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-01`;
    return { start, end: today.toISOString().slice(0, 10) };
  };

  const downloadStatement = async (format: 'csv' | 'pdf') => {
    setDownloading(format);
    try {
      const { start, end } = statementPeriod();
      const { blob, filename } = await api.statements.download(start, end, format);
      saveBlob(blob, filename);
      toast({ kind: 'success', title: 'Statement downloaded', description: `${start} to ${end}` });
    } catch (error) {
      toast({ kind: 'error', title: 'Download failed', description: errorMessage(error) });
    } finally {
      setDownloading(null);
    }
  };

  const clearFilters = () => {
    setType('');
    setStatus('');
    setFrom('');
    setTo('');
    setSearchInput('');
    setSearch('');
    setWalletId('');
    setBeneficiaryId('');
  };

  const goToPage = (next: number) => {
    setPage(Math.max(0, Math.min(next, Math.max(0, pageCount - 1))));
  };

  const goNextPage = async () => {
    if (loadingNext || query.isFetchingNextPage) return;
    if (safePage < pageCount - 1) {
      goToPage(safePage + 1);
      return;
    }
    if (!query.hasNextPage) return;
    setLoadingNext(true);
    try {
      const result = await query.fetchNextPage();
      if (result.data && result.data.pages.length > pageCount) {
        setPage(safePage + 1);
      }
    } finally {
      setLoadingNext(false);
    }
  };

  const mobileItems = allItems;
  const nextLoading = loadingNext || query.isFetchingNextPage;

  return (
    <div>
      {/* ------------------------------------------------------------------ */}
      {/* Mobile App Design: History (390px frames)                           */}
      {/* ------------------------------------------------------------------ */}
      <MobileHistory
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        type={type}
        onType={setType}
        status={status}
        onStatus={setStatus}
        from={from}
        onFrom={setFrom}
        to={to}
        onTo={setTo}
        advancedOpen={advancedOpen}
        onToggleAdvanced={() => setAdvancedOpen((open) => !open)}
        items={mobileItems}
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        hasNextPage={Boolean(query.hasNextPage)}
        isFetchingNextPage={query.isFetchingNextPage}
        onLoadMore={() => query.fetchNextPage()}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        onExport={() => downloadStatement('csv')}
        exporting={downloading === 'csv'}
      />

      {/* ------------------------------------------------------------------ */}
      {/* Desktop Web App design: Transactions (1440px frame)                 */}
      {/* ------------------------------------------------------------------ */}
      <div className="hidden lg:block">
        <header className="mb-5 flex items-center justify-between gap-6">
          <div className="min-w-0">
            <h1 className="font-display text-[24px] font-normal leading-8 tracking-[0.005em] text-black">
              Transactions
            </h1>
            <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-sm">
              <Link href="/dashboard" className="text-brand-700 transition-colors hover:text-brand-800">
                Dashboard
              </Link>
              <span className="text-[#bec2cc]" aria-hidden>
                /
              </span>
              <span className="text-[#5f677d]" aria-current="page">
                Transactions
              </span>
            </nav>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5">
            <Button
              size="lg"
              onClick={() => downloadStatement('csv')}
              loading={downloading === 'csv'}
              icon={<Download className="h-4 w-4" aria-hidden />}
              className="h-[56px] rounded-xl bg-brand-700 px-4 text-sm font-normal hover:bg-brand-800 focus-visible:ring-brand-700"
            >
              Export Statement CSV
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => downloadStatement('pdf')}
              loading={downloading === 'pdf'}
              icon={<FileText className="h-4 w-4" aria-hidden />}
              className="h-[56px] rounded-xl px-4 text-sm font-normal"
            >
              PDF statement
            </Button>
          </div>
        </header>

        <section
          aria-labelledby="transaction-history-heading"
          className="rounded-[32px] border border-line bg-white p-4"
        >
          <div className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
            <div className="flex flex-wrap items-center gap-3 px-3 pb-2 pt-2">
              <h2
                id="transaction-history-heading"
                className="min-w-0 flex-1 text-[18px] font-normal leading-[24px] text-ink-950"
              >
                Transaction &amp; Splits History
              </h2>

              <div className="relative w-[146px] shrink-0">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#464646]/55"
                  strokeWidth={1.75}
                  aria-hidden
                />
                <Input
                  aria-label="Search transactions by description or reference"
                  placeholder="Search"
                  className="h-10 rounded-xl border-line bg-white pl-10 pr-3 text-sm placeholder:text-[#60635f]"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
              </div>

              <div
                role="group"
                aria-label="Filter by destination"
                className="flex h-10 shrink-0 items-center rounded-xl border border-line bg-[#f8f8f8] p-0.5"
              >
                {destinationTabs.map((tab) => {
                  const active = activeTabId === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setType(tab.type)}
                      className={cn(
                        'h-9 rounded-[10px] px-3 text-sm text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                        active ? 'bg-white shadow-[0_0_1px_rgba(0,0,0,0.25)]' : 'hover:bg-white/60',
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setAdvancedOpen((open) => !open)}
                aria-expanded={advancedOpen}
                aria-controls={advancedOpen ? 'transaction-advanced-filters' : undefined}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink-950 transition-colors hover:bg-mist-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <Filter className="h-4 w-4" aria-hidden />
                Filters
              </button>

              {hasFilters ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 px-1 text-xs font-semibold text-ink-600 hover:text-ink-950"
                  onClick={clearFilters}
                >
                  <X className="h-3.5 w-3.5" aria-hidden /> Clear
                </button>
              ) : null}
            </div>

            {advancedOpen ? (
              <div
                id="transaction-advanced-filters"
                className="grid gap-2 px-4 pb-2 sm:grid-cols-2 lg:grid-cols-4"
              >
                <Select
                  aria-label="Filter by transaction type"
                  value={type}
                  onChange={(event) => setType(event.target.value)}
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
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value="">All statuses</option>
                  {TRANSACTION_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {value.replaceAll('_', ' ')}
                    </option>
                  ))}
                </Select>
                <Input
                  aria-label="From date"
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
                <Input
                  aria-label="To date"
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </div>
            ) : null}

            <div className="overflow-hidden rounded-[20px] border border-line bg-white">
              {query.isLoading ? (
                <div aria-busy="true" aria-label="Loading transactions">
                  <div className="flex items-center gap-6 border-b border-line px-3.5 py-3.5">
                    {['w-[20%]', 'w-[22%]', 'w-[13%]', 'w-[15%]', 'w-[10%]', 'w-[12%]'].map((width) => (
                      <Skeleton key={width} className={cn('h-3.5', width)} />
                    ))}
                  </div>
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-6 border-b border-line px-3.5 py-4 last:border-0"
                    >
                      <Skeleton className="h-4 w-[20%]" />
                      <Skeleton className="h-4 w-[22%]" />
                      <Skeleton className="h-7 w-[13%] rounded-lg" />
                      <Skeleton className="h-4 w-[15%]" />
                      <Skeleton className="h-6 w-[10%] rounded-full" />
                      <Skeleton className="h-4 w-[12%]" />
                    </div>
                  ))}
                </div>
              ) : query.isError ? (
                <div className="p-4">
                  <ErrorState
                    title="Could not load transactions"
                    description="Check your connection and try again."
                    onRetry={() => query.refetch()}
                  />
                </div>
              ) : pageItems.length === 0 ? (
                <EmptyState
                  icon={<ReceiptText className="h-6 w-6" />}
                  title={hasFilters ? 'No matching transactions' : 'No activity yet'}
                  description={
                    hasFilters
                      ? 'Try removing a filter or widening the date range.'
                      : 'Activities will be displayed here.'
                  }
                />
              ) : (
                <div className="overflow-x-auto scrollbar-thin">
                  <table className="w-full min-w-[920px] border-collapse text-left">
                    <caption className="sr-only">
                      Transaction and split history with reference, destination, category, date,
                      status and amount
                    </caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className="w-[19%] px-3.5 py-3.5 text-[13px] font-normal text-[#555653]">
                          Reference
                        </th>
                        <th scope="col" className="w-[22%] px-3.5 py-3.5 text-[13px] font-normal text-[#555653]">
                          Destination
                        </th>
                        <th scope="col" className="w-[12%] px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                          Category
                        </th>
                        <th scope="col" className="w-[16%] px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                          Date
                        </th>
                        <th scope="col" className="w-[10%] px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                          Status
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-xs font-normal text-[#555653]">
                          Amount
                        </th>
                        <th scope="col" className="w-12 pr-3">
                          <span className="sr-only">Open transaction</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageItems.map((transaction) => (
                        <TransactionTableRow key={transaction.id} transaction={transaction} />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3.5">
              <p className="text-sm text-[#6b6b6b]">
                Showing {pageItems.length}{' '}
                {pageItems.length === 1 ? 'activity entry' : 'activity entries'}
                {query.hasNextPage ? ' · more available' : ''}
                {query.isFetching && !query.isLoading && !nextLoading ? (
                  <span className="ml-2 inline-flex items-center gap-1 text-xs text-ink-600">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Refreshing…
                  </span>
                ) : null}
              </p>

              {pageItems.length > 0 || pageCount > 0 ? (
                <nav aria-label="Transaction pages" className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => goToPage(safePage - 1)}
                    disabled={safePage <= 0}
                    aria-label="Previous page"
                    className="grid h-8 w-8 place-items-center rounded-full bg-[#f9f9f9] text-ink-950 transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:text-[#d8d8d8] disabled:hover:bg-[#f9f9f9]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                  </button>

                  {paginationItems(safePage, Math.max(1, pageCount)).map((item, index) =>
                    item === 'gap' ? (
                      <span
                        key={`gap-${index}`}
                        className="grid h-[33px] w-6 place-items-center text-xs text-ink-600"
                        aria-hidden
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => goToPage(item)}
                        aria-label={`Page ${item + 1}`}
                        aria-current={item === safePage ? 'page' : undefined}
                        className={cn(
                          'grid h-[33px] min-w-[33px] place-items-center rounded-full px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                          item === safePage
                            ? 'bg-black text-white'
                            : 'text-ink-950 hover:bg-ink-50',
                        )}
                      >
                        {item + 1}
                      </button>
                    ),
                  )}

                  {query.hasNextPage ? (
                    <span className="grid h-[33px] w-6 place-items-center text-xs text-ink-600" aria-hidden>
                      …
                    </span>
                  ) : null}

                  <button
                    type="button"
                    onClick={goNextPage}
                    disabled={nextLoading || (!query.hasNextPage && safePage >= pageCount - 1)}
                    aria-label="Next page"
                    className="grid h-8 w-8 place-items-center rounded-full bg-[#f2f2f2] text-ink-950 transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {nextLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                </nav>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TransactionsPageInner />
    </Suspense>
  );
}
