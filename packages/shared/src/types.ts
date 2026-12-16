import type {
  AllocationMethod,
  BeneficiaryCategory,
  DestinationType,
  ExecutionStatus,
  ExecutionTrigger,
  ItemStatus,
  KycIdType,
  KycStatus,
  LedgerAccountKind,
  NotificationType,
  Role,
  RuleStatus,
  SalaryAccountStatus,
  SalaryPaymentStatus,
  TransactionStatus,
  TransactionType,
  WalletCategory,
} from './constants';

/** Every money value crosses the wire as a base-10 integer string of minor units. */
export type MinorString = string;

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string;
  };
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  emailVerified: boolean;
  createdAt: string;
}

export interface MeResponse {
  user: SessionUser;
  profile: Profile;
  kyc: KycVerification;
  salaryAccount: SalaryAccount | null;
  limits: AccountLimits;
  notificationPreferences: {
    notifyTransactions: boolean;
    notifySummaries: boolean;
  };
}

export interface AccountLimits {
  tier: 'unverified' | 'verified';
  canDisburse: boolean;
  /** Integer minor-unit strings. Zero for the unverified tier. */
  maxPerTransfer: string;
  maxPerCycle: string;
}

export interface Profile {
  country: string | null;
  phone: string | null;
  timezone: string | null;
  expectedSalaryDay: number | null;
}

export interface KycVerification {
  id: string | null;
  provider: string;
  country: string | null;
  idType: KycIdType | null;
  status: KycStatus;
  maskedIdentifier: string | null;
  failureReason: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  nextStep: string | null;
}

