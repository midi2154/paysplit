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
} from '../../../ports/payment-provider.js';
import { HePaidClient, HePaidError } from './client.js';
import { mapTransferStatus, mapWalletStatus } from './status-map.js';
import { verifySignature } from './signature.js';
import { redactText } from '../../../redact.js';

function toSafeNumber(amount: bigint): number {
  if (amount > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Amount exceeds safe JSON range');
  // Provider wire format is a JSON integer; BigInt was used for all arithmetic.
  return Number(amount);
}

function toBigInt(value: unknown): bigint {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^\d+$/.test(value)) return BigInt(value);
  return 0n;
}

interface RawWallet {
  id?: string;
  reference: string;
  status?: string;
  fundingAccount?: {
    accountName?: string | null;
    accounts?: Array<{
      bankCode?: string;
      bankName?: string;
      accountNumber?: string;
      accountName?: string;
    }>;
    gateway?: string;
  } | null;
  balance?: { available?: number; inTransit?: number };
  failureReason?: string | null;
}

interface RawTransfer {
  id?: string;
  reference: string;
  status?: string;
  amount?: number;
  fee?: number;
  failureReason?: string | null;
}

export class HePaidPaymentProvider implements PaymentProvider {
  readonly name = 'hepaid';
  private readonly client: HePaidClient;
  private readonly webhookSecret: string | undefined;
  private readonly webhookToleranceSeconds: number;

  constructor(
    options: {
      baseUrl: string;
      secretKey: string | undefined;
      timeoutMs: number;
      webhookSecret: string | undefined;
      webhookToleranceSeconds: number;
    },
    private readonly deps: { nowSeconds?: () => number } = {},
  ) {
    this.client = new HePaidClient({
      baseUrl: options.baseUrl,
      secretKey: options.secretKey,
      timeoutMs: options.timeoutMs,
    });
    this.webhookSecret = options.webhookSecret;
    this.webhookToleranceSeconds = options.webhookToleranceSeconds;
  }

  private mapWallet(wallet: RawWallet): CollectionAccountDetails {
    const account = wallet.fundingAccount?.accounts?.[0] ?? null;
    const status = mapWalletStatus(wallet.status);
    return {
      providerRef: wallet.reference,
      status,
      bankCode: account?.bankCode ?? null,
      bankName: account?.bankName ?? null,
      accountNumber: account?.accountNumber ?? null,
      accountName:
        account?.accountName ?? wallet.fundingAccount?.accountName ?? null,
      failureReason: wallet.failureReason ? redactText(wallet.failureReason) : null,
    };
  }

  async createCollectionAccount(
    input: CreateCollectionAccountInput,
  ): Promise<CollectionAccountDetails> {
    const wallet = await this.client.request<RawWallet>({
      method: 'POST',
      path: '/wallets',
      idempotencyKey: `wallet:${input.reference}`,
      body: {
        reference: input.reference,
        customer: {
          email: input.email,
          name: input.name,
          externalId: input.externalId,
        },
        identity: {
          type: input.idType === 'bvn' ? 'Bvn' : 'Nin',
          number: input.idNumber,
        },
        currency: 'NGN',
        accountName: `${input.name} — PaySplit`,
        // Commission the fee to the organisation so the salary credit is whole.
        topUpFeePayer: 'Organization',
        metadata: { product: 'paysplit', userId: input.externalId },
      },
    });
    return this.mapWallet(wallet);
  }

  async getCollectionAccount(providerRef: string): Promise<CollectionAccountDetails | null> {
    try {
      const wallet = await this.client.request<RawWallet>({
        method: 'GET',
        path: `/wallets/${encodeURIComponent(providerRef)}`,
      });
      return this.mapWallet(wallet);
    } catch (error) {
      if (error instanceof HePaidError && error.status === 404) return null;
      throw error;
    }
  }

  async creditSalary(input: SalaryCreditInput): Promise<SalaryCreditResult> {
    const credit = await this.client.request<{
      id?: string;
      reference: string;
      amount?: number;
      createdAt?: string;
    }>({
      method: 'POST',
      path: `/wallets/${encodeURIComponent(input.collectionRef)}/credits`,
      idempotencyKey: `salary-credit:${input.reference}`,
      body: {
        reference: input.reference,
        amount: toSafeNumber(input.amountMinor),
        currency: 'NGN',
        narration: input.narration.slice(0, 100),
        metadata: { product: 'paysplit' },
      },
    });
    return {
      providerRef: credit.reference,
      status: 'confirmed',
      amountMinor: toBigInt(credit.amount ?? toSafeNumber(input.amountMinor)),
      failureReason: null,
    };
  }

