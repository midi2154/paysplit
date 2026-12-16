export const ROLES = ['user', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const KYC_STATUSES = [
  'not_started',
  'in_progress',
  'pending_review',
  'action_required',
  'approved',
  'rejected',
  'reverification_required',
] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

export const KYC_ID_TYPES = ['bvn', 'nin'] as const;
export type KycIdType = (typeof KYC_ID_TYPES)[number];

export const WALLET_CATEGORIES = [
  'savings',
  'emergency',
  'rent',
  'bills',
  'education',
  'travel',
  'investment',
  'other',
] as const;
export type WalletCategory = (typeof WALLET_CATEGORIES)[number];

export const BENEFICIARY_CATEGORIES = [
  'family',
  'personal',
  'rent',
  'utilities',
  'education',
  'bills',
  'other',
] as const;
export type BeneficiaryCategory = (typeof BENEFICIARY_CATEGORIES)[number];

export const DESTINATION_TYPES = ['wallet', 'beneficiary'] as const;
export type DestinationType = (typeof DESTINATION_TYPES)[number];

export const ALLOCATION_METHODS = ['fixed', 'percentage'] as const;
export type AllocationMethod = (typeof ALLOCATION_METHODS)[number];

export const RULE_STATUSES = ['draft', 'active', 'paused', 'deleted'] as const;
export type RuleStatus = (typeof RULE_STATUSES)[number];

export const EXECUTION_TRIGGERS = ['auto', 'manual', 'scheduled', 'admin'] as const;
export type ExecutionTrigger = (typeof EXECUTION_TRIGGERS)[number];

export const EXECUTION_STATUSES = [
  'pending',
  'successful',
  'partially_completed',
  'failed',
] as const;
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

export const ITEM_STATUSES = [
  'allocated',
  'pending',
  'success',
  'failed',
  'skipped_insufficient_funds',
  'reversed',
] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const TRANSACTION_TYPES = [
  'salary_in',
  'wallet_allocation',
  'beneficiary_transfer',
  'wallet_to_salary',
  'fee',
  'reversal',
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_STATUSES = [
  'pending',
  'success',
  'failed',
  'retrying',
  'reversed',
  'unknown',
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const SALARY_PAYMENT_STATUSES = ['pending', 'confirmed', 'failed', 'ignored'] as const;
export type SalaryPaymentStatus = (typeof SALARY_PAYMENT_STATUSES)[number];

export const SALARY_ACCOUNT_STATUSES = ['pending', 'active', 'failed', 'deactivated'] as const;
export type SalaryAccountStatus = (typeof SALARY_ACCOUNT_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  'verification',
  'salary_received',
  'split_executed',
  'split_partial',
  'transfer_failed',
  'transfer_retrying',
  'transfer_receipt',
  'upcoming_split',
  'monthly_summary',
  'limit_exceeded',
  'security',
  'wallet_moved',
  'admin_payin',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const LEDGER_ACCOUNT_KINDS = [
  'provider_holding',
  'user_salary',
  'user_wallet',
  'in_flight',
  'fees',
] as const;
export type LedgerAccountKind = (typeof LEDGER_ACCOUNT_KINDS)[number];

export const PAY_CYCLE_TIMEZONE_DEFAULT = 'Africa/Lagos';

export const CATEGORY_LABELS: Record<string, string> = {
  savings: 'Savings',
  emergency: 'Emergency',
  rent: 'Rent',
  bills: 'Bills',
  education: 'Education',
  travel: 'Travel',
  investment: 'Investment',
  other: 'Other',
  family: 'Family',
  personal: 'Personal',
  utilities: 'Utilities',
};

export const KYC_STATUS_LABELS: Record<KycStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  pending_review: 'Pending review',
  action_required: 'Action required',
  approved: 'Approved',
  rejected: 'Rejected',
  reverification_required: 'Re-verification required',
};

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  salary_in: 'Salary received',
  wallet_allocation: 'Wallet allocation',
  beneficiary_transfer: 'Beneficiary transfer',
  wallet_to_salary: 'Wallet to salary account',
  fee: 'Fee',
  reversal: 'Reversal',
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  pending: 'Pending',
  success: 'Successful',
  failed: 'Failed',
  retrying: 'Retrying',
  reversed: 'Reversed',
  unknown: 'Awaiting provider confirmation',
};

export const EXECUTION_STATUS_LABELS: Record<ExecutionStatus, string> = {
  pending: 'Pending',
  successful: 'Successful',
  partially_completed: 'Partially completed',
  failed: 'Failed',
};

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  allocated: 'Allocated',
  pending: 'Transfer pending',
  success: 'Successful',
  failed: 'Failed',
  skipped_insufficient_funds: 'Skipped — insufficient funds',
  reversed: 'Reversed',
};
