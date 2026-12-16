import type {
  ExecutionItem,
  ItemStatus,
  SalaryAccount,
  SalaryPayment,
  SplitExecution,
  Transaction,
} from '@paysplit/shared';
import type {
  salaryAccounts,
  salaryPayments,
  splitExecutionItems,
  splitExecutions,
  transactions,
  profiles,
} from '../db/schema.js';
import { decryptField } from './crypto.js';
import { maskIdentifier } from '../logger.js';

type TransactionRow = typeof transactions.$inferSelect;
type SalaryPaymentRow = typeof salaryPayments.$inferSelect;
type ExecutionRow = typeof splitExecutions.$inferSelect;
type ItemRow = typeof splitExecutionItems.$inferSelect;
type SalaryAccountRow = typeof salaryAccounts.$inferSelect;
type ProfileRow = typeof profiles.$inferSelect;

export function transactionDto(row: TransactionRow): Transaction {
  return {
    id: row.id,
    reference: row.reference,
    type: row.type as Transaction['type'],
    status: row.status as Transaction['status'],
    amount: row.amountMinor.toString(),
    fee: row.feeMinor.toString(),
    currency: row.currency,
    description: row.description,
    source: row.source,
    destination: row.destination,
    providerRef: row.providerRef,
    walletId: row.walletId,
    beneficiaryId: row.beneficiaryId,
    executionId: row.executionId,
    ruleId: row.ruleId,
    failureReason: row.failureReason,
    attempts: row.attempts,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

export function salaryPaymentDto(
  row: SalaryPaymentRow,
  allocationCount = 0,
  executionId: string | null = null,
): SalaryPayment {
  return {
    id: row.id,
    amount: row.amountMinor.toString(),
    fee: row.feeMinor.toString(),
    status: row.status as SalaryPayment['status'],
    source: row.source as SalaryPayment['source'],
    providerRef: row.providerRef,
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    allocationCount,
    executionId,
  };
}

export function executionItemDto(row: ItemRow): ExecutionItem {
  const snapshot = row.ruleSnapshot as Record<string, unknown>;
  return {
    id: row.id,
    ruleId: row.ruleId,
    ruleName: (snapshot.ruleName as string) ?? row.destinationName,
    destinationType: row.destinationType as ExecutionItem['destinationType'],
    destinationId: row.destinationId,
    destinationName: row.destinationName,
    destinationCategory: row.destinationCategory,
    method: row.method as ExecutionItem['method'],
    value: row.value.toString(),
    priority: row.priority,
    requested: row.requestedMinor.toString(),
    allocated: row.allocatedMinor.toString(),
    availableAtEvaluation: row.availableAtEvaluationMinor.toString(),
    status: row.status as ItemStatus,
    reason:
      row.reason ??
      (typeof snapshot.reason === 'string' ? (snapshot.reason as string) : null),
    transactionId: row.transactionId,
    transactionStatus: (snapshot.transactionStatus as ExecutionItem['transactionStatus']) ?? null,
  };
}

export function executionDto(row: ExecutionRow, items: ItemRow[]): SplitExecution {
  return {
    id: row.id,
    salaryPaymentId: row.salaryPaymentId,
    trigger: row.trigger as SplitExecution['trigger'],
    payCycleKey: row.payCycleKey,
    baseAmount: row.baseMinor.toString(),
    salaryAmount: row.baseMinor.toString(),
    status: row.status as SplitExecution['status'],
    remainderAmount: row.remainderMinor.toString(),
    totalAllocated: row.totalAllocatedMinor.toString(),
    totalWallet: row.totalWalletMinor.toString(),
    totalBeneficiary: row.totalBeneficiaryMinor.toString(),
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    items: items
      .slice()
      .sort((a, b) => a.priority - b.priority || a.createdAt.getTime() - b.createdAt.getTime())
      .map(executionItemDto),
  };
}

export function salaryAccountDto(row: SalaryAccountRow, reveal: boolean): SalaryAccount {
  let accountNumber: string | null = null;
  if (reveal && row.accountNumberEnc) {
    try {
      accountNumber = decryptField(row.accountNumberEnc);
    } catch {
      accountNumber = null;
    }
  }
  return {
    id: row.id,
    provider: row.provider,
    status: row.status as SalaryAccount['status'],
    bankCode: row.bankCode,
    bankName: row.bankName,
    accountNumberMasked: row.accountNumberMasked ?? (accountNumber ? maskIdentifier(accountNumber) : null),
    accountNumber,
    accountName: row.accountName,
    failureReason: row.failureReason,
    createdAt: row.createdAt.toISOString(),
  };
}

export function profileDto(row: ProfileRow | undefined) {
  return {
    country: row?.country ?? null,
    phone: row?.phone ?? null,
    timezone: row?.timezone ?? null,
    expectedSalaryDay: row?.expectedSalaryDay ?? null,
  };
}
