import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Harness } from '../helpers/harness.js';
import { createHarness, resetDatabase, seedUser } from '../helpers/harness.js';
import { createRule, createWallet } from '../helpers/scenario.js';
import { db } from '../../src/db/client.js';
import {
  journalEntries,
  salaryAccounts,
  salaryPayments,
  splitExecutions,
  transactions,
  webhookEvents,
} from '../../src/db/schema.js';
import { verifyLedger } from '../../src/application/ledger-verify.js';

let harness: Harness;

beforeAll(async () => {
  harness = await createHarness();
});
afterAll(async () => {
  await harness.app.close();
});
beforeEach(async () => {
  await resetDatabase();
});

async function accountRefFor(userId: string): Promise<string> {
  const [account] = await db
    .select()
    .from(salaryAccounts)
    .where(eq(salaryAccounts.userId, userId))
    .limit(1);
  return account!.providerRef;
}

async function postWebhook(event: { body: Buffer; headers: Record<string, string> }) {
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/webhooks/hepaid',
    payload: event.body,
    headers: event.headers,
  });
}

describe('HePaid webhooks', () => {
  it('processes a replayed wallet.credited webhook exactly once', async () => {
    const user = await seedUser(harness);
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 10_000_000n,
      priority: 1,
    });
    const accountRef = await accountRefFor(user.userId);
    const transactionId = `txn-${randomUUID()}`;
    const eventId = `evt-${randomUUID()}`;
    const event = harness.payments.buildWebhook(
      'wallet.credited',
      {
        wallet: { reference: accountRef },
        transaction: {
          id: transactionId,
          reference: `va-${randomUUID()}`,
          amount: 60_000_000,
          amountPaid: 60_000_000,
          fee: 0,
          feePaidBy: 'Organization',
          gateway: 'monnify',
          sender: { accountName: 'EMPLOYER LTD' },
        },
      },
      eventId,
    );

    const responses = await Promise.all([1, 2, 3].map(() => postWebhook(event)));
    expect(responses.every((response) => response.statusCode === 200)).toBe(true);

    const payments = await db
      .select()
      .from(salaryPayments)
      .where(eq(salaryPayments.userId, user.userId));
    expect(payments).toHaveLength(1);
    expect(payments[0]!.amountMinor).toBe(60_000_000n);

    const events = await db
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.eventId, eventId));
    expect(events).toHaveLength(1);
    expect(events[0]!.status).toBe('processed');

    const entries = await db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.dedupeKey, `salary-in:${payments[0]!.id}`));
    expect(entries).toHaveLength(1);

    const executions = await db
      .select()
      .from(splitExecutions)
      .where(eq(splitExecutions.salaryPaymentId, payments[0]!.id));
    // One auto execution per pay cycle (the concurrent deliveries are serialised by idempotency + locks).
    expect(executions).toHaveLength(1);

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(50_000_000n);
    expect(balances.wallets.get(wallet.id)).toBe(10_000_000n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('rejects an invalid signature and stores nothing', async () => {
    const user = await seedUser(harness);
    const accountRef = await accountRefFor(user.userId);
    const event = harness.payments.buildWebhook(
      'wallet.credited',
      {
        wallet: { reference: accountRef },
        transaction: {
          id: `txn-${randomUUID()}`,
          amountPaid: 1_000_000,
          fee: 0,
          feePaidBy: 'Organization',
        },
      },
      `evt-${randomUUID()}`,
    );
    const badHeaders = {
      ...event.headers,
      'hepaid-signature': event.headers['hepaid-signature']!.replace(/v1=.*/, 'v1=deadbeef'),
    };
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/hepaid',
      payload: event.body,
      headers: badHeaders,
    });
    expect(response.statusCode).toBe(401);
    expect(await db.select().from(webhookEvents)).toHaveLength(0);
    expect(await db.select().from(salaryPayments)).toHaveLength(0);
  });

  it('ignores a different event id for the same provider transaction (unique provider ref)', async () => {
    const user = await seedUser(harness);
    const accountRef = await accountRefFor(user.userId);
    const transactionId = `txn-${randomUUID()}`;
    const makeEvent = (eventId: string) =>
      harness.payments.buildWebhook(
        'wallet.credited',
        {
          wallet: { reference: accountRef },
          transaction: {
            id: transactionId,
            amountPaid: 5_000_000,
            fee: 0,
            feePaidBy: 'Organization',
          },
        },
        eventId,
      );
    expect((await postWebhook(makeEvent(`e-${randomUUID()}`))).statusCode).toBe(200);
    expect((await postWebhook(makeEvent(`e-${randomUUID()}`))).statusCode).toBe(200);

    const payments = await db
      .select()
      .from(salaryPayments)
      .where(eq(salaryPayments.providerRef, transactionId));
    expect(payments).toHaveLength(1);
    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(5_000_000n);
  });

  it('keeps terminal transfer states and compensates a later reversal', async () => {
    const user = await seedUser(harness);
    const beneficiary = await (await import('../helpers/scenario.js')).createBeneficiary(
      user.userId,
    );
    await createRule(user.userId, {
      name: 'Mother',
      destinationType: 'beneficiary',
      destinationId: beneficiary.id,
      method: 'fixed',
      value: 4_000_000n,
      priority: 1,
    });
    const salaryPaymentId = await (
      await import('../helpers/scenario.js')
    ).createSalaryPayment(harness, user.userId, 10_000_000n);
    const { execution } = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId,
      trigger: 'auto',
    });
    await harness.container.runner.run(10);
    const [transaction] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.executionId, execution!.id));
    expect(transaction!.status).toBe('success');

    // A duplicate failure event after success must not regress a terminal state.
    const failed = harness.payments.buildWebhook('transfer.failed', {
      reference: transaction!.reference,
      status: 'Failed',
      fee: 0,
      failureReason: 'late failure event',
    });
    expect((await postWebhook(failed)).statusCode).toBe(200);
    let [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction!.id));
    expect(current!.status).toBe('success');

    // A reversal after settlement is a new compensating ledger movement.
    const reversed = harness.payments.buildWebhook('transfer.reversed', {
      reference: transaction!.reference,
      status: 'Reversed',
      fee: 0,
      failureReason: 'Returned by receiving bank',
    });
    expect((await postWebhook(reversed)).statusCode).toBe(200);
    [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction!.id));
    expect(current!.status).toBe('reversed');
    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(10_000_000n);
    expect(balances.inFlight).toBe(0n);
    expect((await verifyLedger(db)).ok).toBe(true);

    // Success after a terminal reversal must not regress.
    const successAgain = harness.payments.buildWebhook('transfer.succeeded', {
      reference: transaction!.reference,
      status: 'Succeeded',
      fee: 0,
    });
    await postWebhook(successAgain);
    [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction!.id));
    expect(current!.status).toBe('reversed');
  });
});
