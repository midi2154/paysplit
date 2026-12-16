import type { KycStatus } from '@paysplit/shared';

export interface IdentityVerificationInput {
  country: string;
  idType: 'bvn' | 'nin';
  idNumber: string;
  selfieImageBase64: string;
  firstName: string;
  lastName: string;
}

export interface IdentityVerificationResult {
  status: Extract<
    KycStatus,
    'approved' | 'rejected' | 'pending_review' | 'action_required' | 'in_progress'
  >;
  providerRef: string;
  maskedIdentifier: string;
  selfieConfidenceBps: number | null;
  livenessPassed: boolean | null;
  identityName: string | null;
  failureReason: string | null;
}

/**
 * Verification port. One normalized model across regions; the region router chooses the adapter.
 * Implementations must never log identifiers or selfies.
 */
export interface VerificationProvider {
  readonly name: string;
  readonly country: string;
  verifyIdentity(input: IdentityVerificationInput): Promise<IdentityVerificationResult>;
}
