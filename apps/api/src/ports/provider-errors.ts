/**
 * Provider-neutral error raised by adapters implementing the ports.
 * Application/domain code may catch this without importing any provider SDK or adapter.
 */
export type ProviderErrorKind = 'http' | 'network' | 'configuration';

export interface ProviderErrorOptions {
  code?: string;
  status?: number;
  kind?: ProviderErrorKind;
  details?: unknown;
}

export class ProviderError extends Error {
  readonly code: string;
  readonly status: number;
  readonly kind: ProviderErrorKind;
  readonly details?: unknown;

  constructor(message: string, options: ProviderErrorOptions = {}) {
    super(message);
    this.name = 'ProviderError';
    this.code = options.code ?? 'provider_error';
    this.status = options.status ?? 0;
    this.kind = options.kind ?? 'http';
    this.details = options.details;
  }

  get configuration(): boolean {
    return this.kind === 'configuration';
  }

  get network(): boolean {
    return this.kind === 'network';
  }
}

export function isProviderError(error: unknown): error is ProviderError {
  return error instanceof ProviderError;
}
