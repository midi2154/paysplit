import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Harness } from './harness.js';
import { db } from '../../src/db/client.js';
import {
  beneficiaries,
  salaryAccounts,
  splitRules,
  wallets,
} from '../../src/db/schema.js';
import { encryptField, sha256 } from '../../src/application/crypto.js';
import { maskIdentifier } from '../../src/logger.js';

export async function createWallet(
  userId: string,
  input: { name: string; category?: string; targetAmount?: bigint | null } = {
    name: 'Savings',
  },
) {
  const [row] = await db
    .insert(wallets)
    .values({
      userId,
      name: input.name,
      category: input.category ?? 'savings',
      targetMinor: input.targetAmount ?? null,
    })
    .returning();
  return row!;
}

export async function createBeneficiary(
  userId: string,
  input: {
    name?: string;
    bankCode?: string;
    accountNumber?: string;
    category?: string;
  } = {},
) {
  const accountNumber = input.accountNumber ?? '0123456789';
  const bankCode = input.bankCode ?? '058';
  const [row] = await db
    .insert(beneficiaries)
    .values({
      userId,
      name: input.name ?? 'Mother',
      category: input.category ?? 'family',
      bankCode,
      bankName: 'GTBank',
      accountNumberEnc: encryptField(accountNumber),
      accountNumberHash: sha256(`${bankCode}:${accountNumber}`),
      accountNumberMasked: maskIdentifier(accountNumber),
      accountName: 'ADA OBI',
      narration: 'Family support',
    })
    .returning();
  return row!;
}

export async function createRule(
  userId: string,
  input: {
    name: string;
    destinationType: 'wallet' | 'beneficiary';
    destinationId: string;
    method: 'fixed' | 'percentage';
    value: bigint;
    priority: number;
    status?: 'draft' | 'active' | 'paused';
  },
) {
  const [row] = await db
    .insert(splitRules)
    .values({
      userId,
      name: input.name,
      destinationType: input.destinationType,
      walletId: input.destinationType === 'wallet' ? input.destinationId : null,
      beneficiaryId: input.destinationType === 'beneficiary' ? input.destinationId : null,
      method: input.method,
      value: input.value,
      priority: input.priority,
      status: input.status ?? 'active',
    })
    .returning();
  return row!;
}

export async function createSalaryPayment(
  harness: Harness,
  userId: string,
  amountMinor: bigint,
  options: { eventId?: string; providerRef?: string } = {},
): Promise<string> {
  const [account] = await db
    .select()
    .from(salaryAccounts)
    .where(eq(salaryAccounts.userId, userId))
    .limit(1);
  if (!account) throw new Error('User has no salary account');
  const eventId = options.eventId ?? `evt_${randomUUID()}`;
  const providerRef = options.providerRef ?? `ref_${randomUUID()}`;
  harness.payments.creditProviderBalance(account.providerRef, amountMinor);
  const result = await db.transaction((tx) =>
    harness.container.salary.recordConfirmedSalary(tx, {
      userId,
      eventId,
      providerRef,
      amountMinor,
      feeMinor: 0n,
    }),
  );
  return result.paymentId;
}
