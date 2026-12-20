'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ChevronRight,
  PlayCircle,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatBps,
  parseAmountToMinor,
  type AdminUserDetail,
  type SplitExecution,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useAdminUser } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  Dialog,
  ErrorState,
  Field,
  MoneyInput,
  PageSkeleton,
  cn,
} from '@/components/ui';
import { AdminMetric, AdminPageHeader, AdminTable } from '@/components/admin-shell';
import {
  AdminAvatar,
  AdminPill,
  AdminSearch,
  AdminSegmented,
  AdminStatusPill,
  AdminTabs,
  AdminTablePanel,
  adminTdClass,
  adminThClass,
  adminTrClass,
  formatDateTime,
  formatMoney,
  formatShortDate,
  formatShortDateTime,
  ordinal,
} from '@/components/admin/admin-ui';

type TabKey = 'transactions' | 'split' | 'wallets' | 'beneficiary' | 'profile';
type ActivityKind = 'salary' | 'wallet' | 'beneficiary';

interface ActivityRow {
  id: string;
  reference: string;
  kind: ActivityKind;
  destination: string;
  category: string;
  date: string;
  status: string;
  amount: string;
  direction: 'in' | 'out';
}

const WALLET_THEMES = [
  { card: 'bg-[#EAF7EE]', tile: 'bg-[#1E9E3A]' },
  { card: 'bg-[#FDF0EA]', tile: 'bg-[#F0501E]' },
  { card: 'bg-[#F3EDFD]', tile: 'bg-[#7B3FE4]' },
  { card: 'bg-[#EAF6FF]', tile: 'bg-brand-700' },
];

function ruleAmountLabel(method: string, value: string): string {
  return method === 'fixed' ? formatMoney(value) : formatBps(Number(value));
}

