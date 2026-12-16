import { describe, expect, it } from 'vitest';
import {
  assertBalanced,
  salaryReceivedPosting,
  transferHoldPosting,
  transferReleasedPosting,
  transferReversedPosting,
  transferSettledPosting,
  walletAllocationPosting,
  walletToSalaryPosting,
  type PostingSpec,
} from '../../src/domain/ledger-postings.js';

const userId = '11111111-1111-1111-1111-111111111111';
const walletId = '22222222-2222-2222-2222-222222222222';

function balances(specs: PostingSpec[]) {
  const map = new Map<string, bigint>();
  for (const spec of specs) {
    for (const line of spec.lines) {
      const key = `${line.account.kind}:${'walletId' in line.account ? line.account.walletId : 'root'}`;
      const sign =
        line.account.kind === 'provider_holding' || line.account.kind === 'fees'
          ? line.direction === 'debit'
            ? 1n
            : -1n
          : line.direction === 'credit'
            ? 1n
            : -1n;
      map.set(key, (map.get(key) ?? 0n) + sign * line.amountMinor);
    }
  }
  return map;
}

describe('ledger postings', () => {
  it('rejects unbalanced or non-positive lines', () => {
    expect(() =>
      assertBalanced([
        { account: { kind: 'user_salary', userId }, direction: 'debit', amountMinor: 100n },
        { account: { kind: 'user_wallet', userId, walletId }, direction: 'credit', amountMinor: 99n },
      ]),
    ).toThrow(/Unbalanced/);
    expect(() =>
      assertBalanced([
        { account: { kind: 'user_salary', userId }, direction: 'debit', amountMinor: 0n },
        { account: { kind: 'user_wallet', userId, walletId }, direction: 'credit', amountMinor: 0n },
      ]),
    ).toThrow(/positive/);
  });

  it('keeps the per-user invariant through salary, allocation, transfer and fee', () => {
    const specs: PostingSpec[] = [
      salaryReceivedPosting({ userId, amountMinor: 100_000n, dedupeKey: 'salary' }),
      walletAllocationPosting({ userId, walletId, amountMinor: 30_000n, dedupeKey: 'wallet' }),
      transferHoldPosting({ userId, amountMinor: 40_000n, dedupeKey: 'hold' }),
      transferSettledPosting({ userId, amountMinor: 40_000n, feeMinor: 500n, dedupeKey: 'settled' }),
    ];
    const b = balances(specs);
    const salary = b.get('user_salary:root') ?? 0n;
    const wallet = b.get(`user_wallet:${walletId}`) ?? 0n;
    const inFlight = b.get('in_flight:root') ?? 0n;
    const providerHolding = b.get('provider_holding:root') ?? 0n;
    const fees = b.get('fees:root') ?? 0n;
    expect(salary).toBe(30_000n);
    expect(wallet).toBe(30_000n);
    expect(inFlight).toBe(0n);
    expect(providerHolding).toBe(59_500n);
    expect(fees).toBe(500n);
    expect(providerHolding + fees).toBe(salary + wallet + inFlight);
  });

  it('releases holds on failure and compensates a reversal without rewriting history', () => {
    const specs: PostingSpec[] = [
      salaryReceivedPosting({ userId, amountMinor: 50_000n, dedupeKey: 'salary' }),
      transferHoldPosting({ userId, amountMinor: 20_000n, dedupeKey: 'hold' }),
      transferReleasedPosting({ userId, amountMinor: 20_000n, dedupeKey: 'release' }),
      transferHoldPosting({ userId, amountMinor: 10_000n, dedupeKey: 'hold-2' }),
      transferSettledPosting({ userId, amountMinor: 10_000n, feeMinor: 100n, dedupeKey: 'settle-2' }),
      transferReversedPosting({ userId, amountMinor: 10_000n, dedupeKey: 'reversal' }),
    ];
    const b = balances(specs);
    expect(b.get('user_salary:root')).toBe(50_000n);
    expect(b.get('in_flight:root')).toBe(0n);
    expect(b.get('provider_holding:root')).toBe(49_900n);
    expect(b.get('fees:root')).toBe(100n);
  });

  it('moves money between wallet and salary internally', () => {
    const specs = [
      salaryReceivedPosting({ userId, amountMinor: 10_000n, dedupeKey: 's' }),
      walletAllocationPosting({ userId, walletId, amountMinor: 10_000n, dedupeKey: 'w' }),
      walletToSalaryPosting({ userId, walletId, amountMinor: 4_000n, dedupeKey: 'm' }),
    ];
    const b = balances(specs);
    expect(b.get('user_salary:root')).toBe(4_000n);
    expect(b.get(`user_wallet:${walletId}`)).toBe(6_000n);
  });
});
