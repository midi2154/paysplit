'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  Download,
  Info,
  Printer,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { Transaction } from '@paysplit/shared';
import { TRANSACTION_TYPE_LABELS, formatMinor } from '@paysplit/shared';
import { api, errorMessage, saveBlob } from '@/lib/api';
import { useTransaction } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { MobileBackHeader } from '@/components/mobile';
import {
  StatusPill,
  TransactionTypeIcon,
  formatFullDateTime,
  formatTransactionDate,
  transactionCategory,
  transactionDestinationType,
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

/* ------------------------------------------------------------------ */
/* Ledger posting derived from the transaction's real type and amount  */
/* ------------------------------------------------------------------ */

type LedgerLine = {
  account: string;
  direction: 'Debit' | 'Credit';
  amount: bigint;
};

function buildLedgerLines(transaction: Transaction): { lines: LedgerLine[] | null; note: string } {
  const amount = BigInt(transaction.amount);
  const fee = BigInt(transaction.fee);

  if (transaction.status === 'failed') {
    return {
      lines: null,
      note: 'The transfer failed before settlement. Funds held in-flight were released back to your salary account, so no net ledger movement remains.',
    };
  }

  if (
    transaction.status === 'pending' ||
    transaction.status === 'retrying' ||
    transaction.status === 'unknown'
  ) {
    if (transaction.type === 'beneficiary_transfer') {
      return {
        lines: [
          { account: 'Salary account', direction: 'Debit', amount },
          { account: 'In-flight transfers', direction: 'Credit', amount },
        ],
        note: 'Funds are held in-flight until the provider confirms the outcome. Uncertain transfers are reconciled before any retry.',
      };
    }
    return {
      lines: null,
      note: 'This transaction has not settled yet. Ledger lines are posted once the outcome is confirmed.',
    };
  }

  if (transaction.status === 'reversed' || transaction.type === 'reversal') {
    return {
      lines: [
        { account: 'Provider holding', direction: 'Debit', amount },
        { account: 'Salary account', direction: 'Credit', amount },
      ],
      note: 'A reversal is a new compensating entry; history is never overwritten.',
    };
  }

  switch (transaction.type) {
    case 'salary_in':
      return {
        lines: [
          { account: 'Provider holding', direction: 'Debit', amount },
          { account: 'Salary account', direction: 'Credit', amount },
        ],
        note: 'Salary credited to your dedicated collection account.',
      };
    case 'wallet_allocation':
      return {
        lines: [
          { account: 'Salary account', direction: 'Debit', amount },
          { account: `Wallet — ${transaction.destination}`, direction: 'Credit', amount },
        ],
        note: 'Internal transfer to a savings wallet; no money left PaySplit.',
      };
    case 'wallet_to_salary':
      return {
        lines: [
          { account: `Wallet — ${transaction.source}`, direction: 'Debit', amount },
          { account: 'Salary account', direction: 'Credit', amount },
        ],
        note: 'Internal movement back to the salary account.',
      };
    case 'beneficiary_transfer': {
      const lines: LedgerLine[] = [
        { account: 'Salary account', direction: 'Debit', amount },
        { account: 'Provider holding', direction: 'Credit', amount: amount + fee },
      ];
      if (fee > 0n) {
        lines.push({ account: 'Provider fees', direction: 'Debit', amount: fee });
      }
      return {
        lines,
        note: 'The salary account is debited once; the provider payout includes any fee.',
      };
    }
    case 'fee':
      if (fee > 0n) {
        return {
          lines: [
            { account: 'Provider fees', direction: 'Debit', amount: fee },
            { account: 'Provider holding', direction: 'Credit', amount: fee },
          ],
          note: 'Provider fee recorded on the ledger.',
        };
      }
      return { lines: null, note: 'No ledger lines are recorded for a zero-fee entry.' };
    default:
      return { lines: null, note: 'Ledger lines are derived from the transaction type and amount.' };
  }
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function CopyReferenceButton({ value, label }: { value: string; label: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          toast({ kind: 'success', title: 'Copied to clipboard' });
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          toast({
            kind: 'error',
            title: 'Could not copy',
            description: 'Select and copy the value manually.',
          });
        }
      }}
      aria-label={label}
      className="grid h-5 w-5 shrink-0 place-items-center rounded text-brand-700 transition-colors hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
    </button>
  );
}

