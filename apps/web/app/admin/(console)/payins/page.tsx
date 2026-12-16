'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock3,
  PlayCircle,
  Search,
  WalletCards,
} from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useAdminPayIns } from '@/lib/hooks';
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

export default function AdminPayInsPage() {
  const runs = useAdminPayIns();
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    let confirmedVolume = 0n;
    let confirmed = 0;
    let pending = 0;
    for (const run of runs.data ?? []) {
      if (run.status === 'confirmed') {
        confirmedVolume += BigInt(run.amount);
        confirmed += 1;
      } else if (run.status === 'pending') {
        pending += 1;
      }
    }
    return { confirmedVolume, confirmed, pending, total: (runs.data ?? []).length };
  }, [runs.data]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return runs.data ?? [];
    return (runs.data ?? []).filter((run) =>
      `${run.userName} ${run.providerRef}`.toLowerCase().includes(needle),
    );
  }, [runs.data, query]);

  if (runs.isLoading) return <PageSkeleton />;
  if (runs.isError) return <ErrorState onRetry={() => runs.refetch()} />;

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Salary pay-ins' }]}
        title="Salary pay-in runs"
        description="Every admin-initiated sandbox salary credit, the provider reference and the resulting split outcome."
        actions={
          <ButtonLink href="/admin/users" icon={<PlayCircle className="h-4 w-4" aria-hidden />}>
            Initiate pay-in
          </ButtonLink>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Total runs"
          value={stats.total}
          hint="Admin-initiated credits"
          icon={<WalletCards className="h-4 w-4" />}
        />
        <AdminMetric
          label="Confirmed volume"
          value={formatMinor(stats.confirmedVolume)}
          hint="Confirmed salary credited"
          icon={<Banknote className="h-4 w-4" />}
        />
        <AdminMetric
          label="Confirmed runs"
          value={stats.confirmed}
          hint="Provider confirmation received"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <AdminMetric
          label="Pending runs"
          value={stats.pending}
          hint="Awaiting confirmation"
          icon={<Clock3 className="h-4 w-4" />}
        />
      </div>

      {stats.total === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<WalletCards className="h-6 w-6" />}
            title="No admin test runs yet"
            description="Open a verified user, review their active rules and initiate a sandbox pay-in from the user detail page."
            action={<ButtonLink href="/admin/users">Find a user</ButtonLink>}
          />
        </div>
      ) : (
        <AdminPanel
          className="mt-6"
          title="Pay-in runs"
          description="Search by user name or provider reference."
          action={
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                aria-hidden
              />
              <Input
                aria-label="Search pay-in runs by user or provider reference"
                placeholder="Search user or reference"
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
              <p className="text-sm font-medium text-ink-950">No pay-in runs match this search.</p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-2 text-sm font-medium text-brand-700 hover:underline"
              >
                Clear search
              </button>
            </div>
          ) : (
            <AdminTable minWidth={940}>
              <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Payment</th>
                  <th className="px-5 py-3 font-medium">Execution</th>
                  <th className="px-5 py-3 font-medium">Provider reference</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((run) => (
                  <tr key={run.salaryPaymentId} className="border-t border-line hover:bg-mist-50/60">
                    <td className="px-5 py-3 font-medium text-ink-950">{run.userName}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold tabular-nums">
                      {formatMinor(run.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={run.status === 'confirmed' ? 'success' : run.status} />
                    </td>
                    <td className="px-5 py-3">
                      {run.executionStatus ? (
                        <StatusBadge status={run.executionStatus} />
                      ) : (
                        <span className="text-xs text-ink-600">No execution</span>
                      )}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] text-ink-600">{run.providerRef}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-600">
                      {new Date(run.createdAt).toLocaleString('en-GB')}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/admin/users/${run.userId}`}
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
              Showing {filtered.length} of {stats.total} run{stats.total === 1 ? '' : 's'}.
            </p>
            <p>Money shown in NGN minor units formatted for display.</p>
          </div>
        </AdminPanel>
      )}
    </div>
  );
}
