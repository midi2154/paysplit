import { randomUUID } from 'node:crypto';
import type {
  Bank,
  CollectionAccountDetails,
  CreateCollectionAccountInput,
  PaymentProvider,
  ProviderWebhookEvent,
  ResolvedAccount,
  SalaryCreditInput,
  SalaryCreditResult,
  TransferInput,
  TransferResult,
} from '../../src/ports/payment-provider.js';
import { HePaidError, HePaidNetworkError } from '../../src/adapters/payments/hepaid/client.js';
import { computeSignature, verifySignature } from '../../src/adapters/payments/hepaid/signature.js';

export class FakePaymentProvider implements PaymentProvider {
  readonly name = 'hepaid-fake';
  transferMode: 'success' | 'pending' | 'timeout' | 'fail' | 'unknown' | 'server_error' = 'success';
  creditMode: 'confirmed' | 'fail' = 'confirmed';
  resolveMode: 'ok' | 'fail' = 'ok';
  webhookSecret = 'whsec_test_secret';
  transferCalls: TransferInput[] = [];
  creditCalls: SalaryCreditInput[] = [];
  accounts = new Map<string, CollectionAccountDetails>();
  transferResults = new Map<string, TransferResult>();
  balances = new Map<string, bigint>();
  idempotencyResponses = new Map<string, TransferResult>();

  constructor(
    private readonly options: { accountNumber?: string; accountName?: string } = {},
  ) {}

  async createCollectionAccount(
    input: CreateCollectionAccountInput,
  ): Promise<CollectionAccountDetails> {
    const existing = this.accounts.get(input.reference);
    if (existing) return existing;
    const account: CollectionAccountDetails = {
      providerRef: input.reference,
      status: 'active',
      bankCode: '058',
      bankName: 'GTBank',
      accountNumber: this.options.accountNumber ?? '0123456789',
      accountName: this.options.accountName ?? 'ADA OBI / PAYSPLIT',
      failureReason: null,
    };
    this.accounts.set(input.reference, account);
    this.balances.set(input.reference, 0n);
    return account;
  }

  async getCollectionAccount(providerRef: string): Promise<CollectionAccountDetails | null> {
    return this.accounts.get(providerRef) ?? null;
  }

  async creditSalary(input: SalaryCreditInput): Promise<SalaryCreditResult> {
    this.creditCalls.push(input);
    if (this.creditMode === 'fail') {
      throw new HePaidError('Insufficient balance', 'insufficient_balance', 422);
    }
    const creditRef = `credit_${input.reference.replace(/[^A-Za-z0-9_.:-]/g, '')}`;
    this.balances.set(
      input.collectionRef,
      (this.balances.get(input.collectionRef) ?? 0n) + input.amountMinor,
    );
    return {
      providerRef: creditRef,
      status: 'confirmed',
      amountMinor: input.amountMinor,
      failureReason: null,
    };
  }

  async listBanks(): Promise<Bank[]> {
    return [
      { code: '058', name: 'GTBank', logoUrl: null },
      { code: '044', name: 'Access Bank', logoUrl: null },
      { code: '011', name: 'First Bank', logoUrl: null },
    ];
  }

  async resolveAccount(bankCode: string, accountNumber: string): Promise<ResolvedAccount> {
    if (this.resolveMode === 'fail') {
      throw new HePaidError('No gateway', 'no_gateway_available', 422);
    }
    return {
      bankCode,
      accountNumber,
      accountName: 'ADA OBI',
      bankName: 'GTBank',
    };
  }

  async transfer(input: TransferInput): Promise<TransferResult> {
    this.transferCalls.push(input);
    const prior = this.idempotencyResponses.get(input.idempotencyKey);
    if (prior) return prior;

    if (this.transferMode === 'timeout') {
      throw new HePaidNetworkError('simulated timeout');
    }
    if (this.transferMode === 'server_error') {
      throw new HePaidError('HePaid internal error', 'internal_error', 500);
    }
    if (this.transferMode === 'fail') {
      const failed: TransferResult = {
        providerRef: input.reference,
        status: 'failed',
        feeMinor: 0n,
        failureReason: 'Simulated rejection',
      };
      this.idempotencyResponses.set(input.idempotencyKey, failed);
      this.transferResults.set(input.reference, failed);
      return failed;
    }
    if (this.transferMode === 'unknown') {
      throw new HePaidNetworkError('simulated uncertain response');
    }
    const result: TransferResult = {
      providerRef: input.reference,
      status: this.transferMode === 'pending' ? 'pending' : 'success',
      feeMinor: 0n,
      failureReason: null,
    };
    this.idempotencyResponses.set(input.idempotencyKey, result);
    this.transferResults.set(input.reference, result);
    if (result.status === 'success') {
      this.balances.set(
        input.sourceCollectionRef,
        (this.balances.get(input.sourceCollectionRef) ?? 0n) - input.amountMinor,
      );
    }
    return result;
  }

  async getTransfer(reference: string): Promise<TransferResult | null> {
    return this.transferResults.get(reference) ?? null;
  }

  async getCollectionBalance(providerRef: string): Promise<bigint | null> {
    return this.balances.get(providerRef) ?? null;
  }

  /** Test helper: mutate the provider record before a reconciliation/webhook. */
  setTransferResult(reference: string, result: TransferResult): void {
    this.transferResults.set(reference, result);
    const source = this.transferCalls.find((call) => call.reference === reference);
    if (source && result.status === 'success') {
      this.balances.set(
        source.sourceCollectionRef,
        (this.balances.get(source.sourceCollectionRef) ?? 0n) - source.amountMinor,
      );
    }
  }

  /** Test helper: money arrives in the provider wallet outside the app (e.g. webhook). */
  creditProviderBalance(reference: string, amountMinor: bigint): void {
    this.balances.set(reference, (this.balances.get(reference) ?? 0n) + amountMinor);
  }

  verifyWebhook(rawBody: Buffer | string, headers: Record<string, string | undefined>): boolean {
    return verifySignature({
      secret: this.webhookSecret,
      header: headers['hepaid-signature'],
      rawBody,
      toleranceSeconds: 300,
    });
  }

  parseWebhook(rawBody: Buffer | string): ProviderWebhookEvent {
    const parsed = JSON.parse(typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8'));
    return {
      eventId: String(parsed.id),
      eventType: String(parsed.type),
      mode: String(parsed.mode ?? 'Test'),
      payload: parsed,
    };
  }

  buildWebhook(
    type: string,
    data: Record<string, unknown>,
    eventId: string = randomUUID(),
  ): { body: Buffer; headers: Record<string, string> } {
    const payload = {
      id: eventId,
      type,
      createdAt: new Date().toISOString(),
      mode: 'Test',
      data,
    };
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const t = Math.floor(Date.now() / 1000);
    const signature = computeSignature(this.webhookSecret, t, body);
    return {
      body,
      headers: {
        'content-type': 'application/json',
        'hepaid-signature': `t=${t},v1=${signature}`,
        'hepaid-event-id': eventId,
        'hepaid-event-type': type,
      },
    };
  }
}
