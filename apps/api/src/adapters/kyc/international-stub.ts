import type {
  IdentityVerificationInput,
  IdentityVerificationResult,
  VerificationProvider,
} from '../../ports/verification-provider.js';

import { ProviderError } from '../../ports/provider-errors.js';
export { ProviderError as UnsupportedRegionError };

class UnsupportedRegion extends ProviderError {
  constructor(country: string) {
    super(`Identity verification is not yet supported for country ${country}.`, {
      code: 'unsupported_region',
      status: 422,
      kind: 'http',
    });
    this.name = 'UnsupportedRegionError';
  }
}

/**
 * Documented stub: no fake approvals. The UI shows "unsupported region" and the
 * user is told which countries are supported at launch. A Persona/Didit/Sumsub
 * adapter implements this same port and is selected by the region router.
 */
export class InternationalVerificationProvider implements VerificationProvider {
  readonly name = 'international-stub';
  constructor(readonly country: string) {}

  async verifyIdentity(_input: IdentityVerificationInput): Promise<IdentityVerificationResult> {
    throw new UnsupportedRegion(this.country);
  }
}
