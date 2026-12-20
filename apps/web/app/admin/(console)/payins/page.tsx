'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, PlayCircle, WalletCards } from 'lucide-react';
import { useAdminPayIns } from '@/lib/hooks';
import {
  ButtonLink,
  EmptyState,
  ErrorState,
  PageSkeleton,
  StatusBadge,
  cn,
} from '@/components/ui';
import { AdminMetric, AdminPageHeader, AdminTable } from '@/components/admin-shell';
import {
  AdminSearch,
  AdminTablePanel,
  adminTdClass,
  adminThClass,
  adminTrClass,
  formatDateTime,
  formatMoney,
} from '@/components/admin/admin-ui';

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
        actions={
          <ButtonLink href="/admin/users" icon={<PlayCircle className="h-4 w-4" aria-hidden />}>
            Initiate pay-in
          </ButtonLink>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric label="Total runs" value={stats.total} hint="Admin-initiated credits" />
        <AdminMetric
          label="Confirmed volume"
          value={formatMoney(stats.confirmedVolume)}
          hint="Confirmed salary credited"
        />
        <AdminMetric
          label="Confirmed runs"
          value={stats.confirmed}
          hint="Provider confirmation received"
        />
        <AdminMetric label="Pending runs" value={stats.pending} hint="Awaiting confirmation" />
      </div>

      {stats.total === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={<WalletCards className="h-6 w-6" />}
            title="No admin test runs yet"
            description="Open a verified user, review their active rules and initiate a sandbox pay-in from the user detail page."
            action={<ButtonLink href="/admin/users">Find a user</ButtonLink>}
          />
        </div>
      ) : (
        <div className="mt-5">
          <AdminTablePanel
            title="Pay-in runs"
            action={
              <AdminSearch
                label="Search pay-in runs by user or provider reference"
                placeholder="Search"
                value={query}
                onChange={setQuery}
                className="sm:w-[240px]"
              />
            }
            footer={
              <>
                <span>
                  Showing {filtered.length} of {stats.total} run{stats.total === 1 ? '' : 's'}.
                </span>
                <span>Money shown in NGN.</span>
              </>
            }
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
              <AdminTable minWidth={940} caption="Admin salary pay-in runs">
                <thead>
                  <tr>
                    <th className={adminThClass}>User</th>
                    <th className={adminThClass}>Amount</th>
                    <th className={adminThClass}>Payment</th>
                    <th className={adminThClass}>Execution</th>
                    <th className={adminThClass}>Provider reference</th>
                    <th className={adminThClass}>Date</th>
                    <th className={cn(adminThClass, 'text-right')}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((run) => (
                    <tr key={run.salaryPaymentId} className={adminTrClass}>
                      <td className={cn(adminTdClass, 'font-medium')}>{run.userName}</td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap font-semibold tabular-nums')}>
                        {formatMoney(run.amount)}
                      </td>
                      <td className={adminTdClass}>
                        <StatusBadge status={run.status === 'confirmed' ? 'success' : run.status} />
                      </td>
                      <td className={adminTdClass}>
                        {run.executionStatus ? (
                          <StatusBadge status={run.executionStatus} />
                        ) : (
                          <span className="text-xs text-ink-600">No execution</span>
                        )}
                      </td>
                      <td className={cn(adminTdClass, 'font-mono text-xs text-ink-600')}>
                        {run.providerRef}
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap text-xs text-ink-600')}>
                        {formatDateTime(run.createdAt)}
                      </td>
                      <td className={cn(adminTdClass, 'text-right')}>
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
          </AdminTablePanel>
        </div>
      )}
    </div>
  );
}
