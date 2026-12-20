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
import { displayMoney } from '@/components/dashboard/format';
import { cn } from './ui';

/* ------------------------------------------------------------------ */
/* Shared visual language for transaction records                      */
/* ------------------------------------------------------------------ */

type TypeMeta = {
  icon: LucideIcon;
  chip: string;
  iconClass: string;
  mobileTile: string;
  mobileIcon: string;
  category: string;
  sign: string;
  amountClass: string;
};

const typeMeta: Record<TransactionType, TypeMeta> = {
  salary_in: {
    icon: Banknote,
    chip: 'bg-transparent',
    iconClass: 'text-[#0F9523]',
    mobileTile: 'bg-[#0F9523]',
    mobileIcon: 'text-white',
    category: 'Salary',
    sign: '+',
    amountClass: 'text-[#0F9523]',
  },
  wallet_allocation: {
    icon: Wallet,
    chip: 'bg-transparent',
    iconClass: 'text-[#33A7F5]',
    mobileTile: 'bg-[#0F9523]',
    mobileIcon: 'text-white',
    category: 'Savings',
    sign: '-',
    amountClass: 'text-[#1F6FA8]',
  },
  beneficiary_transfer: {
    icon: ArrowUpRight,
    chip: 'bg-transparent',
    iconClass: 'text-[#C65948]',
    mobileTile: 'bg-[#171918]',
    mobileIcon: 'text-white',
    category: 'Transfer',
    sign: '-',
    amountClass: 'text-[#C65948]',
  },
  wallet_to_salary: {
    icon: ArrowDownLeft,
    chip: 'bg-transparent',
    iconClass: 'text-[#33A7F5]',
    mobileTile: 'bg-[#F1ECE9]',
    mobileIcon: 'text-[#C65948]',
    category: 'Wallet',
    sign: '+',
    amountClass: 'text-[#0F9523]',
  },
  fee: {
    icon: ArrowLeftRight,
    chip: 'bg-transparent',
    iconClass: 'text-ink-600',
    mobileTile: 'bg-[#F2F2F2]',
    mobileIcon: 'text-ink-600',
    category: 'Fee',
    sign: '-',
    amountClass: 'text-ink-700',
  },
  reversal: {
    icon: RotateCcw,
    chip: 'bg-transparent',
    iconClass: 'text-[#C65948]',
    mobileTile: 'bg-[#F1ECE9]',
    mobileIcon: 'text-[#C65948]',
    category: 'Reversal',
    sign: '+',
    amountClass: 'text-[#0F9523]',
  },
};

function metaFor(type: TransactionType): TypeMeta {
  return typeMeta[type] ?? typeMeta.fee;
}

export function transactionCategory(type: TransactionType): string {
  return metaFor(type).category;
}

/** Human label for the destination side of a transaction (Details screens). */
export function transactionDestinationType(type: TransactionType): string {
  switch (type) {
    case 'wallet_allocation':
      return 'Wallet';
    case 'beneficiary_transfer':
      return 'Beneficiary';
    case 'fee':
      return 'Provider fee';
    default:
      return 'Salary account';
  }
}

const LAGOS = 'Africa/Lagos';

export function formatTransactionDate(iso: string): string {
  const value = new Date(iso);
  const date = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: LAGOS,
  }).format(value);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: LAGOS,
  }).format(value);
  return `${date} | ${time.replace(/\s/g, '')}`;
}

/** Compact date used in the mobile history rows: "Jan 21, 2025". */
export function formatMobileDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: LAGOS,
  }).format(new Date(iso));
}

/** Verbose timestamp used on the mobile Details card: "Oct 25, 2026 at 09:00 AM". */
export function formatFullDateTime(iso: string): string {
  const value = new Date(iso);
  const date = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: LAGOS,
  }).format(value);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: LAGOS,
  }).format(value);
  return `${date} at ${time}`;
}

/** Month key + label (Africa/Lagos) used to group mobile history by month. */
export function transactionMonth(iso: string): { key: string; label: string; year: string } {
  const value = new Date(iso);
  const key = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    timeZone: LAGOS,
  }).format(value);
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: LAGOS }).format(value);
  const year = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: LAGOS }).format(value);
  return { key, label, year };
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

