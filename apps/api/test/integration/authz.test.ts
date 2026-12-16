import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { Harness } from '../helpers/harness.js';
import { createHarness, resetDatabase, seedUser } from '../helpers/harness.js';
import {
  createBeneficiary,
  createRule,
  createSalaryPayment,
  createWallet,
} from '../helpers/scenario.js';
import { db } from '../../src/db/client.js';
import { kycVerifications, transactions } from '../../src/db/schema.js';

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

describe('authorization and KYC gating', () => {
  it('blocks restricted financial actions for a user without approved KYC via direct API calls', async () => {
    const user = await seedUser(harness, { kyc: 'not_started', withAccount: false });
    const wallet = await createWallet(user.userId, { name: 'Savings' });
    const rule = await createRule(user.userId, {
      name: 'Savings',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 1_000_000n,
      priority: 1,
      status: 'draft',
    });

    const activate = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/rules/${rule.id}/activate`,
      headers: user.headers,
      payload: {},
    });
    expect(activate.statusCode).toBe(403);
    expect(activate.json().error.code).toBe('kyc_required');

    const runNow = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/splits/run-now',
      headers: { ...user.headers, 'idempotency-key': 'gate-key-12345' },
      payload: {},
    });
    expect(runNow.statusCode).toBe(403);
    expect(runNow.json().error.code).toBe('kyc_required');

    const move = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/wallets/${wallet.id}/move-to-salary`,
      headers: { ...user.headers, 'idempotency-key': 'gate-key-67890' },
      payload: { amount: '1000' },
    });
    expect(move.statusCode).toBe(403);
    expect(move.json().error.code).toBe('kyc_required');
  });

  it('blocks profile updates until the email is verified', async () => {
    const user = await seedUser(harness, {
      kyc: 'not_started',
      withAccount: false,
      emailVerified: false,
    });
    const response = await harness.app.inject({
      method: 'PUT',
      url: '/api/v1/profile',
      headers: user.headers,
      payload: { country: 'NG', phone: '08012345678' },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('email_not_verified');
  });

  it('enforces object-level authorization (IDOR) on wallets, rules, transactions and splits', async () => {
    const owner = await seedUser(harness);
    const attacker = await seedUser(harness);
    const wallet = await createWallet(owner.userId, { name: 'Owner wallet' });
    const beneficiary = await createBeneficiary(owner.userId);
    const rule = await createRule(owner.userId, {
      name: 'Owner rule',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 5_000_000n,
      priority: 1,
    });
    const salaryPaymentId = await createSalaryPayment(harness, owner.userId, 10_000_000n);
    const { execution } = await harness.container.splits.execute({
      userId: owner.userId,
      salaryPaymentId,
      trigger: 'auto',
    });
    const [transaction] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.executionId, execution!.id));

    const attempts = [
      { method: 'GET', url: `/api/v1/wallets/${wallet.id}` },
      { method: 'PATCH', url: `/api/v1/wallets/${wallet.id}`, payload: { name: 'Hijacked' } },
      { method: 'DELETE', url: `/api/v1/wallets/${wallet.id}` },
      { method: 'GET', url: `/api/v1/beneficiaries/${beneficiary.id}` },
      { method: 'DELETE', url: `/api/v1/beneficiaries/${beneficiary.id}` },
      { method: 'GET', url: `/api/v1/rules/${rule.id}` },
      { method: 'PATCH', url: `/api/v1/rules/${rule.id}`, payload: { priority: 2 } },
      { method: 'GET', url: `/api/v1/transactions/${transaction!.id}` },
      { method: 'GET', url: `/api/v1/transactions/${transaction!.id}/receipt.pdf` },
      { method: 'GET', url: `/api/v1/splits/${execution!.id}` },
      { method: 'GET', url: `/api/v1/salary-payments/${salaryPaymentId}` },
    ] as const;

    for (const attempt of attempts) {
      const response = await harness.app.inject({
        method: attempt.method as any,
        url: attempt.url,
        headers: attacker.headers,
        ...(('payload' in attempt && attempt.payload) ? { payload: attempt.payload } : {}),
      });
      expect(response.statusCode, `${attempt.method} ${attempt.url}`).toBe(404);
    }
  });

  it('masks beneficiary account numbers in API responses', async () => {
    const user = await seedUser(harness);
    const beneficiary = await createBeneficiary(user.userId, { accountNumber: '0123456789' });
    const response = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/beneficiaries/${beneficiary.id}`,
      headers: user.headers,
    });
    expect(response.statusCode).toBe(200);
    const json = response.json();
    expect(json.accountNumberMasked).toBe('******6789');
    expect(JSON.stringify(json)).not.toContain('0123456789');
  });

  it('protects admin routes from normal users and enforces pay-in eligibility', async () => {
    const normal = await seedUser(harness, { kyc: 'not_started', withAccount: false });
    const admin = await seedUser(harness, { role: 'admin' });
    const unverifiedTarget = await seedUser(harness, { kyc: 'not_started', withAccount: false });

    const forbidden = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/admin/overview',
      headers: normal.headers,
    });
    expect(forbidden.statusCode).toBe(403);

    const overview = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/admin/overview',
      headers: admin.headers,
    });
    expect(overview.statusCode).toBe(200);

    const payIn = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/admin/pay-ins',
      headers: { ...admin.headers, 'idempotency-key': 'admin-ineligible-1' },
      payload: { userId: unverifiedTarget.userId, amount: '1000000' },
    });
    expect(payIn.statusCode).toBe(422);
    expect(payIn.json().error.code).toBe('provider_rejected');
  });

  it('approves KYC with a provider result and provisions the salary account', async () => {
    const user = await seedUser(harness, { kyc: 'not_started', withAccount: false });
    harness.verification.mode = 'approved';
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/kyc',
      headers: user.headers,
      payload: {
        country: 'NG',
        idType: 'bvn',
        idNumber: '22222222222',
        selfieImage: Buffer.from('x'.repeat(256)).toString('base64'),
        consent: true,
      },
      remoteAddress: '10.1.0.1',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().kyc.status).toBe('approved');
    expect(response.json().salaryAccount.status).toBe('active');
    expect(response.json().salaryAccount.accountNumber).toHaveLength(10);

    const [kycRow] = await db
      .select()
      .from(kycVerifications)
      .where(eq(kycVerifications.userId, user.userId));
    expect(kycRow!.identifierEnc).toBeNull();
    expect(kycRow!.maskedIdentifier).toBe('********222');

    const wallet = await createWallet(user.userId, { name: 'Now allowed' });
    const rule = await createRule(user.userId, {
      name: 'Now allowed',
      destinationType: 'wallet',
      destinationId: wallet.id,
      method: 'fixed',
      value: 100_000n,
      priority: 1,
      status: 'draft',
    });
    const activate = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/rules/${rule.id}/activate`,
      headers: user.headers,
      payload: {},
    });
    expect(activate.statusCode).toBe(200);
    expect(activate.json().status).toBe('active');
  });

  it('rejects unsupported international KYC explicitly instead of faking approval', async () => {
    const user = await seedUser(harness, { kyc: 'not_started', withAccount: false });
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/kyc',
      headers: user.headers,
      payload: {
        country: 'GB',
        idType: 'bvn',
        idNumber: '22222222222',
        selfieImage: Buffer.from('x'.repeat(256)).toString('base64'),
        consent: true,
      },
      remoteAddress: '10.1.0.2',
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('unsupported_region');
  });
});
