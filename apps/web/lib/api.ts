import type {
  AdminOverview,
  AdminPayInRun,
  AdminUserDetail,
  AdminUserRow,
  AuditLogRow,
  Bank,
  Beneficiary,
  DashboardSummary,
  KycVerification,
  MeResponse,
  Notification,
  Page,
  ReconciliationFinding,
  ReconciliationRun,
  RunNowPreview,
  SalaryAccount,
  SalaryPayment,
  SessionUser,
  SplitExecution,
  SplitRule,
  Transaction,
  TransactionQuery,
  Wallet,
} from '@paysplit/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function csrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((cookie) => cookie.startsWith('ps_csrf='));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

function queryString(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: { idempotencyKey?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD'].includes(method)) {
    const csrf = csrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });

  if (!response.ok) {
    let payload: any = null;
    try {
      payload = await response.json();
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(
      response.status,
      payload?.error?.code ?? `http_${response.status}`,
      payload?.error?.message ?? `Request failed (${response.status})`,
      payload?.error?.details,
      payload?.error?.requestId,
    );
  }
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) return (await response.json()) as T;
  return (await response.text()) as unknown as T;
}

async function download(
  path: string,
  fallbackName: string,
): Promise<{ blob: Blob; filename: string }> {
  const response = await fetch(`/api/v1${path}`, { credentials: 'include', cache: 'no-store' });
  if (!response.ok) {
    let payload: any = null;
    try {
      payload = await response.json();
    } catch {
      /* ignore */
    }
    throw new ApiError(
      response.status,
      payload?.error?.code ?? `http_${response.status}`,
      payload?.error?.message ?? 'Download failed',
    );
  }
  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  return { blob: await response.blob(), filename: match?.[1] ?? fallbackName };
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

export const api = {
  auth: {
    register: (input: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      confirmPassword: string;
      acceptTerms: true;
    }) => request<{ message: string }>('POST', '/auth/register', input),
    login: (input: { email: string; password: string }) =>
      request<{ user: SessionUser; csrfToken: string; expiresAt: string; newDevice: boolean }>(
        'POST',
        '/auth/login',
        input,
      ),
    logout: () => request<void>('POST', '/auth/logout'),
    me: () => request<MeResponse>('GET', '/auth/me'),
    verifyEmail: (token: string) => request<MeResponse>('POST', '/auth/verify-email', { token }),
    resendVerification: (email: string) =>
      request<{ message: string }>('POST', '/auth/resend-verification', { email }),
    forgotPassword: (email: string) =>
      request<{ message: string }>('POST', '/auth/forgot-password', { email }),
    resetPassword: (input: { token: string; password: string; confirmPassword: string }) =>
      request<{ message: string }>('POST', '/auth/reset-password', input),
    changePassword: (input: {
      currentPassword: string;
      password: string;
      confirmPassword: string;
    }) => request<{ message: string }>('POST', '/auth/change-password', input),
  },
  profile: {
    update: (input: { country: string; phone: string; timezone?: string }) =>
      request<MeResponse>('PUT', '/profile', input),
    expectedSalaryDay: (expectedSalaryDay: number | null) =>
      request<MeResponse>('PUT', '/profile/expected-salary-day', { expectedSalaryDay }),
    notifications: (input: { notifyTransactions: boolean; notifySummaries: boolean }) =>
      request<MeResponse>('PUT', '/profile/notifications', input),
    exportData: () => download('/profile/export', 'paysplit-export.json'),
  },
  kyc: {
    get: () =>
      request<{ kyc: KycVerification; salaryAccount: SalaryAccount | null }>('GET', '/kyc'),
    submit: (input: {
      country: string;
      idType: 'bvn' | 'nin';
      idNumber: string;
      selfieImage: string;
      consent: true;
    }) =>
      request<{ kyc: KycVerification; salaryAccount: SalaryAccount | null }>('POST', '/kyc', input),
    provision: () =>
      request<{ salaryAccount: SalaryAccount | null }>('POST', '/kyc/provision-salary-account'),
    salaryAccount: () => request<SalaryAccount | null>('GET', '/salary-account'),
    refresh: () => request<SalaryAccount | null>('POST', '/salary-account/refresh'),
    banks: () => request<Bank[]>('GET', '/banks'),
  },
  wallets: {
    list: () => request<Wallet[]>('GET', '/wallets'),
    get: (id: string) => request<Wallet>('GET', `/wallets/${id}`),
    create: (input: {
      name: string;
      category: string;
      targetAmount?: string;
      description?: string;
    }) => request<Wallet>('POST', '/wallets', input),
    update: (
      id: string,
      input: { name?: string; category?: string; targetAmount?: string; description?: string },
    ) => request<Wallet>('PATCH', `/wallets/${id}`, input),
    archive: (id: string) => request<void>('DELETE', `/wallets/${id}`),
    moveToSalary: (id: string, amount: string, idempotencyKey = crypto.randomUUID()) =>
      request<{ transactionId: string; reference: string }>(
        'POST',
        `/wallets/${id}/move-to-salary`,
        { amount },
        { idempotencyKey },
      ),
  },
  beneficiaries: {
    list: () => request<Beneficiary[]>('GET', '/beneficiaries'),
    get: (id: string) => request<Beneficiary>('GET', `/beneficiaries/${id}`),
    lookup: (input: { bankCode: string; accountNumber: string }) =>
      request<{ accountName: string; bankName: string | null; accountNumberMasked: string }>(
        'POST',
        '/beneficiaries/lookup',
        input,
      ),
    create: (input: {
      name: string;
      category: string;
      bankCode: string;
      bankName: string;
      accountNumber: string;
      accountName: string;
      narration?: string;
    }) => request<Beneficiary>('POST', '/beneficiaries', input),
    update: (
      id: string,
      input: {
        name?: string;
        category?: string;
        bankCode?: string;
        bankName?: string;
        accountNumber?: string;
        accountName?: string;
        narration?: string;
      },
    ) => request<Beneficiary>('PATCH', `/beneficiaries/${id}`, input),
    remove: (id: string) => request<void>('DELETE', `/beneficiaries/${id}`),
  },
  rules: {
    list: (status?: string) => request<SplitRule[]>('GET', `/rules${queryString({ status })}`),
    get: (id: string) => request<SplitRule>('GET', `/rules/${id}`),
    create: (input: {
      name: string;
      destinationType: 'wallet' | 'beneficiary';
      destinationId: string;
      method: 'fixed' | 'percentage';
      value: string;
      priority: number;
      activate?: boolean;
    }) => request<SplitRule>('POST', '/rules', input),
    update: (
      id: string,
      input: {
        name?: string;
        method?: 'fixed' | 'percentage';
        value?: string;
        priority?: number;
        status?: 'draft' | 'active' | 'paused';
      },
    ) => request<SplitRule>('PATCH', `/rules/${id}`, input),
    activate: (id: string) => request<SplitRule>('POST', `/rules/${id}/activate`, {}),
    pause: (id: string) => request<SplitRule>('POST', `/rules/${id}/pause`, {}),
    remove: (id: string) => request<void>('DELETE', `/rules/${id}`),
  },
  splits: {
    list: (limit = 25, cursor?: string) =>
      request<Page<SplitExecution>>('GET', `/splits${queryString({ limit, cursor })}`),
    get: (id: string) => request<SplitExecution>('GET', `/splits/${id}`),
    preview: (salaryPaymentId?: string) =>
      request<RunNowPreview>('POST', '/splits/run-now/preview', { salaryPaymentId }),
    runNow: (salaryPaymentId: string | undefined, idempotencyKey = crypto.randomUUID()) =>
      request<{ execution: SplitExecution | null; reason: string | null }>(
        'POST',
        '/splits/run-now',
        { salaryPaymentId },
        { idempotencyKey },
      ),
  },
  salaryPayments: {
    list: (limit = 25, cursor?: string) =>
      request<Page<SalaryPayment>>('GET', `/salary-payments${queryString({ limit, cursor })}`),
    get: (id: string) => request<SalaryPayment>('GET', `/salary-payments/${id}`),
  },
  transactions: {
    list: (query: Partial<TransactionQuery> = {}) =>
      request<Page<Transaction>>('GET', `/transactions${queryString(query)}`),
    get: (id: string) => request<Transaction>('GET', `/transactions/${id}`),
    receipt: (id: string) => download(`/transactions/${id}/receipt.pdf`, `receipt-${id}.pdf`),
  },
  statements: {
    download: (from: string, to: string, format: 'csv' | 'pdf') =>
      download(
        `/statements${queryString({ from, to, format })}`,
        `paysplit-statement-${from}-to-${to}.${format}`,
      ),
  },
  notifications: {
    list: (query: { limit?: number; cursor?: string; unreadOnly?: boolean } = {}) =>
      request<Page<Notification>>('GET', `/notifications${queryString(query)}`),
    read: (id: string) => request<{ ok: boolean }>('POST', `/notifications/${id}/read`, {}),
    readAll: () => request<{ ok: boolean }>('POST', '/notifications/read-all', {}),
  },
  dashboard: () => request<DashboardSummary>('GET', '/dashboard'),
  admin: {
    overview: () => request<AdminOverview>('GET', '/admin/overview'),
    users: (query: { limit?: number; cursor?: string; search?: string; verified?: boolean } = {}) =>
      request<Page<AdminUserRow>>('GET', `/admin/users${queryString(query)}`),
    user: (id: string) => request<AdminUserDetail>('GET', `/admin/users/${id}`),
    payInPreview: (id: string) =>
      request<{
        user: {
          id: string;
          name: string;
          email: string;
          kycStatus: string;
          salaryAccount: SalaryAccount | null;
        };
        rules: SplitRule[];
        eligible: boolean;
      }>('GET', `/admin/users/${id}/pay-in-preview`),
    payIn: (
      input: { userId: string; amount: string; note?: string },
      idempotencyKey = crypto.randomUUID(),
    ) =>
      request<{
        payment: SalaryPayment;
        execution: SplitExecution | null;
        splitReason: string | null;
      }>('POST', '/admin/pay-ins', input, { idempotencyKey }),
    salaryPayments: (
      query: {
        limit?: number;
        cursor?: string;
        status?: string;
        userId?: string;
        from?: string;
        to?: string;
      } = {},
    ) =>
      request<Page<SalaryPayment & { userId: string; userEmail: string; userName: string }>>(
        'GET',
        `/admin/salary-payments${queryString(query)}`,
      ),
    payIns: (limit = 25) => request<AdminPayInRun[]>('GET', `/admin/pay-ins${queryString({ limit })}`),
    audit: (limit = 100) => request<AuditLogRow[]>('GET', `/admin/audit${queryString({ limit })}`),
    reconRuns: () => request<ReconciliationRun[]>('GET', '/admin/reconciliation/runs'),
    reconFindings: () =>
      request<ReconciliationFinding[]>('GET', '/admin/reconciliation/findings'),
    runReconciliation: () =>
      request<{ runId: string; findings: number }>('POST', '/admin/reconciliation/run', {}),
    resolveFinding: (id: string) =>
      request<{ ok: boolean }>('POST', `/admin/reconciliation/findings/${id}/resolve`, {}),
    updateProfile: (input: { firstName?: string; lastName?: string; phone?: string }) =>
      request<MeResponse>('PUT', '/admin/profile', input),
  },
};

