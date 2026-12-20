import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { Harness } from '../helpers/harness.js';
import {
  cookieHeader,
  createHarness,
  parseCookies,
  resetDatabase,
  seedUser,
  verificationTokenFor,
} from '../helpers/harness.js';
import { db } from '../../src/db/client.js';
import { transactions, users } from '../../src/db/schema.js';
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
  harness.payments.creditMode = 'confirmed';
});

describe('API end-to-end', () => {
  it('runs signup -> verification -> KYC -> account -> destinations -> rules -> pay-in -> split -> history, receipts and statements', async () => {
    const email = 'e2e@example.com';
    const password = 'E2E-Password-2026!';
    const register = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        firstName: 'Ada',
        lastName: 'Obi',
        email,
        password,
        confirmPassword: password,
        acceptTerms: true,
      },
      remoteAddress: '10.2.0.1',
    });
    expect(register.statusCode).toBe(201);

    const verificationToken = await verificationTokenFor(email);
    const verify = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-email',
      payload: { token: verificationToken },
    });
    expect(verify.statusCode).toBe(200);
    const cookies = parseCookies(verify.headers['set-cookie']);
    const headers = {
      cookie: cookieHeader(cookies),
      'x-csrf-token': cookies.ps_csrf!,
    };

    const profile = await harness.app.inject({
      method: 'PUT',
      url: '/api/v1/profile',
      headers,
      payload: { country: 'NG', phone: '08012345678', timezone: 'Africa/Lagos' },
    });
    expect(profile.statusCode).toBe(200);
    expect(profile.json().profile.phone).toBe('+2348012345678');

    const walletResponse = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/wallets',
      headers,
      payload: { name: 'Savings', category: 'savings', targetAmount: '50000000' },
    });
    expect(walletResponse.statusCode).toBe(201);
    const wallet = walletResponse.json();

    const beneficiaryResponse = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/beneficiaries',
      headers,
      payload: {
        name: 'Mother',
        category: 'family',
        bankCode: '058',
        bankName: 'GTBank',
        accountNumber: '0123456789',
        accountName: 'ADA OBI',
      },
    });
    expect(beneficiaryResponse.statusCode).toBe(201);
    const beneficiary = beneficiaryResponse.json();
    expect(beneficiary.accountNumberMasked).toBe('******6789');

    const kyc = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/kyc',
      headers,
      payload: {
        country: 'NG',
        idType: 'bvn',
        idNumber: '22222222222',
        selfieImage: Buffer.from('selfie'.repeat(100)).toString('base64'),
        consent: true,
      },
      remoteAddress: '10.2.0.2',
    });
    expect(kyc.statusCode).toBe(200);
    expect(kyc.json().kyc.status).toBe('approved');
    expect(kyc.json().salaryAccount.status).toBe('active');

    const walletRule = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/rules',
      headers,
      payload: {
        name: 'Savings rule',
        destinationType: 'wallet',
        destinationId: wallet.id,
        method: 'fixed',
        value: '10000000',
        priority: 1,
        activate: true,
      },
    });
    expect(walletRule.statusCode).toBe(201);
    expect(walletRule.json().status).toBe('active');

    const beneficiaryRule = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/rules',
      headers,
      payload: {
        name: 'Mother rule',
        destinationType: 'beneficiary',
        destinationId: beneficiary.id,
        method: 'fixed',
        value: '5000000',
        priority: 2,
        activate: true,
      },
    });
    expect(beneficiaryRule.statusCode).toBe(201);

    const admin = await seedUser(harness, { role: 'admin', email: 'admin-e2e@example.com' });
    const payIn = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/pay-ins',
      headers: { ...admin.headers, 'idempotency-key': 'e2e-pay-in-0001' },
      payload: { userId: (await currentUserId(email))!, amount: '60000000', note: 'E2E salary' },
    });
    expect(payIn.statusCode).toBe(201);
    const payInBody = payIn.json();
    expect(payInBody.payment.amount).toBe('60000000');
    expect(payInBody.execution.status).toBe('pending');
    expect(payInBody.execution.items).toHaveLength(2);

    const processed = await harness.container.runner.run(20);
    expect(processed.failed).toBe(0);

    const executionId = payInBody.execution.id as string;
    const execution = await harness.container.splits.get(
      (await currentUserId(email))!,
      executionId,
    );
    expect(execution.status).toBe('successful');
    expect(execution.items.map((item) => item.status)).toEqual(['allocated', 'success']);

    const dashboard = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/dashboard',
      headers,
    });
    expect(dashboard.statusCode).toBe(200);
    const summary = dashboard.json();
    expect(summary.salaryBalance).toBe('45000000');
    expect(summary.walletBalance).toBe('10000000');
    expect(summary.inFlight).toBe('0');
    expect(summary.salaryReceivedPeriod).toBe('60000000');
    expect(summary.onboarding).toMatchObject({
      emailVerified: true,
      profileComplete: true,
      kycApproved: true,
      salaryAccountActive: true,
      hasWallet: true,
      hasBeneficiary: true,
      hasActiveRule: true,
    });
    expect(summary.canRunNow).toBe(true);
    expect(summary.recentExecutions).toHaveLength(1);
    expect(summary.salaryAccount.accountNumber).toHaveLength(10);

    const history = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/transactions?limit=50',
      headers,
    });
    expect(history.statusCode).toBe(200);
    const items = history.json().items as Array<{ id: string; type: string; status: string }>;
    expect(items.map((item) => item.type)).toEqual(
      expect.arrayContaining(['salary_in', 'wallet_allocation', 'beneficiary_transfer']),
    );
    expect(items.find((item) => item.type === 'beneficiary_transfer')!.status).toBe('success');

    const filtered = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/transactions?type=salary_in&search=Salary',
      headers,
    });
    expect(filtered.json().items).toHaveLength(1);

    const receipt = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/transactions/${items.find((item) => item.type === 'wallet_allocation')!.id}/receipt.pdf`,
      headers,
    });
    expect(receipt.statusCode).toBe(200);
    expect(receipt.headers['content-type']).toContain('application/pdf');
    expect((receipt.rawPayload as Buffer).subarray(0, 4).toString()).toBe('%PDF');

    const today = new Date();
    const from = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-01`;
    const to = today.toISOString().slice(0, 10);
    const statementResponse = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/statements?from=${from}&to=${to}&format=csv`,
      headers,
    });
    expect(statementResponse.statusCode).toBe(200);
    expect(statementResponse.headers['content-type']).toContain('text/csv');
    const csv = statementResponse.body;
    expect(csv).toContain('Salary received');
    expect(csv).toContain('600000.00');

    const statement = await harness.container.transactions.statement(
      (await currentUserId(email))!,
      from,
      to,
    );
    expect(statement.totalSalaryReceived).toBe('60000000');
    expect(statement.totalAllocatedToWallets).toBe('10000000');
    expect(statement.totalTransferredToBeneficiaries).toBe('5000000');
    expect(statement.closingBalance).toBe('45000000');
    expect(statement.rows.length).toBe(items.length);

    const pdfStatement = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/statements?from=${from}&to=${to}&format=pdf`,
      headers,
    });
    expect(pdfStatement.statusCode).toBe(200);
    expect((pdfStatement.rawPayload as Buffer).subarray(0, 4).toString()).toBe('%PDF');

    const splits = await harness.app.inject({ method: 'GET', url: '/api/v1/splits', headers });
    expect(splits.json().items).toHaveLength(1);
    expect(splits.json().items[0].status).toBe('successful');

    const notifications = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/notifications',
      headers,
    });
    const notificationTypes = (notifications.json().items as Array<{ type: string }>).map(
      (row) => row.type,
    );
    expect(notificationTypes).toEqual(
      expect.arrayContaining(['salary_received', 'split_executed', 'transfer_receipt']),
    );

    // Second pay-in is underfunded for the second rule: whole-rule skip, partial execution.
    const second = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/pay-ins',
      headers: { ...admin.headers, 'idempotency-key': 'e2e-pay-in-0002' },
      payload: { userId: (await currentUserId(email))!, amount: '12000000' },
    });
    expect(second.statusCode).toBe(201);
    const secondExecution = second.json().execution;
    expect(secondExecution.status).toBe('partially_completed');
    const skipped = secondExecution.items.find(
      (item: any) => item.status === 'skipped_insufficient_funds',
    );
    expect(skipped).toBeTruthy();
    expect(skipped.requested).toBe('5000000');
    expect(skipped.availableAtEvaluation).toBe('2000000');

    // Data export must serialise every bigint money column as a decimal string.
    const exported = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/profile/export',
      headers,
    });
    expect(exported.statusCode).toBe(200);
    const exportBody = exported.json();
    expect(exportBody.user.email).toBe(email);
    expect(exportBody.wallets).toHaveLength(1);
    expect(exportBody.wallets[0].targetMinor).toBe('50000000');
    expect(JSON.stringify(exportBody).includes('idNumber')).toBe(false);

    // An unverified user calling a restricted endpoint directly is rejected.
    const unverified = await seedUser(harness, { kyc: 'not_started', withAccount: false });
    const blocked = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/splits/run-now',
      headers: { ...unverified.headers, 'idempotency-key': 'e2e-unverified-1' },
      payload: {},
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().error.code).toBe('kyc_required');

    const ledgerResult = await verifyLedger(db);
    expect(ledgerResult.ok).toBe(true);
    expect(ledgerResult.issues).toEqual([]);

    const finalBalances = await harness.container.ledger.getUserBalances(
      db,
      (await currentUserId(email))!,
    );
    const salaryTransactions = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, (await currentUserId(email))!));
    expect(salaryTransactions.filter((row) => row.type === 'salary_in')).toHaveLength(2);
    expect(finalBalances.salary).toBe(47_000_000n);
    expect(finalBalances.wallets.get(wallet.id)).toBe(20_000_000n);
  });
});

async function currentUserId(email: string): Promise<string | null> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return row?.id ?? null;
}
