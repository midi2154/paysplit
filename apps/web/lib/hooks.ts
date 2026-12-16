'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { TransactionQuery } from '@paysplit/shared';

export const queryKeys = {
  me: ['me'] as const,
  dashboard: ['dashboard'] as const,
  wallets: ['wallets'] as const,
  wallet: (id: string) => ['wallet', id] as const,
  beneficiaries: ['beneficiaries'] as const,
  beneficiary: (id: string) => ['beneficiary', id] as const,
  rules: (status?: string) => ['rules', status ?? 'all'] as const,
  rule: (id: string) => ['rule', id] as const,
  splits: ['splits'] as const,
  split: (id: string) => ['split', id] as const,
  salaryPayments: ['salary-payments'] as const,
  transactions: (query: Partial<TransactionQuery>) => ['transactions', query] as const,
  transaction: (id: string) => ['transaction', id] as const,
  notifications: ['notifications'] as const,
  kyc: ['kyc'] as const,
  banks: ['banks'] as const,
  adminOverview: ['admin', 'overview'] as const,
  adminUsers: (search: string) => ['admin', 'users', search] as const,
  adminUser: (id: string) => ['admin', 'user', id] as const,
  adminPayIns: ['admin', 'pay-ins'] as const,
  adminSalary: ['admin', 'salary'] as const,
  adminAudit: ['admin', 'audit'] as const,
  adminRecon: ['admin', 'reconciliation'] as const,
};

export function useMe() {
  return useQuery({ queryKey: queryKeys.me, queryFn: api.auth.me, retry: false });
}

export function useDashboard() {
  return useQuery({ queryKey: queryKeys.dashboard, queryFn: api.dashboard });
}

export function useWallets() {
  return useQuery({ queryKey: queryKeys.wallets, queryFn: api.wallets.list });
}

export function useWallet(id: string) {
  return useQuery({ queryKey: queryKeys.wallet(id), queryFn: () => api.wallets.get(id), enabled: !!id });
}

export function useBeneficiaries() {
  return useQuery({ queryKey: queryKeys.beneficiaries, queryFn: api.beneficiaries.list });
}

export function useBeneficiary(id: string) {
  return useQuery({
    queryKey: queryKeys.beneficiary(id),
    queryFn: () => api.beneficiaries.get(id),
    enabled: !!id,
  });
}

export function useRules(status?: string) {
  return useQuery({ queryKey: queryKeys.rules(status), queryFn: () => api.rules.list(status) });
}

export function useRule(id: string) {
  return useQuery({ queryKey: queryKeys.rule(id), queryFn: () => api.rules.get(id), enabled: !!id });
}

export function useSplits() {
  return useQuery({ queryKey: queryKeys.splits, queryFn: () => api.splits.list(50) });
}

export function useSplit(id: string) {
  return useQuery({ queryKey: queryKeys.split(id), queryFn: () => api.splits.get(id), enabled: !!id });
}

export function useSalaryPayments() {
  return useQuery({
    queryKey: queryKeys.salaryPayments,
    queryFn: () => api.salaryPayments.list(50),
  });
}

export function useSalaryPayment(id: string) {
  return useQuery({
    queryKey: ['salary-payment', id],
    queryFn: () => api.salaryPayments.get(id),
    enabled: !!id,
  });
}

export function useTransactions(query: Partial<TransactionQuery> = {}) {
  return useQuery({
    queryKey: queryKeys.transactions(query),
    queryFn: () => api.transactions.list(query),
  });
}

export function useTransaction(id: string) {
  return useQuery({
    queryKey: queryKeys.transaction(id),
    queryFn: () => api.transactions.get(id),
    enabled: !!id,
  });
}

export function useNotifications(unreadOnly = false) {
  return useQuery({
    queryKey: [...queryKeys.notifications, unreadOnly],
    queryFn: () => api.notifications.list({ limit: 50, unreadOnly }),
  });
}

export function useKyc() {
  return useQuery({ queryKey: queryKeys.kyc, queryFn: api.kyc.get });
}

export function useBanks() {
  return useQuery({
    queryKey: queryKeys.banks,
    queryFn: api.kyc.banks,
    staleTime: 60 * 60 * 1000,
  });
}

export function useAdminOverview() {
  return useQuery({ queryKey: queryKeys.adminOverview, queryFn: api.admin.overview });
}

export function useAdminUsers(search: string) {
  return useQuery({
    queryKey: queryKeys.adminUsers(search),
    queryFn: () => api.admin.users({ search: search || undefined, limit: 50 }),
  });
}

export function useAdminUser(id: string) {
  return useQuery({
    queryKey: queryKeys.adminUser(id),
    queryFn: () => api.admin.user(id),
    enabled: !!id,
  });
}

export function useAdminPayIns() {
  return useQuery({ queryKey: queryKeys.adminPayIns, queryFn: () => api.admin.payIns(50) });
}

export function useAdminSalaryPayments() {
  return useQuery({
    queryKey: queryKeys.adminSalary,
    queryFn: () => api.admin.salaryPayments({ limit: 50 }),
  });
}

export function useAdminAudit() {
  return useQuery({ queryKey: queryKeys.adminAudit, queryFn: () => api.admin.audit(150) });
}

export function useAdminReconciliation() {
  return useQuery({
    queryKey: queryKeys.adminRecon,
    queryFn: async () => {
      const [runs, findings] = await Promise.all([
        api.admin.reconRuns(),
        api.admin.reconFindings(),
      ]);
      return { runs, findings };
    },
  });
}

export function useRefreshAll() {
  const client = useQueryClient();
  return () => client.invalidateQueries();
}
