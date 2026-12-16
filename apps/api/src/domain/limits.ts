import type { KycStatus } from '@paysplit/shared';

/**
 * Disbursement tiers.
 *
 * KYC approval is the gate for any money movement (unverified = zero limit), and the
 * approved tier also carries explicit per-transfer and per-pay-cycle caps. These are
 * business limits, not provider limits: the HePaid per-transaction maximum remains
 * MAX_AMOUNT_MINOR in the shared money helpers.
 */
export interface TierLimits {
  tier: 'unverified' | 'verified';
  canDisburse: boolean;
  maxPerTransferMinor: bigint;
  maxPerCycleMinor: bigint;
}

export const VERIFIED_TIER_LIMITS = Object.freeze({
  maxPerTransferMinor: 100_000_000n, // ₦1,000,000 per beneficiary transfer
  maxPerCycleMinor: 500_000_000n, // ₦5,000,000 allocated per pay cycle
});

const UNVERIFIED_TIER_LIMITS: TierLimits = Object.freeze({
  tier: 'unverified',
  canDisburse: false,
  maxPerTransferMinor: 0n,
  maxPerCycleMinor: 0n,
});

export function limitsForKyc(status: KycStatus): TierLimits {
  if (status === 'approved') {
    return {
      tier: 'verified',
      canDisburse: true,
      maxPerTransferMinor: VERIFIED_TIER_LIMITS.maxPerTransferMinor,
      maxPerCycleMinor: VERIFIED_TIER_LIMITS.maxPerCycleMinor,
    };
  }
  return UNVERIFIED_TIER_LIMITS;
}

export type LimitViolation =
  | { code: 'transfer_limit_exceeded'; requestedMinor: bigint; limitMinor: bigint }
  | { code: 'cycle_limit_exceeded'; requestedMinor: bigint; limitMinor: bigint };

/**
 * Pure limit check for a proposed split. KYC gating is handled before this and is
 * reported separately so the user gets the right next step.
 */
export function evaluateSplitLimits(input: {
  limits: TierLimits;
  transferAmountsMinor: bigint[];
  executionTotalMinor: bigint;
  cycleAllocatedMinor: bigint;
}): LimitViolation | null {
  if (!input.limits.canDisburse) return null;

  for (const amount of input.transferAmountsMinor) {
    if (amount > input.limits.maxPerTransferMinor) {
      return {
        code: 'transfer_limit_exceeded',
        requestedMinor: amount,
        limitMinor: input.limits.maxPerTransferMinor,
      };
    }
  }

  const cycleTotal = input.cycleAllocatedMinor + input.executionTotalMinor;
  if (cycleTotal > input.limits.maxPerCycleMinor) {
    return {
      code: 'cycle_limit_exceeded',
      requestedMinor: cycleTotal,
      limitMinor: input.limits.maxPerCycleMinor,
    };
  }

  return null;
}
