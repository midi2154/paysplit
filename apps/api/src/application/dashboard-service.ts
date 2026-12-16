import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import type { DashboardSummary } from '@paysplit/shared';
import { PAY_CYCLE_TIMEZONE_DEFAULT } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  beneficiaries,
  notifications,
  profiles,
  salaryAccounts,
  salaryPayments,
  splitExecutions,
  splitRules,
  users,
  wallets as walletsTable,
} from '../db/schema.js';
import { Errors } from './errors.js';
import { LedgerService } from './ledger-service.js';
import { profileDto, salaryAccountDto } from './dto.js';
import { WalletService } from './wallet-service.js';
import { SplitService } from './split-service.js';
import { TransactionService } from './transaction-service.js';
import { KycService } from './kyc-service.js';

function inTimeZone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return {
    year: Number(parts.find((p) => p.type === 'year')?.value),
    month: Number(parts.find((p) => p.type === 'month')?.value),
    day: Number(parts.find((p) => p.type === 'day')?.value),
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function expectedDate(
  expectedDay: number | null,
  timezone: string,
  now = new Date(),
  skipCurrentMonth = false,
): string | null {
  if (!expectedDay) return null;
  const local = inTimeZone(now, timezone);
  let year = local.year;
  let month = local.month;
  const day = Math.min(expectedDay, daysInMonth(year, month));
  if (skipCurrentMonth || local.day > day) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  const clamped = Math.min(expectedDay, daysInMonth(year, month));
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export class DashboardService {
  constructor(
    private readonly deps: {
      ledger?: LedgerService;
      wallets?: WalletService;
      splits: SplitService;
      transactions?: TransactionService;
      kyc: KycService;
    },
  ) {}

  private get ledger(): LedgerService {
    return this.deps.ledger ?? new LedgerService();
  }

  async summary(userId: string): Promise<DashboardSummary> {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw Errors.notFound('User');
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    const kyc = await this.deps.kyc.get(userId);
    const [account] = await db
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, userId))
      .limit(1);
    const balances = await this.ledger.getUserBalances(db, userId);
    const wallets = await (this.deps.wallets ?? new WalletService()).list(userId);
    const walletBalance = [...balances.wallets.values()].reduce((sum, value) => sum + value, 0n);
    const splitService = this.deps.splits;
    const transactions = this.deps.transactions ?? new TransactionService();

    const timezone = profile?.timezone ?? PAY_CYCLE_TIMEZONE_DEFAULT;
    const local = inTimeZone(new Date(), timezone);
    const monthStart = new Date(Date.UTC(local.year, local.month - 1, 1));
    const monthEnd = new Date(Date.UTC(local.year, local.month, 1));

    const salaryRows = await db
      .select({ total: sql<string>`coalesce(sum(${salaryPayments.amountMinor}), 0)` })
      .from(salaryPayments)
      .where(
        and(
          eq(salaryPayments.userId, userId),
          eq(salaryPayments.status, 'confirmed'),
          gte(salaryPayments.confirmedAt, monthStart),
          lte(salaryPayments.confirmedAt, monthEnd),
        ),
      );
    const salaryReceivedPeriod = BigInt(salaryRows[0]?.total ?? 0);
    const cyclePaid = salaryReceivedPeriod > 0n;

    const allocatedRows = await db
      .select({ total: sql<string>`coalesce(sum(${splitExecutions.totalAllocatedMinor}), 0)` })
      .from(splitExecutions)
      .where(eq(splitExecutions.userId, userId));
    const totalAllocated = BigInt(allocatedRows[0]?.total ?? 0);

    const recentExecutions = (await splitService.list(userId, 3)).items;
    const recentTransactions = (await transactions.list(userId, { limit: 5 })).items;
    const unreadRows = await db
      .select({ count: sql<string>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    const [walletCount] = await db
      .select({ count: sql<string>`count(*)` })
      .from(walletsTable)
      .where(and(eq(walletsTable.userId, userId), isNull(walletsTable.archivedAt)));
    const [beneficiaryCount] = await db
      .select({ count: sql<string>`count(*)` })
      .from(beneficiaries)
      .where(and(eq(beneficiaries.userId, userId), isNull(beneficiaries.removedAt)));
    const [activeRuleCount] = await db
      .select({ count: sql<string>`count(*)` })
      .from(splitRules)
      .where(and(eq(splitRules.userId, userId), eq(splitRules.status, 'active')));

    const nextSalary = expectedDate(profile?.expectedSalaryDay ?? null, timezone, new Date(), cyclePaid);
    const nextSplit = nextSalary;
    const expectedDayThisMonth = profile?.expectedSalaryDay
      ? Math.min(profile.expectedSalaryDay, daysInMonth(local.year, local.month))
      : null;
    const salaryAwaited =
      expectedDayThisMonth !== null && !cyclePaid && local.day >= expectedDayThisMonth;

    let canRunNow = false;
    let runNowPaymentId: string | null = null;
    try {
      const preview = await splitService.preview(userId);
      canRunNow = preview.canRun;
      runNowPaymentId = preview.salaryPaymentId;
    } catch {
      canRunNow = false;
    }

    return {
      salaryAccount: account ? salaryAccountDto(account, true) : null,
      kyc,
      profile: profileDto(profile),
      salaryBalance: balances.salary.toString(),
      walletBalance: walletBalance.toString(),
      inFlight: balances.inFlight.toString(),
      salaryReceivedPeriod: salaryReceivedPeriod.toString(),
      periodLabel: `${new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: timezone }).format(new Date())}`,
      totalAllocated: totalAllocated.toString(),
      nextExpectedSalaryDate: nextSalary,
      nextExpectedSplitDate: nextSplit,
      salaryAwaited,
      recentExecutions,
      wallets,
      recentTransactions,
      unreadNotifications: Number(unreadRows[0]?.count ?? 0),
      canRunNow,
      runNowPaymentId,
      onboarding: {
        emailVerified: Boolean(user.emailVerifiedAt),
        profileComplete: Boolean(profile?.country && profile?.phone),
        kycApproved: kyc.status === 'approved',
        salaryAccountActive: account?.status === 'active',
        hasWallet: Number(walletCount?.count ?? 0) > 0,
        hasBeneficiary: Number(beneficiaryCount?.count ?? 0) > 0,
        hasActiveRule: Number(activeRuleCount?.count ?? 0) > 0,
      },
    };
  }
}
