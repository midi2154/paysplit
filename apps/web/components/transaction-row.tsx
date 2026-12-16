import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  RotateCcw,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Transaction, TransactionType } from '@paysplit/shared';
import { formatMinor } from '@paysplit/shared';
import { cn } from './ui';

/* ------------------------------------------------------------------ */
/* Shared visual language for transaction records                      */
/* ------------------------------------------------------------------ */

type TypeMeta = {
  icon: LucideIcon;
  chip: string;
  iconClass: string;
  category: string;
  sign: string;
  amountClass: string;
};

const typeMeta: Record<TransactionType, TypeMeta> = {
  salary_in: {
    icon: Banknote,
    chip: 'bg-[#0f95230d]',
    iconClass: 'text-[#0f9523]',
    category: 'Salary',
    sign: '',
    amountClass: 'text-[#0b7a1c]',
  },
  wallet_allocation: {
    icon: Wallet,
    chip: 'bg-[#33a7f50d]',
    iconClass: 'text-[#33a7f5]',
    category: 'Savings',
    sign: '−',
    amountClass: 'text-[#1f6493]',
  },
  beneficiary_transfer: {
    icon: ArrowUpRight,
    chip: 'bg-[#c659480d]',
    iconClass: 'text-[#c65948]',
    category: 'Transfer',
    sign: '−',
    amountClass: 'text-[#a93226]',
  },
  wallet_to_salary: {
    icon: ArrowDownLeft,
    chip: 'bg-[#33a7f50d]',
    iconClass: 'text-[#33a7f5]',
    category: 'Wallet',
    sign: '+',
    amountClass: 'text-[#0b7a1c]',
  },
  fee: {
    icon: ArrowLeftRight,
    chip: 'bg-[#f9f9f9]',
    iconClass: 'text-ink-600',
    category: 'Fee',
    sign: '−',
    amountClass: 'text-ink-700',
  },
  reversal: {
    icon: RotateCcw,
    chip: 'bg-[#fff4e5]',
    iconClass: 'text-[#a15c00]',
    category: 'Reversal',
    sign: '+',
    amountClass: 'text-[#0b7a1c]',
  },
};

function metaFor(type: TransactionType): TypeMeta {
  return typeMeta[type] ?? typeMeta.fee;
}

export function transactionCategory(type: TransactionType): string {
  return metaFor(type).category;
}

export function formatTransactionDate(iso: string): string {
  const value = new Date(iso);
  const date = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(value);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Africa/Lagos',
  }).format(value);
  return `${date} | ${time.replace(/\s/g, '')}`;
}

export function TransactionTypeIcon({
  type,
  size = 'sm',
}: {
  type: TransactionType;
  size?: 'sm' | 'md';
}) {
  const meta = metaFor(type);
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-[3px]',
        size === 'md' ? 'h-9 w-9 rounded-lg' : 'h-5 w-5',
        meta.chip,
      )}
      aria-hidden
    >
      <Icon className={cn(size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5', meta.iconClass)} />
    </span>
  );
}

