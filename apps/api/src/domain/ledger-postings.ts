/**
 * Pure ledger posting specifications. No I/O, no provider imports.
 *
 * Account kinds:
 *  - provider_holding (asset; per user)   debits increase, credits decrease
 *  - user_salary      (liability; per user) credits increase, debits decrease
 *  - user_wallet      (liability; per wallet) credits increase, debits decrease
 *  - in_flight        (liability; per user) credits increase, debits decrease
 *  - fees             (per user)          debits accumulate provider fees borne by the user's balance
 *
 * Invariant per user: provider_holding + fees = user_salary + Σ user_wallet + in_flight.
 */

export type AccountKey =
  | { kind: 'provider_holding'; userId: string }
  | { kind: 'user_salary'; userId: string }
  | { kind: 'in_flight'; userId: string }
  | { kind: 'fees'; userId: string }
  | { kind: 'user_wallet'; userId: string; walletId: string };

export type Direction = 'debit' | 'credit';

export interface PostingLine {
  account: AccountKey;
  direction: Direction;
  amountMinor: bigint;
}

export interface PostingSpec {
  memo: string;
  dedupeKey: string;
  lines: PostingLine[];
}

export function assertBalanced(lines: readonly PostingLine[]): void {
  let debit = 0n;
  let credit = 0n;
  for (const line of lines) {
    if (line.amountMinor <= 0n) throw new Error('Ledger line amounts must be positive');
    if (line.direction === 'debit') debit += line.amountMinor;
    else credit += line.amountMinor;
  }
  if (debit !== credit) {
    throw new Error(`Unbalanced posting: debits ${debit} != credits ${credit}`);
  }
  if (lines.length < 2) throw new Error('A journal entry needs at least two lines');
}

function spec(memo: string, dedupeKey: string, lines: PostingLine[]): PostingSpec {
  assertBalanced(lines);
  return { memo, dedupeKey, lines };
}

/** Salary confirmed into the collection account (net amount credited by the provider). */
export function salaryReceivedPosting(args: {
  userId: string;
  amountMinor: bigint;
  dedupeKey: string;
  memo?: string;
}): PostingSpec {
  const { userId, amountMinor } = args;
  return spec(args.memo ?? 'Salary received', args.dedupeKey, [
    { account: { kind: 'provider_holding', userId }, direction: 'debit', amountMinor },
    { account: { kind: 'user_salary', userId }, direction: 'credit', amountMinor },
  ]);
}

/** Internal salary -> savings wallet allocation (no external movement). */
export function walletAllocationPosting(args: {
  userId: string;
  walletId: string;
  amountMinor: bigint;
  dedupeKey: string;
}): PostingSpec {
  const { userId, walletId, amountMinor } = args;
  return spec('Wallet allocation', args.dedupeKey, [
    { account: { kind: 'user_salary', userId }, direction: 'debit', amountMinor },
    {
      account: { kind: 'user_wallet', userId, walletId },
      direction: 'credit',
      amountMinor,
    },
  ]);
}

/** Reserve funds for an external beneficiary transfer (in-flight hold). */
export function transferHoldPosting(args: {
  userId: string;
  amountMinor: bigint;
  dedupeKey: string;
}): PostingSpec {
  const { userId, amountMinor } = args;
  return spec('Beneficiary transfer initiated', args.dedupeKey, [
    { account: { kind: 'user_salary', userId }, direction: 'debit', amountMinor },
    { account: { kind: 'in_flight', userId }, direction: 'credit', amountMinor },
  ]);
}

/** Provider confirmed the transfer: release the hold into the provider payout, plus any fee. */
export function transferSettledPosting(args: {
  userId: string;
  amountMinor: bigint;
  feeMinor: bigint;
  dedupeKey: string;
}): PostingSpec {
  const { userId, amountMinor, feeMinor } = args;
  const lines: PostingLine[] = [
    { account: { kind: 'in_flight', userId }, direction: 'debit', amountMinor },
    {
      account: { kind: 'provider_holding', userId },
      direction: 'credit',
      amountMinor: amountMinor + feeMinor,
    },
  ];
  if (feeMinor > 0n) {
    lines.push({ account: { kind: 'fees', userId }, direction: 'debit', amountMinor: feeMinor });
  }
  return spec('Beneficiary transfer settled', args.dedupeKey, lines);
}

/** Provider definitively failed the transfer: release the hold back to salary. */
export function transferReleasedPosting(args: {
  userId: string;
  amountMinor: bigint;
  dedupeKey: string;
}): PostingSpec {
  const { userId, amountMinor } = args;
  return spec('Transfer failed — funds released', args.dedupeKey, [
    { account: { kind: 'in_flight', userId }, direction: 'debit', amountMinor },
    { account: { kind: 'user_salary', userId }, direction: 'credit', amountMinor },
  ]);
}

/** A settled transfer was returned by the bank: money returns to the provider wallet and the user. */
export function transferReversedPosting(args: {
  userId: string;
  amountMinor: bigint;
  dedupeKey: string;
}): PostingSpec {
  const { userId, amountMinor } = args;
  return spec('Transfer reversed — funds returned', args.dedupeKey, [
    { account: { kind: 'provider_holding', userId }, direction: 'debit', amountMinor },
    { account: { kind: 'user_salary', userId }, direction: 'credit', amountMinor },
  ]);
}

/** Internal wallet -> salary account movement (no external provider movement). */
export function walletToSalaryPosting(args: {
  userId: string;
  walletId: string;
  amountMinor: bigint;
  dedupeKey: string;
}): PostingSpec {
  const { userId, walletId, amountMinor } = args;
  return spec('Wallet to salary account', args.dedupeKey, [
    {
      account: { kind: 'user_wallet', userId, walletId },
      direction: 'debit',
      amountMinor,
    },
    { account: { kind: 'user_salary', userId }, direction: 'credit', amountMinor },
  ]);
}

/** Convenience: signed net balance for an account kind where credits are positive. */
export function netCredits(credits: bigint, debits: bigint): bigint {
  return credits - debits;
}
