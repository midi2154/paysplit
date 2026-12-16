import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import type { Transaction } from '@paysplit/shared';
import { TRANSACTION_TYPE_LABELS, formatMinor } from '@paysplit/shared';
import { StatusBadge } from './ui';

const icons: Record<string, any> = {
  salary_in: Banknote,
  wallet_allocation: Wallet,
  beneficiary_transfer: ArrowUpRight,
  wallet_to_salary: ArrowDownLeft,
  fee: ArrowLeftRight,
  reversal: RotateCcw,
};

const tones: Record<string, string> = {
  salary_in: 'bg-brand-50 text-brand-700',
  wallet_allocation: 'bg-sky-50 text-sky-700',
  beneficiary_transfer: 'bg-amber-50 text-amber-800',
  wallet_to_salary: 'bg-violet-50 text-violet-700',
  reversal: 'bg-red-50 text-red-700',
  fee: 'bg-mist-100 text-ink-600',
};

function timeLabel(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Lagos',
  }).format(new Date(iso));
}

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  const Icon = icons[transaction.type] ?? ArrowLeftRight;
  const sign =
    transaction.type === 'salary_in' || transaction.type === 'wallet_to_salary'
      ? '+'
      : transaction.type === 'beneficiary_transfer'
        ? '−'
        : '';
  return (
    <Link
      href={`/transactions/${transaction.id}`}
      className="flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-mist-50"
    >
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[transaction.type] ?? 'bg-mist-100'}`}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink-950">{transaction.description}</p>
        <p className="mt-0.5 truncate text-xs text-ink-600">
          {timeLabel(transaction.createdAt)} · {TRANSACTION_TYPE_LABELS[transaction.type]}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums text-ink-950">
          {sign}
          {formatMinor(transaction.amount)}
        </p>
        <div className="mt-1 flex justify-end">
          <StatusBadge status={transaction.status} />
        </div>
      </div>
    </Link>
  );
}
