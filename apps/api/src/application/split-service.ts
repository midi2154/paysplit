import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { SplitExecution } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  beneficiaries,
  profiles,
  salaryPayments,
  splitExecutionItems,
  splitExecutions,
  splitRules,
  transactions,
  wallets,
} from '../db/schema.js';
import { formatMinor } from '@paysplit/shared';
import { runAllocation, type EngineRule } from '../domain/allocation-engine.js';
import { deriveExecutionStatus } from '../domain/status.js';
import { evaluateSplitLimits, limitsForKyc, type LimitViolation } from '../domain/limits.js';
import {
  transferHoldPosting,
  walletAllocationPosting,
} from '../domain/ledger-postings.js';
import { PAY_CYCLE_TIMEZONE_DEFAULT } from '@paysplit/shared';
import { audit } from './audit.js';
import { Errors } from './errors.js';
import { enqueueJob } from './jobs.js';
import { LedgerService } from './ledger-service.js';
import { executionDto } from './dto.js';
import { getActiveSalaryAccount, isKycApproved } from './rule-service.js';
import type { NotificationService } from './notification-service.js';

export interface RuleWithDestination {
  rule: typeof splitRules.$inferSelect;
  destinationName: string;
  destinationCategory: string | null;
}

export interface PreviewAllocation {
  ruleId: string;
  ruleName: string;
  destinationType: 'wallet' | 'beneficiary';
  destinationId: string;
  destinationName: string;
  destinationCategory: string | null;
  method: 'fixed' | 'percentage';
  value: string;
  priority: number;
  requested: string;
  allocated: string;
  availableAtEvaluation: string;
  status: string;
}

export interface RunNowPreview {
  salaryPaymentId: string | null;
  baseAmount: string;
  availableAmount: string;
  allocations: PreviewAllocation[];
  totalAllocated: string;
  remainderAmount: string;
  status: string;
  canRun: boolean;
  blockedReason: string | null;
}

function cycleKey(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  return `${year}-${month}`;
}

function limitMessage(violation: LimitViolation): string {
  if (violation.code === 'transfer_limit_exceeded') {
    return `A beneficiary transfer of ${formatMinor(violation.requestedMinor)} exceeds your ${formatMinor(
      violation.limitMinor,
    )} per-transfer limit`;
  }
  return `This split would allocate ${formatMinor(
    violation.requestedMinor,
  )} in the pay cycle, above your ${formatMinor(violation.limitMinor)} per-cycle limit`;
}

function limitDetails(violation: LimitViolation) {
  return {
    reason: violation.code,
    requested: violation.requestedMinor.toString(),
    limit: violation.limitMinor.toString(),
  };
}

export class SplitService {
  constructor(
    private readonly deps: {
      ledger?: LedgerService;
      notifications: NotificationService;
    },
  ) {}

  private get ledger(): LedgerService {
    return this.deps.ledger ?? new LedgerService();
  }

  private async activeRulesWithDestinations(userId: string): Promise<RuleWithDestination[]> {
    const rows = await db
      .select({
        rule: splitRules,
        walletName: wallets.name,
        walletCategory: wallets.category,
        beneficiaryName: beneficiaries.name,
        beneficiaryCategory: beneficiaries.category,
      })
      .from(splitRules)
      .leftJoin(wallets, eq(wallets.id, splitRules.walletId))
      .leftJoin(beneficiaries, eq(beneficiaries.id, splitRules.beneficiaryId))
      .where(and(eq(splitRules.userId, userId), eq(splitRules.status, 'active')))
      .orderBy(asc(splitRules.priority), asc(splitRules.createdAt));
    return rows.map((row) => ({
      rule: row.rule,
      destinationName:
        (row.rule.destinationType === 'wallet' ? row.walletName : row.beneficiaryName) ??
        'Deleted destination',
      destinationCategory:
        (row.rule.destinationType === 'wallet'
          ? row.walletCategory
          : row.beneficiaryCategory) ?? null,
    }));
  }

