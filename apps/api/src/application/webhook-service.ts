import { and, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { salaryAccounts, webhookEvents } from '../db/schema.js';
import type { PaymentProvider } from '../ports/payment-provider.js';
import { AppError } from './errors.js';
import type { SalaryService } from './salary-service.js';
import type { SplitService } from './split-service.js';
import type { TransferService } from './transfer-service.js';
import { audit } from './audit.js';
import { logger } from '../logger.js';
import type { Database } from '../db/client.js';

function toBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^\d+$/.test(value)) return BigInt(value);
  return 0n;
}

export class WebhookService {
  constructor(
    private readonly deps: {
      payments: PaymentProvider;
      salary: SalaryService;
      split: SplitService;
      transfers: TransferService;
      executor?: Database;
    },
  ) {}

  private get executor(): Database {
    return this.deps.executor ?? db;
  }

  /**
   * Verify -> persist raw event (unique provider+id) -> process idempotently.
   * Duplicates and retries are safe; out-of-order terminal states never regress.
   */
  async handle(
    rawBody: Buffer | string,
    headers: Record<string, string | undefined>,
  ): Promise<{ status: 'processed' | 'duplicate' | 'ignored' }> {
    if (!this.deps.payments.verifyWebhook(rawBody, headers)) {
      throw new AppError(401, 'invalid_signature', 'Webhook signature verification failed');
    }
    const event = this.deps.payments.parseWebhook(rawBody);

    const [inserted] = await this.executor
      .insert(webhookEvents)
      .values({
        provider: this.deps.payments.name,
        eventId: event.eventId,
        eventType: event.eventType,
        signatureOk: true,
        payload: event.payload,
        status: 'received',
      })
      .onConflictDoNothing()
      .returning({ id: webhookEvents.id });

    if (!inserted) {
      const [existing] = await this.executor
        .select()
        .from(webhookEvents)
        .where(
          and(
            eq(webhookEvents.provider, this.deps.payments.name),
            eq(webhookEvents.eventId, event.eventId),
          ),
        )
        .limit(1);
      if (existing && (existing.status === 'processed' || existing.status === 'ignored')) {
        return { status: 'duplicate' };
      }
      // A previously failed/received event may be retried safely.
      if (existing) {
        const outcome = await this.dispatch(event.eventType, event.payload, existing.id);
        return outcome;
      }
      return { status: 'duplicate' };
    }

    const eventRowId = inserted.id;
    const outcome = await this.dispatch(event.eventType, event.payload, eventRowId);
    return outcome;
  }

  private async dispatch(
    eventType: string,
    payload: unknown,
    eventRowId: string,
  ): Promise<{ status: 'processed' | 'ignored' }> {
    const body = payload as any;
    try {
      if (eventType === 'wallet.credited') {
        const walletRef = body?.data?.wallet?.reference as string | undefined;
        const transaction = body?.data?.transaction ?? {};
        if (!walletRef) {
          await this.finish(eventRowId, 'ignored', 'No wallet reference');
          return { status: 'ignored' };
        }
        const [account] = await this.executor
          .select()
          .from(salaryAccounts)
          .where(eq(salaryAccounts.providerRef, walletRef))
          .limit(1);
        if (!account) {
          await this.finish(eventRowId, 'ignored', 'Unknown wallet');
          return { status: 'ignored' };
        }
        const amountPaid = toBigInt(transaction.amountPaid ?? transaction.amount);
        const fee = toBigInt(transaction.fee);
        const feePaidBy = transaction.feePaidBy ?? transaction.feeBearer;
        const credited = feePaidBy === 'Recipient' && fee <= amountPaid ? amountPaid - fee : amountPaid;
        if (credited <= 0n) {
          await this.finish(eventRowId, 'ignored', 'Non-positive salary credit');
          return { status: 'ignored' };
        }
        const providerRef =
          typeof transaction.id === 'string'
            ? transaction.id
            : typeof transaction.reference === 'string'
              ? transaction.reference
              : `wallet-credit:${body.id}`;

        const confirmed = await this.executor.transaction(async (tx) => {
          const result = await this.deps.salary.recordConfirmedSalary(tx, {
            userId: account.userId,
            eventId: body.id,
            providerRef,
            amountMinor: credited,
            feeMinor: feePaidBy === 'Recipient' ? fee : 0n,
            metadata: {
              gateway: transaction.gateway ?? null,
              senderName: transaction.sender?.accountName ?? null,
            },
          });
          await tx
            .update(webhookEvents)
            .set({ status: 'processed', processedAt: new Date(), error: null })
            .where(eq(webhookEvents.id, eventRowId));
          return result;
        });

        if (confirmed.created) {
          try {
            await this.deps.split.execute({
              userId: confirmed.userId,
              salaryPaymentId: confirmed.paymentId,
              trigger: 'auto',
            });
          } catch (error) {
            // The salary is safely posted; the scheduler will retry the split.
            logger.error({ err: error, paymentId: confirmed.paymentId }, 'auto split failed');
          }
        }
        return { status: 'processed' };
      }

      if (
        eventType === 'transfer.succeeded' ||
        eventType === 'transfer.failed' ||
        eventType === 'transfer.reversed'
      ) {
        const transfer = body?.data ?? {};
        if (!transfer.reference) {
          await this.finish(eventRowId, 'ignored', 'Transfer event without reference');
          return { status: 'ignored' };
        }
        const applied = await this.deps.transfers.applyWebhookTransfer({
          reference: transfer.reference,
          status: transfer.status,
          fee: transfer.fee ?? null,
          failureReason: transfer.failureReason ?? null,
        });
        await this.finish(
          eventRowId,
          applied ? 'processed' : 'ignored',
          applied ? null : 'Unknown transfer reference',
        );
        return { status: applied ? 'processed' : 'ignored' };
      }

      // ping and event types we do not use are acknowledged with 200.
      await this.finish(eventRowId, 'ignored', `Unhandled event type: ${eventType}`);
      return { status: 'ignored' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Webhook processing failed';
      await this.executor
        .update(webhookEvents)
        .set({ status: 'failed', error: message.slice(0, 1000) })
        .where(eq(webhookEvents.id, eventRowId));
      await audit(this.executor, {
        actorId: null,
        actorRole: 'system',
        action: 'webhook.failed',
        entity: 'webhook_event',
        entityId: eventRowId,
        meta: { eventType },
      });
      throw error;
    }
  }

  private async finish(
    eventRowId: string,
    status: 'processed' | 'ignored',
    error: string | null,
  ): Promise<void> {
    await this.executor
      .update(webhookEvents)
      .set({
        status,
        processedAt: new Date(),
        error: error ? error.slice(0, 1000) : null,
      })
      .where(eq(webhookEvents.id, eventRowId));
  }
}
