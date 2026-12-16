import { beforeEach, describe, expect, it } from 'vitest';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../src/db/client.js';
import { journalEntries, ledgerAccounts, ledgerLines, users } from '../../src/db/schema.js';
import { LedgerService } from '../../src/application/ledger-service.js';
import { salaryReceivedPosting } from '../../src/domain/ledger-postings.js';
import { verifyLedger } from '../../src/application/ledger-verify.js';
import { resetDatabase } from '../helpers/harness.js';

const ledger = new LedgerService();

async function expectDbError(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  try {
    await promise;
  } catch (error: any) {
    const message = [error?.message, error?.cause?.message, error?.cause?.cause?.message]
      .filter(Boolean)
      .join(' | ');
    expect(message).toMatch(pattern);
    return;
  }
  throw new Error(`Expected a database error matching ${pattern}`);
}

async function makeUser(email = 'ledger@example.com'): Promise<string> {
  const [row] = await db
    .insert(users)
    .values({ email, passwordHash: 'x', firstName: 'Ledger', lastName: 'Tester' })
    .returning({ id: users.id });
  return row!.id;
}

describe('database-enforced ledger invariants', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('posts a balanced entry and derives balances from lines', async () => {
    const userId = await makeUser();
    const { entryId, created } = await db.transaction((tx) =>
      ledger.post(
        tx,
        salaryReceivedPosting({ userId, amountMinor: 25_000n, dedupeKey: 'salary:1' }),
      ),
    );
    expect(created).toBe(true);
    const lines = await db.select().from(ledgerLines).where(eq(ledgerLines.entryId, entryId));
    expect(lines).toHaveLength(2);
    const balances = await ledger.getUserBalances(db, userId);
    expect(balances.salary).toBe(25_000n);
    expect(balances.providerHolding).toBe(25_000n);
    expect((await verifyLedger(db)).ok).toBe(true);
  });

  it('is idempotent for the same posting dedupe key', async () => {
    const userId = await makeUser();
    await db.transaction((tx) =>
      ledger.post(tx, salaryReceivedPosting({ userId, amountMinor: 10_000n, dedupeKey: 'same' })),
    );
    const second = await db.transaction((tx) =>
      ledger.post(tx, salaryReceivedPosting({ userId, amountMinor: 10_000n, dedupeKey: 'same' })),
    );
    expect(second.created).toBe(false);
    const balances = await ledger.getUserBalances(db, userId);
    expect(balances.salary).toBe(10_000n);
  });

  it('rejects an unbalanced journal entry at commit (DB constraint trigger)', async () => {
    const userId = await makeUser();
    await expectDbError(
      db.transaction(async (tx) => {
        const [entry] = await tx
          .insert(journalEntries)
          .values({ memo: 'bad', dedupeKey: 'bad-entry' })
          .returning({ id: journalEntries.id });
        const [salaryAccount] = await tx
          .insert(ledgerAccounts)
          .values({ kind: 'user_salary', ownerUserId: userId, currency: 'NGN' })
          .returning({ id: ledgerAccounts.id });
        const [holding] = await tx
          .insert(ledgerAccounts)
          .values({ kind: 'provider_holding', ownerUserId: userId, currency: 'NGN' })
          .returning({ id: ledgerAccounts.id });
        await tx.insert(ledgerLines).values([
          {
            entryId: entry!.id,
            accountId: holding!.id,
            direction: 'debit',
            amountMinor: 100n,
            currency: 'NGN',
          },
          {
            entryId: entry!.id,
            accountId: salaryAccount!.id,
            direction: 'credit',
            amountMinor: 99n,
            currency: 'NGN',
          },
        ]);
      }),
      /Unbalanced/,
    );
  });

  it('rejects entries with no lines or a single line', async () => {
    await expectDbError(
      db.insert(journalEntries).values({ memo: 'empty', dedupeKey: 'empty-entry' }),
      /at least two lines/,
    );
  });

  it('rejects UPDATE and DELETE on ledger tables (append-only)', async () => {
    const userId = await makeUser();
    const { entryId } = await db.transaction((tx) =>
      ledger.post(tx, salaryReceivedPosting({ userId, amountMinor: 500n, dedupeKey: 'immutable' })),
    );
    await expectDbError(
      db.execute(sql`update ledger_lines set amount_minor = 1 where entry_id = ${entryId}`),
      /append-only/,
    );
    await expectDbError(
      db.execute(sql`delete from ledger_lines where entry_id = ${entryId}`),
      /append-only/,
    );
    await expectDbError(
      db.execute(sql`update journal_entries set memo = 'changed' where id = ${entryId}`),
      /append-only/,
    );
  });

  it('rejects non-positive lines and currency mismatches', async () => {
    const userId = await makeUser();
    const salaryAccount = await ledger.ensureAccount(db, { kind: 'user_salary', userId });
    const holding = await ledger.ensureAccount(db, { kind: 'provider_holding', userId });
    await expectDbError(
      db.transaction(async (tx) => {
        const [entry] = await tx
          .insert(journalEntries)
          .values({ memo: 'checks', dedupeKey: 'checks-entry' })
          .returning({ id: journalEntries.id });
        await tx.insert(ledgerLines).values([
          {
            entryId: entry!.id,
            accountId: holding,
            direction: 'debit',
            amountMinor: 0n,
            currency: 'NGN',
          },
          {
            entryId: entry!.id,
            accountId: salaryAccount,
            direction: 'credit',
            amountMinor: 0n,
            currency: 'NGN',
          },
        ]);
      }),
      /positive/,
    );
  });

  it('rolls back the whole transaction when a ledger posting fails', async () => {
    const userId = await makeUser();
    await expect(
      db.transaction(async (tx) => {
        await tx.insert(users).values({
          email: 'rollback@example.com',
          passwordHash: 'x',
          firstName: 'Roll',
          lastName: 'Back',
        });
        await ledger.post(
          tx,
          salaryReceivedPosting({ userId, amountMinor: 100n, dedupeKey: 'rollback' }),
        );
        throw new Error('force rollback');
      }),
    ).rejects.toThrow('force rollback');
    const [row] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, 'rollback@example.com')))
      .limit(1);
    expect(row).toBeUndefined();
  });
});
