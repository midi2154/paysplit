'use client';

import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Download,
  FileText,
  Filter,
  Loader2,
  ReceiptText,
  Search,
  X,
} from 'lucide-react';
import { TRANSACTION_STATUSES, TRANSACTION_TYPE_LABELS, TRANSACTION_TYPES } from '@paysplit/shared';
import { api, errorMessage, saveBlob } from '@/lib/api';
import { useToast } from '@/components/toast';
import { TransactionRow, TransactionTableRow } from '@/components/transaction-row';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Select,
  Skeleton,
  cn,
} from '@/components/ui';

const destinationTabs = [
  { id: 'all', label: 'All', type: '' },
  { id: 'wallets', label: 'Wallets', type: 'wallet_allocation' },
  { id: 'beneficiaries', label: 'Beneficiaries', type: 'beneficiary_transfer' },
];

export default function TransactionsPage() {
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [downloading, setDownloading] = useState<'csv' | 'pdf' | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo(
    () => ({
      limit: 25,
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(search ? { search } : {}),
    }),
    [type, status, from, to, search],
  );

  const query = useInfiniteQuery({
    queryKey: ['transactions-infinite', filters],
    queryFn: ({ pageParam }) => api.transactions.list({ ...filters, cursor: pageParam } as any),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const hasFilters = Boolean(type || status || from || to || search);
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
      toast({ kind: 'success', title: `Statement downloaded`, description: `${start} to ${end}` });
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
  };

  return (
    <div>
      <PageHeader
        title="Transactions"
        description="Salary receipts, wallet allocations, beneficiary transfers, moves and reversals — all ledger-backed and searchable."
        actions={
          <>
            <Button
              size="lg"
              onClick={() => downloadStatement('csv')}
              loading={downloading === 'csv'}
              icon={<Download className="h-4 w-4" />}
            >
              Export Statement CSV
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => downloadStatement('pdf')}
              loading={downloading === 'pdf'}
              icon={<FileText className="h-4 w-4" />}
            >
              PDF statement
            </Button>
          </>
        }
      />

      <section
        aria-labelledby="transaction-history-heading"
        className="rounded-[32px] border border-line bg-white p-3 pb-5 sm:p-4"
      >
        <div className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
          <div className="flex flex-col gap-3 px-2 pb-2 pt-1 lg:flex-row lg:items-center lg:justify-between">
            <h2
              id="transaction-history-heading"
              className="text-[18px] font-normal leading-normal text-ink-950"
            >
              Transaction &amp; Splits History
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-[190px]">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600"
                  aria-hidden
                />
                <Input
                  aria-label="Search transactions by description or reference"
                  placeholder="Search"
                  className="rounded-xl pl-9 placeholder:text-ink-600"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
              </div>

              <div
                role="group"
                aria-label="Filter by destination"
                className="flex h-10 items-center rounded-xl border border-line bg-[#e4e4e445] p-0.5"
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
                        'h-full rounded-[10px] px-2.5 text-sm transition-colors',
                        active
                          ? 'bg-white font-medium text-ink-950'
                          : 'text-ink-950 hover:bg-white/60',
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
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink-950 transition-colors hover:bg-mist-50"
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
          </div>

          {advancedOpen ? (
            <div
              id="transaction-advanced-filters"
              className="grid gap-2 px-2 pb-2 sm:grid-cols-2 lg:grid-cols-4"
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
                {Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-4 border-b border-line px-4 py-3.5 last:border-0"
                  >
                    <Skeleton className="h-5 w-5 rounded-[3px]" />
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="hidden h-3.5 w-40 sm:block" />
                    <Skeleton className="ml-auto h-3.5 w-24" />
                  </div>
                ))}
              </div>
            ) : query.isError ? (
              <div className="p-4">
                <ErrorState onRetry={() => query.refetch()} />
              </div>
            ) : items.length === 0 ? (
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
              <>
                <div className="hidden overflow-x-auto scrollbar-thin md:block">
                  <table className="w-full min-w-[760px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-ink-600">
                          Reference
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-ink-600">
                          Destination / Rule
                        </th>
                        <th
                          scope="col"
                          className="hidden px-3.5 py-3.5 text-[13px] font-normal text-ink-600 lg:table-cell"
                        >
                          Category
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-ink-600">
                          Date
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-ink-600">
                          Status
                        </th>
                        <th scope="col" className="px-3.5 py-3.5 text-[13px] font-normal text-ink-600">
                          Amount
                        </th>
                        <th scope="col" className="w-12 pr-3">
                          <span className="sr-only">Open transaction</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((transaction) => (
                        <TransactionTableRow key={transaction.id} transaction={transaction} />
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-line md:hidden">
                  {items.map((transaction) => (
                    <li key={transaction.id}>
                      <TransactionRow transaction={transaction} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-2.5 py-3">
            <p className="text-sm text-ink-600">
              Showing {items.length} {items.length === 1 ? 'transaction' : 'transactions'}
              {hasFilters ? ' matching your filters' : ''}
            </p>
            <div className="flex items-center gap-3">
              {query.isFetching && !query.isLoading ? (
                <span className="flex items-center gap-1.5 text-xs text-ink-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Refreshing…
                </span>
              ) : null}
              {query.hasNextPage ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => query.fetchNextPage()}
                  loading={query.isFetchingNextPage}
                >
                  Load more
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
