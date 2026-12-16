import { and, desc, eq, sql } from 'drizzle-orm';
import type { Beneficiary, BeneficiaryCategory, RuleSummary } from '@paysplit/shared';
import { db } from '../db/client.js';
import { beneficiaries, splitRules, transactions } from '../db/schema.js';
import type { PaymentProvider } from '../ports/payment-provider.js';
import { ProviderError } from '../ports/provider-errors.js';
import { audit } from './audit.js';
import { encryptField, sha256 } from './crypto.js';
import { Errors } from './errors.js';
import { maskIdentifier } from '../logger.js';
import { ruleSummary } from './wallet-service.js';

type BeneficiaryRow = typeof beneficiaries.$inferSelect;

function toDto(row: BeneficiaryRow, rule: RuleSummary | null): Beneficiary {
  return {
    id: row.id,
    name: row.name,
    category: row.category as BeneficiaryCategory,
    bankCode: row.bankCode,
    bankName: row.bankName,
    accountNumberMasked: row.accountNumberMasked,
    accountName: row.accountName,
    narration: row.narration,
    removedAt: row.removedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    rule,
  };
}

export class BeneficiaryService {
  constructor(private readonly payments: PaymentProvider) {}

  private async ruleFor(beneficiaryId: string): Promise<RuleSummary | null> {
    const [row] = await db
      .select()
      .from(splitRules)
      .where(
        and(eq(splitRules.beneficiaryId, beneficiaryId), sql`${splitRules.status} <> 'deleted'`),
      )
      .limit(1);
    return row ? ruleSummary(row) : null;
  }

  async lookup(
    userId: string,
    input: { bankCode: string; accountNumber: string },
  ): Promise<{ accountName: string; bankName: string | null; accountNumberMasked: string }> {
    void userId;
    try {
      const resolved = await this.payments.resolveAccount(input.bankCode, input.accountNumber);
      return {
        accountName: resolved.accountName,
        bankName: resolved.bankName,
        accountNumberMasked: maskIdentifier(resolved.accountNumber),
      };
    } catch (error) {
      if (error instanceof ProviderError && error.kind === 'http') {
        throw Errors.providerRejected(
          error.code === 'invalid_recipient'
            ? 'We could not find an account with those details'
            : 'The bank could not verify that account',
        );
      }
      throw Errors.providerUnavailable();
    }
  }

  async list(userId: string): Promise<Beneficiary[]> {
    const rows = await db
      .select()
      .from(beneficiaries)
      .where(and(eq(beneficiaries.userId, userId), sql`${beneficiaries.removedAt} is null`))
      .orderBy(desc(beneficiaries.createdAt));
    return Promise.all(rows.map(async (row) => toDto(row, await this.ruleFor(row.id))));
  }

  async get(userId: string, id: string): Promise<Beneficiary> {
    const [row] = await db
      .select()
      .from(beneficiaries)
      .where(and(eq(beneficiaries.id, id), eq(beneficiaries.userId, userId)))
      .limit(1);
    if (!row) throw Errors.notFound('Beneficiary');
    return toDto(row, await this.ruleFor(row.id));
  }

