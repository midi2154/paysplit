import { and, desc, eq, sql } from 'drizzle-orm';
import type { SalaryPayment } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  salaryAccounts,
  salaryPayments,
  splitExecutions,
  transactions,
  users,
} from '../db/schema.js';
import type { PaymentProvider } from '../ports/payment-provider.js';
import { ProviderError } from '../ports/provider-errors.js';
import { formatMinor } from '@paysplit/shared';
import { audit } from './audit.js';
import { salaryReceivedPosting } from '../domain/ledger-postings.js';
import { Errors } from './errors.js';
import { LedgerService } from './ledger-service.js';
import { salaryPaymentDto } from './dto.js';
import type { NotificationService } from './notification-service.js';
import { getActiveSalaryAccount, isKycApproved } from './rule-service.js';

export interface ConfirmedSalary {
  paymentId: string;
  userId: string;
  created: boolean;
}

export class SalaryService {
  constructor(
    private readonly deps: {
      payments: PaymentProvider;
      ledger?: LedgerService;
      notifications: NotificationService;
    },
  ) {}

  private get ledger(): LedgerService {
    return this.deps.ledger ?? new LedgerService();
  }

  /**
   * Persist a provider-confirmed salary credit exactly once (unique provider ref/event id)
   * and post the double-entry ledger entry. Caller commits, then triggers the split.
   */
  async recordConfirmedSalary(
    tx: any,
    input: {
      userId: string;
      eventId: string;
      providerRef: string;
      amountMinor: bigint;
      feeMinor: bigint;
      metadata?: Record<string, unknown> | null;
    },
  ): Promise<ConfirmedSalary> {
    if (input.amountMinor <= 0n) throw Errors.validation('Salary amount must be positive');
    const existingByRef = await tx
      .select({ id: salaryPayments.id, userId: salaryPayments.userId })
      .from(salaryPayments)
      .where(
        and(
          eq(salaryPayments.providerRef, input.providerRef),
          eq(salaryPayments.userId, input.userId),
        ),
      )
      .limit(1);
    if (existingByRef[0]) {
      return { paymentId: existingByRef[0].id, userId: existingByRef[0].userId, created: false };
    }
    const inserted = await tx
      .insert(salaryPayments)
      .values({
        userId: input.userId,
        amountMinor: input.amountMinor,
        feeMinor: input.feeMinor,
        currency: 'NGN',
        providerEventId: input.eventId,
        providerRef: input.providerRef,
        status: 'confirmed',
        source: 'provider',
        confirmedAt: new Date(),
        metadata: input.metadata ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: salaryPayments.id });
    if (inserted.length === 0) {
      const [row] = await tx
        .select({ id: salaryPayments.id, userId: salaryPayments.userId })
        .from(salaryPayments)
        .where(eq(salaryPayments.providerEventId, input.eventId))
        .limit(1);
      if (!row) throw Errors.internal('Failed to persist salary payment');
      return { paymentId: row.id, userId: row.userId, created: false };
    }
    const paymentId = inserted[0]!.id;
    const [salaryTransaction] = await tx
      .insert(transactions)
      .values({
        reference: `sal_${paymentId.replace(/-/g, '').slice(0, 24)}`,
        userId: input.userId,
        type: 'salary_in',
        status: 'success',
        amountMinor: input.amountMinor,
        feeMinor: input.feeMinor,
        currency: 'NGN',
        description: 'Salary received',
        source:
          (input.metadata?.senderName as string | undefined)?.trim() || 'Employer transfer',
        destination: 'PaySplit salary account',
        providerRef: input.providerRef,
        salaryPaymentId: paymentId,
        completedAt: new Date(),
      })
      .onConflictDoNothing({ target: transactions.reference })
      .returning({ id: transactions.id });
    await this.ledger.post(
      tx,
      salaryReceivedPosting({
        userId: input.userId,
        amountMinor: input.amountMinor,
        dedupeKey: `salary-in:${paymentId}`,
        memo: 'Salary received',
      }),
      { transactionId: salaryTransaction?.id ?? null },
    );
    const [user] = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);
    if (user) {
      await this.deps.notifications.notify(tx, {
        userId: input.userId,
        type: 'salary_received',
        title: 'Salary received',
        body: `${formatMinor(input.amountMinor)} was confirmed in your salary account.`,
        link: '/transactions',
        dedupeKey: `salary-received:${paymentId}`,
        email: {
          template: 'salary_received',
          data: { amount: input.amountMinor, reference: input.providerRef },
          category: 'transactions',
        },
      });
    }
    await audit(tx, {
      actorId: input.userId,
      actorRole: 'user',
      action: 'salary.confirmed',
      entity: 'salary_payment',
      entityId: paymentId,
      meta: { amountMinor: input.amountMinor.toString(), providerRef: input.providerRef },
    });
    return { paymentId, userId: input.userId, created: true };
  }

  /**
   * Admin test pay-in via HePaid's real salary-credit API. The credit settles in the
   * provider request; the provider reference is deterministic on the idempotency key,
   * so a retry can never credit the wallet twice.
   */
  async adminCredit(input: {
    userId: string;
    adminId: string;
    amountMinor: bigint;
    note?: string;
    idempotencyKey: string;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<{ payment: SalaryPayment; executionId: string | null; reason?: string }> {
    const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
    if (!user) throw Errors.notFound('User');
    if (!(await isKycApproved(input.userId))) {
      throw Errors.providerRejected('Only verified users are eligible for a salary pay-in');
    }
    const account = await getActiveSalaryAccount(input.userId);
    if (!account) {
      throw Errors.providerRejected(
        'This user has no active salary account yet — provisioning must complete first',
      );
    }

    const { sha256 } = await import('./crypto.js');
    const reference = `psc_${sha256(`${input.adminId}:${input.idempotencyKey}`).slice(0, 24)}`;
    let credit;
    try {
      credit = await this.deps.payments.creditSalary({
        collectionRef: account.providerRef,
        amountMinor: input.amountMinor,
        reference,
        narration: input.note?.trim() || 'PaySplit salary pay-in',
      });
    } catch (error) {
      if (error instanceof ProviderError && error.kind === 'http') {
        if (error.code === 'insufficient_balance') {
          throw Errors.providerRejected(
            'The payment provider test balance cannot fund this pay-in. Fund the HePaid test balance first.',
          );
        }
        if (['wallet_not_found', 'wallet_not_active', 'wallet_not_empty'].includes(error.code)) {
          throw Errors.providerRejected(
            'The salary account is not available at the provider. Refresh provisioning and try again.',
          );
        }
        if (error.status >= 500 || error.status === 429) {
          throw Errors.providerUnavailable();
        }
        throw Errors.providerRejected(error.message);
      }
      if (error instanceof ProviderError) throw Errors.providerUnavailable();
      throw error;
    }

    const payment = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: salaryPayments.id })
        .from(salaryPayments)
        .where(
          and(
            eq(salaryPayments.userId, input.userId),
            eq(salaryPayments.providerRef, credit.providerRef),
          ),
        )
        .limit(1);
      if (existing[0]) {
        const [row] = await tx
          .select()
          .from(salaryPayments)
          .where(eq(salaryPayments.id, existing[0].id))
          .limit(1);
        return row!;
      }
      const [row] = await tx
        .insert(salaryPayments)
        .values({
          userId: input.userId,
          amountMinor: credit.amountMinor,
          feeMinor: 0n,
          currency: 'NGN',
          providerEventId: `admin-credit:${credit.providerRef}`,
          providerRef: credit.providerRef,
          status: credit.status === 'confirmed' ? 'confirmed' : 'pending',
          source: 'admin_test',
          adminId: input.adminId,
          adminNote: input.note ?? null,
          confirmedAt: credit.status === 'confirmed' ? new Date() : null,
          metadata: { reference, creditReference: credit.providerRef },
        })
        .returning();
      const [salaryTransaction] = await tx
        .insert(transactions)
        .values({
          reference: `sal_${row!.id.replace(/-/g, '').slice(0, 24)}`,
          userId: input.userId,
          type: 'salary_in',
          status: 'success',
          amountMinor: credit.amountMinor,
          feeMinor: 0n,
          currency: 'NGN',
          description: 'Administrative test salary pay-in',
          source: 'PaySplit admin test pay-in',
          destination: 'PaySplit salary account',
          providerRef: credit.providerRef,
          salaryPaymentId: row!.id,
          completedAt: new Date(),
        })
        .onConflictDoNothing({ target: transactions.reference })
        .returning({ id: transactions.id });
      await this.ledger.post(
        tx,
        salaryReceivedPosting({
          userId: input.userId,
          amountMinor: credit.amountMinor,
          dedupeKey: `salary-in:${row!.id}`,
          memo: 'Admin test salary pay-in',
        }),
        { transactionId: salaryTransaction?.id ?? null },
      );
      await this.deps.notifications.notify(tx, {
        userId: input.userId,
        type: 'salary_received',
        title: 'Salary received',
        body: `${formatMinor(credit.amountMinor)} was confirmed in your salary account.`,
        link: '/transactions',
        dedupeKey: `salary-received:${row!.id}`,
        email: {
          template: 'salary_received',
          data: { amount: credit.amountMinor, reference: credit.providerRef },
          category: 'transactions',
        },
      });
      await audit(tx, {
        actorId: input.adminId,
        actorRole: 'admin',
        action: 'admin.payin.confirmed',
        entity: 'salary_payment',
        entityId: row!.id,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
        meta: {
          userId: input.userId,
          amountMinor: credit.amountMinor.toString(),
          providerRef: credit.providerRef,
        },
      });
      return row!;
    });

    return {
      payment: salaryPaymentDto(payment),
      executionId: null,
      reason: 'pending_split',
    };
  }

  async list(
    userId: string,
    limit = 25,
    cursor?: string,
  ): Promise<{ items: SalaryPayment[]; nextCursor: string | null }> {
    const conditions = [eq(salaryPayments.userId, userId)];
    if (cursor) {
      const [timestamp, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
      if (timestamp && id) {
        conditions.push(
          sql`(${salaryPayments.createdAt} < ${timestamp} or (${salaryPayments.createdAt} = ${timestamp} and ${salaryPayments.id} < ${id}))`,
        );
      }
    }
    const rows = await db
      .select()
      .from(salaryPayments)
      .where(and(...conditions))
      .orderBy(desc(salaryPayments.createdAt))
      .limit(limit + 1);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items: SalaryPayment[] = [];
    for (const row of page) {
      const allocatedRows = await db.execute(sql`
        select count(*) as allocation_count, max(e.id) as execution_id
        from split_execution_items i
        join split_executions e on e.id = i.execution_id
        where e.salary_payment_id = ${row.id}
      `);
      const agg = (allocatedRows as unknown as Array<{
        allocation_count: string;
        execution_id: string | null;
      }>)[0];
      items.push(salaryPaymentDto(row, Number(agg?.allocation_count ?? 0), agg?.execution_id ?? null));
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

  async get(userId: string, id: string): Promise<SalaryPayment> {
    const [row] = await db
      .select()
      .from(salaryPayments)
      .where(and(eq(salaryPayments.id, id), eq(salaryPayments.userId, userId)))
      .limit(1);
    if (!row) throw Errors.notFound('Salary payment');
    const [execution] = await db
      .select({ id: splitExecutions.id })
      .from(splitExecutions)
      .where(eq(splitExecutions.salaryPaymentId, id))
      .limit(1);
    return salaryPaymentDto(row, execution ? 1 : 0, execution?.id ?? null);
  }

  /** Salary account lookup for webhook routing. */
  async accountForWallet(reference: string) {
    const [row] = await db
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.providerRef, reference))
      .limit(1);
    return row ?? null;
  }
}
