import { createHash } from 'node:crypto';
import type {
  IdentityVerificationInput,
  IdentityVerificationResult,
  VerificationProvider,
} from '../../../ports/verification-provider.js';
import { maskIdentifier } from '../../../logger.js';
import { DojahClient, DojahError, DojahNetworkError } from './client.js';

interface LivenessResponse {
  entity?: {
    liveness?: { liveness_check?: boolean; liveness_probability?: number };
    face?: { face_detected?: boolean; multiface_detected?: boolean };
  };
}

interface IdentityResponse {
  entity?: {
    bvn?: string;
    nin?: string;
    first_name?: string;
    firstname?: string;
    last_name?: string;
    surname?: string;
    selfie_verification?: { confidence_value?: number; match?: boolean };
  };
}

function stripDataPrefix(image: string): string {
  return image.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').replace(/\s+/g, '');
}

function hashedReference(idType: string, idNumber: string): string {
  const digest = createHash('sha256').update(`${idType}:${idNumber}`).digest('hex').slice(0, 20);
  return `dojah-${idType}-${digest}`;
}

/**
 * Dojah Nigeria adapter: liveness check + combined identity/selfie verify.
 * Sandbox: BVN 22222222222, NIN 70123456789.
 * Never log identifiers or images.
 */
export class DojahVerificationProvider implements VerificationProvider {
  readonly name = 'dojah';
  readonly country = 'NG';
  private readonly client: DojahClient;

  constructor(options: {
    baseUrl: string;
    appId: string | undefined;
    secretKey: string | undefined;
    timeoutMs: number;
  }) {
    this.client = new DojahClient(options);
  }

  async verifyIdentity(input: IdentityVerificationInput): Promise<IdentityVerificationResult> {
    const masked = maskIdentifier(input.idNumber);
    const reference = hashedReference(input.idType, input.idNumber);
    const selfie = stripDataPrefix(input.selfieImageBase64);

    let livenessPassed: boolean | null = null;
    let livenessUnavailable = false;
    try {
      const liveness = await this.client.post<LivenessResponse>('/api/v1/ml/liveness', {
        image: selfie,
      });
      const check = liveness.entity?.liveness?.liveness_check;
      if (typeof check === 'boolean') livenessPassed = check;
      if (liveness.entity?.face?.face_detected === false) livenessPassed = false;
    } catch (error) {
      // A technical liveness failure must never produce an approval.
      livenessUnavailable = true;
      if (error instanceof DojahNetworkError || error instanceof DojahError) {
        if (error instanceof DojahError && [401, 402].includes(error.status)) {
          return {
            status: 'action_required',
            providerRef: reference,
            maskedIdentifier: masked,
            selfieConfidenceBps: null,
            livenessPassed: null,
            identityName: null,
            failureReason:
              error.status === 402
                ? 'Verification provider balance is low. Please try again later.'
                : 'Verification provider authentication failed. Contact support.',
          };
        }
      }
    }

    if (livenessPassed === false) {
      return {
        status: 'rejected',
        providerRef: reference,
        maskedIdentifier: masked,
        selfieConfidenceBps: null,
        livenessPassed: false,
        identityName: null,
        failureReason: 'Liveness check failed. Retake the selfie in good light.',
      };
    }

    const endpoint = input.idType === 'bvn' ? '/api/v1/kyc/bvn/verify' : '/api/v1/kyc/nin/verify';
    const field = input.idType === 'bvn' ? 'bvn' : 'nin';
    let identity: IdentityResponse;
    try {
      identity = await this.client.post<IdentityResponse>(endpoint, {
        [field]: input.idNumber,
        selfie_image: selfie,
        threshold: 90,
      });
    } catch (error) {
      if (error instanceof DojahError) {
        if ([400, 404].includes(error.status)) {
          return {
            status: 'action_required',
            providerRef: reference,
            maskedIdentifier: masked,
            selfieConfidenceBps: null,
            livenessPassed,
            identityName: null,
            failureReason:
              'We could not verify that identity number. Check it and try again, or contact support.',
          };
        }
        return {
          status: 'pending_review',
          providerRef: reference,
          maskedIdentifier: masked,
          selfieConfidenceBps: null,
          livenessPassed,
          identityName: null,
          failureReason: 'The verification provider is temporarily unavailable. Please retry.',
        };
      }
      return {
        status: 'pending_review',
        providerRef: reference,
        maskedIdentifier: masked,
        selfieConfidenceBps: null,
        livenessPassed,
        identityName: null,
        failureReason: 'The verification provider did not respond. Please retry.',
      };
    }

    const verification = identity.entity?.selfie_verification;
    const confidence = verification?.confidence_value;
    const match = verification?.match;
    const confidenceBps =
      typeof confidence === 'number' && Number.isFinite(confidence)
        ? Math.round(confidence * 100)
        : null;
    const fullName =
      [identity.entity?.first_name ?? identity.entity?.firstname, identity.entity?.last_name ?? identity.entity?.surname]
        .filter(Boolean)
        .join(' ') || null;

    if (match === false) {
      return {
        status: 'rejected',
        providerRef: reference,
        maskedIdentifier: masked,
        selfieConfidenceBps: confidenceBps,
        livenessPassed,
        identityName: fullName,
        failureReason: 'The selfie did not match the photo on record. Try again in good light.',
      };
    }

    if (match === true && livenessPassed === true) {
      return {
        status: 'approved',
        providerRef: reference,
        maskedIdentifier: masked,
        selfieConfidenceBps: confidenceBps,
        livenessPassed: true,
        identityName: fullName,
        failureReason: null,
      };
    }

    if (match === true && livenessPassed === null) {
      return {
        status: 'pending_review',
        providerRef: reference,
        maskedIdentifier: masked,
        selfieConfidenceBps: confidenceBps,
        livenessPassed: null,
        identityName: fullName,
        failureReason: livenessUnavailable
          ? 'Identity matched, but the liveness check could not be completed. Please retry.'
          : 'Liveness is pending review.',
      };
    }

    return {
      status: 'pending_review',
      providerRef: reference,
      maskedIdentifier: masked,
      selfieConfidenceBps: confidenceBps,
      livenessPassed,
      identityName: fullName,
      failureReason: 'Verification is pending provider confirmation.',
    };
  }
}
