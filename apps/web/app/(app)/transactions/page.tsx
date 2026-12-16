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
import { TransactionRow } from '@/components/transaction-row';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Select,
} from '@/components/ui';

export default function TransactionsPage() {
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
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

  return (
    <div>
      <PageHeader
        title="Transactions"
        description="Salary receipts, wallet allocations, beneficiary transfers, moves and reversals — all ledger-backed and searchable."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => downloadStatement('csv')}
              loading={downloading === 'csv'}
              icon={<Download className="h-4 w-4" />}
            >
              CSV statement
            </Button>
            <Button
              variant="secondary"
              onClick={() => downloadStatement('pdf')}
              loading={downloading === 'pdf'}
              icon={<FileText className="h-4 w-4" />}
            >
              PDF statement
            </Button>
          </>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
            <Input
              aria-label="Search descriptions and references"
              placeholder="Search description or reference"
              className="pl-9"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <Select aria-label="Filter by type" value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">All types</option>
            {TRANSACTION_TYPES.map((value) => (
              <option key={value} value={value}>
                {TRANSACTION_TYPE_LABELS[value]}
              </option>
            ))}
          </Select>
          <Select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {TRANSACTION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll('_', ' ')}
              </option>
            ))}
          </Select>
          <Input aria-label="From date" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          <Input aria-label="To date" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
        {hasFilters ? (
          <button
            type="button"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-ink-600 hover:text-ink-950"
            onClick={() => {
              setType('');
              setStatus('');
              setFrom('');
              setTo('');
              setSearchInput('');
              setSearch('');
            }}
          >
            <X className="h-3.5 w-3.5" /> Clear filters
          </button>
        ) : null}
      </Card>

      {query.isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton h-16 rounded-xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-6 w-6" />}
          title={hasFilters ? 'No matching transactions' : 'No transactions yet'}
          description={
            hasFilters
              ? 'Try removing a filter or widening the date range.'
              : 'Salary receipts, allocations and transfers will appear here once your first salary is confirmed.'
          }
        />
      ) : (
        <Card className="divide-y divide-ink-950/5 p-2 sm:p-3">
          {items.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} />
          ))}
        </Card>
      )}

      {query.hasNextPage ? (
        <div className="mt-4 flex justify-center">
          <Button
            variant="secondary"
            onClick={() => query.fetchNextPage()}
            loading={query.isFetchingNextPage}
            icon={<Filter className="h-4 w-4" />}
          >
            Load more
          </Button>
        </div>
      ) : null}
      {query.isFetching && !query.isLoading ? (
        <p className="mt-3 flex items-center justify-center gap-2 text-xs text-ink-600">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Refreshing results…
        </p>
      ) : null}
    </div>
  );
}