  private async allocatedForPayment(executor: any, salaryPaymentId: string): Promise<bigint> {
    const rows = await executor.execute(sql`
      select coalesce(sum(i.allocated_minor), 0) as allocated
      from split_execution_items i
      join split_executions e on e.id = i.execution_id
      where e.salary_payment_id = ${salaryPaymentId}
    `);
    const row = (rows as unknown as Array<{ allocated: unknown }>)[0];
    const value = row?.allocated;
    if (typeof value === 'bigint') return value;
    if (typeof value === 'string' && /^\d+$/.test(value)) return BigInt(value);
    if (typeof value === 'number') return BigInt(value);
    return 0n;
  }

  private async candidatePayment(userId: string, salaryPaymentId?: string) {
    if (salaryPaymentId) {
      const [row] = await db
        .select()
        .from(salaryPayments)
        .where(
          and(
            eq(salaryPayments.id, salaryPaymentId),
            eq(salaryPayments.userId, userId),
            eq(salaryPayments.status, 'confirmed'),
          ),
        )
        .limit(1);
      if (!row) throw Errors.notFound('Salary payment');
      return row;
    }
    const rows = await db
      .select()
      .from(salaryPayments)
      .where(and(eq(salaryPayments.userId, userId), eq(salaryPayments.status, 'confirmed')))
      .orderBy(asc(salaryPayments.confirmedAt))
      .limit(50);
    for (const row of rows) {
      const allocated = await this.allocatedForPayment(db, row.id);
      if (row.amountMinor - allocated > 0n) return row;
    }
    // No payment has an unallocated remainder, but funds moved back from a
    // wallet into the salary account are still splittable; attribute them to
    // the latest confirmed payment so percentage rules keep a salary base.
    if (rows.length > 0) {
      const balances = await this.ledger.getUserBalances(db, userId);
      if (balances.salary > 0n) return rows[rows.length - 1]!;
    }
    return null;
  }

  /**
   * Eligible salary funds for a payment: the authoritative ledger salary balance
   * (which includes wallet funds moved back into the salary account and excludes
   * in-flight transfer holds) minus the unallocated remainders of other confirmed
   * payments, so one split never consumes another salary credit's funds.
   */
  private async availableForPayment(
    executor: any,
    userId: string,
    payment: { id: string; amountMinor: bigint },
  ): Promise<bigint> {
    const balances = await this.ledger.getUserBalances(executor, userId);
    const rows = (await executor
      .select({ id: salaryPayments.id, amountMinor: salaryPayments.amountMinor })
      .from(salaryPayments)
      .where(and(eq(salaryPayments.userId, userId), eq(salaryPayments.status, 'confirmed')))) as Array<{
      id: string;
      amountMinor: bigint;
    }>;
    let otherUnallocated = 0n;
    for (const row of rows) {
      if (row.id === payment.id) continue;
      const allocated = await this.allocatedForPayment(executor, row.id);
      const left = row.amountMinor - allocated;
      if (left > 0n) otherUnallocated += left;
    }
    const available = balances.salary - otherUnallocated;
    return available > 0n ? available : 0n;
  }

