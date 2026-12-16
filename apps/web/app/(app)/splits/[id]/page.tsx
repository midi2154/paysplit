'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, CalendarClock, Info } from 'lucide-react';
import { formatBps, formatMinor } from '@paysplit/shared';
import { useSplit } from '@/lib/hooks';
import {
  Badge,
  Card,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  StatCard,
  StatusBadge,
} from '@/components/ui';

export default function SplitDetailPage() {
  const params = useParams<{ id: string }>();
  const split = useSplit(params.id);

  if (split.isLoading) return <PageSkeleton />;
  if (split.isError || !split.data) return <ErrorState onRetry={() => split.refetch()} />;

  const execution = split.data;
  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/splits" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Split history
      </Link>
      <PageHeader
        eyebrow={`${execution.trigger} execution · ${execution.payCycleKey}`}
        title="Split execution"
        description={`Started ${new Intl.DateTimeFormat('en-GB', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Africa/Lagos',
        }).format(new Date(execution.createdAt))}`}
        actions={<StatusBadge status={execution.status} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Salary base" value={formatMinor(execution.salaryAmount)} tone="dark" />
        <StatCard label="Allocated" value={formatMinor(execution.totalAllocated)} />
        <StatCard label="To wallets" value={formatMinor(execution.totalWallet)} />
        <StatCard label="Remaining in salary account" value={formatMinor(execution.remainderAmount)} />
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="border-b border-ink-950/5 p-5">
          <SectionHeading
            title="Allocation breakdown"
            description="A skipped rule is recorded whole with its requested and available amounts. Pending transfers are not counted as successful."
          />
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
              <tr>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Rule / destination</th>
                <th className="px-4 py-3 font-medium">Method</th>
                <th className="px-4 py-3 text-right font-medium">Requested</th>
                <th className="px-4 py-3 text-right font-medium">Available</th>
                <th className="px-4 py-3 text-right font-medium">Allocated</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Transaction</th>
              </tr>
            </thead>
            <tbody>
              {execution.items.map((item) => (
                <tr key={item.id} className="border-t border-ink-950/5 align-top">
                  <td className="px-4 py-4">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-mist-100 text-xs font-bold">
                      {item.priority}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-semibold">{item.ruleName}</p>
                    <p className="mt-0.5 text-xs text-ink-600">
                      {item.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'} · {item.destinationName}
                    </p>
                    {item.reason ? (
                      <p className="mt-1 max-w-xs rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-900">{item.reason}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-xs">
                    {item.method === 'fixed' ? 'Fixed' : 'Percentage'}
                    <span className="mt-0.5 block font-medium text-ink-700">
                      {item.method === 'fixed' ? formatMinor(item.value) : formatBps(Number(item.value))}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums">{formatMinor(item.requested)}</td>
                  <td className="px-4 py-4 text-right tabular-nums text-ink-600">{formatMinor(item.availableAtEvaluation)}</td>
                  <td className="px-4 py-4 text-right font-semibold tabular-nums">{formatMinor(item.allocated)}</td>
                  <td className="px-4 py-4"><StatusBadge status={item.status} /></td>
                  <td className="px-4 py-4">
                    {item.transactionId ? (
                      <Link href={`/transactions/${item.transactionId}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
                        View <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="text-xs text-ink-600">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <dl>
            <InfoRow label="Execution id" value={<span className="font-mono text-xs">{execution.id}</span>} />
            <InfoRow label="Salary payment" value={<Link href={`/salary-payments/${execution.salaryPaymentId}`} className="link text-xs">Open salary payment</Link>} />
            <InfoRow label="Trigger" value={<Badge tone="neutral" className="capitalize">{execution.trigger}</Badge>} />
            <InfoRow label="Pay cycle" value={execution.payCycleKey} />
            <InfoRow
              label="Completed"
              value={execution.completedAt ? new Date(execution.completedAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' }) : 'Pending'}
            />
          </dl>
        </Card>
        <Card className="p-5 text-xs leading-relaxed text-ink-600">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <CalendarClock className="h-4 w-4 text-brand-600" /> How to read this breakdown
          </div>
          <p className="mt-3">
            Requested is the rule's instruction. Available is what remained when its turn arrived.
            Allocated is what was actually committed. Percentage rules use the original salary base,
            even after earlier rules have run.
          </p>
          <p className="mt-3 inline-flex items-start gap-2">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
            Failed or skipped items never count as successful allocations. Any unallocated amount stays
            in the salary account.
          </p>
        </Card>
      </div>
    </div>
  );
}
