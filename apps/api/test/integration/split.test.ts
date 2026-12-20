import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq, sql } from 'drizzle-orm';
import type { Harness } from '../helpers/harness.js';
import { createHarness, resetDatabase, seedUser } from '../helpers/harness.js';
import {
  createBeneficiary,
  createRule,
  createSalaryPayment,
  createWallet,
} from '../helpers/scenario.js';
import { db } from '../../src/db/client.js';
import { splitExecutions } from '../../src/db/schema.js';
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

describe('split execution', () => {
  it('runs N concurrent automatic executions for one payment exactly once', async () => {
    const user = await seedUser(harness);
    const savings = await createWallet(user.userId, { name: 'Savings' });
    const tithe = await createBeneficiary(user.userId, { name: 'Tithe', accountNumber: '0123456781' });
    const mother = await createBeneficiary(user.userId, { name: 'Mother', accountNumber: '0123456782' });
    const brother = await createBeneficiary(user.userId, { name: 'Brother', accountNumber: '0123456783' });
    await createRule(user.userId, { name: 'Tithe', destinationType: 'beneficiary', destinationId: tithe.id, method: 'percentage', value: 1000n, priority: 1 });
    await createRule(user.userId, { name: 'Mother', destinationType: 'beneficiary', destinationId: mother.id, method: 'fixed', value: 10_000_000n, priority: 2 });
    await createRule(user.userId, { name: 'Brother', destinationType: 'beneficiary', destinationId: brother.id, method: 'fixed', value: 5_000_000n, priority: 3 });
    await createRule(user.userId, { name: 'Savings', destinationType: 'wallet', destinationId: savings.id, method: 'fixed', value: 20_000_000n, priority: 4 });

    const paymentId = await createSalaryPayment(harness, user.userId, 60_000_000n);

    const outcomes = await Promise.all(
      Array.from({ length: 8 }, () =>
        harness.container.splits.execute({
          userId: user.userId,
          salaryPaymentId: paymentId,
          trigger: 'auto',
        }),
      ),
    );
    const executionIds = new Set(
      outcomes.map((outcome) => outcome.execution?.id).filter(Boolean) as string[],
    );
    expect(executionIds.size).toBe(1);

    const rows = await db
      .select()
      .from(splitExecutions)
      .where(and(eq(splitExecutions.salaryPaymentId, paymentId)));
    expect(rows).toHaveLength(1);

    const executionId = rows[0]!.id;
    const pending = await harness.container.splits.get(user.userId, executionId);
    expect(pending.status).toBe('pending');
    expect(pending.totalAllocated).toBe('41000000');
    expect(pending.remainderAmount).toBe('19000000');

    // The worker settles the three beneficiary transfers.
    const processed = await harness.container.runner.run(20);
    expect(processed.failed).toBe(0);
    const settled = await harness.container.splits.get(user.userId, executionId);
    expect(settled.status).toBe('successful');
    expect(settled.items.filter((item) => item.status === 'success')).toHaveLength(3);

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(19_000_000n);
    expect(balances.wallets.get(savings.id)).toBe(20_000_000n);
    expect(balances.inFlight).toBe(0n);
    expect(balances.providerHolding).toBe(39_000_000n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('skips an underfunded rule whole and continues, leaving the remainder', async () => {
    const user = await seedUser(harness);
    const a = await createWallet(user.userId, { name: 'A' });
    const b = await createWallet(user.userId, { name: 'B' });
    const c = await createWallet(user.userId, { name: 'C' });
    await createRule(user.userId, { name: 'A', destinationType: 'wallet', destinationId: a.id, method: 'fixed', value: 6_000_000n, priority: 1 });
    await createRule(user.userId, { name: 'B', destinationType: 'wallet', destinationId: b.id, method: 'fixed', value: 5_000_000n, priority: 2 });
    await createRule(user.userId, { name: 'C', destinationType: 'wallet', destinationId: c.id, method: 'fixed', value: 3_000_000n, priority: 3 });
    const paymentId = await createSalaryPayment(harness, user.userId, 10_000_000n);

    const { execution } = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'auto',
    });
    expect(execution).not.toBeNull();
    expect(execution!.status).toBe('partially_completed');
    const [itemA, itemB, itemC] = execution!.items;
    expect(itemA!.status).toBe('allocated');
    expect(itemB!.status).toBe('skipped_insufficient_funds');
    expect(itemB!.allocated).toBe('0');
    expect(itemB!.requested).toBe('5000000');
    expect(itemB!.availableAtEvaluation).toBe('4000000');
    expect(itemB!.reason).toMatch(/Insufficient funds/);
    expect(itemC!.status).toBe('allocated');
    expect(execution!.remainderAmount).toBe('1000000');

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(1_000_000n);
    expect(balances.wallets.get(a.id)).toBe(6_000_000n);
    expect(balances.wallets.get(c.id)).toBe(3_000_000n);
    expect(balances.wallets.get(b.id) ?? 0n).toBe(0n);
  });

  it('uses the original salary as the percentage base, not the remaining balance', async () => {
    const user = await seedUser(harness);
    const fixed = await createWallet(user.userId, { name: 'Fixed' });
    const half = await createWallet(user.userId, { name: 'Half' });
    const half2 = await createWallet(user.userId, { name: 'Half2' });
    await createRule(user.userId, { name: 'Fixed', destinationType: 'wallet', destinationId: fixed.id, method: 'fixed', value: 5_000_000n, priority: 1 });
    await createRule(user.userId, { name: 'Half', destinationType: 'wallet', destinationId: half.id, method: 'percentage', value: 5000n, priority: 2 });
    await createRule(user.userId, { name: 'Half2', destinationType: 'wallet', destinationId: half2.id, method: 'percentage', value: 5000n, priority: 3 });
    const paymentId = await createSalaryPayment(harness, user.userId, 10_000_000n);
    const { execution } = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'auto',
    });
    expect(execution!.items[1]!.requested).toBe('5000000');
    expect(execution!.items[1]!.allocated).toBe('5000000');
    expect(execution!.items[2]!.status).toBe('skipped_insufficient_funds');
    expect(execution!.items[2]!.availableAtEvaluation).toBe('0');
  });

  it('Run Now consumes only the unallocated remainder and is idempotent per key', async () => {
    const user = await seedUser(harness);
    const wallets = await Promise.all(
      ['Tithe', 'Mother', 'Brother', 'Savings'].map((name) =>
        createWallet(user.userId, { name }),
      ),
    );
    await createRule(user.userId, { name: 'Tithe', destinationType: 'wallet', destinationId: wallets[0]!.id, method: 'percentage', value: 1000n, priority: 1 });
    await createRule(user.userId, { name: 'Mother', destinationType: 'wallet', destinationId: wallets[1]!.id, method: 'fixed', value: 10_000_000n, priority: 2 });
    await createRule(user.userId, { name: 'Brother', destinationType: 'wallet', destinationId: wallets[2]!.id, method: 'fixed', value: 5_000_000n, priority: 3 });
    await createRule(user.userId, { name: 'Savings', destinationType: 'wallet', destinationId: wallets[3]!.id, method: 'fixed', value: 20_000_000n, priority: 4 });
    const paymentId = await createSalaryPayment(harness, user.userId, 60_000_000n);

    await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'auto',
    });
    const preview = await harness.container.splits.preview(user.userId);
    expect(preview.salaryPaymentId).toBe(paymentId);
    expect(preview.availableAmount).toBe('19000000');
    expect(preview.canRun).toBe(true);

    const first = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'manual',
      idempotencyKey: 'user:key-one',
    });
    expect(first.execution!.totalAllocated).toBe('16000000');
    expect(first.execution!.remainderAmount).toBe('3000000');

    const replay = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'manual',
      idempotencyKey: 'user:key-one',
    });
    expect(replay.execution!.id).toBe(first.execution!.id);

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(3_000_000n);
    const allItems = (
      await db.execute(sql`
        select i.allocated_minor from split_execution_items i
        join split_executions e on e.id = i.execution_id
        where e.salary_payment_id = ${paymentId}
      `)
    ) as unknown as Array<{ allocated_minor: string }>;
    const total = allItems.reduce((sum, row) => sum + BigInt(row.allocated_minor), 0n);
    expect(total).toBeLessThanOrEqual(60_000_000n);
  });

  it('Run Now includes wallet funds moved back into the salary account and agrees with the ledger', async () => {
    const user = await seedUser(harness);
    const [wallet] = await Promise.all([createWallet(user.userId, { name: 'Savings' })]);
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet!.id,
      method: 'fixed',
      value: 10_000_000n,
      priority: 1,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 60_000_000n);
    await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'auto',
    });
    // Move ₦1,000 from the wallet back to the salary account.
    await harness.container.wallets.moveToSalary({
      userId: user.userId,
      walletId: wallet!.id,
      amountMinor: 100_000n,
      idempotencyKey: 'split-test-move-back-1',
    });

    const preview = await harness.container.splits.preview(user.userId);
    expect(preview.availableAmount).toBe('50100000');
    expect(preview.remainderAmount).toBe('40100000');

    const manual = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'manual',
      idempotencyKey: 'split-test-manual-after-move',
    });
    expect(manual.execution!.totalAllocated).toBe('10000000');
    expect(manual.execution!.remainderAmount).toBe('40100000');

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(40_100_000n);
    expect(balances.wallets.get(wallet!.id)).toBe(19_900_000n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('concurrent auto and manual runs cannot allocate the same funds twice', async () => {
    const user = await seedUser(harness);
    const wallets = await Promise.all(['One', 'Two'].map((name) => createWallet(user.userId, { name })));
    await createRule(user.userId, { name: 'One', destinationType: 'wallet', destinationId: wallets[0]!.id, method: 'fixed', value: 8_000_000n, priority: 1 });
    await createRule(user.userId, { name: 'Two', destinationType: 'wallet', destinationId: wallets[1]!.id, method: 'fixed', value: 8_000_000n, priority: 2 });
    const paymentId = await createSalaryPayment(harness, user.userId, 10_000_000n);

    await Promise.all([
      harness.container.splits.execute({
        userId: user.userId,
        salaryPaymentId: paymentId,
        trigger: 'auto',
      }),
      harness.container.splits.execute({
        userId: user.userId,
        salaryPaymentId: paymentId,
        trigger: 'manual',
        idempotencyKey: 'user:concurrent-manual',
      }),
    ]);

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBeGreaterThanOrEqual(0n);
    const rows = (await db.execute(sql`
      select coalesce(sum(i.allocated_minor), 0) as allocated
      from split_execution_items i
      join split_executions e on e.id = i.execution_id
      where e.salary_payment_id = ${paymentId}
    `)) as unknown as Array<{ allocated: string }>;
    expect(BigInt(rows[0]?.allocated ?? 0)).toBeLessThanOrEqual(10_000_000n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('wallet move-to-salary replays by Idempotency-Key and signals replay via header only', async () => {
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
    const paymentId = await createSalaryPayment(harness, user.userId, 60_000_000n);
    await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'auto',
    });

    const url = `/api/v1/wallets/${wallet.id}/move-to-salary`;
    const headers = { ...user.headers, 'idempotency-key': 'move-replay-key-1' };

    const first = await harness.app.inject({
      method: 'POST',
      url,
      headers,
      payload: { amount: '50000' },
    });
    expect(first.statusCode).toBe(201);
    expect(first.headers['idempotent-replayed']).toBe('false');
    const firstBody = first.json();
    expect(firstBody.transactionId).toBeTruthy();
    expect(firstBody.reference).toBeTruthy();
    expect(firstBody).not.toHaveProperty('replayed');

    const replay = await harness.app.inject({
      method: 'POST',
      url,
      headers,
      payload: { amount: '50000' },
    });
    expect(replay.statusCode).toBe(201);
    expect(replay.headers['idempotent-replayed']).toBe('true');
    expect(replay.json()).toEqual(firstBody);

    const conflict = await harness.app.inject({
      method: 'POST',
      url,
      headers,
      payload: { amount: '60000' },
    });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json().error.code).toBe('idempotency_conflict');

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.wallets.get(wallet.id)).toBe(10_000_000n - 50_000n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('blocks manual execution for an unverified user', async () => {
    const user = await seedUser(harness, { kyc: 'not_started', withAccount: false });
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 1_000n,
      priority: 1,
      status: 'draft',
    });
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/splits/run-now',
      headers: { ...user.headers, 'idempotency-key': 'unverified-key-123' },
      payload: {},
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('kyc_required');
  });
});