  async preview(userId: string, salaryPaymentId?: string): Promise<RunNowPreview> {
    const payment = await this.candidatePayment(userId, salaryPaymentId);
    if (!payment) {
      return {
        salaryPaymentId: null,
        baseAmount: '0',
        availableAmount: '0',
        allocations: [],
        totalAllocated: '0',
        remainderAmount: '0',
        status: 'failed',
        canRun: false,
        blockedReason: 'There are no unallocated salary funds to split',
      };
    }
    const available = await this.availableForPayment(db, userId, payment);
    const rules = await this.activeRulesWithDestinations(userId);
    const engineRules: EngineRule[] = rules.map(({ rule }) => ({
      id: rule.id,
      name: rule.name,
      method: rule.method as EngineRule['method'],
      value: rule.value,
      priority: rule.priority,
      createdAt: rule.createdAt,
    }));
    const result = runAllocation({
      salaryMinor: payment.amountMinor,
      availableMinor: available,
      rules: engineRules,
    });
    const byId = new Map(rules.map((r) => [r.rule.id, r]));
    const kycApproved = await isKycApproved(userId);
    const account = await getActiveSalaryAccount(userId);
    const [profile] = await db
      .select({ timezone: profiles.timezone })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    const payCycleKey = cycleKey(
      payment.confirmedAt ?? payment.createdAt,
      profile?.timezone ?? PAY_CYCLE_TIMEZONE_DEFAULT,
    );
    const [cycleRow] = await db
      .select({ total: sql<string>`coalesce(sum(${splitExecutions.totalAllocatedMinor}), 0)` })
      .from(splitExecutions)
      .where(
        and(
          eq(splitExecutions.userId, userId),
          eq(splitExecutions.payCycleKey, payCycleKey),
        ),
      );
    const violation = evaluateSplitLimits({
      limits: limitsForKyc(kycApproved ? 'approved' : 'not_started'),
      transferAmountsMinor: result.allocations
        .filter(
          (allocation) =>
            byId.get(allocation.ruleId)?.rule.destinationType === 'beneficiary' &&
            allocation.status !== 'skipped_insufficient_funds',
        )
        .map((allocation) => allocation.allocated),
      executionTotalMinor: result.totalAllocated,
      cycleAllocatedMinor: BigInt(cycleRow?.total ?? '0'),
    });
    const limitReason = violation ? limitMessage(violation) : null;
    const blockedReason = !kycApproved
      ? 'Complete identity verification before running a split'
      : !account
        ? 'Your salary account is not active yet'
        : rules.length === 0
          ? 'Create and activate at least one split rule'
          : limitReason;
    return {
      salaryPaymentId: payment.id,
      baseAmount: payment.amountMinor.toString(),
      availableAmount: available.toString(),
      allocations: result.allocations.map((allocation) => {
        const info = byId.get(allocation.ruleId)!;
        return {
          ruleId: allocation.ruleId,
          ruleName: allocation.ruleName,
          destinationType: info.rule.destinationType as 'wallet' | 'beneficiary',
          destinationId: (info.rule.walletId ?? info.rule.beneficiaryId)!,
          destinationName: info.destinationName,
          destinationCategory: info.destinationCategory,
          method: allocation.method,
          value: allocation.value,
          priority: allocation.priority,
          requested: allocation.requested.toString(),
          allocated: allocation.allocated.toString(),
          availableAtEvaluation: allocation.availableAtEvaluation.toString(),
          status: allocation.status,
        };
      }),
      totalAllocated: result.totalAllocated.toString(),
      remainderAmount: result.remainderMinor.toString(),
      status: result.overallStatus,
      canRun: blockedReason === null && result.allocations.length > 0,
      blockedReason,
    };
  }

