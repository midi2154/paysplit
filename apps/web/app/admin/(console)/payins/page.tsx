'use client';

import Link from 'next/link';
import { ArrowUpRight, WalletCards } from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useAdminPayIns } from '@/lib/hooks';
import { Card, EmptyState, ErrorState, PageHeader, PageSkeleton, StatusBadge } from '@/components/ui';

export default function AdminPayInsPage() {
  const runs = useAdminPayIns();
  return (
    <div>
      <PageHeader
        title="Salary pay-in runs"
        description="Every admin-initiated sandbox salary credit, the provider reference and the resulting split outcome."
      />
      {runs.isLoading ? (
        <PageSkeleton />
      ) : runs.isError ? (
        <ErrorState onRetry={() => runs.refetch()} />
      ) : runs.data!.length === 0 ? (
        <EmptyState
          icon={<WalletCards className="h-6 w-6" />}
          title="No admin test runs yet"
          description="Open a verified user, review their active rules and initiate a sandbox pay-in from the user detail page."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Execution</th>
                  <th className="px-4 py-3 font-medium">Provider reference</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {runs.data!.map((run) => (
                  <tr key={run.salaryPaymentId} className="border-t border-ink-950/5 hover:bg-mist-50/60">
                    <td className="px-4 py-3 font-medium">{run.userName}</td>
                    <td className="px-4 py-3 tabular-nums">{formatMinor(run.amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={run.status === 'confirmed' ? 'success' : run.status} /></td>
                    <td className="px-4 py-3">
                      {run.executionStatus ? <StatusBadge status={run.executionStatus} /> : <span className="text-xs text-ink-600">No execution</span>}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-600">{run.providerRef}</td>
                    <td className="px-4 py-3 text-xs text-ink-600">
                      {new Date(run.createdAt).toLocaleString('en-GB')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/users/${run.userId}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
                        User <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
