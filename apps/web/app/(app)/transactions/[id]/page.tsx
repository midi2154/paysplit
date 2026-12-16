'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock3,
  Download,
  Info,
  Printer,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { Transaction } from '@paysplit/shared';
import { TRANSACTION_TYPE_LABELS, formatMinor } from '@paysplit/shared';
import { api, errorMessage, saveBlob } from '@/lib/api';
import { useTransaction } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  StatusPill,
  TransactionTypeIcon,
  formatTransactionDate,
} from '@/components/transaction-row';
import {
  Button,
  Card,
  CopyButton,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
  cn,
} from '@/components/ui';

type StepState = 'done' | 'current' | 'error' | 'warn';

type TimelineStep = {
  label: string;
  detail?: string;
  at?: string | null;
  state: StepState;
};

function buildTimeline(transaction: Transaction): TimelineStep[] {
  const steps: TimelineStep[] = [
    { label: 'Transaction created', at: transaction.createdAt, state: 'done' },
  ];

  if (transaction.attempts > 0) {
    steps.push({
      label: 'Submitted to provider',
      detail: transaction.attempts > 1 ? `${transaction.attempts} attempts` : undefined,
      at: transaction.status === 'pending' ? null : transaction.createdAt,
      state:
        transaction.status === 'unknown' || transaction.status === 'retrying' || transaction.status === 'pending'
          ? 'current'
          : 'done',
    });
  }

  switch (transaction.status) {
    case 'success':
      steps.push({
        label: 'Completed',
        at: transaction.completedAt ?? transaction.createdAt,
        state: 'done',
      });
      break;
    case 'failed':
      steps.push({
        label: 'Failed',
        detail: transaction.failureReason ?? 'The provider declined this transfer.',
        at: transaction.completedAt,
        state: 'error',
      });
      break;
    case 'reversed':
      steps.push({
        label: 'Reversed',
        detail: 'A compensating ledger entry returned the amount.',
        at: transaction.completedAt,
        state: 'warn',
      });
      break;
    default:
      steps.push({
        label: 'Awaiting provider confirmation',
        detail: 'PaySplit will reconcile with the provider before any retry.',
        at: null,
        state: 'current',
      });
  }

  return steps;
}

const stepDot: Record<StepState, string> = {
  done: 'bg-[#589e67] text-white',
  current: 'bg-[#fff4e5] text-[#a15c00]',
  error: 'bg-[#fdecec] text-[#c65948]',
  warn: 'bg-[#fff4e5] text-[#a15c00]',
};

const stepIcon: Record<StepState, LucideIcon> = {
  done: Check,
  current: Clock3,
  error: XCircle,
  warn: RotateCcw,
};

