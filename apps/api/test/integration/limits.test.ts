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
import {
  emailOutbox,
  notifications,
  splitExecutions,
  transactions,
} from '../../src/db/schema.js';
import { VERIFIED_TIER_LIMITS } from '../../src/domain/limits.js';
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
  harness.payments.transferResults.clear();
  harness.payments.idempotencyResponses.clear();
  harness.payments.accounts.clear();
  harness.payments.balances.clear();
  harness.payments.transferMode = 'success';
});

async function notificationRows(userId: string, type: string) {
  return db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.type, type)));
}

describe('tiered disbursement limits', () => {
  it('exposes tier limits on /auth/me (unverified vs verified)', async () => {
    const unverified = await seedUser(harness, {
      kyc: 'not_started',
      withAccount: false,
    });
    const meUnverified = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: unverified.headers,
    });
    expect(meUnverified.statusCode).toBe(200);
    expect(meUnverified.json().limits).toEqual({
      tier: 'unverified',
      canDisburse: false,
      maxPerTransfer: '0',
      maxPerCycle: '0',
    });

    const verified = await seedUser(harness);
    const meVerified = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: verified.headers,
    });
    expect(meVerified.json().limits).toEqual({
      tier: 'verified',
      canDisburse: true,
      maxPerTransfer: VERIFIED_TIER_LIMITS.maxPerTransferMinor.toString(),
      maxPerCycle: VERIFIED_TIER_LIMITS.maxPerCycleMinor.toString(),
    });
  });

  it('rejects a manual split whose beneficiary transfer exceeds the per-transfer limit', async () => {
    const user = await seedUser(harness);
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    const beneficiary = await createBeneficiary(user.userId, {
      name: 'Landlord',
      accountNumber: '0123456784',
    });
    // 1,000,000.01 NGN = one kobo over the verified per-transfer cap (₦1,000,000).
    const over = VERIFIED_TIER_LIMITS.maxPerTransferMinor + 1n;
    await createRule(user.userId, {
      name: 'Landlord',
      destinationType: 'beneficiary',
      destinationId: beneficiary.id,
      method: 'fixed',
      value: over,
      priority: 1,
    });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 5_000_000n,
      priority: 2,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 200_000_000n);

    const preview = await harness.container.splits.preview(user.userId);
    expect(preview.canRun).toBe(false);
    expect(preview.blockedReason).toMatch(/per-transfer limit/);

    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/splits/run-now',
      headers: { ...user.headers, 'idempotency-key': 'over-transfer-limit-1' },
      payload: { salaryPaymentId: paymentId },
    });
    expect(response.statusCode).toBe(422);
    const error = response.json().error;
    expect(error.code).toBe('limit_exceeded');
    expect(error.details).toEqual({
      reason: 'transfer_limit_exceeded',
      requested: over.toString(),
      limit: VERIFIED_TIER_LIMITS.maxPerTransferMinor.toString(),
    });

    // Whole split is held — no partial allocation, no execution, no money moved.
    expect(await db.select().from(splitExecutions)).toHaveLength(0);
    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(200_000_000n);
    expect(balances.wallets.get(wallet.id) ?? 0n).toBe(0n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('holds an automatic split above the limit, notifies the user once, and never partially pays', async () => {
    const user = await seedUser(harness);
    const beneficiary = await createBeneficiary(user.userId, {
      name: 'Landlord',
      accountNumber: '0123456785',
    });
    const over = VERIFIED_TIER_LIMITS.maxPerTransferMinor + 1n;
    await createRule(user.userId, {
      name: 'Landlord',
      destinationType: 'beneficiary',
      destinationId: beneficiary.id,
      method: 'fixed',
      value: over,
      priority: 1,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 200_000_000n);

    const first = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'auto',
    });
    expect(first.execution).toBeNull();
    expect(first.reason).toBe('limit_exceeded');

    const second = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'auto',
    });
    expect(second.execution).toBeNull();
    expect(second.reason).toBe('limit_exceeded');

    expect(await db.select().from(splitExecutions)).toHaveLength(0);
    const held = await notificationRows(user.userId, 'limit_exceeded');
    expect(held).toHaveLength(1);
    expect(held[0]!.body).toMatch(/remains in the collection account/);

    const emails = await db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.template, 'limit_exceeded'));
    expect(emails).toHaveLength(1);
    expect(emails[0]!.toEmail).toBe(user.email);

    const balances = await harness.container.ledger.getUserBalances(db, user.userId);
    expect(balances.salary).toBe(200_000_000n);
    expect(balances.inFlight).toBe(0n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('blocks a second split in a pay cycle when prior allocations exceed the remaining cycle headroom', async () => {
    const user = await seedUser(harness);
    const wallets = await Promise.all(
      ['A', 'B'].map((name) => createWallet(user.userId, { name })),
    );
    await createRule(user.userId, {
      name: 'A',
      destinationType: 'wallet',
      destinationId: wallets[0]!.id,
      method: 'fixed',
      value: 300_000_000n,
      priority: 1,
    });
    const firstPayment = await createSalaryPayment(harness, user.userId, 1_000_000_000n);
    const firstRun = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: firstPayment,
      trigger: 'manual',
      idempotencyKey: 'user:cycle-first',
    });
    expect(firstRun.execution).not.toBeNull();
    const cycleKey = (
      await db
        .select({ payCycleKey: splitExecutions.payCycleKey })
        .from(splitExecutions)
        .where(eq(splitExecutions.id, firstRun.execution!.id))
    )[0]!.payCycleKey;

    // A second salary in the same cycle with a 3m rule would total 6m > 5m cap.
    // Manual execution refuses with a structured limit error and creates nothing.
    const secondPayment = await createSalaryPayment(harness, user.userId, 1_000_000_000n);
    await expect(
      harness.container.splits.execute({
        userId: user.userId,
        salaryPaymentId: secondPayment,
        trigger: 'manual',
        idempotencyKey: 'user:cycle-second',
      }),
    ).rejects.toMatchObject({
      code: 'limit_exceeded',
      details: {
        reason: 'cycle_limit_exceeded',
        requested: '600000000',
        limit: VERIFIED_TIER_LIMITS.maxPerCycleMinor.toString(),
      },
    });

    // Manual route surfaces the structured error.
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/splits/run-now',
      headers: { ...user.headers, 'idempotency-key': 'cycle-route-key-1' },
      payload: { salaryPaymentId: secondPayment },
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('limit_exceeded');
    expect(response.json().error.details.reason).toBe('cycle_limit_exceeded');

    // The second payment was never allocated to (only its incoming salary credit exists).
    const secondTransactions = await db
      .select({ type: transactions.type })
      .from(transactions)
      .where(eq(transactions.salaryPaymentId, secondPayment));
    expect(secondTransactions.map((t) => t.type)).toEqual(['salary_in']);
    expect(cycleKey).toMatch(/^\d{4}-\d{2}$/);
    expect((await verifyLedger(db)).ok).toBe(true);
  });
});

