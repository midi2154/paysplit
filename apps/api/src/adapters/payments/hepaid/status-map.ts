import type { ProviderTransferStatus } from '../../../ports/payment-provider.js';

/** HePaid transfer status vocabulary -> normalized internal status. */
export function mapTransferStatus(status: string | null | undefined): ProviderTransferStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'succeeded':
      return 'success';
    case 'failed':
      return 'failed';
    case 'reversed':
      return 'reversed';
    case 'pending':
    case 'processing':
      return 'pending';
    default:
      return 'unknown';
  }
}

export function mapWalletStatus(
  status: string | null | undefined,
): 'active' | 'pending' | 'failed' {
  switch ((status ?? '').toLowerCase()) {
    case 'active':
      return 'active';
    case 'pending':
      return 'pending';
    default:
      return 'failed';
  }
}
