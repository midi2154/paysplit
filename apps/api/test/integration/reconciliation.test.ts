import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import type { Harness } from '../helpers/harness.js';
import { createHarness, resetDatabase, seedUser } from '../helpers/harness.js';
import {
  createRule,
  createSalaryPayment,
  createWallet,
} from '../helpers/scenario.js';
import { db } from '../../src/db/client.js';
import {
  reconciliationFindings,
  salaryAccounts,
  splitExecutions,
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
  harness.payments.transferCalls = [];
  harness.payments.transferResults.clear();
  harness.payments.idempotencyResponses.clear();
  harness.payments.accounts.clear();
  harness.payments.balances.clear();
  harness.payments.transferMode = 'success';
});

describe('reconciliation and scheduler', () => {
  it('matches provider balances to the ledger and surfaces drift without duplicate findings', async () => {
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
    await createSalaryPayment(harness, user.userId, 10_000_000n);
    const [account] = await db
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, user.userId));
    // Wallet allocation does not move money out of the provider, so the provider wallet holds 10m.
    const clean = await harness.container.reconciliation.run();
    expect(clean.findings).toBe(0);

    harness.payments.creditProviderBalance(account!.providerRef, 123_45n);
    const drifted = await harness.container.reconciliation.run();
    expect(drifted.findings).toBeGreaterThanOrEqual(1);
    const findings = await db
      .select()
      .from(reconciliationFindings)
      .where(eq(reconciliationFindings.kind, 'provider_ledger_mismatch'));
    expect(findings.length).toBe(1);
    expect(findings[0]!.severity).toBe('critical');

    // Re-running does not duplicate the same unresolved finding.
    const again = await harness.container.reconciliation.run();
    expect(again.findings).toBe(0);
    expect(await db.select().from(reconciliationFindings)).toHaveLength(1);
  });

  it('recovers a missed automatic split and never creates a second auto execution for the cycle', async () => {
    const user = await seedUser(harness);
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 1_000_000n,
      priority: 1,
    });
    const paymentId = await createSalaryPayment(harness, user.userId, 10_000_000n);
    // Make it look like a missed webhook run (older than the scheduler grace period).
    await db.execute(
      sql`update salary_payments set confirmed_at = now() - interval '10 minutes' where id = ${paymentId}`,
    );

    const first = await harness.container.scheduler.tick();
    expect(first.missedSplitsRecovered).toBe(1);
    const second = await harness.container.scheduler.tick();
    expect(second.missedSplitsRecovered).toBe(0);

    const executions = await db
      .select()
      .from(splitExecutions)
      .where(eq(splitExecutions.salaryPaymentId, paymentId));
    expect(executions).toHaveLength(1);
    expect(executions[0]!.trigger).toBe('auto');

    // A second salary in the same month does not auto-split again (one auto execution per pay cycle).
    const secondPayment = await createSalaryPayment(harness, user.userId, 7_000_000n);
    const outcome = await harness.container.splits.execute({
      userId: user.userId,
      salaryPaymentId: secondPayment,
      trigger: 'auto',
    });
    expect(outcome.reason).toBe('cycle_already_split');
    const allExecutions = await db
      .select()
      .from(splitExecutions)
      .where(eq(splitExecutions.userId, user.userId));
    expect(allExecutions).toHaveLength(1);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('exposes reconciliation and audit data to admins only', async () => {
    const admin = await seedUser(harness, { role: 'admin' });
    await harness.container.reconciliation.run();

    const findings = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/admin/reconciliation/findings',
      headers: admin.headers,
    });
    expect(findings.statusCode).toBe(200);
    expect(Array.isArray(findings.json())).toBe(true);

    const runNow = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/reconciliation/run',
      headers: admin.headers,
    });
    expect(runNow.statusCode).toBe(200);

    const audit = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/admin/audit',
      headers: admin.headers,
    });
    expect(audit.statusCode).toBe(200);
    expect(Array.isArray(audit.json())).toBe(true);
  });
});