function walletProgress(wallet: AdminUserDetail['wallets'][number]) {
  if (!wallet.targetAmount) return null;
  try {
    const target = BigInt(wallet.targetAmount);
    const balance = BigInt(wallet.balance);
    if (target <= 0n) return null;
    const percent = Math.max(0, Math.min(100, Number((balance * 100n) / target)));
    return { target, balance, percent };
  } catch {
    return null;
  }
}

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const userQuery = useAdminUser(params.id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<TabKey>('transactions');
  const [payInOpen, setPayInOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof api.admin.payInPreview>> | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [result, setResult] = useState<{ execution: SplitExecution | null; reason: string | null } | null>(null);

  const [activityQuery, setActivityQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | 'wallet' | 'beneficiary'>('all');
  const [ruleQuery, setRuleQuery] = useState('');
  const [ruleFilter, setRuleFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [walletQuery, setWalletQuery] = useState('');
  const [walletFlow, setWalletFlow] = useState<'all' | 'in' | 'out'>('all');
  const [beneficiaryQuery, setBeneficiaryQuery] = useState('');
  const [beneficiaryFilter, setBeneficiaryFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [selectedActivity, setSelectedActivity] = useState<Set<string>>(new Set());

  const autoOpened = useRef(false);

  useEffect(() => {
    if (!payInOpen) return;
    setPreview(null);
    setPreviewError(null);
    setResult(null);
    api.admin
      .payInPreview(params.id)
      .then(setPreview)
      .catch((err) => setPreviewError(errorMessage(err)));
  }, [payInOpen, params.id]);

  useEffect(() => {
    if (autoOpened.current) return;
    if (typeof window === 'undefined') return;
    const wantsPayIn = new URLSearchParams(window.location.search).get('payin') === '1';
    if (wantsPayIn && userQuery.data?.eligibleForPayIn) {
      autoOpened.current = true;
      setPayInOpen(true);
    }
  }, [userQuery.data?.eligibleForPayIn]);

  const activity = useMemo<ActivityRow[]>(() => {
    const user = userQuery.data;
    if (!user) return [];
    const rows: ActivityRow[] = [];
    for (const payment of user.salaryPayments) {
      rows.push({
        id: `pay-${payment.id}`,
        reference: payment.providerRef,
        kind: 'salary',
        destination: payment.source === 'admin_test' ? 'Salary — admin pay-in' : 'Salary — provider credit',
        category: 'Salary',
        date: payment.confirmedAt ?? payment.createdAt,
        status: payment.status === 'confirmed' ? 'success' : payment.status,
        amount: payment.amount,
        direction: 'in',
      });
    }
    for (const execution of user.executions) {
      const reference =
        user.salaryPayments.find((payment) => payment.id === execution.salaryPaymentId)?.providerRef ??
        `EXE-${execution.id.slice(0, 8)}`;
      for (const item of execution.items) {
        rows.push({
          id: item.id,
          reference,
          kind: item.destinationType,
          destination: item.destinationName ?? item.ruleName,
          category: item.destinationCategory
            ? (CATEGORY_LABELS[item.destinationCategory] ?? item.destinationCategory)
            : item.destinationType === 'wallet'
              ? 'Wallet'
              : 'Beneficiary',
          date: execution.createdAt,
          status: item.transactionStatus ?? item.status,
          amount: item.allocated,
          direction: 'out',
        });
      }
    }
    return rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [userQuery.data]);

  const filteredActivity = useMemo(() => {
    const needle = activityQuery.trim().toLowerCase();
    return activity.filter((row) => {
      if (activityFilter !== 'all' && row.kind !== activityFilter) return false;
      if (!needle) return true;
      return `${row.reference} ${row.destination} ${row.category}`
        .toLowerCase()
        .includes(needle);
    });
  }, [activity, activityQuery, activityFilter]);

  if (userQuery.isLoading) return <PageSkeleton />;
  if (userQuery.isError || !userQuery.data) return <ErrorState onRetry={() => userQuery.refetch()} />;
  const user = userQuery.data;

  const activeWallets = user.wallets.filter((wallet) => !wallet.archivedAt);
  const walletBalance = activeWallets.reduce((total, wallet) => {
    try {
      return total + BigInt(wallet.balance);
    } catch {
      return total;
    }
  }, 0n);
  const activeRules = user.rules.filter((rule) => rule.status === 'active').length;
  const expectedSalaryLabel = user.profile.expectedSalaryDay
    ? `${ordinal(user.profile.expectedSalaryDay)} of month`
    : 'Not set';

  const filteredRules = user.rules
    .filter((rule) => {
      if (ruleFilter !== 'all' && rule.status !== ruleFilter) return false;
      const needle = ruleQuery.trim().toLowerCase();
      if (!needle) return true;
      return `${rule.name} ${rule.destinationName ?? ''} ${rule.destinationType} ${rule.method}`
        .toLowerCase()
        .includes(needle);
    })
    .sort((a, b) => a.priority - b.priority);

  const walletActivity = activity.filter((row) => row.kind === 'wallet');
  const filteredWalletActivity = walletActivity.filter((row) => {
    if (walletFlow === 'out') return false;
    const needle = walletQuery.trim().toLowerCase();
    if (!needle) return true;
    return `${row.reference} ${row.destination} ${row.category}`.toLowerCase().includes(needle);
  });

  const filteredBeneficiaries = user.beneficiaries.filter((beneficiary) => {
    if (beneficiaryFilter === 'active') {
      if (beneficiary.removedAt || beneficiary.rule?.status !== 'active') return false;
    }
    if (beneficiaryFilter === 'paused') {
      if (beneficiary.removedAt || beneficiary.rule?.status !== 'paused') return false;
    }
    const needle = beneficiaryQuery.trim().toLowerCase();
    if (!needle) return true;
    return `${beneficiary.name} ${beneficiary.bankName} ${beneficiary.accountNumberMasked} ${beneficiary.category}`
      .toLowerCase()
      .includes(needle);
  });

  const submit = async () => {
    setError(null);
    let minor: bigint;
    try {
      minor = parseAmountToMinor(amount);
    } catch {
      setError('Enter a valid amount.');
      return;
    }
    if (minor <= 0n) {
      setError('Amount must be positive.');
      return;
    }
    setWorking(true);
    try {
      const outcome = await api.admin.payIn({
        userId: user.id,
        amount: minor.toString(),
        note: note.trim() || undefined,
      });
      setResult({ execution: outcome.execution, reason: outcome.splitReason });
      await queryClient.invalidateQueries();
      toast({
        kind: outcome.execution?.status === 'failed' ? 'error' : 'success',
        title: 'Pay-in confirmed',
        description: outcome.execution
          ? `Split ${outcome.execution.status.replaceAll('_', ' ')} — ${formatMoney(outcome.execution.totalAllocated)} allocated.`
          : 'Salary confirmed. No split execution was created.',
      });
      setAmount('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Manage Users', href: '/admin/users' }, { label: user.name }]}
        title="Users"
      />

      <div className="px-4 lg:px-5">
        <section className="rounded-[24px] border border-line bg-white p-4">
          <div className="flex flex-col gap-5 rounded-[20px] bg-[#F9F9F9] px-6 py-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <AdminAvatar name={user.name} size="xl" className="border-[3px] border-white bg-[#E4E4E4]" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-[30px] font-normal leading-[38px] tracking-[-0.01em] text-black">
                    {user.name}
                  </h2>
                  {user.kycStatus === 'approved' ? (
                    <AdminPill tone="success">Verified</AdminPill>
                  ) : (
                    <AdminStatusPill status={user.kycStatus} />
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg leading-6 tracking-[0.005em]">
                  <span className="break-all text-[#24282E]">{user.email}</span>
                  <span className="text-sm tracking-[0.005em] text-[#3D3D3D]">
                    Country: {user.profile.country === 'NG' ? 'Nigeria' : (user.profile.country ?? '—')}
                  </span>
                  <span className="text-sm tracking-[0.005em] text-[#3D3D3D]">
                    Joined: {new Date(user.createdAt).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })}
                  </span>
                </div>
              </div>
            </div>
            <Button
              onClick={() => setPayInOpen(true)}
              disabled={!user.eligibleForPayIn}
              icon={<PlayCircle className="h-4 w-4" aria-hidden />}
              className="h-[37px] shrink-0 rounded-xl bg-brand-700 px-3.5 text-sm font-normal"
            >
              Initiate pay-in
            </Button>
          </div>
        </section>

        {!user.eligibleForPayIn ? (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#FFE2BD] bg-[#FFF4E5] p-4 text-sm text-ink-950">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8A4B0F]" aria-hidden />
            <div>
              <p className="font-semibold">Not eligible for a pay-in</p>
              <p className="mt-0.5 text-[#6E3B0C]">
                Only KYC-approved users with a successfully provisioned salary account can receive an
                administrative test pay-in. Current KYC: {user.kycStatus.replaceAll('_', ' ')}; salary
                account: {user.salaryAccountStatus ?? 'not provisioned'}.
              </p>
            </div>
          </div>
        ) : null}

        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <AdminMetric
            label="Active Wallet"
            value={activeWallets.length}
            hint={`Cumulative balance: NGN ${formatMoney(walletBalance).replace('₦', '')}`}
          />
          <AdminMetric
            label="Saved Beneficiaries"
            value={user.beneficiaries.length}
            hint={`Across ${new Set(user.beneficiaries.map((item) => item.category)).size} categories`}
          />
          <AdminMetric
            label="Active Split Rule"
            value={activeRules}
            hint={`${user.rules.length} rule${user.rules.length === 1 ? '' : 's'} configured`}
          />
          <AdminMetric label="Expected Salary Date" value={expectedSalaryLabel} />
        </div>

        <div className="mt-6 flex w-fit max-w-full flex-wrap items-center gap-0 rounded-[14px] bg-[#F9F9F9] p-[3px]">
          <AdminTabs
            label="User detail sections"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'transactions', label: 'Transactions' },
              { value: 'split', label: 'Split' },
              { value: 'wallets', label: 'Wallets' },
              { value: 'beneficiary', label: 'Beneficiary' },
              { value: 'profile', label: 'Profile & Verification' },
            ]}
          />
        </div>

        <section className="mt-4" role="tabpanel" aria-label={tab}>
        {tab === 'transactions' ? (
          <AdminTablePanel
            title="Financial Activity"
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <AdminSearch
                  label="Search financial activity"
                  placeholder="Search"
                  value={activityQuery}
                  onChange={setActivityQuery}
                />
                <AdminSegmented
                  label="Filter activity by destination"
                  value={activityFilter}
                  onChange={setActivityFilter}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'wallet', label: 'Wallet' },
                    { value: 'beneficiary', label: 'Beneficiary' },
                  ]}
                />
              </div>
            }
            footer={
              <>
                <span className="text-sm text-[#6B6B6B]">
                  Showing {Math.min(filteredActivity.length, 50)} of {filteredActivity.length} activity
                  entries
                </span>
                <span className="text-sm text-[#6B6B6B]">All amounts in NGN</span>
              </>
            }
          >
            {filteredActivity.length === 0 ? (
              <p className="p-5 text-sm text-ink-600">
                {activity.length === 0
                  ? 'No financial activity yet.'
                  : 'No activity matches this search or filter.'}
              </p>
            ) : (
              <AdminTable minWidth={900} caption="Financial activity">
                <thead>
                  <tr>
                    <th className={cn(adminThClass, 'w-10 pr-0')}>
                      <input
                        type="checkbox"
                        aria-label="Select all activity rows"
                        checked={selectedActivity.size > 0 && filteredActivity.slice(0, 50).every((row) => selectedActivity.has(row.id))}
                        onChange={() => {
                          const visible = filteredActivity.slice(0, 50);
                          const allOn = visible.length > 0 && visible.every((row) => selectedActivity.has(row.id));
                          setSelectedActivity(allOn ? new Set() : new Set(visible.map((row) => row.id)));
                        }}
                        className="h-3.5 w-3.5 rounded-[3px] border-line accent-brand-700"
                      />
                    </th>
                    <th className={adminThClass}>Reference</th>
                    <th className={adminThClass}>Destination</th>
                    <th className={adminThClass}>Category</th>
                    <th className={adminThClass}>Date</th>
                    <th className={adminThClass}>Status</th>
                    <th className={cn(adminThClass, 'text-right')}>Amount</th>
                    <th className={cn(adminThClass, 'w-10')}>
                      <span className="sr-only">Details</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredActivity.slice(0, 50).map((row) => (
                    <tr key={row.id} className={adminTrClass}>
                      <td className={cn(adminTdClass, 'w-10 py-3 pr-0')}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${row.destination}`}
                          checked={selectedActivity.has(row.id)}
                          onChange={() =>
                            setSelectedActivity((current) => {
                              const next = new Set(current);
                              if (next.has(row.id)) next.delete(row.id);
                              else next.add(row.id);
                              return next;
                            })
                          }
                          className="h-3.5 w-3.5 rounded-[3px] border-line accent-brand-700"
                        />
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap py-3 text-sm')}>
                        {row.reference.length > 24 ? `${row.reference.slice(0, 22)}…` : row.reference}
                      </td>
                      <td className={cn(adminTdClass, 'py-3')}>
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'grid h-5 w-5 shrink-0 place-items-center rounded-full',
                              row.kind === 'salary'
                                ? 'text-[#1E7A3A]'
                                : row.kind === 'wallet'
                                  ? 'text-brand-500'
                                  : 'text-[#C2410C]',
                            )}
                            aria-hidden
                          >
                            {row.kind === 'salary' ? (
                              <Banknote className="h-[18px] w-[18px]" strokeWidth={1.75} />
                            ) : row.kind === 'wallet' ? (
                              <Wallet className="h-[18px] w-[18px]" strokeWidth={1.75} />
                            ) : (
                              <Users className="h-[18px] w-[18px]" strokeWidth={1.75} />
                            )}
                          </span>
                          <span className="text-sm text-ink-950">{row.destination}</span>
                        </div>
                      </td>
                      <td className={cn(adminTdClass, 'py-3')}>
                        <span className="inline-flex rounded-lg border border-line bg-[#F9F9F9] px-2.5 py-1 text-xs leading-[15px] text-ink-950">
                          {row.category}
                        </span>
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap py-3 text-sm')}>
                        {formatShortDateTime(row.date)}
                      </td>
                      <td className={cn(adminTdClass, 'py-3')}>
                        <AdminStatusPill status={row.status} />
                      </td>
                      <td
                        className={cn(
                          adminTdClass,
                          'whitespace-nowrap py-3 text-right font-medium',
                          row.kind === 'salary'
                            ? 'text-[#1E7A3A]'
                            : row.kind === 'wallet'
                              ? 'text-brand-700'
                              : 'text-[#A93226]',
                        )}
                      >
                        {row.direction === 'in' ? '+' : '-'}
                        {formatMoney(row.amount)}
                      </td>
                      <td className={cn(adminTdClass, 'py-3 text-right')}>
                        <ChevronRight className="ml-auto h-[18px] w-[18px] text-[#464646]" strokeWidth={1.75} aria-hidden />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </AdminTablePanel>
        ) : null}

        {tab === 'split' ? (
          <AdminTablePanel
            title="All Split Rules"
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <AdminSearch
                  label="Search split rules"
                  placeholder="Search"
                  value={ruleQuery}
                  onChange={setRuleQuery}
                />
                <AdminSegmented
                  label="Filter split rules by status"
                  value={ruleFilter}
                  onChange={setRuleFilter}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'active', label: 'Active' },
                    { value: 'paused', label: 'Paused' },
                  ]}
                />
              </div>
            }
            footer={
              <span className="text-sm text-[#6B6B6B]">Showing {filteredRules.length} of {user.rules.length} rule{user.rules.length === 1 ? '' : 's'}</span>
            }
          >
            {filteredRules.length === 0 ? (
              <p className="p-5 text-sm text-ink-600">
                {user.rules.length === 0
                  ? 'No split rules configured.'
                  : 'No rules match this search or filter.'}
              </p>
            ) : (
              <AdminTable minWidth={860} caption="Split rules">
                <thead>
                  <tr>
                    <th className={adminThClass}>Rule Name</th>
                    <th className={adminThClass}>Destination</th>
                    <th className={adminThClass}>Method</th>
                    <th className={adminThClass}>Date Created</th>
                    <th className={adminThClass}>Last Allocated</th>
                    <th className={adminThClass}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRules.map((rule) => (
                    <tr key={rule.id} className={adminTrClass}>
                      <td className={adminTdClass}>
                        <p className="font-medium text-ink-950">{rule.name}</p>
                        <p className="mt-0.5 text-xs text-ink-600">Priority {rule.priority}</p>
                      </td>
                      <td className={adminTdClass}>
                        {rule.destinationName ?? rule.destinationId}
                        <span className="ml-1 text-xs text-ink-600">({rule.destinationType})</span>
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap font-medium')}>
                        {ruleAmountLabel(rule.method, rule.value)}
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap text-ink-700')}>
                        {formatDateTime(rule.createdAt)}
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap font-medium')}>
                        {rule.lastExecution ? formatMoney(rule.lastExecution.allocated) : '—'}
                      </td>
                      <td className={adminTdClass}>
                        <AdminStatusPill status={rule.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </AdminTablePanel>
        ) : null}

        {tab === 'wallets' ? (
          <div className="space-y-4">
            {activeWallets.length === 0 ? (
              <div className="rounded-[24px] border border-line bg-[#F9F9F9] p-5 text-sm text-ink-600">
                No active wallets for this user.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {activeWallets.map((wallet, index) => {
                  const theme = WALLET_THEMES[index % WALLET_THEMES.length]!;
                  const progress = walletProgress(wallet);
                  return (
                    <article
                      key={wallet.id}
                      className={cn('rounded-[24px] p-5', theme.card)}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              'grid h-11 w-11 shrink-0 place-items-center rounded-[10px] text-white',
                              theme.tile,
                            )}
                            aria-hidden
                          >
                            <Wallet className="h-5 w-5" />
                          </span>
                          <div>
                            <h3 className="text-base font-semibold text-ink-950">{wallet.name}</h3>
                            <p className="text-xs text-ink-600">
                              {CATEGORY_LABELS[wallet.category] ?? wallet.category}
                            </p>
                          </div>
                        </div>
                        <p className="whitespace-nowrap text-xl font-semibold tabular-nums text-ink-950">
                          {formatMoney(wallet.balance)}
                        </p>
                      </div>

                      <div className="mt-5">
                        <div className="flex items-center justify-between text-xs text-ink-700">
                          <span>
                            {progress ? `Target: ${formatMoney(progress.target)}` : 'No target set'}
                          </span>
                          {progress ? (
                            <span className="font-semibold text-ink-950">{progress.percent}%</span>
                          ) : null}
                        </div>
                        {progress ? (
                          <div
                            className="relative mt-2 h-3 rounded-full bg-black/[0.07]"
                            role="progressbar"
                            aria-label={`${wallet.name} progress toward target`}
                            aria-valuenow={progress.percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div
                              className="h-full rounded-full bg-[repeating-linear-gradient(45deg,#171918_0px,#171918_2px,#3a3b3a_2px,#3a3b3a_4px)]"
                              style={{ width: `${progress.percent}%` }}
                            />
                            <span
                              aria-hidden
                              className="absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-2 border-ink-950 bg-white shadow"
                              style={{
                                left: `clamp(0px, calc(${progress.percent}% - 12px), calc(100% - 24px))`,
                              }}
                            />
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-5 border-t border-black/5 pt-3 text-center text-xs text-ink-600">
                        Created: {formatShortDate(wallet.createdAt)}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <AdminTablePanel
              title="All Wallet Activity"
              action={
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                  <AdminSearch
                    label="Search wallet activity"
                    placeholder="Search"
                    value={walletQuery}
                    onChange={setWalletQuery}
                  />
                  <AdminSegmented
                    label="Filter wallet activity by flow"
                    value={walletFlow}
                    onChange={setWalletFlow}
                    options={[
                      { value: 'all', label: 'All' },
                      { value: 'in', label: 'Money in' },
                      { value: 'out', label: 'Money out' },
                    ]}
                  />
                </div>
              }
              footer={
                <span className="text-sm text-[#6B6B6B]">Showing {filteredWalletActivity.length} of {walletActivity.length} wallet activit{walletActivity.length === 1 ? 'y' : 'ies'}</span>
              }
            >
              {filteredWalletActivity.length === 0 ? (
                <p className="p-5 text-sm text-ink-600">
                  {walletFlow === 'out'
                    ? 'No wallet withdrawals recorded for this user.'
                    : walletActivity.length === 0
                      ? 'No wallet activity yet.'
                      : 'No wallet activity matches this search.'}
                </p>
              ) : (
                <AdminTable minWidth={820} caption="Wallet activity">
                  <thead>
                    <tr>
                      <th className={adminThClass}>Reference</th>
                      <th className={adminThClass}>Destination</th>
                      <th className={adminThClass}>Category</th>
                      <th className={adminThClass}>Date</th>
                      <th className={adminThClass}>Status</th>
                      <th className={cn(adminThClass, 'text-right')}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWalletActivity.map((row) => (
                      <tr key={row.id} className={adminTrClass}>
                        <td className={cn(adminTdClass, 'whitespace-nowrap font-mono text-xs')}>
                          {row.reference}
                        </td>
                        <td className={adminTdClass}>
                          <span className="font-medium text-ink-950">{row.destination}</span>
                        </td>
                        <td className={adminTdClass}>
                          <span className="inline-flex rounded-lg border border-line bg-[#F9F9F9] px-2 py-0.5 text-xs text-ink-700">
                            {row.category}
                          </span>
                        </td>
                        <td className={cn(adminTdClass, 'whitespace-nowrap text-ink-700')}>
                          {formatDateTime(row.date)}
                        </td>
                        <td className={adminTdClass}>
                          <AdminStatusPill status={row.status} />
                        </td>
                        <td
                          className={cn(
                            adminTdClass,
                            'whitespace-nowrap text-right font-medium text-[#1E7A3A]',
                          )}
                        >
                          +{formatMoney(row.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </AdminTable>
              )}
            </AdminTablePanel>
          </div>
        ) : null}

        {tab === 'beneficiary' ? (
          <AdminTablePanel
            title="All Beneficiary"
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <AdminSearch
                  label="Search beneficiaries"
                  placeholder="Search"
                  value={beneficiaryQuery}
                  onChange={setBeneficiaryQuery}
                />
                <AdminSegmented
                  label="Filter beneficiaries by status"
                  value={beneficiaryFilter}
                  onChange={setBeneficiaryFilter}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'active', label: 'Active' },
                    { value: 'paused', label: 'Paused' },
                  ]}
                />
              </div>
            }
            footer={
              <span className="text-sm text-[#6B6B6B]">Showing {filteredBeneficiaries.length} of {user.beneficiaries.length} beneficiar{user.beneficiaries.length === 1 ? 'y' : 'ies'}</span>
            }
          >
            {filteredBeneficiaries.length === 0 ? (
              <p className="p-5 text-sm text-ink-600">
                {user.beneficiaries.length === 0
                  ? 'No beneficiaries saved.'
                  : 'No beneficiaries match this search or filter.'}
              </p>
            ) : (
              <AdminTable minWidth={820} caption="Beneficiaries">
                <thead>
                  <tr>
                    <th className={adminThClass}>Recipient / Entity</th>
                    <th className={adminThClass}>Bank Name</th>
                    <th className={adminThClass}>Account Number</th>
                    <th className={adminThClass}>Category</th>
                    <th className={adminThClass}>Rule</th>
                    <th className={adminThClass}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBeneficiaries.map((beneficiary) => (
                    <tr key={beneficiary.id} className={adminTrClass}>
                      <td className={adminTdClass}>
                        <p className="font-medium text-ink-950">{beneficiary.name}</p>
                        <p className="mt-0.5 text-xs text-ink-600">{beneficiary.accountName}</p>
                      </td>
                      <td className={adminTdClass}>{beneficiary.bankName}</td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap tabular-nums')}>
                        {beneficiary.accountNumberMasked}
                      </td>
                      <td className={adminTdClass}>
                        <span className="inline-flex rounded-lg border border-line bg-[#F9F9F9] px-2 py-0.5 text-xs text-ink-700">
                          {CATEGORY_LABELS[beneficiary.category] ?? beneficiary.category}
                        </span>
                      </td>
                      <td className={adminTdClass}>
                        {beneficiary.rule ? (
                          <span>
                            <span className="block font-medium text-ink-950">
                              {beneficiary.rule.name}
                            </span>
                            <span className="text-xs text-ink-600">
                              {ruleAmountLabel(beneficiary.rule.method, beneficiary.rule.value)}
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-ink-600">No rule linked</span>
                        )}
                      </td>
                      <td className={adminTdClass}>
                        {beneficiary.removedAt ? (
                          <AdminStatusPill status="deleted" />
                        ) : beneficiary.rule ? (
                          <AdminStatusPill status={beneficiary.rule.status} />
                        ) : (
                          <AdminPill tone="neutral">No rule</AdminPill>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </AdminTablePanel>
        ) : null}

        {tab === 'profile' ? (
          <div className="grid gap-4 lg:grid-cols-[420px_minmax(0,1fr)]">
            <div className="space-y-4">
              <div className="rounded-[24px] border border-line bg-[#F9F9F9] p-2">
                <h3 className="px-4 py-2 text-[18px] font-normal text-ink-950">Account Details</h3>
                <div className="rounded-[20px] border border-line bg-white p-5">
                  {user.salaryAccount ? (
                    <dl className="space-y-4">
                      <div>
                        <dt className="text-xs text-ink-600">Account Number</dt>
                        <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink-950">
                          {user.salaryAccount.accountNumberMasked ?? '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-600">Account Name</dt>
                        <dd className="mt-1 text-sm font-medium text-ink-950">
                          {user.salaryAccount.accountName ?? '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-600">Bank Name</dt>
                        <dd className="mt-1 text-sm font-medium text-ink-950">
                          {user.salaryAccount.bankName ?? '—'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                        <dt className="text-xs text-ink-600">Status</dt>
                        <dd>
                          <AdminStatusPill status={user.salaryAccount.status} />
                        </dd>
                      </div>
                      {user.salaryAccount.failureReason ? (
                        <div>
                          <dt className="text-xs text-ink-600">Failure reason</dt>
                          <dd className="mt-1 text-sm text-danger">
                            {user.salaryAccount.failureReason}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  ) : (
                    <p className="text-sm text-ink-600">No salary account provisioned.</p>
                  )}
                </div>
              </div>

              <div className="rounded-[24px] border border-line bg-[#F9F9F9] p-2">
                <h3 className="px-4 py-2 text-[18px] font-normal text-ink-950">Other Details</h3>
                <div className="rounded-[20px] border border-line bg-white p-5">
                  <dl className="space-y-4 text-sm">
                    <div>
                      <dt className="text-xs text-ink-600">Phone Number</dt>
                      <dd className="mt-1 font-medium text-ink-950">
                        {user.profile.phone ?? '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-600">Country</dt>
                      <dd className="mt-1 font-medium text-ink-950">
                        {user.profile.country ?? '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-600">Expected Salary Date</dt>
                      <dd className="mt-1 font-medium text-ink-950">
                        {user.profile.expectedSalaryDay
                          ? ordinal(user.profile.expectedSalaryDay)
                          : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-600">Joined</dt>
                      <dd className="mt-1 font-medium text-ink-950">
                        {formatShortDate(user.createdAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-600">Salary account provider</dt>
                      <dd className="mt-1 font-medium capitalize text-ink-950">
                        {user.salaryAccount?.provider ?? '—'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>

            <div className="rounded-[24px] border border-line bg-[#F9F9F9] p-2">
              <h3 className="px-4 py-2 text-[18px] font-normal text-ink-950">
                KYC Verification Checklist
              </h3>
              <div className="rounded-[20px] border border-line bg-white p-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <p className="text-sm font-medium text-ink-950">Identity verification</p>
                      <p className="mt-0.5 text-xs text-ink-600">
                        Current status: {user.kycStatus.replaceAll('_', ' ')}
                      </p>
                    </div>
                    <AdminStatusPill status={user.kycStatus} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <p className="text-sm font-medium text-ink-950">Salary account provisioning</p>
                      <p className="mt-0.5 text-xs text-ink-600">
                        {user.salaryAccount
                          ? `${user.salaryAccount.bankName ?? 'Provider account'} · ${user.salaryAccount.accountNumberMasked ?? '—'}`
                          : 'No salary account on record'}
                      </p>
                    </div>
                    <AdminStatusPill status={user.salaryAccountStatus ?? 'not_started'} />
                  </div>
                  <div className="flex items-start gap-2 rounded-xl bg-[#F9F9F9] p-3 text-xs leading-relaxed text-ink-600">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                    <span>
                      Administrators see verification outcomes only. Identity numbers and sensitive
                      credentials are masked and never exposed in this console.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>
      </div>

      <Dialog
        open={payInOpen}
        onClose={() => setPayInOpen(false)}
        title="Initiate a salary pay-in"
        description="This is a sandbox salary credit. Confirm the user's active rules before running it."
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayInOpen(false)} disabled={working}>
              Close
            </Button>
            <Button
              onClick={submit}
              loading={working}
              disabled={Boolean(previewError) || !preview?.eligible}
              icon={<Banknote className="h-4 w-4" aria-hidden />}
            >
              Credit salary and split
            </Button>
          </>
        }
      >
        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
        {previewError ? (
          <div className="mb-3 rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger">
            {previewError}
          </div>
        ) : preview ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#F9F9F9] p-3 text-sm">
              <p className="font-semibold text-ink-950">{preview.user.name}</p>
              <p className="text-xs text-ink-600">{preview.user.email}</p>
              <p className="mt-1 text-xs text-ink-600">
                {preview.user.salaryAccount?.bankName} · {preview.user.salaryAccount?.accountNumberMasked}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-600">Active rules</p>
              {preview.rules.length === 0 ? (
                <p className="mt-2 text-sm text-ink-600">
                  No active rules. Salary will be confirmed with no split.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-sm">
                  {preview.rules.map((rule) => (
                    <li key={rule.id} className="flex justify-between gap-3">
                      <span>
                        <span className="font-medium">{rule.name}</span>
                        <span className="ml-2 text-xs text-ink-600">
                          {rule.method === 'fixed' ? formatMoney(rule.value) : formatBps(Number(rule.value))} ·
                          P{rule.priority}
                        </span>
                      </span>
                      <span className="text-xs text-ink-600">{rule.destinationName}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Field
              label="Salary amount"
              htmlFor="payin-amount"
              hint="Credited in the provider sandbox. Test balance must cover it."
            >
              <MoneyInput id="payin-amount" value={amount} onChange={setAmount} />
            </Field>
            <Field label="Admin note" htmlFor="payin-note" optional>
              <textarea
                id="payin-note"
                className="field-input min-h-[72px]"
                value={note}
                maxLength={200}
                onChange={(event) => setNote(event.target.value)}
                placeholder="October salary test"
              />
            </Field>
            {result ? (
              <div className="rounded-xl border border-brand-200 bg-brand-50 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
                  <CheckCircle2 className="h-4 w-4" aria-hidden /> Pay-in result
                </p>
                {result.execution ? (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span>Split status</span>
                      <AdminStatusPill status={result.execution.status} />
                    </div>
                    {result.execution.items.map((item) => (
                      <div key={item.id} className="flex justify-between gap-2 text-xs">
                        <span>
                          {item.ruleName} · {item.destinationName}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="tabular-nums">{formatMoney(item.allocated)}</span>
                          <AdminStatusPill status={item.status} />
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-brand-200 pt-1.5 text-xs font-semibold">
                      <span>Remaining salary</span>
                      <span className="tabular-nums">
                        {formatMoney(result.execution.remainderAmount)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-brand-900">
                    Salary confirmed; no execution created ({result.reason ?? 'no active rules'}).
                  </p>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-ink-600">Loading eligibility…</p>
        )}
      </Dialog>
    </div>
  );
}
