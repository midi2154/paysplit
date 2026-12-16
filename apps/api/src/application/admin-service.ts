import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import type {
  AdminOverview,
  AdminPayInRun,
  AdminUserDetail,
  AdminUserRow,
  AuditLogRow,
  SalaryPayment,
} from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  auditLog,
  kycVerifications,
  profiles,
  salaryAccounts,
  salaryPayments,
  splitExecutions,
  transactions,
  users,
} from '../db/schema.js';
import { Errors } from './errors.js';
import { audit } from './audit.js';
import { profileDto, salaryAccountDto, salaryPaymentDto } from './dto.js';
import { WalletService } from './wallet-service.js';
import { BeneficiaryService } from './beneficiary-service.js';
import { RuleService, getActiveSalaryAccount, isKycApproved } from './rule-service.js';
import type { SalaryService } from './salary-service.js';
import type { SplitService } from './split-service.js';
import type { PaymentProvider } from '../ports/payment-provider.js';

function cursorCondition(column: any, idColumn: any, cursor?: string) {
  if (!cursor) return null;
  const [timestamp, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  if (!timestamp || !id) return null;
  return sql`(${column} < ${timestamp} or (${column} = ${timestamp} and ${idColumn} < ${id}))`;
}

export class AdminService {
  constructor(
    private readonly deps: {
      salary: SalaryService;
      splits: SplitService;
      payments: PaymentProvider;
    },
  ) {}

  async overview(): Promise<AdminOverview> {
    const [userCounts] = await db
      .select({
        total: sql<string>`count(*)`,
        verified: sql<string>`count(*) filter (where exists (
          select 1 from kyc_verifications k
          where k.user_id = users.id and k.status = 'approved'
            and k.created_at = (select max(k2.created_at) from kyc_verifications k2 where k2.user_id = users.id)
        ))`,
      })
      .from(users)
      .where(eq(users.role, 'user'));
    const total = Number(userCounts?.total ?? 0);
    const verified = Number(userCounts?.verified ?? 0);
    const [salaryTotal] = await db
      .select({ total: sql<string>`coalesce(sum(${salaryPayments.amountMinor}), 0)` })
      .from(salaryPayments)
      .where(and(eq(salaryPayments.status, 'confirmed'), eq(salaryPayments.source, 'provider')));
    const [executionCount] = await db
      .select({ count: sql<string>`count(*)` })
      .from(splitExecutions);
    const [pendingTransfers] = await db
      .select({ count: sql<string>`count(*)` })
      .from(transactions)
      .where(
        and(
          eq(transactions.type, 'beneficiary_transfer'),
          sql`${transactions.status} in ('pending','unknown','retrying')`,
        ),
      );
    const [findings] = await db.execute(sql`
      select count(*) as count from reconciliation_findings where resolved_at is null
    `).then((rows) => rows as unknown as Array<{ count: string }>);
    return {
      totalUsers: total,
      verifiedUsers: verified,
      unverifiedUsers: total - verified,
      totalSalaryPaid: BigInt(salaryTotal?.total ?? 0).toString(),
      totalExecutions: Number(executionCount?.count ?? 0),
      pendingTransfers: Number(pendingTransfers?.count ?? 0),
      unresolvedFindings: Number(findings?.count ?? 0),
    };
  }

  private async latestKyc(userId: string) {
    const [row] = await db
      .select({ status: kycVerifications.status })
      .from(kycVerifications)
      .where(eq(kycVerifications.userId, userId))
      .orderBy(desc(kycVerifications.createdAt))
      .limit(1);
    return row?.status ?? 'not_started';
  }

  async listUsers(input: {
    limit: number;
    cursor?: string;
    search?: string;
    verified?: boolean;
  }): Promise<{ items: AdminUserRow[]; nextCursor: string | null }> {
    const conditions = [eq(users.role, 'user')];
    if (input.search) {
      const term = `%${input.search.replace(/[%_]/g, '')}%`;
      conditions.push(
        or(
          ilike(users.email, term),
          ilike(users.firstName, term),
          ilike(users.lastName, term),
        )!,
      );
    }
    const cursor = cursorCondition(users.createdAt, users.id, input.cursor);
    if (cursor) conditions.push(cursor);
    const rows = await db
      .select()
      .from(users)
      .where(and(...conditions))
      .orderBy(desc(users.createdAt))
      .limit(input.limit + 1);
    const hasMore = rows.length > input.limit;
    const page = hasMore ? rows.slice(0, input.limit) : rows;
    const items: AdminUserRow[] = [];
    for (const row of page) {
      const kycStatus = await this.latestKyc(row.id);
      const [account] = await db
        .select({ status: salaryAccounts.status })
        .from(salaryAccounts)
        .where(eq(salaryAccounts.userId, row.id))
        .limit(1);
      const eligible = kycStatus === 'approved' && account?.status === 'active';
      if (input.verified !== undefined && (kycStatus === 'approved') !== input.verified) continue;
      items.push({
        id: row.id,
        email: row.email,
        name: `${row.firstName} ${row.lastName}`.trim(),
        kycStatus: kycStatus as AdminUserRow['kycStatus'],
        salaryAccountStatus: (account?.status as AdminUserRow['salaryAccountStatus']) ?? null,
        createdAt: row.createdAt.toISOString(),
        eligibleForPayIn: eligible,
      });
    }
    const last = page[page.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(`${last.createdAt.toISOString()}|${last.id}`).toString('base64url')
          : null,
    };
  }

  async userDetail(userId: string): Promise<AdminUserDetail> {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw Errors.notFound('User');
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    const kycStatus = await this.latestKyc(userId);
    const [account] = await db
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, userId))
      .limit(1);
    const wallets = await new WalletService().list(userId);
    const beneficiaries = await new BeneficiaryService(this.deps.payments).list(userId);
    const rules = await new RuleService().list(userId);
    const payments = await db
      .select()
      .from(salaryPayments)
      .where(eq(salaryPayments.userId, userId))
      .orderBy(desc(salaryPayments.createdAt))
      .limit(20);
    const executions = await this.deps.splits.list(userId, 20);
    return {
      id: user.id,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`.trim(),
      kycStatus: kycStatus as AdminUserRow['kycStatus'],
      salaryAccountStatus: (account?.status as AdminUserRow['salaryAccountStatus']) ?? null,
      createdAt: user.createdAt.toISOString(),
      eligibleForPayIn: kycStatus === 'approved' && account?.status === 'active',
      profile: profileDto(profile),
      salaryAccount: account ? salaryAccountDto(account, false) : null,
      wallets,
      beneficiaries,
      rules,
      salaryPayments: payments.map((row) => salaryPaymentDto(row)),
      executions: executions.items,
    };
  }

  async payInPreview(userId: string) {
    const detail = await this.userDetail(userId);
    if (!detail.eligibleForPayIn) {
      throw Errors.providerRejected(
        'Only verified users with an active salary account are eligible for a pay-in',
      );
    }
    return {
      user: {
        id: detail.id,
        name: detail.name,
        email: detail.email,
        kycStatus: detail.kycStatus,
        salaryAccount: detail.salaryAccount,
      },
      rules: detail.rules.filter((rule) => rule.status === 'active'),
      eligible: true,
    };
  }

  async payIn(input: {
    adminId: string;
    userId: string;
    amountMinor: bigint;
    note?: string;
    idempotencyKey: string;
    ip?: string | null;
    userAgent?: string | null;
  }) {
    if (!(await isKycApproved(input.userId))) {
      throw Errors.providerRejected('Only verified users are eligible for a pay-in');
    }
    const account = await getActiveSalaryAccount(input.userId);
    if (!account) {
      throw Errors.providerRejected('This user has no active salary account');
    }
    const credit = await this.deps.salary.adminCredit({
      userId: input.userId,
      adminId: input.adminId,
      amountMinor: input.amountMinor,
      note: input.note,
      idempotencyKey: input.idempotencyKey,
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    });
    const split = await this.deps.splits.execute({
      userId: input.userId,
      salaryPaymentId: credit.payment.id,
      trigger: 'admin',
      createdByUserId: input.adminId,
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    });
    return {
      payment: credit.payment,
      execution: split.execution,
      splitReason: split.reason ?? null,
    };
  }

  async listSalaryPayments(input: {
    limit: number;
    cursor?: string;
    status?: string;
    userId?: string;
    from?: string;
    to?: string;
  }): Promise<{ items: (SalaryPayment & { userEmail: string; userName: string })[]; nextCursor: string | null }> {
    const conditions: any[] = [];
    if (input.status) conditions.push(eq(salaryPayments.status, input.status));
    if (input.userId) conditions.push(eq(salaryPayments.userId, input.userId));
    if (input.from) conditions.push(sql`${salaryPayments.createdAt} >= ${`${input.from}T00:00:00Z`}`);
    if (input.to) conditions.push(sql`${salaryPayments.createdAt} <= ${`${input.to}T23:59:59Z`}`);
    const cursor = cursorCondition(salaryPayments.createdAt, salaryPayments.id, input.cursor);
    if (cursor) conditions.push(cursor);
    const rows = await db
      .select({ payment: salaryPayments, email: users.email, first: users.firstName, last: users.lastName })
      .from(salaryPayments)
      .innerJoin(users, eq(users.id, salaryPayments.userId))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(salaryPayments.createdAt))
      .limit(input.limit + 1);
    const hasMore = rows.length > input.limit;
    const page = hasMore ? rows.slice(0, input.limit) : rows;
    const items = page.map((row) => ({
      ...salaryPaymentDto(row.payment),
      userId: row.payment.userId,
      userEmail: row.email,
      userName: `${row.first} ${row.last}`.trim(),
    }));
    const last = page[page.length - 1]?.payment;
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(`${last.createdAt.toISOString()}|${last.id}`).toString('base64url')
          : null,
    };
  }

  async listPayInRuns(limit = 25): Promise<AdminPayInRun[]> {
    const rows = await db
      .select({ payment: salaryPayments, email: users.email, first: users.firstName, last: users.lastName })
      .from(salaryPayments)
      .innerJoin(users, eq(users.id, salaryPayments.userId))
      .where(eq(salaryPayments.source, 'admin_test'))
      .orderBy(desc(salaryPayments.createdAt))
      .limit(limit);
    const runs: AdminPayInRun[] = [];
    for (const row of rows) {
      const [execution] = await db
        .select({ id: splitExecutions.id, status: splitExecutions.status })
        .from(splitExecutions)
        .where(eq(splitExecutions.salaryPaymentId, row.payment.id))
        .limit(1);
      runs.push({
        salaryPaymentId: row.payment.id,
        userId: row.payment.userId,
        userName: `${row.first} ${row.last}`.trim(),
        amount: row.payment.amountMinor.toString(),
        status: row.payment.status as AdminPayInRun['status'],
        source: row.payment.source,
        providerRef: row.payment.providerRef,
        createdAt: row.payment.createdAt.toISOString(),
        executionId: execution?.id ?? null,
        executionStatus: (execution?.status as AdminPayInRun['executionStatus']) ?? null,
      });
    }
    return runs;
  }

  async listAudit(limit = 100): Promise<AuditLogRow[]> {
    const rows = await db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(limit);
    return rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorRole: row.actorRole,
      action: row.action,
      entity: row.entity,
      entityId: row.entityId,
      ip: row.ip,
      meta: row.meta ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async updateAdminProfile(input: {
    adminId: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  }) {
    const [user] = await db.select().from(users).where(eq(users.id, input.adminId)).limit(1);
    if (!user) throw Errors.notFound('User');
    await db.transaction(async (tx) => {
      const updates: any = { updatedAt: new Date() };
      if (input.firstName) updates.firstName = input.firstName;
      if (input.lastName) updates.lastName = input.lastName;
      await tx.update(users).set(updates).where(eq(users.id, input.adminId));
      if (input.phone) {
        await tx
          .insert(profiles)
          .values({ userId: input.adminId, phone: input.phone, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: profiles.userId,
            set: { phone: input.phone, updatedAt: new Date() },
          });
      }
      await audit(tx, {
        actorId: input.adminId,
        actorRole: 'admin',
        action: 'admin.profile_updated',
        entity: 'user',
        entityId: input.adminId,
        meta: { fields: Object.keys(input).filter((k) => k !== 'adminId') },
      });
    });
  }
}