  async create(
    userId: string,
    input: {
      name: string;
      category: string;
      bankCode: string;
      bankName: string;
      accountNumber: string;
      narration?: string;
    },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<Beneficiary> {
    let resolved;
    try {
      resolved = await this.payments.resolveAccount(input.bankCode, input.accountNumber);
    } catch (error) {
      if (error instanceof ProviderError && error.kind === 'http') {
        throw Errors.providerRejected(
          error.code === 'invalid_recipient'
            ? 'We could not find an account with those details'
            : 'The bank could not verify that account',
        );
      }
      throw Errors.providerUnavailable();
    }
    try {
      const [row] = await db
        .insert(beneficiaries)
        .values({
          userId,
          name: input.name.trim(),
          category: input.category,
          bankCode: input.bankCode,
          bankName: resolved.bankName ?? input.bankName,
          accountNumberEnc: encryptField(input.accountNumber),
          accountNumberHash: sha256(`${input.bankCode}:${input.accountNumber}`),
          accountNumberMasked: maskIdentifier(input.accountNumber),
          accountName: resolved.accountName,
          narration: input.narration?.trim() || null,
        })
        .returning();
      await audit(db, {
        actorId: userId,
        actorRole: 'user',
        action: 'beneficiary.created',
        entity: 'beneficiary',
        entityId: row!.id,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        meta: { bankCode: input.bankCode, masked: maskIdentifier(input.accountNumber) },
      });
      return toDto(row!, null);
    } catch (error: any) {
      if (error?.code === '23505') {
        throw Errors.conflict('That beneficiary already exists');
      }
      throw error;
    }
  }

  async update(
    userId: string,
    id: string,
    input: {
      name?: string;
      category?: string;
      bankCode?: string;
      bankName?: string;
      accountNumber?: string;
      narration?: string;
    },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<Beneficiary> {
    const [existing] = await db
      .select()
      .from(beneficiaries)
      .where(and(eq(beneficiaries.id, id), eq(beneficiaries.userId, userId)))
      .limit(1);
    if (!existing || existing.removedAt) throw Errors.notFound('Beneficiary');

    const updates: Partial<typeof beneficiaries.$inferInsert> = { updatedAt: new Date() };
    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.category !== undefined) updates.category = input.category;
    if (input.narration !== undefined) updates.narration = input.narration.trim() || null;

    if (input.bankCode || input.accountNumber) {
      const bankCode = input.bankCode ?? existing.bankCode;
      // Account numbers are encrypted at rest; a change requires the full new number.
      if (!input.accountNumber) {
        throw Errors.validation('Enter the account number to change bank details');
      }
      let resolved;
      try {
        resolved = await this.payments.resolveAccount(bankCode, input.accountNumber);
      } catch (error) {
        if (error instanceof ProviderError && error.kind === 'http') {
          throw Errors.providerRejected('The bank could not verify those account details');
        }
        throw Errors.providerUnavailable();
      }
      updates.bankCode = bankCode;
      updates.bankName = resolved.bankName ?? input.bankName ?? existing.bankName;
      updates.accountNumberEnc = encryptField(input.accountNumber);
      updates.accountNumberHash = sha256(`${bankCode}:${input.accountNumber}`);
      updates.accountNumberMasked = maskIdentifier(input.accountNumber);
      updates.accountName = resolved.accountName;
    }

    const [row] = await db
      .update(beneficiaries)
      .set(updates)
      .where(eq(beneficiaries.id, id))
      .returning();
    await audit(db, {
      actorId: userId,
      actorRole: 'user',
      action: 'beneficiary.updated',
      entity: 'beneficiary',
      entityId: id,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
    return toDto(row!, await this.ruleFor(id));
  }

  async remove(
    userId: string,
    id: string,
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<void> {
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(beneficiaries)
        .where(and(eq(beneficiaries.id, id), eq(beneficiaries.userId, userId)))
        .limit(1)
        .for('update');
      if (!existing || existing.removedAt) throw Errors.notFound('Beneficiary');
      const [pending] = await tx
        .select({ count: sql<string>`count(*)` })
        .from(transactions)
        .where(
          and(
            eq(transactions.beneficiaryId, id),
            sql`${transactions.status} in ('pending','unknown','retrying')`,
          ),
        );
      if (BigInt(pending?.count ?? 0) > 0n) {
        throw Errors.conflict('This beneficiary has a transfer in progress');
      }
      await tx
        .update(beneficiaries)
        .set({ removedAt: new Date(), updatedAt: new Date() })
        .where(eq(beneficiaries.id, id));
      await tx
        .update(splitRules)
        .set({ status: 'deleted', deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(splitRules.beneficiaryId, id), sql`${splitRules.status} <> 'deleted'`));
      await audit(tx, {
        actorId: userId,
        actorRole: 'user',
        action: 'beneficiary.removed',
        entity: 'beneficiary',
        entityId: id,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
      });
    });
  }
}
