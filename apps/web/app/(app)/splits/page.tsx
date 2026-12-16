'use client';

import Link from 'next/link';
import { ArrowRight, PlayCircle, Split as SplitIcon } from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useSplits } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';

export default function SplitsPage() {
  const splits = useSplits();

  return (
    <div>
      <PageHeader
        title="Split history"
        description="Each execution is a separate record from the rules that produced it. Breakdowns include every requested and allocated amount."
        actions={
          <ButtonLink href="/dashboard" variant="secondary">
            Dashboard
          </ButtonLink>
        }
      />
      {splits.isLoading ? (
        <PageSkeleton />
      ) : splits.isError ? (
        <ErrorState onRetry={() => splits.refetch()} />
      ) : splits.data!.items.length === 0 ? (
        <EmptyState
          icon={<SplitIcon className="h-6 w-6" />}
          title="No split executions yet"
          description="A split runs automatically when salary is confirmed, or manually with Run Now. Executions and their breakdowns will appear here."
          action={
            <ButtonLink href="/dashboard" variant="secondary">
              Go to dashboard
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-3">
          {splits.data!.items.map((execution) => (
            <Card key={execution.id} className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3 sm:w-64">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                    <PlayCircle className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">
                      {new Intl.DateTimeFormat('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Africa/Lagos',
                      }).format(new Date(execution.createdAt))}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge tone="neutral" className="capitalize">{execution.trigger}</Badge>
                      <StatusBadge status={execution.status} />
                    </div>
                  </div>
                </div>
                <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-ink-600">Salary</p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatMinor(execution.salaryAmount)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-ink-600">Wallets</p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatMinor(execution.totalWallet)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-ink-600">Beneficiaries</p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatMinor(execution.totalBeneficiary)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-ink-600">Remaining</p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatMinor(execution.remainderAmount)}</p>
                  </div>
                </div>
                <Link
                  href={`/splits/${execution.id}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 self-start rounded-lg border border-ink-950/10 px-3 text-sm font-semibold text-ink-700 hover:bg-mist-100 sm:self-auto"
                >
                  Breakdown <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
