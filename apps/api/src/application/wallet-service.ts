import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { Wallet, WalletCategory } from '@paysplit/shared';
import { db } from '../db/client.js';
import {
  ledgerAccounts,
  ledgerLines,
  splitRules,
  transactions,
  wallets,
} from '../db/schema.js';
import { Errors } from './errors.js';
import { audit } from './audit.js';
import { LedgerService } from './ledger-service.js';
import { walletToSalaryPosting } from '../domain/ledger-postings.js';
import { runIdempotent } from './idempotency.js';
import { isKycApproved } from './rule-service.js';
import type { NotificationService } from './notification-service.js';
import type { RuleSummary } from '@paysplit/shared';

type WalletRow = typeof wallets.$inferSelect;

export function ruleSummary(row: typeof splitRules.$inferSelect): RuleSummary {
  return {
    id: row.id,
    name: row.name,
    method: row.method as RuleSummary['method'],
    value: row.value.toString(),
    priority: row.priority,
    status: row.status as RuleSummary['status'],
  };
}

function toWalletDto(
  row: WalletRow,
  totals: { balance: bigint; allocated: bigint; moved: bigint },
  rule: RuleSummary | null,
): Wallet {
  return {
    id: row.id,
    name: row.name,
    category: row.category as WalletCategory,
    targetAmount: row.targetMinor === null ? null : row.targetMinor.toString(),
    description: row.description,
    balance: totals.balance.toString(),
    totalAllocated: totals.allocated.toString(),
    totalMovedToSalary: totals.moved.toString(),
    pendingAmount: '0',
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    rule,
  };
}

export class WalletService {
  constructor(
    private readonly deps: {
      ledger?: LedgerService;
      notifications?: NotificationService;
    } = {},
  ) {}

  private get ledger(): LedgerService {
    return this.deps.ledger ?? new LedgerService();
  }

  private async totals(walletId: string): Promise<{ balance: bigint; allocated: bigint; moved: bigint }> {
    const [row] = await db
      .select({
        credits: sql<string>`coalesce(sum(case when ${ledgerLines.direction} = 'credit' then ${ledgerLines.amountMinor} else 0 end), 0)`,
        debits: sql<string>`coalesce(sum(case when ${ledgerLines.direction} = 'debit' then ${ledgerLines.amountMinor} else 0 end), 0)`,
      })
      .from(ledgerLines)
      .innerJoin(ledgerAccounts, eq(ledgerAccounts.id, ledgerLines.accountId))
      .where(eq(ledgerAccounts.walletId, walletId));
    const allocated = BigInt(row?.credits ?? 0);
    const moved = BigInt(row?.debits ?? 0);
    return { allocated, moved, balance: allocated - moved };
  }

  private async ruleFor(walletId: string): Promise<RuleSummary | null> {
    const [row] = await db
      .select()
      .from(splitRules)
      .where(and(eq(splitRules.walletId, walletId), sql`${splitRules.status} <> 'deleted'`))
      .limit(1);
    return row ? ruleSummary(row) : null;
  }

  private async toDto(row: WalletRow): Promise<Wallet> {
    return toWalletDto(row, await this.totals(row.id), await this.ruleFor(row.id));
  }

  async list(userId: string): Promise<Wallet[]> {
    const rows = await db
      .select()
      .from(wallets)
      .where(and(eq(wallets.userId, userId), isNull(wallets.archivedAt)))
      .orderBy(desc(wallets.createdAt));
    return Promise.all(rows.map((row) => this.toDto(row)));
  }