  /**
   * Execute rules against a payment's unallocated funds.
   * Serialised per user with an advisory lock; the payment row is locked and the
   * allocated-so-far is recomputed inside the transaction, so concurrent auto/manual
   * runs cannot allocate the same funds twice.
   */
  async execute(input: {
    userId: string;
    salaryPaymentId?: string;
    trigger: 'auto' | 'manual' | 'scheduled' | 'admin';
    idempotencyKey?: string;
    createdByUserId?: string | null;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<{ execution: SplitExecution | null; reason?: string }> {
    const paymentCandidate = input.salaryPaymentId
      ? null
      : await this.candidatePayment(input.userId, undefined);
    const salaryPaymentId = input.salaryPaymentId ?? paymentCandidate?.id;
    if (!salaryPaymentId) {
      if (input.trigger === 'manual') throw Errors.nothingToSplit();
      return { execution: null, reason: 'nothing_to_split' };
    }

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`split:${input.userId}`}))`);
      const [payment] = await tx
        .select()
        .from(salaryPayments)
        .where(
          and(
            eq(salaryPayments.id, salaryPaymentId),
            eq(salaryPayments.userId, input.userId),
            eq(salaryPayments.status, 'confirmed'),
          ),
        )
        .limit(1)
        .for('update');
      if (!payment) throw Errors.notFound('Salary payment');

      const available = await this.availableForPayment(tx, input.userId, payment);
      if (available <= 0n) {
        if (input.trigger === 'manual') throw Errors.nothingToSplit();
        return { executionId: null as string | null, reason: 'already_allocated' };
      }

      const kycApproved = await isKycApproved(input.userId);
      if (!kycApproved) {
        if (input.trigger === 'manual') throw Errors.kycRequired();
        await this.deps.notifications.notify(tx, {
          userId: input.userId,
          type: 'verification',
          title: 'Salary received — verification needed',
          body: 'Your salary is safe in your collection account. Complete identity verification to split it.',
          link: '/onboarding/kyc',
          dedupeKey: `salary-kyc-block:${payment.id}`,
        });
        return { executionId: null, reason: 'kyc_required' };
      }

      const [profile] = await tx
        .select({ timezone: profiles.timezone })
        .from(profiles)
        .where(eq(profiles.userId, input.userId))
        .limit(1);
      const payCycleKey = cycleKey(
        payment.confirmedAt ?? payment.createdAt,
        profile?.timezone ?? PAY_CYCLE_TIMEZONE_DEFAULT,
      );

      if (input.trigger === 'auto' || input.trigger === 'scheduled') {
        const [cycleExisting] = await tx
          .select({ id: splitExecutions.id })
          .from(splitExecutions)
          .where(
            and(
              eq(splitExecutions.userId, input.userId),
              eq(splitExecutions.payCycleKey, payCycleKey),
              sql`${splitExecutions.trigger} in ('auto','scheduled')`,
            ),
          )
          .limit(1);
        if (cycleExisting) return { executionId: cycleExisting.id, reason: 'cycle_already_split' };
      }
      if (input.idempotencyKey) {
        const [byKey] = await tx
          .select({ id: splitExecutions.id })
          .from(splitExecutions)
          .where(eq(splitExecutions.idempotencyKey, input.idempotencyKey))
          .limit(1);
        if (byKey) return { executionId: byKey.id, reason: 'idempotent_replay' };
      }

      const rules = await this.activeRulesWithDestinations(input.userId);
      if (rules.length === 0) {
        return { executionId: null, reason: 'no_active_rules' };
      }
      const engineRules: EngineRule[] = rules.map(({ rule }) => ({
        id: rule.id,
        name: rule.name,
        method: rule.method as EngineRule['method'],
        value: rule.value,
        priority: rule.priority,
        createdAt: rule.createdAt,
      }));
      const engine = runAllocation({
        salaryMinor: payment.amountMinor,
        availableMinor: available,
        rules: engineRules,
      });
      if (engine.allocations.length === 0) {
        return { executionId: null, reason: 'nothing_to_split' };
      }

      const byId = new Map(rules.map((r) => [r.rule.id, r]));
      const [cycleRow] = await tx
        .select({ total: sql<string>`coalesce(sum(${splitExecutions.totalAllocatedMinor}), 0)` })
        .from(splitExecutions)
        .where(
          and(
            eq(splitExecutions.userId, input.userId),
            eq(splitExecutions.payCycleKey, payCycleKey),
          ),
        );
      const violation = evaluateSplitLimits({
        limits: limitsForKyc(kycApproved ? 'approved' : 'not_started'),
        transferAmountsMinor: engine.allocations
          .filter(
            (allocation) =>
              byId.get(allocation.ruleId)?.rule.destinationType === 'beneficiary' &&
              allocation.status !== 'skipped_insufficient_funds',
          )
          .map((allocation) => allocation.allocated),
        executionTotalMinor: engine.totalAllocated,
        cycleAllocatedMinor: BigInt(cycleRow?.total ?? '0'),
      });
      if (violation) {
        const message = limitMessage(violation);
        if (input.trigger === 'manual') {
          throw Errors.limitExceeded(message, limitDetails(violation));
        }
        await this.deps.notifications.notify(tx, {
          userId: input.userId,
          type: 'limit_exceeded',
          title: 'Salary received — split held by limits',
          body: `${message}. Your salary remains in the collection account; adjust your rules or limits and run the split again.`,
          link: '/settings',
          dedupeKey: `split-limit:${payment.id}`,
          email: {
            template: 'limit_exceeded',
            data: { amount: payment.amountMinor, reason: message },
            category: 'transactions',
          },
        });
        return { executionId: null, reason: 'limit_exceeded' };
      }

      let executionId: string;
      try {
        const [execution] = await tx
          .insert(splitExecutions)
          .values({
            userId: input.userId,
            salaryPaymentId: payment.id,
            trigger: input.trigger,
            payCycleKey,
            baseMinor: payment.amountMinor,
            status: 'pending',
            remainderMinor: 0n,
            idempotencyKey: input.idempotencyKey ?? null,
            createdByUserId: input.createdByUserId ?? null,
          })
          .returning({ id: splitExecutions.id });
        executionId = execution!.id;
      } catch (error: any) {
        if (error?.code === '23505') {
          const [existing] = await tx
            .select({ id: splitExecutions.id })
            .from(splitExecutions)
            .where(eq(splitExecutions.salaryPaymentId, payment.id))
            .limit(1);
          if (existing) return { executionId: existing.id, reason: 'duplicate' };
        }
        throw error;
      }

      let totalAllocated = 0n;
      let totalWallet = 0n;
      let totalBeneficiary = 0n;
      const createdItemIds: string[] = [];

      for (const [index, allocation] of engine.allocations.entries()) {
        const info = byId.get(allocation.ruleId)!;
        const rule = info.rule;
        const itemId = randomUUID();
        const snapshot = {
          ruleId: rule.id,
          ruleName: rule.name,
          method: rule.method,
          value: rule.value.toString(),
          priority: rule.priority,
          destinationType: rule.destinationType,
          destinationId: rule.walletId ?? rule.beneficiaryId,
          destinationName: info.destinationName,
          destinationCategory: info.destinationCategory,
          createdAt: rule.createdAt.toISOString(),
        };

        if (allocation.status === 'skipped_insufficient_funds') {
          await tx.insert(splitExecutionItems).values({
            id: itemId,
            executionId,
            ruleId: rule.id,
            ruleSnapshot: {
              ...snapshot,
              reason: `Insufficient funds: requested ${formatMinor(allocation.requested)}, available ${formatMinor(allocation.availableAtEvaluation)}`,
            },
            destinationType: rule.destinationType,
            destinationId: (rule.walletId ?? rule.beneficiaryId)!,
            destinationName: info.destinationName,
            destinationCategory: info.destinationCategory,
            method: rule.method,
            value: rule.value,
            priority: rule.priority,
            requestedMinor: allocation.requested,
            allocatedMinor: 0n,
            availableAtEvaluationMinor: allocation.availableAtEvaluation,
            status: 'skipped_insufficient_funds',
            reason: `Insufficient funds: requested ${formatMinor(allocation.requested)}, available ${formatMinor(allocation.availableAtEvaluation)}`,
          });
          continue;
        }

        totalAllocated += allocation.allocated;
        const shortExec = executionId.replace(/-/g, '').slice(0, 12);

        if (rule.destinationType === 'wallet' && rule.walletId) {
          const reference = `wal_${shortExec}_${index + 1}`;
          const [txn] = await tx
            .insert(transactions)
            .values({
              reference,
              userId: input.userId,
              type: 'wallet_allocation',
              status: 'success',
              amountMinor: allocation.allocated,
              currency: 'NGN',
              description: `Allocation to ${info.destinationName}`,
              source: 'PaySplit salary account',
              destination: info.destinationName,
              walletId: rule.walletId,
              executionId,
              ruleId: rule.id,
              salaryPaymentId: payment.id,
              completedAt: new Date(),
            })
            .returning({ id: transactions.id });
          await this.ledger.post(
            tx,
            walletAllocationPosting({
              userId: input.userId,
              walletId: rule.walletId,
              amountMinor: allocation.allocated,
              dedupeKey: `wallet-allocation:${itemId}`,
            }),
            { transactionId: txn!.id },
          );
          await tx.insert(splitExecutionItems).values({
            id: itemId,
            executionId,
            ruleId: rule.id,
            ruleSnapshot: snapshot,
            destinationType: 'wallet',
            destinationId: rule.walletId,
            destinationName: info.destinationName,
            destinationCategory: info.destinationCategory,
            method: rule.method,
            value: rule.value,
            priority: rule.priority,
            requestedMinor: allocation.requested,
            allocatedMinor: allocation.allocated,
            availableAtEvaluationMinor: allocation.availableAtEvaluation,
            status: 'allocated',
            transactionId: txn!.id,
          });
          totalWallet += allocation.allocated;
        } else if (rule.destinationType === 'beneficiary' && rule.beneficiaryId) {
          const reference = `psx_${executionId.replace(/-/g, '')}_${rule.id.replace(/-/g, '')}`.slice(
            0,
            100,
          );
          const [txn] = await tx
            .insert(transactions)
            .values({
              reference,
              userId: input.userId,
              type: 'beneficiary_transfer',
              status: 'pending',
              amountMinor: allocation.allocated,
              currency: 'NGN',
              description: `Transfer to ${info.destinationName}`,
              source: 'PaySplit salary account',
              destination: info.destinationName,
              beneficiaryId: rule.beneficiaryId,
              executionId,
              ruleId: rule.id,
              salaryPaymentId: payment.id,
              idempotencyKey: reference,
              nextAttemptAt: new Date(),
            })
            .returning({ id: transactions.id });
          await this.ledger.post(
            tx,
            transferHoldPosting({
              userId: input.userId,
              amountMinor: allocation.allocated,
              dedupeKey: `transfer-hold:${txn!.id}`,
            }),
            { transactionId: txn!.id },
          );
          await tx.insert(splitExecutionItems).values({
            id: itemId,
            executionId,
            ruleId: rule.id,
            ruleSnapshot: { ...snapshot, transactionStatus: 'pending' },
            destinationType: 'beneficiary',
            destinationId: rule.beneficiaryId,
            destinationName: info.destinationName,
            destinationCategory: info.destinationCategory,
            method: rule.method,
            value: rule.value,
            priority: rule.priority,
            requestedMinor: allocation.requested,
            allocatedMinor: allocation.allocated,
            availableAtEvaluationMinor: allocation.availableAtEvaluation,
            status: 'pending',
            transactionId: txn!.id,
          });
          await enqueueJob(tx, {
            kind: 'transfer',
            payload: { transactionId: txn!.id },
            dedupeKey: `transfer:${txn!.id}`,
            runAt: new Date(),
          });
          totalBeneficiary += allocation.allocated;
        }
        createdItemIds.push(itemId);
      }

      const items = await tx
        .select({ status: splitExecutionItems.status })
        .from(splitExecutionItems)
        .where(eq(splitExecutionItems.executionId, executionId));
      const derived = deriveExecutionStatus(items.map((i) => i.status as any));
      await tx
        .update(splitExecutions)
        .set({
          status: derived.status,
          totalAllocatedMinor: totalAllocated,
          totalWalletMinor: totalWallet,
          totalBeneficiaryMinor: totalBeneficiary,
          remainderMinor: engine.remainderMinor,
          completedAt: derived.status === 'pending' ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(splitExecutions.id, executionId));

      await audit(tx, {
        actorId: input.createdByUserId ?? input.userId,
        actorRole: input.trigger === 'admin' ? 'admin' : 'user',
        action: 'split.executed',
        entity: 'split_execution',
        entityId: executionId,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
        meta: {
          trigger: input.trigger,
          salaryPaymentId: payment.id,
          totalAllocated: totalAllocated.toString(),
          status: derived.status,
        },
      });

      if (derived.status !== 'pending') {
        await this.notifyOutcome(tx, executionId);
      }
      return { executionId, reason: undefined };
    });

    if (!result.executionId) return { execution: null, reason: result.reason };
    const execution = await this.get(input.userId, result.executionId);
    return { execution, reason: result.reason };
  }

  async notifyOutcome(
    tx: any,
    executionId: string,
  ): Promise<void> {
    const [execution] = await tx
      .select()
      .from(splitExecutions)
      .where(eq(splitExecutions.id, executionId))
      .limit(1);
    if (!execution) return;
    const partial = execution.status !== 'successful';
    await this.deps.notifications.notify(tx, {
      userId: execution.userId,
      type: partial ? 'split_partial' : 'split_executed',
      title: partial ? 'Salary split partially completed' : 'Salary split complete',
      body: `${formatMinor(execution.totalAllocatedMinor)} allocated. ${formatMinor(
        execution.remainderMinor,
      )} remains in your salary account.`,
      link: `/splits/${execution.id}`,
      dedupeKey: `split-outcome:${execution.id}`,
      email: {
        template: 'split_executed',
        category: 'transactions',
        data: {
          status: execution.status,
          salary: execution.baseMinor,
          allocated: execution.totalAllocatedMinor,
          wallets: execution.totalWalletMinor,
          beneficiaries: execution.totalBeneficiaryMinor,
          remainder: execution.remainderMinor,
          executionId: execution.id,
        },
      },
    });
  }

  async recompute(executionId: string): Promise<void> {
    await db.transaction(async (tx) => {
      const [execution] = await tx
        .select()
        .from(splitExecutions)
        .where(eq(splitExecutions.id, executionId))
        .limit(1)
        .for('update');
      if (!execution) return;
      const items = await tx
        .select({ status: splitExecutionItems.status })
        .from(splitExecutionItems)
        .where(eq(splitExecutionItems.executionId, executionId));
      if (items.length === 0) return;
      const derived = deriveExecutionStatus(items.map((i) => i.status as any));
      const wasTerminal = execution.status !== 'pending';
      await tx
        .update(splitExecutions)
        .set({
          status: derived.status,
          completedAt:
            derived.status === 'pending' ? null : (execution.completedAt ?? new Date()),
          updatedAt: new Date(),
        })
        .where(eq(splitExecutions.id, executionId));
      if (derived.status !== 'pending' && !wasTerminal) {
        await this.notifyOutcome(tx, executionId);
      }
    });
  }

  async get(userId: string, executionId: string): Promise<SplitExecution> {
    const [execution] = await db
      .select()
      .from(splitExecutions)
      .where(and(eq(splitExecutions.id, executionId), eq(splitExecutions.userId, userId)))
      .limit(1);
    if (!execution) throw Errors.notFound('Split execution');
    const items = await db
      .select()
      .from(splitExecutionItems)
      .where(eq(splitExecutionItems.executionId, executionId));
    const txRows = await db
      .select({ id: transactions.id, status: transactions.status })
      .from(transactions)
      .where(eq(transactions.executionId, executionId));
    const statusByTx = new Map(txRows.map((t) => [t.id, t.status]));
    const withStatus = items.map((item) => ({
      ...item,
      ruleSnapshot: {
        ...(item.ruleSnapshot as Record<string, unknown>),
        transactionStatus: item.transactionId ? (statusByTx.get(item.transactionId) ?? null) : null,
      },
    }));
    return executionDto(execution, withStatus);
  }

  async list(userId: string, limit = 25, cursor?: string): Promise<{ items: SplitExecution[]; nextCursor: string | null }> {
    const conditions = [eq(splitExecutions.userId, userId)];
    if (cursor) {
      const [timestamp, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
      if (timestamp && id) {
        conditions.push(
          sql`(${splitExecutions.createdAt} < ${timestamp} or (${splitExecutions.createdAt} = ${timestamp} and ${splitExecutions.id} < ${id}))`,
        );
      }
    }
    const rows = await db
      .select()
      .from(splitExecutions)
      .where(and(...conditions))
      .orderBy(desc(splitExecutions.createdAt))
      .limit(limit + 1);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items = await Promise.all(page.map((row) => this.get(userId, row.id)));
    const last = page[page.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(`${last.createdAt.toISOString()}|${last.id}`).toString('base64url')
          : null,
    };
  }
}