function StatusBanners({ transaction }: { transaction: Transaction }) {
  return (
    <>
      {transaction.status === 'unknown' || transaction.status === 'retrying' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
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
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden />
          <div>
            <p className="font-semibold">Transfer failed</p>
            <p className="mt-0.5">
              {transaction.failureReason ?? 'The provider declined this transfer.'} Funds were returned
              to your salary account.
            </p>
          </div>
        </div>
      ) : null}
      {transaction.status === 'reversed' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Reversed by the receiving bank</p>
            <p className="mt-0.5">
              A compensating ledger entry returned the amount. History was not rewritten.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="mt-4">
      {steps.map((step, index) => {
        const Icon = stepIcon[step.state];
        return (
          <li key={`${step.label}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
            {index < steps.length - 1 ? (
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
  );
}

function LedgerPosting({ transaction }: { transaction: Transaction }) {
  const ledger = buildLedgerLines(transaction);
  return (
    <div>
      {ledger.lines ? (
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Ledger lines for this transaction</caption>
            <thead>
              <tr className="border-b border-line bg-[#f9f9f9]">
                <th scope="col" className="px-3 py-2 text-xs font-normal text-ink-600">
                  Account
                </th>
                <th scope="col" className="px-3 py-2 text-xs font-normal text-ink-600">
                  Entry
                </th>
                <th scope="col" className="px-3 py-2 text-right text-xs font-normal text-ink-600">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {ledger.lines.map((line, index) => (
                <tr key={`${line.account}-${index}`} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 text-xs text-ink-950">{line.account}</td>
                  <td className="px-3 py-2 text-xs text-ink-600">{line.direction}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-xs font-medium tabular-nums text-ink-950">
                    {formatMinor(line.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="mt-3 text-xs leading-relaxed text-ink-600">{ledger.note}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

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
  const category = transactionCategory(transaction.type);
  const destinationType = transactionDestinationType(transaction.type);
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
      {/* ------------------------------------------------------------------ */}
      {/* Mobile App Design: History - Details                                */}
      {/* ------------------------------------------------------------------ */}
      <div className="-mx-4 -mt-6 min-h-screen bg-mobile-canvas px-4 pb-10 pt-6 lg:hidden">
        <MobileBackHeader title="Details" backHref="/transactions" />

        <article className="rounded-[10px] bg-white p-2.5">
          <div className="rounded-[10px] bg-white">
            <span className="inline-flex h-[27px] items-center rounded-lg border border-line bg-[#f9f9f9] px-3 text-sm text-black">
              {category}
            </span>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <p className="font-display text-[30px] font-bold leading-[34px] tracking-tight text-[#171918]">
                {formatMinor(transaction.amount)}
              </p>
              <StatusPill status={transaction.status} short />
            </div>
          </div>

          <div className="mt-2.5 border-t border-[#f0f0f0] pt-3">
            <dl className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Settlement Reference</dt>
                <dd className="flex min-w-0 items-center justify-end gap-2 text-right text-sm font-medium text-[#121212]">
                  <span className="break-all font-mono text-xs">Ref: {transaction.reference}</span>
                  <CopyReferenceButton value={transaction.reference} label="Copy reference" />
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Recipient/Destination</dt>
                <dd className="break-words text-right text-sm text-[#121212]">
                  {transaction.destination}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Time Stamp</dt>
                <dd className="text-right text-sm text-[#121212]">
                  {formatFullDateTime(transaction.createdAt)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Destination Type</dt>
                <dd className="text-right text-sm text-[#121212]">{destinationType}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Provider Fee</dt>
                <dd className="text-right text-sm tabular-nums text-[#121212]">
                  {formatMinor(transaction.fee)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Provider Reference</dt>
                <dd className="flex min-w-0 items-center justify-end gap-2 text-right text-sm text-[#121212]">
                  {transaction.providerRef ? (
                    <>
                      <span className="break-all font-mono text-xs">{transaction.providerRef}</span>
                      <CopyReferenceButton value={transaction.providerRef} label="Copy provider reference" />
                    </>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-sm text-[#6f6f6f]">Completed</dt>
                <dd className="text-right text-sm text-[#121212]">
                  {transaction.completedAt ? formatFullDateTime(transaction.completedAt) : 'Not completed'}
                </dd>
              </div>
            </dl>
          </div>
        </article>

        <div className="mt-4 space-y-4">
          <StatusBanners transaction={transaction} />

          <div className="rounded-2xl border border-[#e4e4e4]/60 bg-white p-4">
            {receiptAvailable ? (
              <div className="grid grid-cols-2 gap-3">
                <Button
                  onClick={downloadReceipt}
                  loading={downloading}
                  icon={<Download className="h-4 w-4" aria-hidden />}
                  className="h-11 rounded-xl bg-brand-700 text-sm font-medium hover:bg-brand-800"
                >
                  Receipt PDF
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => window.print()}
                  icon={<Printer className="h-4 w-4" aria-hidden />}
                  className="h-11 rounded-xl"
                >
                  Print
                </Button>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-ink-600">
                A receipt becomes available only when the transaction succeeds. Pending, failed and
                reversed transactions stay visible for traceability.
              </p>
            )}
          </div>

          <section className="rounded-2xl border border-[#e4e4e4]/60 bg-white p-4" aria-labelledby="mobile-timeline-heading">
            <h2 id="mobile-timeline-heading" className="text-sm font-semibold text-ink-950">
              Status timeline
            </h2>
            <Timeline steps={timeline} />
          </section>

          <section className="rounded-2xl border border-[#e4e4e4]/60 bg-white p-4" aria-labelledby="mobile-ledger-heading">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
              <ReceiptText className="h-4 w-4 text-brand-500" aria-hidden />
              <h2 id="mobile-ledger-heading">Ledger lines</h2>
            </div>
            <div className="mt-3">
              <LedgerPosting transaction={transaction} />
            </div>
          </section>

          {relatedLinks.length > 0 ? (
            <section className="rounded-2xl border border-[#e4e4e4]/60 bg-white p-4" aria-label="Related records">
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
            </section>
          ) : null}

          <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-ink-600">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden />
            This page reflects the authoritative transaction record. Amounts are stored in kobo and
            formatted without floating-point maths; reversals are new compensating entries.
          </p>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Desktop Web App design: Receipt modal frame 6170:44388              */}
      {/* ------------------------------------------------------------------ */}
      <div className="hidden lg:block">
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
          actions={<StatusPill status={transaction.status} />}
        />

        <div className="mb-4 space-y-4">
          <StatusBanners transaction={transaction} />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.45fr_0.85fr]">
          <Card className="overflow-hidden p-0">
            <div className="flex items-start justify-between gap-4 px-6 py-5">
              <div className="min-w-0">
                <h2 className="text-lg font-medium leading-7 text-[#101828]">Transaction Details</h2>
                <p className="mt-0.5 truncate text-xs text-ink-600">
                  {TRANSACTION_TYPE_LABELS[transaction.type]} · {transaction.description}
                </p>
              </div>
              <Link
                href="/transactions"
                aria-label="Close and return to transactions"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-[#667085] transition-colors hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <X className="h-5 w-5" aria-hidden />
              </Link>
            </div>

            <div className="border-t border-line bg-[#f6f8fc] px-6 py-6">
              <div className="rounded-2xl bg-white">
                <div className="border-b border-line px-6 py-6 text-center">
                  <div className="flex justify-center">
                    <span className="inline-flex h-[27px] items-center rounded-lg border border-line bg-[#f9f9f9] px-3 text-sm text-black">
                      {category}
                    </span>
                  </div>
                  <p className="mt-4 text-sm text-[#19213d]">Total Disbursed Amount</p>
                  <p className="mt-1 font-display text-[40px] font-bold leading-[52px] tabular-nums text-black">
                    {formatMinor(transaction.amount)}
                  </p>
                  <div className="mt-2 flex justify-center">
                    <StatusPill status={transaction.status} />
                  </div>
                </div>

                <div className="px-6 py-5">
                  <dl>
                    <InfoRow
                      label="Recipient / Destination"
                      value={<span className="text-[#121212]">{transaction.destination}</span>}
                    />
                    <InfoRow
                      label="Destination Type"
                      value={<span className="text-[#121212]">{destinationType}</span>}
                    />
                    <InfoRow
                      label="Timestamp"
                      value={<span className="text-[#121212]">{formatFullDateTime(transaction.createdAt)}</span>}
                    />
                    <InfoRow
                      label="Settlement Reference"
                      value={
                        <span className="inline-flex items-center gap-2">
                          <span className="font-mono text-xs">{transaction.reference}</span>
                          <CopyButton value={transaction.reference} label="Copy" />
                        </span>
                      }
                    />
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
                      value={
                        transaction.completedAt ? formatFullDateTime(transaction.completedAt) : 'Not completed'
                      }
                    />
                  </dl>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-6 py-5">
              {receiptAvailable ? (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => window.print()}
                    icon={<Printer className="h-4 w-4" aria-hidden />}
                    className="rounded-lg"
                  >
                    Print
                  </Button>
                  <Button
                    onClick={downloadReceipt}
                    loading={downloading}
                    icon={<Download className="h-4 w-4" aria-hidden />}
                    className="rounded-lg"
                  >
                    Receipt PDF
                  </Button>
                </>
              ) : (
                <p className="text-xs text-ink-600">
                  A receipt becomes available only when the transaction succeeds.
                </p>
              )}
            </div>

            <div className="border-t border-line px-6 py-5">
              <h2 className="text-sm font-semibold text-ink-950">Status timeline</h2>
              <Timeline steps={timeline} />
            </div>
          </Card>

          <div className="no-print space-y-4">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
                <ShieldCheck className="h-4 w-4 text-brand-500" aria-hidden /> Authoritative record
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-600">
                This page reflects the transaction and the ledger entry behind it. Receipts are
                generated from the same record. Pending, failed and reversed transactions stay visible
                for traceability.
              </p>
              {receiptAvailable ? (
                <p className="mt-3 text-xs leading-relaxed text-ink-600">
                  A PDF receipt is available for this successful transaction. Use Print or Receipt PDF
                  above.
                </p>
              ) : null}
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
                <ReceiptText className="h-4 w-4 text-brand-500" aria-hidden /> Ledger lines
              </div>
              <div className="mt-3">
                <LedgerPosting transaction={transaction} />
              </div>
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

            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
                <TransactionTypeIcon type={transaction.type} size="md" />
                <span>{category}</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-600">
                Amounts are stored in kobo and formatted without floating-point maths. Reversals are
                new compensating entries, never edits to history.
              </p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
