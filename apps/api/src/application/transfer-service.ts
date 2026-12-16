import { eq } from 'drizzle-orm';
import { formatMinor } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  beneficiaries,
  salaryAccounts,
  splitExecutionItems,
  transactions,
  transferAttempts,
} from '../db/schema.js';
import type { PaymentProvider, TransferResult } from '../ports/payment-provider.js';
import { ProviderError } from '../ports/provider-errors.js';
import { audit } from './audit.js';
import { decryptField, stableHash } from './crypto.js';
import { redactText } from '../redact.js';
import { enqueueJob } from './jobs.js';
import { LedgerService } from './ledger-service.js';
import {
  transferReleasedPosting,
  transferReversedPosting,
  transferSettledPosting,
} from '../domain/ledger-postings.js';
import { nextTransactionStatus } from '../domain/status.js';
import type { NotificationService } from './notification-service.js';
import type { SplitService } from './split-service.js';

type TransactionRow = typeof transactions.$inferSelect;

export class TransferService {
  constructor(
    private readonly deps: {
      payments: PaymentProvider;
      ledger?: LedgerService;
      notifications: NotificationService;
      split: SplitService;
    },
  ) {}

  private get ledger(): LedgerService {
    return this.deps.ledger ?? new LedgerService();
  }

  private async loadContext(transactionId: string) {
    const [txn] = await db.select().from(transactions).where(eq(transactions.id, transactionId)).limit(1);
    if (!txn) return null;
    const [beneficiary] = txn.beneficiaryId
      ? await db.select().from(beneficiaries).where(eq(beneficiaries.id, txn.beneficiaryId)).limit(1)
      : [null];
    const [account] = await db
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, txn.userId))
      .limit(1);
    const [item] = await db
      .select()
      .from(splitExecutionItems)
      .where(eq(splitExecutionItems.transactionId, transactionId))
      .limit(1);
    return { txn, beneficiary: beneficiary ?? null, account: account ?? null, item: item ?? null };
  }

  /** Worker entry point: make at most one provider attempt, reconciling uncertain prior attempts first. */
  async processTransfer(transactionId: string): Promise<void> {
    const context = await this.loadContext(transactionId);
    if (!context) return;
    const { txn, beneficiary, account } = context;
    if (txn.type !== 'beneficiary_transfer') return;
    if (['success', 'failed', 'reversed'].includes(txn.status)) return;

    if (!beneficiary || beneficiary.removedAt) {
      await this.applyFailure(transactionId, 'Beneficiary is no longer available', true);
      return;
    }
    if (!account || account.status !== 'active') {
      await this.applyFailure(transactionId, 'Salary account is not active', true);
      return;
    }

    try {
      // Always ask the provider first when we have made an attempt or the outcome is uncertain.
      if (txn.attempts > 0 || txn.status === 'unknown' || txn.status === 'pending') {
        const existing = await this.safeGetTransfer(txn.reference);
        if (existing) {
          await this.applyProviderResult(transactionId, existing, 'reconcile');
          return;
        }
        if (txn.status === 'unknown' && txn.attempts >= 10) {
          // Provider has no record after 10 attempts; surface for human reconciliation, never fake failure.
          await db
            .update(transactions)
            .set({ lastError: 'Provider has no record after reconciliation attempts', updatedAt: new Date() })
            .where(eq(transactions.id, transactionId));
          return;
        }
      }

      let accountNumber: string;
      try {
        accountNumber = decryptField(beneficiary.accountNumberEnc);
      } catch {
        await this.applyFailure(transactionId, 'Stored beneficiary details could not be read', true);
        return;
      }

      const requestHash = stableHash({
        amount: txn.amountMinor.toString(),
        reference: txn.reference,
        source: account.providerRef,
        recipient: beneficiary.accountName,
      });

      let result: TransferResult;
      try {
        result = await this.deps.payments.transfer({
          idempotencyKey: txn.reference,
          reference: txn.reference,
          sourceCollectionRef: account.providerRef,
          amountMinor: txn.amountMinor,
          currency: txn.currency,
          recipient: {
            bankCode: beneficiary.bankCode,
            bankName: beneficiary.bankName,
            accountNumber,
            accountName: beneficiary.accountName,
          },
          narration: beneficiary.narration ?? 'PaySplit transfer',
        });
      } catch (error) {
        await this.handleProviderError(transactionId, context, error, requestHash);
        return;
      }

      await db
        .insert(transferAttempts)
        .values({
          transactionId,
          attemptNo: txn.attempts + 1,
          requestHash,
          providerRef: result.providerRef,
          outcome: result.status,
          error: result.failureReason ? redactText(result.failureReason) : null,
        })
        .onConflictDoNothing();
      await this.applyProviderResult(transactionId, result, 'provider');
    } catch (error) {
      // Never fail the money on an unexpected internal error; leave it pending for reconciliation.
      await db
        .update(transactions)
        .set({
          status: txn.status === 'unknown' ? 'unknown' : 'retrying',
          lastError: error instanceof Error ? error.message.slice(0, 500) : 'transfer error',
          updatedAt: new Date(),
        })
        .where(eq(transactions.id, transactionId));
      await this.scheduleReconcile(transactionId, 120);
      throw error;
    }
  }

  private async safeGetTransfer(reference: string): Promise<TransferResult | null> {
    try {
      return await this.deps.payments.getTransfer(reference);
    } catch {
      return null;
    }
  }

  private async handleProviderError(
    transactionId: string,
    context: { txn: TransactionRow; item: any },
    error: unknown,
    requestHash: string,
  ): Promise<void> {
    if (error instanceof ProviderError && error.kind === 'http') {
      await db
        .insert(transferAttempts)
        .values({
          transactionId,
          attemptNo: context.txn.attempts + 1,
          requestHash,
          providerRef: null,
          outcome: `http_${error.status}:${error.code}`,
          error: error.message.slice(0, 500),
        })
        .onConflictDoNothing();
      if (error.status === 429 || error.status >= 500) {
        await this.markRetrying(transactionId, error.message);
        return;
      }
      if (error.status === 401 || error.status === 403) {
        await this.markRetrying(transactionId, 'Payment provider authentication failed');
        return;
      }
      if (error.code === 'duplicate_reference') {
        const existing = await this.safeGetTransfer(context.txn.reference);
        if (existing) {
          await this.applyProviderResult(transactionId, existing, 'reconcile');
          return;
        }
      }
      await this.applyFailure(transactionId, error.message, true);
      return;
    }
    if (error instanceof ProviderError && error.kind === 'network') {
      await db
        .insert(transferAttempts)
        .values({
          transactionId,
          attemptNo: context.txn.attempts + 1,
          requestHash,
          providerRef: null,
          outcome: 'unknown',
          error: 'network/timeout',
        })
        .onConflictDoNothing();
      await this.markUnknown(transactionId, 'Provider did not respond — reconciling');
      return;
    }
    if (error instanceof ProviderError && error.kind === 'configuration') {
      await this.markRetrying(transactionId, 'Payment provider is not configured');
      return;
    }
    throw error;
  }

  private async markRetrying(transactionId: string, error: string): Promise<void> {
    const runAt = new Date(Date.now() + 60_000);
    await db
      .update(transactions)
      .set({
        status: 'retrying',
        lastError: error.slice(0, 500),
        nextAttemptAt: runAt,
        attempts: (await this.currentAttempts(transactionId)) + 1,
        updatedAt: new Date(),
      })
      .where(eq(transactions.id, transactionId));
    await enqueueJob(db, {
      kind: 'reconcile_transfer',
      payload: { transactionId },
      dedupeKey: `reconcile:${transactionId}:${Date.now()}`,
      runAt,
    });
    await this.notifyRetrying(transactionId);
  }

  private async markUnknown(transactionId: string, error: string): Promise<void> {
    const attempts = (await this.currentAttempts(transactionId)) + 1;
    await db
      .update(transactions)
      .set({
        status: 'unknown',
        lastError: error.slice(0, 500),
        attempts,
        nextAttemptAt: new Date(Date.now() + 60_000),
        updatedAt: new Date(),
      })
      .where(eq(transactions.id, transactionId));
    await this.scheduleReconcile(transactionId, 60);
    await this.notifyRetrying(transactionId);
  }

  private async currentAttempts(transactionId: string): Promise<number> {
    const [row] = await db
      .select({ attempts: transactions.attempts })
      .from(transactions)
      .where(eq(transactions.id, transactionId))
      .limit(1);
    return row?.attempts ?? 0;
  }

  private async scheduleReconcile(transactionId: string, seconds: number): Promise<void> {
    await enqueueJob(db, {
      kind: 'reconcile_transfer',
      payload: { transactionId },
      dedupeKey: `reconcile:${transactionId}:${Date.now()}`,
      runAt: new Date(Date.now() + seconds * 1000),
    });
  }

  async reconcile(transactionId: string): Promise<void> {
    const context = await this.loadContext(transactionId);
    if (!context) return;
    if (['success', 'failed', 'reversed'].includes(context.txn.status)) return;
    const existing = await this.safeGetTransfer(context.txn.reference);
    if (existing) {
      await this.applyProviderResult(transactionId, existing, 'reconcile');
      return;
    }
    // No provider record: safe to resend with the same idempotency key.
    if (context.txn.status === 'unknown' && context.txn.attempts >= 10) {
      return;
    }
    await this.processTransfer(transactionId);
  }

  async applyProviderResult(
    transactionId: string,
    result: TransferResult,
    source: 'provider' | 'reconcile' | 'webhook',
  ): Promise<void> {
    const executionId = await db.transaction(async (tx) => {
      const [txn] = await tx
        .select()
        .from(transactions)
        .where(eq(transactions.id, transactionId))
        .limit(1)
        .for('update');
      if (!txn) return null;
      const current = txn.status;
      const terminal = ['success', 'failed', 'reversed'].includes(current);
      const next = nextTransactionStatus(current, result.status === 'pending' ? 'pending' : result.status === 'unknown' ? 'unknown' : result.status);

      if (terminal) {
        if (current === 'success' && result.status === 'reversed') {
          await this.ledger.post(
            tx,
            transferReversedPosting({
              userId: txn.userId,
              amountMinor: txn.amountMinor,
              dedupeKey: `transfer-reversed:${txn.id}`,
            }),
            { transactionId: txn.id },
          );
          await tx
            .update(transactions)
            .set({
              status: 'reversed',
              failureReason: result.failureReason ?? 'Returned by the receiving bank',
              completedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(transactions.id, txn.id));
          await this.updateItem(tx, txn.id, 'reversed', 'reversed');
          await this.deps.notifications.notify(tx, {
            userId: txn.userId,
            type: 'transfer_failed',
            title: 'Transfer returned',
            body: `${formatMinor(txn.amountMinor)} was returned by the receiving bank and is back in your salary account.`,
            link: `/transactions/${txn.id}`,
            dedupeKey: `transfer-reversed:${txn.id}`,
          });
          return txn.executionId;
        }
        return null;
      }

      if (result.status === 'success') {
        const fee = result.feeMinor > 0n ? result.feeMinor : txn.feeMinor;
        await this.ledger.post(
          tx,
          transferSettledPosting({
            userId: txn.userId,
            amountMinor: txn.amountMinor,
            feeMinor: fee,
            dedupeKey: `transfer-settled:${txn.id}`,
          }),
          { transactionId: txn.id },
        );
        await tx
          .update(transactions)
          .set({
            status: 'success',
            providerRef: result.providerRef,
            feeMinor: fee,
            attempts: txn.attempts + 1,
            lastError: null,
            failureReason: null,
            nextAttemptAt: null,
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(transactions.id, txn.id));
        await this.updateItem(tx, txn.id, 'success', 'success');
        await this.deps.notifications.notify(tx, {
          userId: txn.userId,
          type: 'transfer_receipt',
          title: 'Transfer complete',
          body: `${formatMinor(txn.amountMinor)} sent to ${txn.destination}.`,
          link: `/transactions/${txn.id}`,
          dedupeKey: `transfer-receipt:${txn.id}`,
          email: {
            template: 'receipt',
            category: 'transactions',
            data: {
              reference: txn.reference,
              amount: txn.amountMinor,
              fee,
              destination: txn.destination,
              date: new Date().toISOString(),
              transactionId: txn.id,
            },
          },
        });
        return txn.executionId;
      }

      if (result.status === 'failed' || result.status === 'reversed') {
        await this.ledger.post(
          tx,
          transferReleasedPosting({
            userId: txn.userId,
            amountMinor: txn.amountMinor,
            dedupeKey: `transfer-released:${txn.id}`,
          }),
          { transactionId: txn.id },
        );
        const status = result.status === 'reversed' ? 'reversed' : 'failed';
        await tx
          .update(transactions)
          .set({
            status,
            providerRef: result.providerRef,
            attempts: txn.attempts + 1,
            failureReason: result.failureReason ?? 'Provider declined the transfer',
            lastError: null,
            nextAttemptAt: null,
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(transactions.id, txn.id));
        await this.updateItem(tx, txn.id, status, status);
        await this.deps.notifications.notify(tx, {
          userId: txn.userId,
          type: 'transfer_failed',
          title: 'Transfer failed',
          body: `${formatMinor(txn.amountMinor)} to ${txn.destination} failed. The funds are back in your salary account.`,
          link: `/transactions/${txn.id}`,
          dedupeKey: `transfer-failed:${txn.id}`,
          email: {
            template: 'transfer_failed',
            category: 'transactions',
            data: {
              amount: txn.amountMinor,
              destination: txn.destination,
              reason: result.failureReason ?? 'Provider declined the transfer',
              transactionId: txn.id,
            },
          },
        });
        return txn.executionId;
      }

      // pending or unknown: keep the hold, schedule reconciliation, never mark failed.
      await tx
        .update(transactions)
        .set({
          status: next === 'unknown' ? 'unknown' : 'pending',
          providerRef: result.providerRef ?? txn.providerRef,
          feeMinor: result.feeMinor,
          attempts: txn.attempts + 1,
          lastError: null,
          nextAttemptAt: new Date(Date.now() + 60_000),
          updatedAt: new Date(),
        })
        .where(eq(transactions.id, txn.id));
      await this.updateItem(tx, txn.id, 'pending', 'pending');
      return txn.executionId;
    });

    if (executionId) await this.deps.split.recompute(executionId);
    if (result.status === 'pending' || result.status === 'unknown') {
      await this.scheduleReconcile(transactionId, 60);
    }
    await audit(db, {
      actorId: null,
      actorRole: 'system',
      action: `transfer.${result.status}`,
      entity: 'transaction',
      entityId: transactionId,
      meta: { source, providerRef: result.providerRef },
    });
  }

  private async updateItem(
    tx: any,
    transactionId: string,
    status: 'success' | 'failed' | 'reversed' | 'pending',
    transactionStatus: string,
  ): Promise<void> {
    const [item] = await tx
      .select()
      .from(splitExecutionItems)
      .where(eq(splitExecutionItems.transactionId, transactionId))
      .limit(1);
    if (!item) return;
    await tx
      .update(splitExecutionItems)
      .set({
        status,
        updatedAt: new Date(),
        ruleSnapshot: {
          ...(item.ruleSnapshot as Record<string, unknown>),
          transactionStatus,
        },
      })
      .where(eq(splitExecutionItems.id, item.id));
  }

  private async applyFailure(transactionId: string, reason: string, release: boolean): Promise<void> {
    const executionId = await db.transaction(async (tx) => {
      const [txn] = await tx
        .select()
        .from(transactions)
        .where(eq(transactions.id, transactionId))
        .limit(1)
        .for('update');
      if (!txn || ['success', 'failed', 'reversed'].includes(txn.status)) return null;
      if (release) {
        await this.ledger.post(
          tx,
          transferReleasedPosting({
            userId: txn.userId,
            amountMinor: txn.amountMinor,
            dedupeKey: `transfer-released:${txn.id}`,
          }),
          { transactionId: txn.id },
        );
      }
      await tx
        .update(transactions)
        .set({
          status: 'failed',
          failureReason: reason.slice(0, 500),
          lastError: null,
          nextAttemptAt: null,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(transactions.id, txn.id));
      await this.updateItem(tx, txn.id, 'failed', 'failed');
      await this.deps.notifications.notify(tx, {
        userId: txn.userId,
        type: 'transfer_failed',
        title: 'Transfer failed',
        body: `${formatMinor(txn.amountMinor)} to ${txn.destination} failed. The funds are back in your salary account.`,
        link: `/transactions/${txn.id}`,
        dedupeKey: `transfer-failed:${txn.id}`,
        email: {
          template: 'transfer_failed',
          data: {
            amount: txn.amountMinor,
            destination: txn.destination,
            reason,
            transactionId: txn.id,
          },
        },
      });
      return txn.executionId;
    });
    if (executionId) await this.deps.split.recompute(executionId);
  }

  private async notifyRetrying(transactionId: string): Promise<void> {
    const [txn] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transactionId))
      .limit(1);
    if (!txn) return;
    await this.deps.notifications.notify(db, {
      userId: txn.userId,
      type: 'transfer_retrying',
      title: 'Transfer is being confirmed',
      body: `We are confirming your ${formatMinor(txn.amountMinor)} transfer to ${txn.destination} with the bank. We will retry safely if needed.`,
      link: `/transactions/${txn.id}`,
      dedupeKey: `transfer-retrying:${txn.id}`,
    });
  }

  /** Webhook entry: transfer.succeeded / failed / reversed. */
  async applyWebhookTransfer(data: {
    reference: string;
    status: string;
    fee?: number | string | null;
    failureReason?: string | null;
  }): Promise<boolean> {
    const [txn] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.reference, data.reference))
      .limit(1);
    if (!txn) return false;
    const statusMap: Record<string, TransferResult['status']> = {
      Succeeded: 'success',
      Failed: 'failed',
      Reversed: 'reversed',
      Pending: 'pending',
      Processing: 'pending',
    };
    const status = statusMap[data.status] ?? 'unknown';
    const feeMinor =
      data.fee !== null && data.fee !== undefined ? BigInt(String(data.fee)) : 0n;
    await this.applyProviderResult(
      txn.id,
      {
        providerRef: data.reference,
        status,
        feeMinor,
        failureReason: data.failureReason ? redactText(data.failureReason) : null,
      },
      'webhook',
    );
    return true;
  }
}
