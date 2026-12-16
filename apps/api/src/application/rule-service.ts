import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { SplitRule } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  beneficiaries,
  kycVerifications,
  salaryAccounts,
  splitExecutionItems,
  splitExecutions,
  splitRules,
  wallets,
} from '../db/schema.js';
import { audit } from './audit.js';
import { Errors } from './errors.js';

type RuleRow = typeof splitRules.$inferSelect;

export async function isKycApproved(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ status: kycVerifications.status })
    .from(kycVerifications)
    .where(eq(kycVerifications.userId, userId))
    .orderBy(desc(kycVerifications.createdAt))
    .limit(1);
  return row?.status === 'approved';
}

export async function getActiveSalaryAccount(userId: string) {
  const [row] = await db
    .select()
    .from(salaryAccounts)
    .where(and(eq(salaryAccounts.userId, userId), eq(salaryAccounts.status, 'active')))
    .limit(1);
  return row ?? null;
}

function validateValue(method: string, value: string): bigint {
  if (!/^\d{1,15}$/.test(value)) throw Errors.validation('Enter a valid allocation value');
  const parsed = BigInt(value);
  if (parsed <= 0n) throw Errors.validation('Allocation value must be positive');
  if (method === 'percentage' && parsed > 10_000n) {
    throw Errors.validation('Percentage must be between 0 and 100');
  }
  if (method === 'fixed' && parsed > 10_000_000_000n) {
    throw Errors.validation('Amount is above the payment limit');
  }
  return parsed;
}

export class RuleService {
  private async destinationInfo(rule: RuleRow): Promise<{
    name: string | null;
    category: string | null;
  }> {
    if (rule.destinationType === 'wallet' && rule.walletId) {
      const [row] = await db
        .select({ name: wallets.name, category: wallets.category })
        .from(wallets)
        .where(eq(wallets.id, rule.walletId))
        .limit(1);
      return { name: row?.name ?? null, category: row?.category ?? null };
    }
    if (rule.destinationType === 'beneficiary' && rule.beneficiaryId) {
      const [row] = await db
        .select({ name: beneficiaries.name, category: beneficiaries.category })
        .from(beneficiaries)
        .where(eq(beneficiaries.id, rule.beneficiaryId))
        .limit(1);
      return { name: row?.name ?? null, category: row?.category ?? null };
    }
    return { name: null, category: null };
  }

  private async toDto(rule: RuleRow): Promise<SplitRule> {
    const destination = await this.destinationInfo(rule);
    const [last] = await db
      .select({
        executionId: splitExecutions.id,
        status: splitExecutionItems.status,
        allocated: splitExecutionItems.allocatedMinor,
        executedAt: splitExecutions.createdAt,
      })
      .from(splitExecutionItems)
      .innerJoin(splitExecutions, eq(splitExecutions.id, splitExecutionItems.executionId))
      .where(eq(splitExecutionItems.ruleId, rule.id))
      .orderBy(desc(splitExecutions.createdAt))
      .limit(1);
    return {
      id: rule.id,
      name: rule.name,
      destinationType: rule.destinationType as SplitRule['destinationType'],
      destinationId: (rule.walletId ?? rule.beneficiaryId)!,
      destinationName: destination.name,
      destinationCategory: destination.category,
      method: rule.method as SplitRule['method'],
      value: rule.value.toString(),
      priority: rule.priority,
      status: rule.status as SplitRule['status'],
      createdAt: rule.createdAt.toISOString(),
      updatedAt: rule.updatedAt.toISOString(),
      lastExecution: last
        ? {
            executionId: last.executionId,
            status: last.status as any,
            allocated: last.allocated.toString(),
            executedAt: last.executedAt.toISOString(),
          }
        : null,
    };
  }

  async list(userId: string, status?: string): Promise<SplitRule[]> {
    const conditions = [eq(splitRules.userId, userId)];
    if (status) {
      conditions.push(eq(splitRules.status, status));
    } else {
      conditions.push(sql`${splitRules.status} <> 'deleted'`);
    }
    const rows = await db
      .select()
      .from(splitRules)
      .where(and(...conditions))
      .orderBy(asc(splitRules.priority), asc(splitRules.createdAt));
    return Promise.all(rows.map((row) => this.toDto(row)));
  }

  async get(userId: string, id: string): Promise<SplitRule> {
    const [row] = await db
      .select()
      .from(splitRules)
      .where(and(eq(splitRules.id, id), eq(splitRules.userId, userId)))
      .limit(1);
    if (!row || row.status === 'deleted') throw Errors.notFound('Rule');
    return this.toDto(row);
  }

