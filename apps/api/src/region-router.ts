import type {
  IdentityVerificationInput,
  IdentityVerificationResult,
  VerificationProvider,
} from './ports/verification-provider.js';
import { InternationalVerificationProvider } from './adapters/kyc/international-stub.js';

/** Country -> VerificationProvider. Nigeria uses Dojah; other markets are a documented stub. */
export class VerificationRegionRouter {
  constructor(private readonly nigeriaProvider: VerificationProvider) {}

  resolve(country: string): VerificationProvider {
    const normalized = country.trim().toUpperCase();
    if (normalized === 'NG') return this.nigeriaProvider;
    return new InternationalVerificationProvider(normalized);
  }

  async verify(
    input: IdentityVerificationInput,
  ): Promise<IdentityVerificationResult> {
    return this.resolve(input.country).verifyIdentity(input);
  }
}
