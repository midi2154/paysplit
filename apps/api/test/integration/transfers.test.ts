import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { Harness } from '../helpers/harness.js';
import { createHarness, resetDatabase, seedUser } from '../helpers/harness.js';
import {
  createBeneficiary,
  createRule,
  createSalaryPayment,
} from '../helpers/scenario.js';
import { db } from '../../src/db/client.js';
import { splitExecutionItems, transactions } from '../../src/db/schema.js';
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
  harness.payments.transferCalls = [];
  harness.payments.creditCalls = [];
  harness.payments.transferResults.clear();
  harness.payments.idempotencyResponses.clear();
  harness.payments.accounts.clear();
  harness.payments.balances.clear();
  harness.payments.transferMode = 'success';
  harness.payments.creditMode = 'confirmed';
});

async function setupTransfer(mode: 'timeout' | 'fail' | 'server_error') {
  const user = await seedUser(harness);
  const beneficiary = await createBeneficiary(user.userId);
  await createRule(user.userId, {
    name: 'Mother',
    destinationType: 'beneficiary',
    destinationId: beneficiary.id,
    method: 'fixed',
    value: 4_000_000n,
    priority: 1,
  });
  const salaryPaymentId = await createSalaryPayment(harness, user.userId, 10_000_000n);
  const { execution } = await harness.container.splits.execute({
    userId: user.userId,
    salaryPaymentId,
    trigger: 'auto',
  });
  const [transaction] = await db
    .select()
    .from(transactions)
    .where(eq(transactions.executionId, execution!.id));
  harness.payments.transferMode = mode;
  return { user, execution: execution!, transaction: transaction! };
}

describe('transfer reliability', () => {
  it('leaves an uncertain outcome as unknown, then reconciles without resending', async () => {
    const { user, execution, transaction } = await setupTransfer('timeout');
    await harness.container.runner.run(10);

    let [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction.id));
    expect(current!.status).toBe('unknown');
    expect(current!.attempts).toBe(1);
    const [item] = await db
      .select()
      .from(splitExecutionItems)
      .where(eq(splitExecutionItems.transactionId, transaction.id));
    expect(item!.status).toBe('pending');
    expect(harness.payments.transferCalls).toHaveLength(1);
    expect(harness.payments.transferCalls[0]!.idempotencyKey).toBe(transaction.reference);

    // The provider confirms it actually accepted the transfer.
    harness.payments.setTransferResult(transaction.reference, {
      providerRef: transaction.reference,
      status: 'success',
      feeMinor: 0n,
      failureReason: null,
    });
    await harness.container.transfers.reconcile(transaction.id);

    [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction.id));
    expect(current!.status).toBe('success');
    // Reconciliation used GET; it did not blindly POST a second transfer.
    expect(harness.payments.transferCalls).toHaveLength(1);

    const settled = await harness.container.splits.get(user.userId, execution.id);
    expect(settled.status).toBe('successful');
    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.inFlight).toBe(0n);
    expect(balances.salary).toBe(6_000_000n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('releases the hold when the provider definitively fails the transfer', async () => {
    const { user, execution, transaction } = await setupTransfer('fail');
    await harness.container.runner.run(10);

    const [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction.id));
    expect(current!.status).toBe('failed');
    expect(current!.failureReason).toBeTruthy();
    const [item] = await db
      .select()
      .from(splitExecutionItems)
      .where(eq(splitExecutionItems.transactionId, transaction.id));
    expect(item!.status).toBe('failed');

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(10_000_000n);
    expect(balances.inFlight).toBe(0n);
    expect(balances.providerHolding).toBe(10_000_000n);
    const executionView = await harness.container.splits.get(user.userId, execution.id);
    expect(executionView.status).toBe('failed');
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('retries a transient provider error with the same idempotency key, never a new transfer', async () => {
    const { transaction } = await setupTransfer('server_error');
    await harness.container.runner.run(10);
    let [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction.id));
    expect(current!.status).toBe('retrying');
    expect(current!.attempts).toBe(1);

    harness.payments.transferMode = 'success';
    await harness.container.transfers.reconcile(transaction.id);
    [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction.id));
    expect(current!.status).toBe('success');
    expect(harness.payments.transferCalls.length).toBeGreaterThanOrEqual(2);
    const keys = new Set(harness.payments.transferCalls.map((call) => call.idempotencyKey));
    expect(keys.size).toBe(1);
    expect([...keys][0]).toBe(transaction.reference);
  });

  it('never marks an unknown outcome as failed', async () => {
    const { transaction } = await setupTransfer('timeout');
    await harness.container.runner.run(10);
    const [current] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transaction.id));
    expect(['unknown', 'retrying']).toContain(current!.status);
    expect(current!.status).not.toBe('failed');
  });
});
