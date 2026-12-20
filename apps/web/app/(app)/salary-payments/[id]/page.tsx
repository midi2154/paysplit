'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Banknote } from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useSalaryPayment } from '@/lib/hooks';
import { MobileBackHeader } from '@/components/mobile';
import { StatusPill, formatFullDateTime, formatTransactionDate } from '@/components/transaction-row';
import {
  ButtonLink,
  Card,
  CopyButton,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
} from '@/components/ui';

export default function SalaryPaymentPage() {
  const params = useParams<{ id: string }>();
  const paymentQuery = useSalaryPayment(params.id);

  if (paymentQuery.isLoading) return <PageSkeleton />;
  if (paymentQuery.isError || !paymentQuery.data) {
    return <ErrorState onRetry={() => paymentQuery.refetch()} />;
  }
  const payment = paymentQuery.data;
  const sourceLabel = payment.source === 'admin_test' ? 'Administrative test pay-in' : 'Incoming salary credit';
  const sourceNote =
    payment.source === 'admin_test'
      ? 'Created through the admin sandbox pay-in flow.'
      : 'Confirmed by a signed provider webhook.';

  return (
    <div className="mx-auto max-w-3xl">
      {/* ------------------------------------------------------------------ */}
      {/* Mobile App Design: detail card                                      */}
      {/* ------------------------------------------------------------------ */}
      <div className="-mx-4 -mt-6 min-h-screen bg-mobile-canvas px-4 pb-10 pt-6 lg:hidden">
        <MobileBackHeader title="Salary payment" backHref="/splits" />

        <article className="rounded-[10px] bg-white p-2.5">
          <span className="inline-flex h-[27px] items-center rounded-lg border border-line bg-[#f9f9f9] px-3 text-sm text-black">
            {payment.source === 'admin_test' ? 'Admin test' : 'Salary'}
          </span>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <p className="font-display text-[30px] font-bold leading-[34px] tracking-tight text-[#171918]">
              {formatMinor(payment.amount)}
            </p>
            <StatusPill status={payment.status} short />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
            {sourceLabel}. {sourceNote}
          </p>

          <div className="mt-2.5 border-t border-[#f0f0f0] pt-3">
            <dl className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Provider Fee</dt>
                <dd className="text-right text-sm tabular-nums text-[#121212]">
                  {formatMinor(payment.fee)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Source</dt>
                <dd className="text-right text-sm capitalize text-[#121212]">{payment.source}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Provider Reference</dt>
                <dd className="break-all text-right font-mono text-xs text-[#121212]">
                  {payment.providerRef}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Confirmed</dt>
                <dd className="text-right text-sm text-[#121212]">
                  {payment.confirmedAt ? formatFullDateTime(payment.confirmedAt) : 'Not confirmed'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Created</dt>
                <dd className="text-right text-sm text-[#121212]">
                  {formatFullDateTime(payment.createdAt)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Allocations</dt>
                <dd className="text-right text-sm text-[#121212]">{payment.allocationCount}</dd>
              </div>
            </dl>
          </div>
        </article>

        <div className="mt-4 space-y-3">
          {payment.executionId ? (
            <ButtonLink
              href={`/splits/${payment.executionId}`}
              className="h-12 w-full rounded-xl bg-brand-700 text-sm font-semibold hover:bg-brand-800"
              icon={<ArrowUpRight className="h-4 w-4" aria-hidden />}
            >
              View split execution
            </ButtonLink>
          ) : (
            <p className="rounded-2xl border border-[#e4e4e4]/60 bg-white p-4 text-sm leading-relaxed text-ink-600">
              No split execution is linked to this payment yet. It may be unallocated; use Run Now or
              the scheduler will recover a missed automatic run.
            </p>
          )}
          <div className="flex justify-center">
            <CopyButton value={payment.providerRef} label="Copy provider reference" />
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Desktop Web App design                                              */}
      {/* ------------------------------------------------------------------ */}
      <div className="hidden lg:block">
        <Link
          href="/splits"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back
        </Link>
        <PageHeader
          title="Salary payment"
          description="The confirmed salary payment that funded one or more split executions."
          actions={<StatusPill status={payment.status} />}
        />

        <Card className="overflow-hidden p-0">
          <div className="flex items-start justify-between gap-4 border-b border-line bg-[#f9f9f9] p-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#0f95230d] text-[#0f9523]">
                <Banknote className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink-950">{sourceLabel}</p>
                <p className="mt-0.5 text-xs text-ink-600">{sourceNote}</p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink-600">
              {payment.source === 'admin_test' ? 'Admin test' : 'Provider webhook'}
            </span>
          </div>

          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-600">Gross salary</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <p className="font-display text-[32px] font-bold leading-none tracking-tight tabular-nums text-ink-950">
                {formatMinor(payment.amount)}
              </p>
              <StatusPill status={payment.status} />
            </div>

            <dl className="mt-6">
              <InfoRow
                label="Provider fee"
                value={<span className="tabular-nums">{formatMinor(payment.fee)}</span>}
              />
              <InfoRow label="Source" value={payment.source} />
              <InfoRow
                label="Provider reference"
                value={
                  <span className="inline-flex items-center gap-2">
                    <span className="break-all font-mono text-xs">{payment.providerRef}</span>
                    <CopyButton value={payment.providerRef} label="Copy" />
                  </span>
                }
              />
              <InfoRow
                label="Confirmed"
                value={payment.confirmedAt ? formatTransactionDate(payment.confirmedAt) : 'Not confirmed'}
              />
              <InfoRow label="Created" value={formatTransactionDate(payment.createdAt)} />
              <InfoRow label="Allocations" value={String(payment.allocationCount)} />
            </dl>

            <div className="mt-5 border-t border-line pt-5">
              {payment.executionId ? (
                <ButtonLink
                  href={`/splits/${payment.executionId}`}
                  variant="secondary"
                  icon={<ArrowUpRight className="h-4 w-4" aria-hidden />}
                >
                  View split execution
                </ButtonLink>
              ) : (
                <p className="rounded-xl bg-[#f9f9f9] p-4 text-sm leading-relaxed text-ink-600">
                  No split execution is linked to this payment yet. It may be unallocated; use Run Now
                  or the scheduler will recover a missed automatic run.
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