export interface SalaryAccount {
  id: string;
  provider: string;
  status: SalaryAccountStatus;
  bankCode: string | null;
  bankName: string | null;
  accountNumberMasked: string | null;
  accountNumber: string | null;
  accountName: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface Wallet {
  id: string;
  name: string;
  category: WalletCategory;
  targetAmount: MinorString | null;
  description: string | null;
  balance: MinorString;
  totalAllocated: MinorString;
  totalMovedToSalary: MinorString;
  pendingAmount: MinorString;
  archivedAt: string | null;
  createdAt: string;
  rule: RuleSummary | null;
}

export interface RuleSummary {
  id: string;
  name: string;
  method: AllocationMethod;
  value: string;
  priority: number;
  status: RuleStatus;
}

export interface Beneficiary {
  id: string;
  name: string;
  category: BeneficiaryCategory;
  bankCode: string;
  bankName: string;
  accountNumberMasked: string;
  accountName: string;
  narration: string | null;
  removedAt: string | null;
  createdAt: string;
  rule: RuleSummary | null;
}

export interface SplitRule {
  id: string;
  name: string;
  destinationType: DestinationType;
  destinationId: string;
  destinationName: string | null;
  destinationCategory: string | null;
  method: AllocationMethod;
  /** fixed => minor units; percentage => basis points */
  value: string;
  priority: number;
  status: RuleStatus;
  createdAt: string;
  updatedAt: string;
  lastExecution: {
    executionId: string;
    status: ItemStatus;
    allocated: MinorString;
    executedAt: string;
  } | null;
}

export interface ExecutionItem {
  id: string;
  ruleId: string | null;
  ruleName: string;
  destinationType: DestinationType;
  destinationId: string;
  destinationName: string | null;
  destinationCategory: string | null;
  method: AllocationMethod;
  value: string;
  priority: number;
  requested: MinorString;
  allocated: MinorString;
  availableAtEvaluation: MinorString;
  status: ItemStatus;
  reason: string | null;
  transactionId: string | null;
  transactionStatus: TransactionStatus | null;
}

export interface PreviewAllocation {
  ruleId: string;
  ruleName: string;
  destinationType: DestinationType;
  destinationId: string;
  destinationName: string;
  destinationCategory: string | null;
  method: AllocationMethod;
  value: string;
  priority: number;
  requested: MinorString;
  allocated: MinorString;
  availableAtEvaluation: MinorString;
  status: string;
}

export interface RunNowPreview {
  salaryPaymentId: string | null;
  baseAmount: MinorString;
  availableAmount: MinorString;
  allocations: PreviewAllocation[];
  totalAllocated: MinorString;
  remainderAmount: MinorString;
  status: string;
  canRun: boolean;
  blockedReason: string | null;
}

export interface SplitExecution {
  id: string;
  salaryPaymentId: string;
  trigger: ExecutionTrigger;
  payCycleKey: string;
  baseAmount: MinorString;
  salaryAmount: MinorString;
  status: ExecutionStatus;
  remainderAmount: MinorString;
  totalAllocated: MinorString;
  totalWallet: MinorString;
  totalBeneficiary: MinorString;
  createdAt: string;
  completedAt: string | null;
  items: ExecutionItem[];
}

export interface SalaryPayment {
  id: string;
  amount: MinorString;
  fee: MinorString;
  status: SalaryPaymentStatus;
  source: 'provider' | 'admin_test';
  providerRef: string;
  confirmedAt: string | null;
  createdAt: string;
  allocationCount: number;
  executionId: string | null;
}

export interface Transaction {
  id: string;
  reference: string;
  type: TransactionType;
  status: TransactionStatus;
  amount: MinorString;
  fee: MinorString;
  currency: string;
  description: string;
  source: string;
  destination: string;
  providerRef: string | null;
  walletId: string | null;
  beneficiaryId: string | null;
  executionId: string | null;
  ruleId: string | null;
  failureReason: string | null;
  attempts: number;
  createdAt: string;
  completedAt: string | null;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface DashboardSummary {
  salaryAccount: SalaryAccount | null;
  kyc: KycVerification;
  profile: Profile;
  salaryBalance: MinorString;
  walletBalance: MinorString;
  inFlight: MinorString;
  salaryReceivedPeriod: MinorString;
  periodLabel: string;
  totalAllocated: MinorString;
  nextExpectedSalaryDate: string | null;
  nextExpectedSplitDate: string | null;
  salaryAwaited: boolean;
  recentExecutions: SplitExecution[];
  wallets: Wallet[];
  recentTransactions: Transaction[];
  unreadNotifications: number;
  canRunNow: boolean;
  runNowPaymentId: string | null;
  onboarding: {
    emailVerified: boolean;
    profileComplete: boolean;
    kycApproved: boolean;
    salaryAccountActive: boolean;
    hasWallet: boolean;
    hasBeneficiary: boolean;
    hasActiveRule: boolean;
  };
}

export interface LedgerAccountBalance {
  accountId: string;
  kind: LedgerAccountKind;
  ownerUserId: string | null;
  walletId: string | null;
  balance: MinorString;
}

export interface StatementRow {
  date: string;
  reference: string;
  type: TransactionType;
  description: string;
  source: string;
  destination: string;
  amount: MinorString;
  fee: MinorString;
  currency: string;
  status: TransactionStatus;
  providerRef: string | null;
}

export interface Statement {
  from: string;
  to: string;
  openingBalance: MinorString;
  closingBalance: MinorString;
  totalSalaryReceived: MinorString;
  totalAllocatedToWallets: MinorString;
  totalTransferredToBeneficiaries: MinorString
  totalMovedToSalary: MinorString;
  rows: StatementRow[];
}

export interface Bank {
  code: string;
  name: string;
  logoUrl: string | null;
}

export interface AdminOverview {
  totalUsers: number;
  verifiedUsers: number;
  unverifiedUsers: number;
  totalSalaryPaid: MinorString;
  totalExecutions: number;
  pendingTransfers: number;
  unresolvedFindings: number;
}

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  kycStatus: KycStatus;
  salaryAccountStatus: SalaryAccountStatus | null;
  createdAt: string;
  eligibleForPayIn: boolean;
}

export interface AdminUserDetail extends AdminUserRow {
  profile: Profile;
  salaryAccount: SalaryAccount | null;
  wallets: Wallet[];
  beneficiaries: Beneficiary[];
  rules: SplitRule[];
  salaryPayments: SalaryPayment[];
  executions: SplitExecution[];
}

export interface AdminPayInRun {
  salaryPaymentId: string;
  userId: string;
  userName: string;
  amount: MinorString;
  status: SalaryPaymentStatus;
  source: string;
  providerRef: string;
  createdAt: string;
  executionId: string | null;
  executionStatus: ExecutionStatus | null;
}

export interface AuditLogRow {
  id: string;
  actorId: string | null;
  actorRole: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  ip: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

export interface ReconciliationFinding {
  id: string;
  kind: string;
  severity: 'info' | 'warning' | 'critical';
  userId: string | null;
  message: string;
  details: Record<string, unknown> | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface ReconciliationRun {
  id: string;
  startedAt: string;
  completedAt: string | null;
  checkedAccounts: number;
  findings: number;
}