/** 32px filled icon tile from the mobile History frames. */
export function TransactionMobileIcon({ type }: { type: TransactionType }) {
  const meta = metaFor(type);
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'grid h-8 w-8 shrink-0 place-items-center rounded-[3px]',
        meta.mobileTile,
      )}
      aria-hidden
    >
      <Icon className={cn('h-[18px] w-[18px]', meta.mobileIcon)} strokeWidth={1.6} />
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
    <span className={cn('whitespace-nowrap font-normal tabular-nums', meta.amountClass, className)}>
      {meta.sign}
      {displayMoney(transaction.amount)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Status pill — matches the Figma transaction table badges            */
/* ------------------------------------------------------------------ */

type PillTone = 'success' | 'pending' | 'danger' | 'warn' | 'neutral' | 'info';

const pillTones: Record<PillTone, string> = {
  success: 'bg-[#EEF5F0] text-[#2F7A44]',
  pending: 'bg-[#fff4e5] text-[#8f5300]',
  danger: 'bg-[#fdecec] text-[#a93226]',
  warn: 'bg-[#fdf3e7] text-[#8f5300]',
  neutral: 'bg-[#f2f2f2] text-[#555653]',
  info: 'bg-[#eaf4fd] text-[#1f6493]',
};

const statusMeta: Record<string, { label: string; shortLabel?: string; tone: PillTone }> = {
  success: { label: 'Successful', shortLabel: 'Success', tone: 'success' },
  successful: { label: 'Successful', shortLabel: 'Success', tone: 'success' },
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

export function StatusPill({
  status,
  className,
  short = false,
}: {
  status: string;
  className?: string;
  /** Use the compact mobile label ("Success") from the App Design frames. */
  short?: boolean;
}) {
  const entry = statusMeta[status] ?? {
    label: status.replaceAll('_', ' '),
    tone: 'neutral' as PillTone,
  };
  const label = short && entry.shortLabel ? entry.shortLabel : entry.label;
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium leading-[1.25]',
        pillTones[entry.tone],
        className,
      )}
    >
      {label}
      {label !== entry.label ? <span className="sr-only"> {entry.label}</span> : null}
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
/* Mobile History row (App Design 390px frames)                        */
/* ------------------------------------------------------------------ */

export function TransactionMobileRow({ transaction }: { transaction: Transaction }) {
  return (
    <Link
      href={`/transactions/${transaction.id}`}
      className="flex min-h-10 items-center justify-between gap-3 rounded-lg transition-colors active:bg-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      <span className="flex min-w-0 items-center gap-[3px]">
        <TransactionMobileIcon type={transaction.type} />
        <span className="min-w-0 pl-0.5">
          <span className="block truncate text-[15px] leading-[19px] text-[#161616]">
            {transaction.destination}
          </span>
          <span className="mt-0.5 block truncate text-xs leading-[15px] text-[#7d7d7d]">
            {formatMobileDate(transaction.createdAt)}
          </span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        <TransactionAmount transaction={transaction} className="text-[15px] leading-[19px]" />
        <StatusPill status={transaction.status} short />
      </span>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Table row used by the Transactions screen                           */
/* ------------------------------------------------------------------ */

export function TransactionTableRow({ transaction }: { transaction: Transaction }) {
  const href = `/transactions/${transaction.id}`;
  const showDescription =
    Boolean(transaction.description) &&
    transaction.description.trim().toLowerCase() !== transaction.destination.trim().toLowerCase();
  return (
    <tr className="group h-[50px] border-b border-line transition-colors last:border-0 hover:bg-mist-50">
      <td className="px-3.5 py-2.5">
        <Link
          href={href}
          className="block max-w-[190px] truncate text-sm text-ink-950 transition-colors group-hover:text-brand-700"
          title={transaction.reference}
        >
          {transaction.reference}
        </Link>
      </td>
      <td className="px-3.5 py-2">
        <Link href={href} className="flex min-w-0 items-center gap-3.5">
          <TransactionTypeIcon type={transaction.type} />
          <span className="min-w-0">
            <span className="block truncate text-sm leading-[17px] text-ink-950">
              {transaction.destination}
            </span>
            {showDescription ? (
              <span className="mt-0.5 block truncate text-[11px] leading-[14px] text-ink-600">
                {transaction.description}
              </span>
            ) : null}
          </span>
        </Link>
      </td>
      <td className="px-3.5 py-2.5">
        <span className="inline-flex h-[27px] items-center whitespace-nowrap rounded-lg border border-line bg-[#f9f9f9] px-3 text-sm leading-[17px] text-black">
          {transactionCategory(transaction.type)}
        </span>
      </td>
      <td className="whitespace-nowrap px-3.5 py-2.5 text-sm leading-[17px] text-ink-950">
        {formatTransactionDate(transaction.createdAt)}
      </td>
      <td className="px-3.5 py-2.5">
        <StatusPill status={transaction.status} short />
      </td>
      <td className="whitespace-nowrap px-3.5 py-2.5 text-sm leading-[17px]">
        <TransactionAmount transaction={transaction} />
      </td>
      <td className="pr-3.5">
        <Link
          href={href}
          aria-label={`View transaction ${transaction.reference}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#464646] transition-colors hover:bg-mist-100 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <ChevronRight className="h-[18px] w-[18px]" aria-hidden />
        </Link>
      </td>
    </tr>
  );
}
