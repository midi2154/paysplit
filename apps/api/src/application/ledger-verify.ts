import { sql } from 'drizzle-orm';
import type { DbExecutor } from '../db/client.js';
import { db } from '../db/client.js';

export interface LedgerIssue {
  code: string;
  message: string;
  userId?: string;
  details?: Record<string, unknown>;
}

export interface LedgerVerifyResult {
  ok: boolean;
  issues: LedgerIssue[];
  stats: {
    entries: number;
    lines: number;
    totalDebits: bigint;
    totalCredits: bigint;
    usersChecked: number;
  };
}

function toBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.trunc(value));
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value);
  return 0n;
}

/**
 * Database-level double-entry checks:
 *  1. every journal entry is balanced (debits == credits)
 *  2. global debits == credits
 *  3. per user: provider_holding + fees == salary + wallets + in_flight
 *  4. user liabilities and the provider asset are non-negative
 *  5. every line references an account and an entry (FKs) and has a positive amount (CHECK)
 */
export async function verifyLedger(executor: DbExecutor = db): Promise<LedgerVerifyResult> {
  const issues: LedgerIssue[] = [];

  const unbalanced = await executor.execute(sql`
    select e.id,
           coalesce(sum(case when l.direction = 'debit' then l.amount_minor else 0 end), 0) as debits,
           coalesce(sum(case when l.direction = 'credit' then l.amount_minor else 0 end), 0) as credits
    from journal_entries e
    left join ledger_lines l on l.entry_id = e.id
    group by e.id
    having coalesce(sum(case when l.direction = 'debit' then l.amount_minor else 0 end), 0)
        <> coalesce(sum(case when l.direction = 'credit' then l.amount_minor else 0 end), 0)
  `);
  for (const row of unbalanced as unknown as Array<{ id: string; debits: unknown; credits: unknown }>) {
    issues.push({
      code: 'unbalanced_entry',
      message: `Journal entry ${row.id} is unbalanced`,
      details: { debits: toBigInt(row.debits).toString(), credits: toBigInt(row.credits).toString() },
    });
  }

  const totals = await executor.execute(sql`
    select
      count(distinct e.id) as entries,
      count(l.id) as lines,
      coalesce(sum(case when l.direction = 'debit' then l.amount_minor else 0 end), 0) as debits,
      coalesce(sum(case when l.direction = 'credit' then l.amount_minor else 0 end), 0) as credits
    from journal_entries e
    left join ledger_lines l on l.entry_id = e.id
  `);
  const totalRow = (totals as unknown as Array<Record<string, unknown>>)[0] ?? {};
  const totalDebits = toBigInt(totalRow.debits);
  const totalCredits = toBigInt(totalRow.credits);
  if (totalDebits !== totalCredits) {
    issues.push({
      code: 'global_imbalance',
      message: `Global debits ${totalDebits} != credits ${totalCredits}`,
    });
  }

  const perUser = await executor.execute(sql`
    select a.owner_user_id as user_id,
           a.kind,
           coalesce(sum(case
             when a.kind in ('provider_holding','fees') then
               case when l.direction = 'debit' then l.amount_minor else -l.amount_minor end
             else
               case when l.direction = 'credit' then l.amount_minor else -l.amount_minor end
           end), 0) as balance
    from ledger_accounts a
    left join ledger_lines l on l.account_id = a.id
    where a.owner_user_id is not null
    group by a.owner_user_id, a.kind
  `);
  const users = new Map<
    string,
    { providerHolding: bigint; fees: bigint; salary: bigint; inFlight: bigint; wallets: bigint }
  >();
  for (const raw of perUser as unknown as Array<{
    user_id: string;
    kind: string;
    balance: unknown;
  }>) {
    const entry = users.get(raw.user_id) ?? {
      providerHolding: 0n,
      fees: 0n,
      salary: 0n,
      inFlight: 0n,
      wallets: 0n,
    };
    const balance = toBigInt(raw.balance);
    if (raw.kind === 'provider_holding') entry.providerHolding += balance;
    else if (raw.kind === 'fees') entry.fees += balance;
    else if (raw.kind === 'user_salary') entry.salary += balance;
    else if (raw.kind === 'in_flight') entry.inFlight += balance;
    else if (raw.kind === 'user_wallet') entry.wallets += balance;
    users.set(raw.user_id, entry);
  }

  for (const [userId, balances] of users) {
    const liabilities = balances.salary + balances.wallets + balances.inFlight;
    if (balances.providerHolding + balances.fees !== liabilities) {
      issues.push({
        code: 'user_balance_mismatch',
        message: `User ${userId}: provider holding + fees (${balances.providerHolding + balances.fees}) != user liabilities (${liabilities})`,
        userId,
        details: {
          providerHolding: balances.providerHolding.toString(),
          fees: balances.fees.toString(),
          salary: balances.salary.toString(),
          wallets: balances.wallets.toString(),
          inFlight: balances.inFlight.toString(),
        },
      });
    }
    if (balances.salary < 0n) {
      issues.push({ code: 'negative_salary_balance', message: `User ${userId} has a negative salary balance`, userId });
    }
    if (balances.wallets < 0n) {
      issues.push({ code: 'negative_wallet_balance', message: `User ${userId} has a negative wallet balance`, userId });
    }
    if (balances.inFlight < 0n) {
      issues.push({ code: 'negative_in_flight', message: `User ${userId} has a negative in-flight balance`, userId });
    }
    if (balances.providerHolding < 0n) {
      issues.push({ code: 'negative_provider_holding', message: `User ${userId} has a negative provider holding`, userId });
    }
  }

  return {
    ok: issues.length === 0,
    issues,
    stats: {
      entries: Number(totalRow.entries ?? 0),
      lines: Number(totalRow.lines ?? 0),
      totalDebits,
      totalCredits,
      usersChecked: users.size,
    },
  };
}
