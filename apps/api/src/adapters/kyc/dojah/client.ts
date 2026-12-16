import { ProviderError } from '../../../ports/provider-errors.js';

export class DojahError extends ProviderError {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message, { code, status, kind: 'http' });
    this.name = 'DojahError';
  }
}

export class DojahNetworkError extends ProviderError {
  constructor(message: string) {
    super(message, { code: 'provider_network', status: 0, kind: 'network' });
    this.name = 'DojahNetworkError';
  }
}

export class DojahConfigurationError extends ProviderError {
  constructor(message: string) {
    super(message, { code: 'provider_not_configured', status: 0, kind: 'configuration' });
    this.name = 'DojahConfigurationError';
  }
}

export interface DojahClientOptions {
  baseUrl: string;
  appId: string | undefined;
  secretKey: string | undefined;
  timeoutMs: number;
}

export class DojahClient {
  constructor(private readonly options: DojahClientOptions) {}

  get configured(): boolean {
    return Boolean(this.options.appId && this.options.secretKey);
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    if (!this.options.appId || !this.options.secretKey) {
      throw new DojahConfigurationError(
        'Dojah is not configured. Set DOJAH_APP_ID and DOJAH_SECRET_KEY.',
      );
    }
    let response: Response;
    try {
      response = await fetch(`${this.options.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          Authorization: this.options.secretKey,
          AppId: this.options.appId,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch {
      throw new DojahNetworkError('Dojah request failed (network/timeout)');
    }

    const text = await response.text();
    let parsed: any = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new DojahNetworkError(`Dojah returned non-JSON (HTTP ${response.status})`);
      }
    }
    if (!response.ok) {
      const code = parsed?.error?.code ?? parsed?.error ?? `http_${response.status}`;
      throw new DojahError(`Dojah request failed (HTTP ${response.status})`, response.status, String(code));
    }
    return parsed as T;
  }
}
