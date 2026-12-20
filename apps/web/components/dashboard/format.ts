import {
  formatMinor,
  TRANSACTION_TYPE_LABELS,
  type DashboardSummary,
  type ExecutionStatus,
  type TransactionStatus,
} from '@paysplit/shared';

/* ------------------------------------------------------------------ */
/* Date & greeting helpers                                             */
/* ------------------------------------------------------------------ */

export function ordinal(day: number): string {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function heroDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const day = Number(read('day'));
  return `${read('weekday')}, ${read('month')} ${ordinal(day)}, ${read('year')}`;
}

export function greeting(date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Africa/Lagos',
    }).format(date),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Short "Sat, 25 Dec" style date (or with year when asked). */
export function shortDate(value: string | null, withYear = false): string {
  if (!value) return 'Not set';
  const parsed = new Date(withYear ? value : `${value}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: withYear ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: withYear ? 'Africa/Lagos' : 'UTC',
  }).format(parsed);
}

/** "Nov 25, 2026" style date for the stat card. */
export function mediumDate(value: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T12:00:00Z`));
}

export function activityDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

export function dayLabel(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

/* ------------------------------------------------------------------ */
/* Activity rows                                                       */
/* ------------------------------------------------------------------ */

export type ActivityFilter = 'all' | 'wallets' | 'beneficiaries' | 'splits';

export interface ActivityRow {
  key: string;
  href: string;
  title: string;
  category: string;
  date: string;
  status: TransactionStatus | ExecutionStatus;
  amount: string;
  amountMinor: bigint;
  positive: boolean;
  wallet: boolean;
  beneficiary: boolean;
  split: boolean;
}

export function buildActivityRows(data: DashboardSummary): ActivityRow[] {
  const transactions: ActivityRow[] = data.recentTransactions.map((transaction) => ({
    key: transaction.id,
    href: `/transactions/${transaction.id}`,
    title: transaction.destination || transaction.description,
    category: TRANSACTION_TYPE_LABELS[transaction.type],
    date: transaction.createdAt,
    status: transaction.status,
    amount: formatMinor(transaction.amount),
    amountMinor: BigInt(transaction.amount),
    positive: transaction.type === 'salary_in' || transaction.type === 'wallet_to_salary',
    wallet: transaction.type === 'wallet_allocation',
    beneficiary: transaction.type === 'beneficiary_transfer',
    split: false,
  }));
  const executions: ActivityRow[] = data.recentExecutions.map((execution) => ({
    key: `execution-${execution.id}`,
    href: `/splits/${execution.id}`,
    title: `Salary split · ${execution.trigger.replaceAll('_', ' ')}`,
    category: 'Split execution',
    date: execution.createdAt,
    status: execution.status,
    amount: formatMinor(execution.totalAllocated),
    amountMinor: BigInt(execution.totalAllocated),
    positive: false,
    wallet: false,
    beneficiary: false,
    split: true,
  }));
  return [...transactions, ...executions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
}

export function filterActivityRows(
  rows: ActivityRow[],
  filter: ActivityFilter,
  query: string,
): ActivityRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === 'wallets' && !row.wallet) return false;
    if (filter === 'beneficiaries' && !row.beneficiary) return false;
    if (filter === 'splits' && !row.split) return false;
    if (!needle) return true;
    return `${row.title} ${row.category} ${row.amount}`.toLowerCase().includes(needle);
  });
}

/* ------------------------------------------------------------------ */
/* Partition maths                                                     */
/* ------------------------------------------------------------------ */

export interface PartitionAmounts {
  salaryBalance: bigint;
  walletAllocated: bigint;
  beneficiaryAllocated: bigint;
  inFlight: bigint;
  total: bigint;
  remainingPercent: number | null;
  allocated: bigint;
}

/**
 * Splits the salary partition using only real API figures:
 * - remaining = salary balance from the ledger
 * - wallets = sum of every wallet's lifetime totalAllocated
 * - beneficiaries = totalAllocated across all executions minus wallet allocations
 */
export function partitionAmounts(data: DashboardSummary): PartitionAmounts {
  const salaryBalance = BigInt(data.salaryBalance);
  const allocated = BigInt(data.totalAllocated);
  const inFlight = BigInt(data.inFlight);
  const walletSum = data.wallets.reduce((sum, wallet) => sum + BigInt(wallet.totalAllocated), 0n);
  const walletAllocated = walletSum > allocated ? allocated : walletSum;
  const beneficiaryAllocated = allocated > walletAllocated ? allocated - walletAllocated : 0n;
  const total = salaryBalance + walletAllocated + beneficiaryAllocated + inFlight;
  const remainingPercent = total > 0n ? Number((salaryBalance * 100n) / total) : null;
  return {
    salaryBalance,
    walletAllocated,
    beneficiaryAllocated,
    inFlight,
    total,
    remainingPercent,
    allocated,
  };
}

export function compactMoney(value: bigint): string {
  const abs = value < 0n ? -value : value;
  const sign = value < 0n ? '-' : '';
  if (abs >= 1_000_000n) {
    const whole = abs / 1_000_000n;
    const tenth = (abs % 1_000_000n) / 100_000n;
    return `${sign}₦${whole}${tenth > 0n ? `.${tenth}` : ''}M`;
  }
  if (abs >= 1_000n) {
    const whole = abs / 1_000n;
    const tenth = (abs % 1_000n) / 100n;
    return `${sign}₦${whole}${tenth > 0n ? `.${tenth}` : ''}k`;
  }
  return `${sign}₦${abs}`;
}

export function initials(firstName?: string, lastName?: string): string {
  const first = (firstName ?? '').trim().slice(0, 1).toUpperCase();
  const last = (lastName ?? '').trim().slice(0, 1).toUpperCase();
  return `${first}${last}` || 'PS';
}