  async listBanks(): Promise<Bank[]> {
    const banks = await this.client.request<Array<{ code: string; name: string; logoUrl?: string | null }>>({
      method: 'GET',
      path: '/banks',
      query: { currency: 'NGN' },
    });
    return banks.map((b) => ({ code: b.code, name: b.name, logoUrl: b.logoUrl ?? null }));
  }

  async resolveAccount(bankCode: string, accountNumber: string): Promise<ResolvedAccount> {
    const resolved = await this.client.request<{
      bankCode: string;
      accountNumber: string;
      accountName: string;
      bankName?: string | null;
    }>({
      method: 'GET',
      path: '/banks/resolve',
      query: { currency: 'NGN', bankCode, accountNumber },
    });
    return {
      bankCode: resolved.bankCode,
      accountNumber: resolved.accountNumber,
      accountName: resolved.accountName,
      bankName: resolved.bankName ?? null,
    };
  }

  async transfer(input: TransferInput): Promise<TransferResult> {
    const transfer = await this.client.request<RawTransfer>({
      method: 'POST',
      path: '/transfers',
      idempotencyKey: input.idempotencyKey,
      body: {
        reference: input.reference,
        amount: toSafeNumber(input.amountMinor),
        currency: input.currency,
        recipient: {
          bankCode: input.recipient.bankCode,
          bankName: input.recipient.bankName ?? null,
          accountNumber: input.recipient.accountNumber,
          accountName: input.recipient.accountName,
        },
        narration: input.narration.slice(0, 100),
        sourceWallet: input.sourceCollectionRef,
        metadata: { product: 'paysplit' },
      },
    });
    return {
      providerRef: transfer.reference,
      status: mapTransferStatus(transfer.status),
      feeMinor: toBigInt(transfer.fee),
      failureReason: transfer.failureReason ? redactText(transfer.failureReason) : null,
    };
  }

  async getTransfer(reference: string): Promise<TransferResult | null> {
    try {
      const transfer = await this.client.request<RawTransfer>({
        method: 'GET',
        path: `/transfers/${encodeURIComponent(reference)}`,
      });
      return {
        providerRef: transfer.reference,
        status: mapTransferStatus(transfer.status),
        feeMinor: toBigInt(transfer.fee),
        failureReason: transfer.failureReason ? redactText(transfer.failureReason) : null,
      };
    } catch (error) {
      if (error instanceof HePaidError && error.status === 404) return null;
      throw error;
    }
  }

  async getCollectionBalance(providerRef: string): Promise<bigint | null> {
    try {
      const raw = await this.client.request<RawWallet>({
        method: 'GET',
        path: `/wallets/${encodeURIComponent(providerRef)}`,
      });
      // The ledger's provider_holding represents the whole wallet balance. HePaid
      // reports the available part separately from withdrawals already in transit,
      // so reconciliation must compare against the total, not just `available`.
      return toBigInt(raw.balance?.available) + toBigInt(raw.balance?.inTransit);
    } catch (error) {
      if (error instanceof HePaidError && error.status === 404) return null;
      throw error;
    }
  }

  verifyWebhook(rawBody: Buffer | string, headers: Record<string, string | undefined>): boolean {
    const header =
      headers['hepaid-signature'] ?? headers['HePaid-Signature'] ?? headers['HEPAID-SIGNATURE'];
    return verifySignature({
      secret: this.webhookSecret,
      header,
      rawBody,
      toleranceSeconds: this.webhookToleranceSeconds,
      nowSeconds: this.deps.nowSeconds?.(),
    });
  }

  parseWebhook(rawBody: Buffer | string): ProviderWebhookEvent {
    const parsed = JSON.parse(typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.type) {
      throw new Error('Malformed HePaid webhook payload');
    }
    return {
      eventId: String(parsed.id),
      eventType: String(parsed.type),
      mode: String(parsed.mode ?? 'Test'),
      payload: parsed,
    };
  }
}
