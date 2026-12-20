import { and, desc, eq, isNull } from 'drizzle-orm';
import type { MeResponse, SessionUser } from '@paysplit/shared';
import { normalisePhone, phoneSchema } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  beneficiaries,
  kycVerifications,
  notifications,
  profiles,
  salaryAccounts,
  salaryPayments,
  splitExecutions,
  splitRules,
  transactions,
  users,
  wallets,
} from '../db/schema.js';
import { audit } from './audit.js';
import { profileDto, salaryAccountDto } from './dto.js';
import { limitsForKyc } from '../domain/limits.js';
import { Errors } from './errors.js';
import type { KycService } from './kyc-service.js';

type UserRow = typeof users.$inferSelect;

export function sessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    role: row.role as SessionUser['role'],
    emailVerified: Boolean(row.emailVerifiedAt),
    createdAt: row.createdAt.toISOString(),
  };
}

export class ProfileService {
  constructor(private readonly deps: { kyc: KycService }) {}

  async me(userId: string): Promise<MeResponse> {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw Errors.notFound('User');
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    const [account] = await db
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, userId))
      .limit(1);
    const kyc = await this.deps.kyc.get(userId);
    const limits = limitsForKyc(kyc.status);
    return {
      user: sessionUser(user),
      profile: profileDto(profile),
      kyc: {
        id: kyc.id,
        provider: kyc.provider,
        country: kyc.country,
        idType: kyc.idType,
        status: kyc.status,
        maskedIdentifier: kyc.maskedIdentifier,
        failureReason: kyc.failureReason,
        submittedAt: kyc.submittedAt,
        completedAt: kyc.completedAt,
        nextStep: kyc.nextStep,
      },
      salaryAccount: account ? salaryAccountDto(account, true) : null,
      limits: {
        tier: limits.tier,
        canDisburse: limits.canDisburse,
        maxPerTransfer: limits.maxPerTransferMinor.toString(),
        maxPerCycle: limits.maxPerCycleMinor.toString(),
      },
      notificationPreferences: {
        notifyTransactions: profile?.notifyTransactions ?? true,
        notifySummaries: profile?.notifySummaries ?? true,
      },
    };
  }

  async updateProfile(
    userId: string,
    input: { country: string; phone: string; timezone?: string },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<MeResponse> {
    const country = input.country.toUpperCase();
    const parsed = phoneSchema(country).safeParse(input.phone);
    if (!parsed.success) throw Errors.validation('Enter a valid phone number');
    const phone = normalisePhone(country, input.phone);
    const timezone = input.timezone?.trim() || 'Africa/Lagos';
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    } catch {
      throw Errors.validation('Select a valid timezone');
    }
    await db.transaction(async (tx) => {
      await tx
        .insert(profiles)
        .values({ userId, country, phone, timezone, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: { country, phone, timezone, updatedAt: new Date() },
        });
      await audit(tx, {
        actorId: userId,
        actorRole: 'user',
        action: 'profile.updated',
        entity: 'profile',
        entityId: userId,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        meta: { country },
      });
    });
    return this.me(userId);
  }

  async updateExpectedSalaryDay(
    userId: string,
    expectedSalaryDay: number | null,
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<MeResponse> {
    await db.transaction(async (tx) => {
      await tx
        .insert(profiles)
        .values({ userId, expectedSalaryDay, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: { expectedSalaryDay, updatedAt: new Date() },
        });
      await audit(tx, {
        actorId: userId,
        actorRole: 'user',
        action: 'profile.expected_salary_day_updated',
        entity: 'profile',
        entityId: userId,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        meta: { expectedSalaryDay },
      });
    });
    return this.me(userId);
  }

  async updateNotificationPreferences(
    userId: string,
    input: { notifyTransactions: boolean; notifySummaries: boolean },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<MeResponse> {
    await db.transaction(async (tx) => {
      await tx
        .insert(profiles)
        .values({
          userId,
          notifyTransactions: input.notifyTransactions,
          notifySummaries: input.notifySummaries,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: {
            notifyTransactions: input.notifyTransactions,
            notifySummaries: input.notifySummaries,
            updatedAt: new Date(),
          },
        });
      await audit(tx, {
        actorId: userId,
        actorRole: 'user',
        action: 'profile.notification_preferences_updated',
        entity: 'profile',
        entityId: userId,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        meta: input,
      });
    });
    return this.me(userId);
  }

  /** Privacy data export. Excludes secrets, encrypted identifiers and raw provider payloads. */
  async exportData(userId: string): Promise<Record<string, unknown>> {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw Errors.notFound('User');
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    const [kyc] = await db
      .select()
      .from(kycVerifications)
      .where(eq(kycVerifications.userId, userId))
      .orderBy(desc(kycVerifications.createdAt))
      .limit(1);
    const [account] = await db
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, userId))
      .limit(1);
    const walletRows = await db.select().from(wallets).where(eq(wallets.userId, userId));
    const beneficiaryRows = await db
      .select()
      .from(beneficiaries)
      .where(and(eq(beneficiaries.userId, userId), isNull(beneficiaries.removedAt)));
    const ruleRows = await db.select().from(splitRules).where(eq(splitRules.userId, userId));
    const paymentRows = await db
      .select()
      .from(salaryPayments)
      .where(eq(salaryPayments.userId, userId));
    const executionRows = await db
      .select()
      .from(splitExecutions)
      .where(eq(splitExecutions.userId, userId));
    const transactionRows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId));
    const notificationRows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId));

    await audit(db, {
      actorId: userId,
      actorRole: user.role,
      action: 'privacy.data_exported',
      entity: 'user',
      entityId: userId,
    });

    return {
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        emailVerifiedAt: user.emailVerifiedAt,
        createdAt: user.createdAt,
      },
      profile: profileDto(profile),
      kyc: kyc
        ? {
            provider: kyc.provider,
            country: kyc.country,
            idType: kyc.idType,
            status: kyc.status,
            maskedIdentifier: kyc.maskedIdentifier,
            submittedAt: kyc.submittedAt,
            completedAt: kyc.completedAt,
            failureReason: kyc.failureReason,
          }
        : null,
      salaryAccount: account ? salaryAccountDto(account, true) : null,
      // BigInt columns must be serialised as decimal strings (Fastify's JSON
      // serialiser rejects raw BigInt, which previously made this endpoint 500
      // for any wallet with a target amount).
      wallets: walletRows.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        targetMinor: row.targetMinor === null ? null : row.targetMinor.toString(),
        description: row.description,
        archivedAt: row.archivedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })),
      beneficiaries: beneficiaryRows.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        bankName: row.bankName,
        accountNumberMasked: row.accountNumberMasked,
        accountName: row.accountName,
        narration: row.narration,
        createdAt: row.createdAt,
      })),
      rules: ruleRows.map((row) => ({ ...row, value: row.value.toString() })),
      salaryPayments: paymentRows.map((row) => ({
        ...row,
        amountMinor: row.amountMinor.toString(),
        feeMinor: row.feeMinor.toString(),
      })),
      executions: executionRows.map((row) => ({
        ...row,
        baseMinor: row.baseMinor.toString(),
        remainderMinor: row.remainderMinor.toString(),
        totalAllocatedMinor: row.totalAllocatedMinor.toString(),
        totalWalletMinor: row.totalWalletMinor.toString(),
        totalBeneficiaryMinor: row.totalBeneficiaryMinor.toString(),
      })),
      transactions: transactionRows.map((row) => ({
        ...row,
        amountMinor: row.amountMinor.toString(),
        feeMinor: row.feeMinor.toString(),
      })),
      notifications: notificationRows,
    };
  }
}
