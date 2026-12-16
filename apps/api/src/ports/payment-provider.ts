export interface CreateCollectionAccountInput {
  /** our stable reference, e.g. psu-<userId> */
  reference: string;
  externalId: string;
  email: string;
  name: string;
  idType: 'bvn' | 'nin';
  idNumber: string;
}

export interface CollectionAccountDetails {
  providerRef: string;
  status: 'active' | 'pending' | 'failed';
  bankCode: string | null;
  bankName: string | null;
  accountNumber: string | null;
  accountName: string | null;
  failureReason: string | null;
}

export interface SalaryCreditInput {
  collectionRef: string;
  amountMinor: bigint;
  reference: string;
  narration: string;
}

export interface SalaryCreditResult {
  providerRef: string;
  status: 'confirmed' | 'pending' | 'failed';
  amountMinor: bigint;
  failureReason: string | null;
}

export interface Bank {
  code: string;
  name: string;
  logoUrl: string | null;
}

export interface ResolvedAccount {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  bankName: string | null;
}

export interface TransferInput {
  idempotencyKey: string;
  reference: string;
  sourceCollectionRef: string;
  amountMinor: bigint;
  currency: string;
  recipient: {
    bankCode: string;
    bankName?: string;
    accountNumber: string;
    accountName: string;
  };
  narration: string;
}

export type ProviderTransferStatus = 'pending' | 'success' | 'failed' | 'reversed' | 'unknown';

export interface TransferResult {
  providerRef: string;
  status: ProviderTransferStatus;
  feeMinor: bigint;
  failureReason: string | null;
}

export interface ProviderWebhookEvent {
  eventId: string;
  eventType: string;
  mode: string;
  payload: unknown;
}

export interface PaymentProvider {
  readonly name: string;
  createCollectionAccount(input: CreateCollectionAccountInput): Promise<CollectionAccountDetails>;
  getCollectionAccount(providerRef: string): Promise<CollectionAccountDetails | null>;
  creditSalary(input: SalaryCreditInput): Promise<SalaryCreditResult>;
  listBanks(): Promise<Bank[]>;
  resolveAccount(bankCode: string, accountNumber: string): Promise<ResolvedAccount>;
  transfer(input: TransferInput): Promise<TransferResult>;
  getTransfer(reference: string): Promise<TransferResult | null>;
  /** Total provider-held balance for the collection wallet (available + in transit). */
  getCollectionBalance(providerRef: string): Promise<bigint | null>;
  verifyWebhook(rawBody: Buffer | string, headers: Record<string, string | undefined>): boolean;
  parseWebhook(rawBody: Buffer | string): ProviderWebhookEvent;
}