  private async assertDestination(userId: string, type: string, id: string): Promise<void> {
    if (type === 'wallet') {
      const [row] = await db
        .select({ id: wallets.id, archivedAt: wallets.archivedAt })
        .from(wallets)
        .where(and(eq(wallets.id, id), eq(wallets.userId, userId)))
        .limit(1);
      if (!row || row.archivedAt) throw Errors.notFound('Wallet');
    } else {
      const [row] = await db
        .select({ id: beneficiaries.id, removedAt: beneficiaries.removedAt })
        .from(beneficiaries)
        .where(and(eq(beneficiaries.id, id), eq(beneficiaries.userId, userId)))
        .limit(1);
      if (!row || row.removedAt) throw Errors.notFound('Beneficiary');
    }
    const existing = await db
      .select({ id: splitRules.id })
      .from(splitRules)
      .where(
        and(
          eq(splitRules.userId, userId),
          type === 'wallet'
            ? eq(splitRules.walletId, id)
            : eq(splitRules.beneficiaryId, id),
          sql`${splitRules.status} <> 'deleted'`,
        ),
      )
      .limit(1);
    if (existing.length > 0) {
      throw Errors.conflict('This destination already has a split rule');
    }
  }

  async create(
    userId: string,
    input: {
      name: string;
      destinationType: 'wallet' | 'beneficiary';
      destinationId: string;
      method: 'fixed' | 'percentage';
      value: string;
      priority: number;
      activate?: boolean;
    },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<SplitRule> {
    const value = validateValue(input.method, input.value);
    await this.assertDestination(userId, input.destinationType, input.destinationId);
    if (input.activate && !(await isKycApproved(userId))) throw Errors.kycRequired();

    try {
      const [row] = await db
        .insert(splitRules)
        .values({
          userId,
          name: input.name.trim(),
          destinationType: input.destinationType,
          walletId: input.destinationType === 'wallet' ? input.destinationId : null,
          beneficiaryId: input.destinationType === 'beneficiary' ? input.destinationId : null,
          method: input.method,
          value,
          priority: input.priority,
          status: input.activate ? 'active' : 'draft',
        })
        .returning();
      await audit(db, {
        actorId: userId,
        actorRole: 'user',
        action: input.activate ? 'rule.created_active' : 'rule.created',
        entity: 'split_rule',
        entityId: row!.id,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        meta: {
          destinationType: input.destinationType,
          destinationId: input.destinationId,
          method: input.method,
          value: input.value,
          priority: input.priority,
        },
      });
      return this.toDto(row!);
    } catch (error: any) {
      if (error?.code === '23505') {
        throw Errors.conflict('This destination already has a split rule');
      }
      throw error;
    }
  }

  async update(
    userId: string,
    id: string,
    input: {
      name?: string;
      method?: 'fixed' | 'percentage';
      value?: string;
      priority?: number;
      status?: 'draft' | 'active' | 'paused';
    },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<SplitRule> {
    const [existing] = await db
      .select()
      .from(splitRules)
      .where(and(eq(splitRules.id, id), eq(splitRules.userId, userId)))
      .limit(1);
    if (!existing || existing.status === 'deleted') throw Errors.notFound('Rule');

    const updates: Partial<typeof splitRules.$inferInsert> = { updatedAt: new Date() };
    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.priority !== undefined) updates.priority = input.priority;
    const method = input.method ?? existing.method;
    if (input.value !== undefined || input.method !== undefined) {
      const value = validateValue(method, input.value ?? existing.value.toString());
      updates.value = value;
      updates.method = method;
    }
    if (input.status !== undefined) {
      if (input.status === 'active' && existing.status !== 'active') {
        if (!(await isKycApproved(userId))) throw Errors.kycRequired();
      }
      updates.status = input.status;
    }
    const [row] = await db.update(splitRules).set(updates).where(eq(splitRules.id, id)).returning();
    await audit(db, {
      actorId: userId,
      actorRole: 'user',
      action: 'rule.updated',
      entity: 'split_rule',
      entityId: id,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
      meta: { fields: Object.keys(input) },
    });
    return this.toDto(row!);
  }

  async setStatus(
    userId: string,
    id: string,
    status: 'active' | 'paused',
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<SplitRule> {
    const [existing] = await db
      .select()
      .from(splitRules)
      .where(and(eq(splitRules.id, id), eq(splitRules.userId, userId)))
      .limit(1);
    if (!existing || existing.status === 'deleted') throw Errors.notFound('Rule');
    if (status === 'active' && !(await isKycApproved(userId))) throw Errors.kycRequired();
    const [row] = await db
      .update(splitRules)
      .set({ status, updatedAt: new Date() })
      .where(eq(splitRules.id, id))
      .returning();
    await audit(db, {
      actorId: userId,
      actorRole: 'user',
      action: status === 'active' ? 'rule.activated' : 'rule.paused',
      entity: 'split_rule',
      entityId: id,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
    return this.toDto(row!);
  }

  async delete(
    userId: string,
    id: string,
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<void> {
    const [existing] = await db
      .select()
      .from(splitRules)
      .where(and(eq(splitRules.id, id), eq(splitRules.userId, userId)))
      .limit(1);
    if (!existing || existing.status === 'deleted') throw Errors.notFound('Rule');
    await db
      .update(splitRules)
      .set({ status: 'deleted', deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(splitRules.id, id));
    await audit(db, {
      actorId: userId,
      actorRole: 'user',
      action: 'rule.deleted',
      entity: 'split_rule',
      entityId: id,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  }
}
