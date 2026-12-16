import { redactText } from '../../../redact.js';
import { ProviderError } from '../../../ports/provider-errors.js';

export class HePaidError extends ProviderError {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message, { code, status, kind: 'http', details });
    this.name = 'HePaidError';
  }
}

export class HePaidNetworkError extends ProviderError {
  constructor(message: string, readonly cause?: unknown) {
    super(message, { code: 'provider_network', status: 0, kind: 'network' });
    this.name = 'HePaidNetworkError';
  }
}

export class HePaidConfigurationError extends ProviderError {
  constructor(message: string) {
    super(message, { code: 'provider_not_configured', status: 0, kind: 'configuration' });
    this.name = 'HePaidConfigurationError';
  }
}

interface RequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
  query?: Record<string, string>;
  idempotencyKey?: string;
}

export interface HePaidClientOptions {
  baseUrl: string;
  secretKey: string | undefined;
  timeoutMs: number;
}

/**
 * Minimal fetch-based HePaid client (no SDK). Server-side only.
 * Writes carry an Idempotency-Key; the response envelope is unwrapped.
 */
export class HePaidClient {
  constructor(private readonly options: HePaidClientOptions) {}

  get configured(): boolean {
    return Boolean(this.options.secretKey);
  }

  private requireKey(): string {
    if (!this.options.secretKey) {
      throw new HePaidConfigurationError(
        'HePaid is not configured. Set HEPAID_SECRET_KEY in the environment.',
      );
    }
    return this.options.secretKey;
  }

  async request<T>(options: RequestOptions): Promise<T> {
    const key = this.requireKey();
    const url = new URL(`${this.options.baseUrl}${options.path}`);
    for (const [name, value] of Object.entries(options.query ?? {})) {
      url.searchParams.set(name, value);
    }
    const headers: Record<string, string> = {
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch (error) {
      throw new HePaidNetworkError('HePaid request failed (network/timeout)', error);
    }

    const text = await response.text();
    let parsed: any = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new HePaidNetworkError(
          `HePaid returned a non-JSON response (HTTP ${response.status})`,
        );
      }
    }

    if (!response.ok || parsed?.success === false) {
      const code = parsed?.error?.code ?? `http_${response.status}`;
      const message = parsed?.error?.message ?? `HePaid request failed with HTTP ${response.status}`;
      throw new HePaidError(redactText(message), code, response.status, parsed?.error?.details);
    }

    return parsed?.data as T;
  }
}