export default function TransactionDetailPage() {
  const params = useParams<{ id: string }>();
  const transactionQuery = useTransaction(params.id);
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);

  if (transactionQuery.isLoading) return <PageSkeleton />;
  if (transactionQuery.isError || !transactionQuery.data) {
    return <ErrorState onRetry={() => transactionQuery.refetch()} />;
  }
  const transaction = transactionQuery.data;
  const receiptAvailable = transaction.status === 'success';
  const timeline = buildTimeline(transaction);
  const relatedLinks = [
    transaction.executionId
      ? { href: `/splits/${transaction.executionId}`, label: 'View split execution' }
      : null,
    transaction.walletId ? { href: `/wallets/${transaction.walletId}`, label: 'Open wallet' } : null,
    transaction.beneficiaryId
      ? { href: `/beneficiaries/${transaction.beneficiaryId}`, label: 'Open beneficiary' }
      : null,
  ].filter((link): link is { href: string; label: string } => Boolean(link));

  const downloadReceipt = async () => {
    setDownloading(true);
    try {
      const { blob, filename } = await api.transactions.receipt(transaction.id);
      saveBlob(blob, filename);
      toast({ kind: 'success', title: 'Receipt downloaded' });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not download receipt', description: errorMessage(error) });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/transactions"
        className="no-print mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Transactions
      </Link>
      <PageHeader
        eyebrow={TRANSACTION_TYPE_LABELS[transaction.type]}
        title="Transaction receipt"
        description={transaction.description}
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <StatusPill status={transaction.status} />
            {receiptAvailable ? (
              <>
                <Button
                  variant="secondary"
                  onClick={() => window.print()}
                  icon={<Printer className="h-4 w-4" />}
                >
                  Print
                </Button>
                <Button onClick={downloadReceipt} loading={downloading} icon={<Download className="h-4 w-4" />}>
                  Receipt PDF
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {transaction.status === 'unknown' || transaction.status === 'retrying' ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
          <div>
            <p className="font-semibold">Awaiting provider confirmation</p>
            <p className="mt-0.5">
              The outcome is uncertain. PaySplit will reconcile with the provider before any retry and
              will not present this as a failure. Funds remain held until the result is known.
            </p>
          </div>
        </div>
      ) : null}
      {transaction.status === 'failed' ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden />
          <div>
            <p className="font-semibold">Transfer failed</p>
            <p className="mt-0.5">
              {transaction.failureReason ?? 'The provider declined this transfer.'} Funds were returned to
              your salary account.
            </p>
          </div>
        </div>
      ) : null}
      {transaction.status === 'reversed' ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Reversed by the receiving bank</p>
            <p className="mt-0.5">A compensating ledger entry returned the amount. History was not rewritten.</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.45fr_0.85fr]">
        <Card className="overflow-hidden p-0">
          <div className="flex items-start justify-between gap-4 border-b border-line bg-[#f9f9f9] p-5">
            <div className="flex min-w-0 items-center gap-3">
              <TransactionTypeIcon type={transaction.type} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink-950">{transaction.description}</p>
                <p className="mt-0.5 text-xs text-ink-600">{TRANSACTION_TYPE_LABELS[transaction.type]}</p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink-600">
              {transaction.currency}
            </span>
          </div>

          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-600">Amount</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <p className="text-[32px] font-semibold leading-none tracking-tight tabular-nums text-ink-950">
                {formatMinor(transaction.amount)}
              </p>
              <StatusPill status={transaction.status} />
            </div>

            <dl className="mt-6">
              <InfoRow
                label="Reference"
                value={
                  <span className="inline-flex items-center gap-2">
                    <span className="font-mono text-xs">{transaction.reference}</span>
                    <CopyButton value={transaction.reference} label="Copy" />
                  </span>
                }
              />
              <InfoRow label="Date" value={formatTransactionDate(transaction.createdAt)} />
              <InfoRow label="Source" value={transaction.source} />
              <InfoRow label="Destination" value={transaction.destination} />
              <InfoRow
                label="Provider fee"
                value={<span className="tabular-nums">{formatMinor(transaction.fee)}</span>}
              />
              <InfoRow
                label="Provider reference"
                value={
                  transaction.providerRef ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono text-xs">{transaction.providerRef}</span>
                      <CopyButton value={transaction.providerRef} label="Copy" />
                    </span>
                  ) : (
                    '—'
                  )
                }
              />
              <InfoRow label="Attempts" value={String(transaction.attempts)} />
              <InfoRow
                label="Completed"
                value={transaction.completedAt ? formatTransactionDate(transaction.completedAt) : 'Not completed'}
              />
            </dl>

            <div className="mt-6 border-t border-line pt-5">
              <h2 className="text-sm font-semibold text-ink-950">Status timeline</h2>
              <ol className="mt-4">
                {timeline.map((step, index) => {
                  const Icon = stepIcon[step.state];
                  return (
                    <li key={`${step.label}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
                      {index < timeline.length - 1 ? (
                        <span
                          className="absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-px bg-line"
                          aria-hidden
                        />
                      ) : null}
                      <span
                        className={cn(
                          'relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full',
                          stepDot[step.state],
                        )}
                        aria-hidden
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className="text-sm font-medium text-ink-950">{step.label}</p>
                        {step.detail ? <p className="mt-0.5 text-xs text-ink-600">{step.detail}</p> : null}
                        {step.at ? (
                          <p className="mt-0.5 text-xs text-ink-600">{formatTransactionDate(step.at)}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </Card>

        <div className="no-print space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
              <ShieldCheck className="h-4 w-4 text-brand-500" aria-hidden /> Authoritative record
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-600">
              This page reflects the transaction and the ledger entry behind it. Receipts are generated
              from the same record. Pending, failed and reversed transactions stay visible for
              traceability.
            </p>
            {receiptAvailable ? (
              <p className="mt-3 text-xs leading-relaxed text-ink-600">
                A PDF receipt is available for this successful transaction. Use Print or Receipt PDF
                above.
              </p>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-ink-600">
                A receipt becomes available only when the transaction succeeds.
              </p>
            )}
            <p className="mt-3 text-xs leading-relaxed text-ink-600">
              Need the full period? Download a CSV or PDF statement from the{' '}
              <Link href="/transactions" className="link text-brand-700">
                transactions page
              </Link>
              .
            </p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
              <ReceiptText className="h-4 w-4 text-brand-500" aria-hidden /> Tied to the ledger
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-600">
              Amounts are stored in kobo and formatted without floating-point maths. Reversals are new
              compensating entries, never edits to history.
            </p>
          </Card>

          {relatedLinks.length > 0 ? (
            <Card className="p-5">
              <p className="text-sm font-semibold text-ink-950">Related records</p>
              <div className="mt-3 flex flex-col items-start gap-2.5">
                {relatedLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
                  >
                    {link.label} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