  async get(userId: string, walletId: string): Promise<Wallet> {
    const [row] = await db
      .select()
      .from(wallets)
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)))
      .limit(1);
    if (!row) throw Errors.notFound('Wallet');
    return this.toDto(row);
  }

  async create(
    userId: string,
    input: {
      name: string;
      category: string;
      targetAmount?: string;
      description?: string;
    },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<Wallet> {
    const target = input.targetAmount ? BigInt(input.targetAmount) : null;
    try {
      const [row] = await db
        .insert(wallets)
        .values({
          userId,
          name: input.name.trim(),
          category: input.category,
          targetMinor: target,
          description: input.description?.trim() || null,
        })
        .returning();
      await audit(db, {
        actorId: userId,
        actorRole: 'user',
        action: 'wallet.created',
        entity: 'wallet',
        entityId: row!.id,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        meta: { category: input.category },
      });
      return this.toDto(row!);
    } catch (error: any) {
      if (error?.code === '23505') throw Errors.conflict('You already have a wallet with that name');
      throw error;
    }
  }

  async update(
    userId: string,
    walletId: string,
    input: {
      name?: string;
      category?: string;
      targetAmount?: string;
      description?: string;
    },
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<Wallet> {
    const [existing] = await db
      .select()
      .from(wallets)
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)))
      .limit(1);
    if (!existing) throw Errors.notFound('Wallet');
    const updates: Partial<typeof wallets.$inferInsert> = { updatedAt: new Date() };
    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.category !== undefined) updates.category = input.category;
    if (input.targetAmount !== undefined)
      updates.targetMinor = input.targetAmount ? BigInt(input.targetAmount) : null;
    if (input.description !== undefined) updates.description = input.description.trim() || null;
    try {
      const [row] = await db.update(wallets).set(updates).where(eq(wallets.id, walletId)).returning();
      await audit(db, {
        actorId: userId,
        actorRole: 'user',
        action: 'wallet.updated',
        entity: 'wallet',
        entityId: walletId,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
      });
      return this.toDto(row!);
    } catch (error: any) {
      if (error?.code === '23505') throw Errors.conflict('You already have a wallet with that name');
      throw error;
    }
  }

  async archive(
    userId: string,
    walletId: string,
    context: { ip?: string | null; userAgent?: string | null },
  ): Promise<void> {
    await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(wallets)
        .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)))
        .limit(1)
        .for('update');
      if (!wallet) throw Errors.notFound('Wallet');
      if (wallet.archivedAt) return;
      const balances = await this.ledger.getUserBalances(tx, userId);
      const balance = balances.wallets.get(walletId) ?? 0n;
      if (balance > 0n) {
        throw Errors.conflict(
          'Move the wallet balance to your salary account before removing this wallet',
        );
      }
      const [pending] = await tx
        .select({ count: sql<string>`count(*)` })
        .from(transactions)
        .where(
          and(
            eq(transactions.walletId, walletId),
            sql`${transactions.status} in ('pending','unknown','retrying')`,
          ),
        );
      if (BigInt(pending?.count ?? 0) > 0n) {
        throw Errors.conflict('This wallet has pending transactions');
      }
      await tx
        .update(wallets)
        .set({ archivedAt: new Date(), updatedAt: new Date() })
        .where(eq(wallets.id, walletId));
      await tx
        .update(splitRules)
        .set({ status: 'deleted', deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(splitRules.walletId, walletId), sql`${splitRules.status} <> 'deleted'`));
      await audit(tx, {
        actorId: userId,
        actorRole: 'user',
        action: 'wallet.archived',
        entity: 'wallet',
        entityId: walletId,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
      });
    });
  }

  async moveToSalary(input: {
    userId: string;
    walletId: string;
    amountMinor: bigint;
    idempotencyKey: string;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<{ transactionId: string; reference: string; replayed: boolean }> {
    if (!(await isKycApproved(input.userId))) throw Errors.kycRequired();
    return runIdempotent({
      userId: input.userId,
      endpoint: 'wallet.move-to-salary',
      key: input.idempotencyKey,
      requestBody: { walletId: input.walletId, amount: input.amountMinor.toString() },
      fn: async () => {
        const transaction = await db.transaction(async (tx) => {
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtext(${`wallet-move:${input.userId}`}))`,
          );
          const [wallet] = await tx
            .select()
            .from(wallets)
            .where(and(eq(wallets.id, input.walletId), eq(wallets.userId, input.userId)))
            .limit(1)
            .for('update');
          if (!wallet || wallet.archivedAt) throw Errors.notFound('Wallet');
          const balances = await this.ledger.getUserBalances(tx, input.userId);
          const balance = balances.wallets.get(input.walletId) ?? 0n;
          if (input.amountMinor > balance) {
            throw Errors.insufficientFunds('Amount exceeds the wallet balance');
          }
          const reference = `mv_${Date.now().toString(36)}_${input.walletId.slice(0, 8)}`;
          const [row] = await tx
            .insert(transactions)
            .values({
              reference,
              userId: input.userId,
              type: 'wallet_to_salary',
              status: 'success',
              amountMinor: input.amountMinor,
              currency: 'NGN',
              description: `Move from ${wallet.name} to salary account`,
              source: wallet.name,
              destination: 'PaySplit salary account',
              walletId: wallet.id,
              idempotencyKey: input.idempotencyKey,
              completedAt: new Date(),
            })
            .returning({ id: transactions.id, reference: transactions.reference });
          await this.ledger.post(
            tx,
            walletToSalaryPosting({
              userId: input.userId,
              walletId: input.walletId,
              amountMinor: input.amountMinor,
              dedupeKey: `wallet-to-salary:${row!.id}`,
            }),
            { transactionId: row!.id },
          );
          await audit(tx, {
            actorId: input.userId,
            actorRole: 'user',
            action: 'wallet.moved_to_salary',
            entity: 'transaction',
            entityId: row!.id,
            ip: input.ip ?? null,
            userAgent: input.userAgent ?? null,
            meta: { amountMinor: input.amountMinor.toString(), walletId: input.walletId },
          });
          if (this.deps.notifications) {
            await this.deps.notifications.notify(tx, {
              userId: input.userId,
              type: 'wallet_moved',
              title: 'Moved to salary account',
              body: `${wallet.name} funds were moved to your salary account.`,
              link: `/transactions/${row!.id}`,
              dedupeKey: `wallet-moved:${row!.id}`,
            });
          }
          return row!;
        });
        return {
          status: 201,
          body: { transactionId: transaction.id, reference: transaction.reference },
        };
      },
    }).then((result) => ({ ...result.body, replayed: result.replayed }));
  }
}
