import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { ReconciliationFinding, ReconciliationRun } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  reconciliationFindings,
  reconciliationRuns,
  salaryAccounts,
  transactions,
} from '../db/schema.js';
import type { PaymentProvider } from '../ports/payment-provider.js';
import { LedgerService } from './ledger-service.js';
import { verifyLedger } from './ledger-verify.js';
import { logger } from '../logger.js';

async function createFinding(input: {
  runId: string;
  kind: string;
  severity: 'info' | 'warning' | 'critical';
  userId?: string | null;
  message: string;
  details?: Record<string, unknown> | null;
}): Promise<boolean> {
  const existing = input.userId
    ? await db
        .select({ id: reconciliationFindings.id })
        .from(reconciliationFindings)
        .where(
          and(
            eq(reconciliationFindings.kind, input.kind),
            eq(reconciliationFindings.userId, input.userId),
            isNull(reconciliationFindings.resolvedAt),
          ),
        )
        .limit(1)
    : await db
        .select({ id: reconciliationFindings.id })
        .from(reconciliationFindings)
        .where(
          and(
            eq(reconciliationFindings.kind, input.kind),
            isNull(reconciliationFindings.userId),
            isNull(reconciliationFindings.resolvedAt),
          ),
        )
        .limit(1);
  if (existing.length > 0) return false;
  await db.insert(reconciliationFindings).values({
    runId: input.runId,
    kind: input.kind,
    severity: input.severity,
    userId: input.userId ?? null,
    message: input.message,
    details: input.details ?? null,
  });
  return true;
}

export class ReconciliationService {
  constructor(
    private readonly deps: {
      payments: PaymentProvider;
      ledger?: LedgerService;
    },
  ) {}

  private get ledger(): LedgerService {
    return this.deps.ledger ?? new LedgerService();
  }

  /**
   * Compare each user's provider wallet balance with the ledger-backed provider holding,
   * verify ledger invariants, and surface stuck transfers / missed executions.
   */
  async run(): Promise<{ runId: string; findings: number }> {
    const [run] = await db.insert(reconciliationRuns).values({}).returning({ id: reconciliationRuns.id });
    const runId = run!.id;
    let findings = 0;
    let checked = 0;
    try {
      const accounts = await db
        .select()
        .from(salaryAccounts)
        .where(eq(salaryAccounts.status, 'active'));
      for (const account of accounts) {
        checked += 1;
        let providerBalance: bigint | null = null;
        try {
          providerBalance = await this.deps.payments.getCollectionBalance(account.providerRef);
        } catch (error) {
          logger.warn({ err: error, accountId: account.id }, 'reconciliation provider balance failed');
        }
        if (providerBalance === null) continue;
        const ledgerBalance = await this.ledger.assetBalance(db, {
          userId: account.userId,
          kind: 'provider_holding',
        });
        if (providerBalance !== ledgerBalance) {
          const created = await createFinding({
            runId,
            kind: 'provider_ledger_mismatch',
            severity: 'critical',
            userId: account.userId,
            message: `Provider wallet balance ${providerBalance} != ledger provider holding ${ledgerBalance}`,
            details: {
              providerBalance: providerBalance.toString(),
              ledgerBalance: ledgerBalance.toString(),
              providerRef: account.providerRef,
            },
          });
          if (created) findings += 1;
        }
      }

      const ledgerResult = await verifyLedger(db);
      for (const issue of ledgerResult.issues) {
        const created = await createFinding({
          runId,
          kind: issue.code,
          severity: 'critical',
          userId: issue.userId ?? null,
          message: issue.message,
          details: issue.details ?? null,
        });
        if (created) findings += 1;
      }

      const stuck = await db
        .select({
          id: transactions.id,
          userId: transactions.userId,
          status: transactions.status,
          createdAt: transactions.createdAt,
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.type, 'beneficiary_transfer'),
            sql`${transactions.status} in ('pending','unknown','retrying')`,
            sql`${transactions.createdAt} < now() - interval '24 hours'`,
          ),
        );
      for (const row of stuck) {
        const created = await createFinding({
          runId,
          kind: 'stale_transfer',
          severity: 'warning',
          userId: row.userId,
          message: `Transfer ${row.id} has been ${row.status} for over 24 hours`,
          details: { transactionId: row.id, status: row.status },
        });
        if (created) findings += 1;
      }

      const missed = await db.execute(sql`
        select sp.id, sp.user_id
        from salary_payments sp
        where sp.status = 'confirmed'
          and sp.confirmed_at < now() - interval '10 minutes'
          and not exists (select 1 from split_executions se where se.salary_payment_id = sp.id)
          and exists (select 1 from split_rules r where r.user_id = sp.user_id and r.status = 'active')
      `);
      for (const row of missed as unknown as Array<{ id: string; user_id: string }>) {
        const created = await createFinding({
          runId,
          kind: 'missed_split',
          severity: 'warning',
          userId: row.user_id,
          message: `Confirmed salary payment ${row.id} has no split execution`,
          details: { salaryPaymentId: row.id },
        });
        if (created) findings += 1;
      }

      await db
        .update(reconciliationRuns)
        .set({ completedAt: new Date(), checkedAccounts: checked, findings })
        .where(eq(reconciliationRuns.id, runId));
      return { runId, findings };
    } catch (error) {
      await db
        .update(reconciliationRuns)
        .set({
          completedAt: new Date(),
          checkedAccounts: checked,
          findings,
          error: error instanceof Error ? error.message.slice(0, 1000) : 'reconciliation failed',
        })
        .where(eq(reconciliationRuns.id, runId));
      throw error;
    }
  }

  async listRuns(limit = 20): Promise<ReconciliationRun[]> {
    const rows = await db
      .select()
      .from(reconciliationRuns)
      .orderBy(desc(reconciliationRuns.startedAt))
      .limit(limit);
    return rows.map((row) => ({
      id: row.id,
      startedAt: row.startedAt.toISOString(),
      completedAt: row.completedAt?.toISOString() ?? null,
      checkedAccounts: row.checkedAccounts,
      findings: row.findings,
    }));
  }

  async listFindings(limit = 100): Promise<ReconciliationFinding[]> {
    const rows = await db
      .select()
      .from(reconciliationFindings)
      .orderBy(desc(reconciliationFindings.createdAt))
      .limit(limit);
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      severity: row.severity as ReconciliationFinding['severity'],
      userId: row.userId,
      message: row.message,
      details: row.details ?? null,
      resolvedAt: row.resolvedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async resolve(findingId: string): Promise<boolean> {
    const updated = await db
      .update(reconciliationFindings)
      .set({ resolvedAt: new Date() })
      .where(eq(reconciliationFindings.id, findingId))
      .returning({ id: reconciliationFindings.id });
    return updated.length > 0;
  }
}
