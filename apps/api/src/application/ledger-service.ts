import { and, eq, isNull, sql } from 'drizzle-orm';
import type { DbExecutor } from '../db/client.js';
import {
  journalEntries,
  ledgerAccounts,
  ledgerLines,
} from '../db/schema.js';
import type { AccountKey, PostingSpec } from '../domain/ledger-postings.js';

function toBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.trunc(value));
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value);
  return 0n;
}

export interface UserBalances {
  salary: bigint;
  inFlight: bigint;
  providerHolding: bigint;
  fees: bigint;
  wallets: Map<string, bigint>;
}

export class LedgerService {
  async ensureAccount(tx: DbExecutor, key: AccountKey): Promise<string> {
    const walletId = key.kind === 'user_wallet' ? key.walletId : null;
    await tx
      .insert(ledgerAccounts)
      .values({
        kind: key.kind,
        ownerUserId: key.userId,
        walletId,
        currency: 'NGN',
      })
      .onConflictDoNothing();
    const conditions = [
      eq(ledgerAccounts.kind, key.kind),
      eq(ledgerAccounts.ownerUserId, key.userId),
      walletId ? eq(ledgerAccounts.walletId, walletId) : isNull(ledgerAccounts.walletId),
    ];
    const [account] = await tx
      .select({ id: ledgerAccounts.id })
      .from(ledgerAccounts)
      .where(and(...conditions))
      .limit(1);
    if (!account) throw new Error('Failed to resolve ledger account');
    return account.id;
  }

  /**
   * Append a balanced journal entry. dedupeKey makes posting idempotent at the DB level:
   * a repeated key returns the existing entry without inserting lines again.
   */
  async post(
    tx: DbExecutor,
    spec: PostingSpec,
    options: { transactionId?: string | null } = {},
  ): Promise<{ entryId: string; created: boolean }> {
    const existing = await tx
      .select({ id: journalEntries.id })
      .from(journalEntries)
      .where(eq(journalEntries.dedupeKey, spec.dedupeKey))
      .limit(1);
    if (existing[0]) return { entryId: existing[0].id, created: false };

    // Resolve every account first (inside the same transaction).
    const resolved: Array<{ accountId: string; direction: 'debit' | 'credit'; amountMinor: bigint }> =
      [];
    for (const line of spec.lines) {
      const accountId = await this.ensureAccount(tx, line.account);
      resolved.push({ accountId, direction: line.direction, amountMinor: line.amountMinor });
    }

    const inserted = await tx
      .insert(journalEntries)
      .values({
        transactionId: options.transactionId ?? null,
        memo: spec.memo,
        dedupeKey: spec.dedupeKey,
      })
      .onConflictDoNothing({ target: journalEntries.dedupeKey })
      .returning({ id: journalEntries.id });
    if (inserted.length === 0) {
      const [row] = await tx
        .select({ id: journalEntries.id })
        .from(journalEntries)
        .where(eq(journalEntries.dedupeKey, spec.dedupeKey))
        .limit(1);
      return { entryId: row!.id, created: false };
    }
    const entryId = inserted[0]!.id;
    await tx.insert(ledgerLines).values(
      resolved.map((line) => ({
        entryId,
        accountId: line.accountId,
        direction: line.direction,
        amountMinor: line.amountMinor,
        currency: 'NGN',
      })),
    );
    return { entryId, created: true };
  }

  /** Liability balance: credits - debits. */
  async liabilityBalance(tx: DbExecutor, where: { userId: string; kind: string; walletId?: string }) {
    const walletCondition = where.walletId
      ? sql`a.wallet_id = ${where.walletId}`
      : sql`a.wallet_id is null`;
    const rows = await tx.execute(sql`
      select coalesce(sum(case when l.direction = 'credit' then l.amount_minor else -l.amount_minor end), 0) as balance
      from ledger_lines l
      join ledger_accounts a on a.id = l.account_id
      where a.owner_user_id = ${where.userId} and a.kind = ${where.kind} and ${walletCondition}
    `);
    const row = (rows as unknown as Array<{ balance: unknown }>)[0];
    return toBigInt(row?.balance);
  }

  /** Asset balance: debits - credits. Also used for the fees account. */
  async assetBalance(tx: DbExecutor, where: { userId: string; kind: string }) {
    const rows = await tx.execute(sql`
      select coalesce(sum(case when l.direction = 'debit' then l.amount_minor else -l.amount_minor end), 0) as balance
      from ledger_lines l
      join ledger_accounts a on a.id = l.account_id
      where a.owner_user_id = ${where.userId} and a.kind = ${where.kind} and a.wallet_id is null
    `);
    const row = (rows as unknown as Array<{ balance: unknown }>)[0];
    return toBigInt(row?.balance);
  }

  async getUserBalances(tx: DbExecutor, userId: string): Promise<UserBalances> {
    const rows = await tx.execute(sql`
      select a.kind, a.wallet_id,
             coalesce(sum(case
               when a.kind = 'provider_holding' or a.kind = 'fees' then
                 case when l.direction = 'debit' then l.amount_minor else -l.amount_minor end
               else
                 case when l.direction = 'credit' then l.amount_minor else -l.amount_minor end
             end), 0) as balance
      from ledger_accounts a
      left join ledger_lines l on l.account_id = a.id
      where a.owner_user_id = ${userId}
      group by a.kind, a.wallet_id
    `);
    const wallets = new Map<string, bigint>();
    let salary = 0n;
    let inFlight = 0n;
    let providerHolding = 0n;
    let fees = 0n;
    for (const raw of rows as unknown as Array<{
      kind: string;
      wallet_id: string | null;
      balance: unknown;
    }>) {
      const balance = toBigInt(raw.balance);
      switch (raw.kind) {
        case 'user_salary':
          salary = balance;
          break;
        case 'in_flight':
          inFlight = balance;
          break;
        case 'provider_holding':
          providerHolding = balance;
          break;
        case 'fees':
          fees = balance;
          break;
        case 'user_wallet':
          if (raw.wallet_id) wallets.set(raw.wallet_id, balance);
          break;
      }
    }
    return { salary, inFlight, providerHolding, fees, wallets };
  }

  /** Salary balance at a point in time (used for statement opening balances). */
  async salaryBalanceAt(tx: DbExecutor, userId: string, at: Date): Promise<bigint> {
    const rows = await tx.execute(sql`
      select coalesce(sum(case when l.direction = 'credit' then l.amount_minor else -l.amount_minor end), 0) as balance
      from ledger_lines l
      join ledger_accounts a on a.id = l.account_id
      where a.owner_user_id = ${userId} and a.kind = 'user_salary' and l.created_at < ${at.toISOString()}
    `);
    const row = (rows as unknown as Array<{ balance: unknown }>)[0];
    return toBigInt(row?.balance);
  }
}
