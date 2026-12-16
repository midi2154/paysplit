'use client';

import Link from 'next/link';
import { ArrowUpRight, ReceiptText } from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useAdminSalaryPayments } from '@/lib/hooks';
import { Card, EmptyState, ErrorState, PageHeader, PageSkeleton, StatusBadge } from '@/components/ui';

export default function AdminSalaryPage() {
  const payments = useAdminSalaryPayments();
  return (
    <div>
      <PageHeader
        title="Salary transactions"
        description="Platform-wide confirmed salary receipts, with the originating user and provider reference."
      />
      {payments.isLoading ? (
        <PageSkeleton />
      ) : payments.isError ? (
        <ErrorState onRetry={() => payments.refetch()} />
      ) : payments.data!.items.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-6 w-6" />}
          title="No salary transactions yet"
          description="Confirmed salary credits appear here after a provider webhook or an admin sandbox pay-in."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Fee</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Confirmed</th>
                  <th className="px-4 py-3 font-medium">Provider ref</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {payments.data!.items.map((payment) => (
                  <tr key={payment.id} className="border-t border-ink-950/5 hover:bg-mist-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium">{payment.userName}</p>
                      <p className="text-xs text-ink-600">{payment.userEmail}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{formatMinor(payment.amount)}</td>
                    <td className="px-4 py-3 tabular-nums text-ink-600">{formatMinor(payment.fee)}</td>
                    <td className="px-4 py-3 text-xs capitalize text-ink-600">{payment.source}</td>
                    <td className="px-4 py-3"><StatusBadge status={payment.status === 'confirmed' ? 'success' : payment.status} /></td>
                    <td className="px-4 py-3 text-xs text-ink-600">
                      {payment.confirmedAt ? new Date(payment.confirmedAt).toLocaleString('en-GB') : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-600">{payment.providerRef}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/users/${payment.userId}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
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
