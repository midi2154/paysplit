'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Banknote } from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useSalaryPayment } from '@/lib/hooks';
import {
  Badge,
  Card,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';

export default function SalaryPaymentPage() {
  const params = useParams<{ id: string }>();
  const paymentQuery = useSalaryPayment(params.id);

  if (paymentQuery.isLoading) return <PageSkeleton />;
  if (paymentQuery.isError || !paymentQuery.data) return <ErrorState onRetry={() => paymentQuery.refetch()} />;
  const payment = paymentQuery.data;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/splits" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
      <PageHeader
        eyebrow="Salary payment"
        title={formatMinor(payment.amount)}
        description="The confirmed salary payment that funded one or more split executions."
        actions={<StatusBadge status={payment.status === 'confirmed' ? 'success' : payment.status} />}
      />
      <Card className="p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
            <Banknote className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">{payment.source === 'admin_test' ? 'Administrative test pay-in' : 'Incoming salary credit'}</p>
            <p className="text-xs text-ink-600">
              {payment.source === 'admin_test'
                ? 'Created through the admin sandbox pay-in flow.'
                : 'Confirmed by a signed provider webhook.'}
            </p>
          </div>
        </div>
        <dl className="mt-5">
          <InfoRow label="Gross salary" value={<span className="tabular-nums">{formatMinor(payment.amount)}</span>} />
          <InfoRow label="Provider fee" value={<span className="tabular-nums">{formatMinor(payment.fee)}</span>} />
          <InfoRow label="Status" value={<Badge tone="success" dot>{payment.status}</Badge>} />
          <InfoRow label="Source" value={payment.source} />
          <InfoRow label="Provider reference" value={<span className="font-mono text-xs">{payment.providerRef}</span>} />
          <InfoRow
            label="Confirmed"
            value={
              payment.confirmedAt
                ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(
                    new Date(payment.confirmedAt),
                  )
                : 'Not confirmed'
            }
          />
          <InfoRow label="Allocations" value={String(payment.allocationCount)} />
        </dl>
        {payment.executionId ? (
          <Link
            href={`/splits/${payment.executionId}`}
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
          >
            View the split execution <ArrowUpRight className="h-4 w-4" />
          </Link>
        ) : (
          <p className="mt-5 rounded-xl bg-mist-50 p-3 text-sm text-ink-600">
            No split execution is linked to this payment yet. It may be unallocated; use Run Now or the
            scheduler will recover a missed automatic run.
          </p>
        )}
      </Card>
    </div>
  );
}
