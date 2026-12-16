'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  PlayCircle,
  ReceiptText,
  Search,
  WalletCards,
} from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useAdminSalaryPayments } from '@/lib/hooks';
import {
  ButtonLink,
  EmptyState,
  ErrorState,
  Input,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';
import {
  AdminMetric,
  AdminPageHeader,
  AdminPanel,
  AdminTable,
} from '@/components/admin-shell';

export default function AdminSalaryPage() {
  const payments = useAdminSalaryPayments();
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    let volume = 0n;
    let fees = 0n;
    let confirmed = 0;
    for (const payment of payments.data?.items ?? []) {
      volume += BigInt(payment.amount);
      fees += BigInt(payment.fee);
      if (payment.status === 'confirmed') confirmed += 1;
    }
    return { volume, fees, confirmed, total: (payments.data?.items ?? []).length };
  }, [payments.data]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return payments.data?.items ?? [];
    return (payments.data?.items ?? []).filter((payment) =>
      `${payment.userName} ${payment.userEmail} ${payment.providerRef}`.toLowerCase().includes(needle),
    );
  }, [payments.data, query]);

  if (payments.isLoading) return <PageSkeleton />;
  if (payments.isError) return <ErrorState onRetry={() => payments.refetch()} />;

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Salary transactions' }]}
        title="Salary transactions"
        description="Platform-wide confirmed salary receipts, with the originating user and provider reference."
        actions={
          <ButtonLink href="/admin/users" icon={<PlayCircle className="h-4 w-4" aria-hidden />}>
            New pay-in
          </ButtonLink>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Salary receipts"
          value={stats.total}
          hint="In the current result set"
          icon={<ReceiptText className="h-4 w-4" />}
        />
        <AdminMetric
          label="Total volume"
          value={formatMinor(stats.volume)}
          hint="All salary credited"
          icon={<Banknote className="h-4 w-4" />}
        />
        <AdminMetric
          label="Fees recorded"
          value={formatMinor(stats.fees)}
          hint="Provider fees"
          icon={<WalletCards className="h-4 w-4" />}
        />
        <AdminMetric
          label="Confirmed"
          value={stats.confirmed}
          hint="Received and applied"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {stats.total === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<ReceiptText className="h-6 w-6" />}
            title="No salary transactions yet"
            description="Confirmed salary credits appear here after a provider webhook or an admin sandbox pay-in."
            action={<ButtonLink href="/admin/users">Find a user</ButtonLink>}
          />
        </div>
      ) : (
        <AdminPanel
          className="mt-6"
          title="Confirmed salary receipts"
          description="Search by user, email or provider reference."
          action={
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                aria-hidden
              />
              <Input
                aria-label="Search salary transactions by user, email or provider reference"
                placeholder="Search salary transactions"
                className="h-10 pl-9"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          }
          bodyClassName="p-0"
        >
          {filtered.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-ink-950">No salary transactions match this search.</p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-2 text-sm font-medium text-brand-700 hover:underline"
              >
                Clear search
              </button>
            </div>
          ) : (
            <AdminTable minWidth={980}>
              <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Fee</th>
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Confirmed</th>
                  <th className="px-5 py-3 font-medium">Provider ref</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((payment) => (
                  <tr key={payment.id} className="border-t border-line hover:bg-mist-50/60">
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink-950">{payment.userName}</p>
                      <p className="text-xs text-ink-600">{payment.userEmail}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold tabular-nums">
                      {formatMinor(payment.amount)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 tabular-nums text-ink-600">
                      {formatMinor(payment.fee)}
                    </td>
                    <td className="px-5 py-3 text-xs capitalize text-ink-600">{payment.source}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={payment.status === 'confirmed' ? 'success' : payment.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-600">
                      {payment.confirmedAt ? new Date(payment.confirmedAt).toLocaleString('en-GB') : '—'}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] text-ink-600">{payment.providerRef}</td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/admin/users/${payment.userId}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                      >
                        User <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-ink-600">
            <p>
              Showing {filtered.length} of {stats.total} transaction{stats.total === 1 ? '' : 's'}.
            </p>
            <p>Money shown in NGN minor units formatted for display.</p>
          </div>
        </AdminPanel>
      )}
    </div>
  );
}
