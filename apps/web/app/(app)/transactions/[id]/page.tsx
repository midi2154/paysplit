'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Clock3,
  Download,
  Info,
  ReceiptText,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  TRANSACTION_STATUS_LABELS,
  TRANSACTION_TYPE_LABELS,
  formatMinor,
} from '@paysplit/shared';
import { api, errorMessage, saveBlob } from '@/lib/api';
import { useTransaction } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  Card,
  CopyButton,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';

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
    <div className="mx-auto max-w-4xl">
      <Link href="/transactions" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Transactions
      </Link>
      <PageHeader
        eyebrow={TRANSACTION_TYPE_LABELS[transaction.type]}
        title={formatMinor(transaction.amount)}
        description={`${new Intl.DateTimeFormat('en-GB', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Africa/Lagos',
        }).format(new Date(transaction.createdAt))}`}
        actions={
          <>
            <StatusBadge status={transaction.status} />
            {receiptAvailable ? (
              <Button onClick={downloadReceipt} loading={downloading} icon={<Download className="h-4 w-4" />}>
                Receipt PDF
              </Button>
            ) : null}
          </>
        }
      />

      {transaction.status === 'unknown' || transaction.status === 'retrying' ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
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
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
          <div>
            <p className="font-semibold">Transfer failed</p>
            <p className="mt-0.5">{transaction.failureReason ?? 'The provider declined this transfer.'} Funds were returned to your salary account.</p>
          </div>
        </div>
      ) : null}
      {transaction.status === 'reversed' ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Reversed by the receiving bank</p>
            <p className="mt-0.5">A compensating ledger entry returned the amount. History was not rewritten.</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink-950 text-white">
                <ReceiptText className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold">{transaction.description}</p>
                <p className="text-xs text-ink-600">{TRANSACTION_TYPE_LABELS[transaction.type]}</p>
              </div>
            </div>
            <Badge tone="neutral">{transaction.currency}</Badge>
          </div>

          <dl className="mt-5">
            <InfoRow
              label="Reference"
              value={
                <span className="inline-flex items-center gap-2">
                  <span className="font-mono text-xs">{transaction.reference}</span>
                  <CopyButton value={transaction.reference} label="Copy" />
                </span>
              }
            />
            <InfoRow label="Status" value={TRANSACTION_STATUS_LABELS[transaction.status]} />
            <InfoRow label="Source" value={transaction.source} />
            <InfoRow label="Destination" value={transaction.destination} />
            <InfoRow label="Amount" value={<span className="tabular-nums">{formatMinor(transaction.amount)}</span>} />
            <InfoRow label="Fees" value={<span className="tabular-nums">{formatMinor(transaction.fee)}</span>} />
            <InfoRow label="Provider reference" value={<span className="font-mono text-xs">{transaction.providerRef ?? '—'}</span>} />
            <InfoRow label="Attempts" value={String(transaction.attempts)} />
            <InfoRow
              label="Completed"
              value={
                transaction.completedAt
                  ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(
                      new Date(transaction.completedAt),
                    )
                  : 'Not completed'
              }
            />
          </dl>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-ink-950/5 pt-5">
            {transaction.executionId ? (
              <Link href={`/splits/${transaction.executionId}`} className="link inline-flex items-center gap-1 text-sm">
                View split execution <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            {transaction.walletId ? (
              <Link href={`/wallets/${transaction.walletId}`} className="link inline-flex items-center gap-1 text-sm">
                Open wallet <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            {transaction.beneficiaryId ? (
              <Link href={`/beneficiaries/${transaction.beneficiaryId}`} className="link inline-flex items-center gap-1 text-sm">
                Open beneficiary <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </Card>

        <Card className="p-6 text-xs leading-relaxed text-ink-600">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <ShieldCheck className="h-4 w-4 text-brand-600" /> Authoritative record
          </div>
          <p className="mt-3">
            This page reflects the transaction and the ledger entry behind it. Receipts are generated from
            the same record. Pending, failed and reversed transactions stay visible for traceability.
          </p>
          {receiptAvailable ? (
            <p className="mt-3">A PDF receipt is available for this successful transaction.</p>
          ) : (
            <p className="mt-3">A receipt becomes available only when the transaction succeeds.</p>
          )}
          <p className="mt-3">
            Need the full period? Download a CSV or PDF statement from the{' '}
            <Link href="/transactions" className="link">transactions page</Link>.
          </p>
        </Card>
      </div>
    </div>
  );
}
