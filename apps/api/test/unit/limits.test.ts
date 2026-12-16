import { describe, expect, it } from 'vitest';
import {
  evaluateSplitLimits,
  limitsForKyc,
  VERIFIED_TIER_LIMITS,
} from '../../src/domain/limits.js';

describe('KYC tier limits', () => {
  it('gives unverified accounts no disbursement capability and zero caps', () => {
    for (const status of ['not_started', 'pending_review', 'rejected', 'action_required'] as const) {
      const limits = limitsForKyc(status);
      expect(limits.tier).toBe('unverified');
      expect(limits.canDisburse).toBe(false);
      expect(limits.maxPerTransferMinor).toBe(0n);
      expect(limits.maxPerCycleMinor).toBe(0n);
    }
  });

  it('gives approved accounts the verified tier caps', () => {
    const limits = limitsForKyc('approved');
    expect(limits.tier).toBe('verified');
    expect(limits.canDisburse).toBe(true);
    expect(limits.maxPerTransferMinor).toBe(VERIFIED_TIER_LIMITS.maxPerTransferMinor);
    expect(limits.maxPerCycleMinor).toBe(VERIFIED_TIER_LIMITS.maxPerCycleMinor);
  });
});

describe('evaluateSplitLimits', () => {
  const verified = limitsForKyc('approved');

  it('passes when every transfer and the cycle total are within limits', () => {
    expect(
      evaluateSplitLimits({
        limits: verified,
        transferAmountsMinor: [VERIFIED_TIER_LIMITS.maxPerTransferMinor],
        executionTotalMinor: VERIFIED_TIER_LIMITS.maxPerTransferMinor,
        cycleAllocatedMinor: 0n,
      }),
    ).toBeNull();
  });

  it('allows a transfer exactly at the per-transfer limit (boundary is inclusive)', () => {
    expect(
      evaluateSplitLimits({
        limits: verified,
        transferAmountsMinor: [VERIFIED_TIER_LIMITS.maxPerTransferMinor],
        executionTotalMinor: VERIFIED_TIER_LIMITS.maxPerTransferMinor,
        cycleAllocatedMinor: 0n,
      }),
    ).toBeNull();
  });

  it('rejects a transfer one kobo above the per-transfer limit', () => {
    const over = VERIFIED_TIER_LIMITS.maxPerTransferMinor + 1n;
    expect(
      evaluateSplitLimits({
        limits: verified,
        transferAmountsMinor: [over],
        executionTotalMinor: over,
        cycleAllocatedMinor: 0n,
      }),
    ).toEqual({
      code: 'transfer_limit_exceeded',
      requestedMinor: over,
      limitMinor: VERIFIED_TIER_LIMITS.maxPerTransferMinor,
    });
  });

  it('rejects when the cycle total including prior allocations exceeds the per-cycle cap', () => {
    const limit = VERIFIED_TIER_LIMITS.maxPerCycleMinor;
    expect(
      evaluateSplitLimits({
        limits: verified,
        transferAmountsMinor: [],
        executionTotalMinor: 1n,
        cycleAllocatedMinor: limit,
      }),
    ).toEqual({
      code: 'cycle_limit_exceeded',
      requestedMinor: limit + 1n,
      limitMinor: limit,
    });
  });

  it('allows a cycle total exactly at the per-cycle cap', () => {
    expect(
      evaluateSplitLimits({
        limits: verified,
        transferAmountsMinor: [],
        executionTotalMinor: 100n,
        cycleAllocatedMinor: VERIFIED_TIER_LIMITS.maxPerCycleMinor - 100n,
      }),
    ).toBeNull();
  });

  it('reports the transfer violation before the cycle violation and ignores wallet-only rules', () => {
    const over = VERIFIED_TIER_LIMITS.maxPerTransferMinor + 1n;
    const result = evaluateSplitLimits({
      limits: verified,
      transferAmountsMinor: [over],
      executionTotalMinor: over,
      cycleAllocatedMinor: VERIFIED_TIER_LIMITS.maxPerCycleMinor,
    });
    expect(result?.code).toBe('transfer_limit_exceeded');

    // Wallet-only split (no transfer amounts) is still bounded by the per-cycle cap.
    expect(
      evaluateSplitLimits({
        limits: verified,
        transferAmountsMinor: [],
        executionTotalMinor: 10_000_000n,
        cycleAllocatedMinor: 0n,
      }),
    ).toBeNull();
  });

  it('returns null for an unverified tier because the KYC gate reports that separately', () => {
    expect(
      evaluateSplitLimits({
        limits: limitsForKyc('not_started'),
        transferAmountsMinor: [1_000_000_000n],
        executionTotalMinor: 1_000_000_000n,
        cycleAllocatedMinor: 0n,
      }),
    ).toBeNull();
  });
});