export function TransactionAmount({
  transaction,
  className,
}: {
  transaction: Transaction;
  className?: string;
}) {
  const meta = metaFor(transaction.type);
  return (
    <span className={cn('whitespace-nowrap font-medium tabular-nums', meta.amountClass, className)}>
      {meta.sign}
      {formatMinor(transaction.amount)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Status pill — matches the Figma transaction table badges            */
/* ------------------------------------------------------------------ */

type PillTone = 'success' | 'pending' | 'danger' | 'warn' | 'neutral' | 'info';

const pillTones: Record<PillTone, string> = {
  success: 'bg-[#eef5f0] text-[#2f7a44]',
  pending: 'bg-[#fff4e5] text-[#a15c00]',
  danger: 'bg-[#fdecec] text-[#a93226]',
  warn: 'bg-[#fdf3e7] text-[#a15c00]',
  neutral: 'bg-[#f2f2f2] text-[#555653]',
  info: 'bg-[#eaf4fd] text-[#1f6493]',
};

const statusMeta: Record<string, { label: string; tone: PillTone }> = {
  success: { label: 'Successful', tone: 'success' },
  successful: { label: 'Successful', tone: 'success' },
  allocated: { label: 'Allocated', tone: 'success' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  approved: { label: 'Approved', tone: 'success' },
  active: { label: 'Active', tone: 'success' },
  pending: { label: 'Pending', tone: 'pending' },
  retrying: { label: 'Retrying', tone: 'pending' },
  in_progress: { label: 'In progress', tone: 'pending' },
  pending_review: { label: 'Pending review', tone: 'pending' },
  unknown: { label: 'Awaiting confirmation', tone: 'pending' },
  partially_completed: { label: 'Partially completed', tone: 'warn' },
  skipped_insufficient_funds: { label: 'Skipped — insufficient funds', tone: 'warn' },
  reversed: { label: 'Reversed', tone: 'warn' },
  action_required: { label: 'Action required', tone: 'warn' },
  reverification_required: { label: 'Re-verification required', tone: 'warn' },
  failed: { label: 'Failed', tone: 'danger' },
  rejected: { label: 'Rejected', tone: 'danger' },
  ignored: { label: 'Ignored', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'info' },
  not_started: { label: 'Not started', tone: 'neutral' },
  paused: { label: 'Paused', tone: 'neutral' },
  deleted: { label: 'Deleted', tone: 'neutral' },
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const entry = statusMeta[status] ?? {
    label: status.replaceAll('_', ' '),
    tone: 'neutral' as PillTone,
  };
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-full px-1.5 py-1 text-xs font-medium leading-[1.4]',
        pillTones[entry.tone],
        className,
      )}
    >
      {entry.label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Row used in dashboard / wallet / beneficiary activity lists         */
/* ------------------------------------------------------------------ */

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  return (
    <Link
      href={`/transactions/${transaction.id}`}
      className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-mist-50 focus-visible:bg-mist-50"
    >
      <TransactionTypeIcon type={transaction.type} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink-950">{transaction.destination}</p>
        <p className="mt-0.5 truncate text-xs text-ink-600">
          {transactionCategory(transaction.type)} · {formatTransactionDate(transaction.createdAt)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <TransactionAmount transaction={transaction} className="text-sm" />
        <div className="mt-1 flex justify-end">
          <StatusPill status={transaction.status} />
        </div>
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Table row used by the Transactions screen                           */
/* ------------------------------------------------------------------ */

export function TransactionTableRow({ transaction }: { transaction: Transaction }) {
  const href = `/transactions/${transaction.id}`;
  return (
    <tr className="group border-b border-line transition-colors last:border-0 hover:bg-mist-50">
      <td className="px-3.5 py-3">
        <Link
          href={href}
          className="block max-w-[190px] truncate text-sm text-ink-950 transition-colors group-hover:text-brand-700"
          title={transaction.reference}
        >
          {transaction.reference}
        </Link>
      </td>
      <td className="px-3.5 py-3">
        <Link href={href} className="flex min-w-0 items-center gap-3">
          <TransactionTypeIcon type={transaction.type} />
          <p className="min-w-0 truncate text-sm text-ink-950">{transaction.destination}</p>
        </Link>
      </td>
      <td className="hidden px-3.5 py-3 lg:table-cell">
        <span className="inline-flex whitespace-nowrap rounded-lg border border-line bg-[#f9f9f9] px-3 py-[5px] text-sm text-ink-950">
          {transactionCategory(transaction.type)}
        </span>
      </td>
      <td className="whitespace-nowrap px-3.5 py-3 text-sm text-ink-950">
        {formatTransactionDate(transaction.createdAt)}
      </td>
      <td className="px-3.5 py-3">
        <StatusPill status={transaction.status} />
      </td>
      <td className="whitespace-nowrap px-3.5 py-3 text-sm">
        <TransactionAmount transaction={transaction} />
      </td>
      <td className="pr-3 text-right">
        <Link
          href={href}
          aria-label={`View transaction ${transaction.reference}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-700 transition-colors hover:bg-mist-100 hover:text-ink-950"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </td>
    </tr>
  );
}