describe('monthly summary notifications', () => {
  const feb2026 = new Date('2026-03-01T00:30:00Z');

  async function seedActivityIn(userId: string, iso: string) {
    await db.execute(
      sql`update salary_payments set confirmed_at = ${iso}::timestamptz, created_at = ${iso}::timestamptz where user_id = ${userId}`,
    );
    await db.execute(
      sql`update transactions set created_at = ${iso}::timestamptz where user_id = ${userId}`,
    );
    await db.execute(
      sql`update split_executions set created_at = ${iso}::timestamptz where user_id = ${userId}`,
    );
  }

  it('sends one summary per user for the completed month and is idempotent on repeat', async () => {
    const user = await seedUser(harness);
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 20_000_000n,
      priority: 1,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 60_000_000n);
    await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'manual',
      idempotencyKey: 'user:summary-run',
    });
    await seedActivityIn(user.userId, '2026-02-10T10:00:00Z');

    expect(await harness.container.scheduler.sendMonthlySummaries(feb2026)).toBe(1);
    expect(await harness.container.scheduler.sendMonthlySummaries(feb2026)).toBe(0);

    const rows = await notificationRows(user.userId, 'monthly_summary');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe('Your February 2026 PaySplit summary');
    expect(rows[0]!.body).toContain('₦600,000.00 salary received');
    expect(rows[0]!.body).toContain('₦200,000.00 saved to wallets');
    expect(rows[0]!.body).toContain('₦400,000.00 left unallocated');

    const emails = await db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.template, 'monthly_summary'));
    expect(emails).toHaveLength(1);
    expect(emails[0]!.subject).toBe('Your February 2026 PaySplit summary');
  });

  it('ignores activity from the current month and sends nothing for a month with no activity', async () => {
    const user = await seedUser(harness);
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 5_000_000n,
      priority: 1,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 20_000_000n);
    await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'manual',
      idempotencyKey: 'user:summary-current',
    });
    // Activity happened in the current month (December 2026 in the test clock).
    const marchSummary = new Date('2026-04-01T00:30:00Z');
    expect(await harness.container.scheduler.sendMonthlySummaries(feb2026)).toBe(0);
    expect(await harness.container.scheduler.sendMonthlySummaries(marchSummary)).toBe(0);
    expect(await notificationRows(user.userId, 'monthly_summary')).toHaveLength(0);

    // On 1 January 2027 the summary covers December 2026 and finds the activity.
    expect(
      await harness.container.scheduler.sendMonthlySummaries(new Date('2027-01-01T00:30:00Z')),
    ).toBe(1);
    const rows = await notificationRows(user.userId, 'monthly_summary');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe('Your December 2026 PaySplit summary');
  });

  it('keeps the in-app summary while honouring the summary email opt-out', async () => {
    const user = await seedUser(harness);
    await db.execute(
      sql`update profiles set notify_summaries = false where user_id = ${user.userId}`,
    );
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 5_000_000n,
      priority: 1,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 20_000_000n);
    await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'manual',
      idempotencyKey: 'user:summary-optout',
    });
    await seedActivityIn(user.userId, '2026-02-10T10:00:00Z');

    expect(await harness.container.scheduler.sendMonthlySummaries(feb2026)).toBe(1);
    expect(await notificationRows(user.userId, 'monthly_summary')).toHaveLength(1);
    const emails = await db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.template, 'monthly_summary'));
    expect(emails).toHaveLength(0);
  });

  it('uses the user timezone to decide which month a payment falls in', async () => {
    const user = await seedUser(harness);
    await db.execute(
      sql`update profiles set timezone = 'Pacific/Auckland' where user_id = ${user.userId}`,
    );
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 5_000_000n,
      priority: 1,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 20_000_000n);
    await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: paymentId,
      trigger: 'manual',
      idempotencyKey: 'user:summary-tz',
    });
    // 2026-02-28T23:30Z is already 1 March in Auckland (UTC+13).
    await seedActivityIn(user.userId, '2026-02-28T23:30:00Z');

    // On 1 March UTC, February has no activity for this user.
    expect(await harness.container.scheduler.sendMonthlySummaries(feb2026)).toBe(0);
    // On 1 April UTC, the activity belongs to March.
    expect(
      await harness.container.scheduler.sendMonthlySummaries(new Date('2026-04-01T00:30:00Z')),
    ).toBe(1);
  });
});
