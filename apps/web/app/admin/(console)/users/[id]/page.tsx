'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Landmark,
  PlayCircle,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatBps,
  formatMinor,
  parseAmountToMinor,
  type SplitExecution,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useAdminUser } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  Dialog,
  ErrorState,
  Field,
  InfoRow,
  MoneyInput,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';
import { AdminPageHeader, AdminPanel } from '@/components/admin-shell';

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const userQuery = useAdminUser(params.id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [payInOpen, setPayInOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof api.admin.payInPreview>> | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [result, setResult] = useState<{ execution: SplitExecution | null; reason: string | null } | null>(null);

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

  if (userQuery.isLoading) return <PageSkeleton />;
  if (userQuery.isError || !userQuery.data) return <ErrorState onRetry={() => userQuery.refetch()} />;
  const user = userQuery.data;
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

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
      const outcome = await api.admin.payIn({ userId: user.id, amount: minor.toString(), note: note.trim() || undefined });
      setResult({ execution: outcome.execution, reason: outcome.splitReason });
      await queryClient.invalidateQueries();
      toast({
        kind: outcome.execution?.status === 'failed' ? 'error' : 'success',
        title: 'Pay-in confirmed',
        description: outcome.execution
          ? `Split ${outcome.execution.status.replaceAll('_', ' ')} — ${formatMinor(outcome.execution.totalAllocated)} allocated.`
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
        breadcrumb={[{ label: 'Users', href: '/admin/users' }, { label: user.name }]}
        title={user.name}
        description="Profile, verification, salary account, destinations, rules and execution outcomes."
        actions={
          <Button
            onClick={() => setPayInOpen(true)}
            disabled={!user.eligibleForPayIn}
            icon={<PlayCircle className="h-4 w-4" aria-hidden />}
          >
            Initiate pay-in
          </Button>
        }
      />

      <Card className="mb-6 overflow-hidden border-brand-150 bg-brand-50/70">
        <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <div className="flex min-w-0 items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-lg font-semibold text-brand-700 shadow-card">
              {initials || <Users className="h-6 w-6" aria-hidden />}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold text-ink-950">{user.name}</h2>
              <p className="truncate text-sm text-ink-600">{user.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <StatusBadge status={user.kycStatus} />
                <StatusBadge status={user.salaryAccountStatus ?? 'not_started'} />
                <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-600">
                  {user.eligibleForPayIn ? 'Pay-in eligible' : 'Pay-in not available'}
                </span>
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink-600">Country</dt>
              <dd className="mt-0.5 font-medium text-ink-950">{user.profile.country ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-600">Phone</dt>
              <dd className="mt-0.5 font-medium text-ink-950">{user.profile.phone ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-600">Expected salary day</dt>
              <dd className="mt-0.5 font-medium text-ink-950">
                {user.profile.expectedSalaryDay ? String(user.profile.expectedSalaryDay) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-600">Joined</dt>
              <dd className="mt-0.5 font-medium text-ink-950">
                {new Date(user.createdAt).toLocaleDateString('en-GB')}
              </dd>
            </div>
          </dl>
        </div>
      </Card>

      {!user.eligibleForPayIn ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
          <div>
            <p className="font-semibold">Not eligible for a pay-in</p>
            <p className="mt-0.5">
              Only KYC-approved users with a successfully provisioned salary account can receive an
              administrative test pay-in. Current KYC: {user.kycStatus.replaceAll('_', ' ')}; salary account:{' '}
              {user.salaryAccountStatus ?? 'not provisioned'}.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <AdminPanel
            title="Salary account"
            description="Sensitive details are masked for admin views."
            action={<StatusBadge status={user.salaryAccountStatus ?? 'not_started'} />}
          >
            {user.salaryAccount ? (
              <dl>
                <InfoRow label="Provider" value={<span className="capitalize">{user.salaryAccount.provider}</span>} />
                <InfoRow label="Bank" value={user.salaryAccount.bankName ?? '—'} />
                <InfoRow
                  label="Account"
                  value={<span className="tabular-nums">{user.salaryAccount.accountNumberMasked ?? '—'}</span>}
                />
                <InfoRow label="Account name" value={user.salaryAccount.accountName ?? '—'} />
                <InfoRow label="Status" value={<StatusBadge status={user.salaryAccount.status} />} />
                {user.salaryAccount.failureReason ? (
                  <InfoRow label="Failure reason" value={<span className="text-danger">{user.salaryAccount.failureReason}</span>} />
                ) : null}
              </dl>
            ) : (
              <p className="rounded-xl bg-mist-50 p-4 text-sm text-ink-600">No salary account provisioned.</p>
            )}
          </AdminPanel>

          <AdminPanel title="Rules & destinations" description="Only active rules execute; historical records remain after deletion.">
            <div className="space-y-3">
              {user.rules.length === 0 ? (
                <p className="rounded-xl bg-mist-50 p-4 text-sm text-ink-600">No rules configured.</p>
              ) : (
                user.rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink-950">{rule.name}</p>
                      <p className="text-xs text-ink-600">
                        {rule.destinationType} · {rule.destinationName} ·{' '}
                        {rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value))} · priority{' '}
                        {rule.priority}
                      </p>
                    </div>
                    <StatusBadge status={rule.status} />
                  </div>
                ))
              )}
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-600">
                  <Wallet className="h-3.5 w-3.5" aria-hidden /> Wallets
                </p>
                {user.wallets.length === 0 ? (
                  <p className="mt-2 text-sm text-ink-600">None</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {user.wallets.map((wallet) => (
                      <li key={wallet.id} className="flex justify-between gap-3">
                        <span className="text-ink-700">{wallet.name}</span>
                        <span className="font-medium tabular-nums text-ink-950">{formatMinor(wallet.balance)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-600">
                  <Users className="h-3.5 w-3.5" aria-hidden /> Beneficiaries
                </p>
                {user.beneficiaries.length === 0 ? (
                  <p className="mt-2 text-sm text-ink-600">None</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {user.beneficiaries.map((beneficiary) => (
                      <li key={beneficiary.id}>
                        <span className="text-ink-700">{beneficiary.name}</span>
                        <span className="ml-2 text-xs text-ink-600">{beneficiary.accountNumberMasked}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </AdminPanel>

          <AdminPanel title="Split executions" description="Snapshots of what was requested and what happened.">
            <div className="space-y-2">
              {user.executions.length === 0 ? (
                <p className="rounded-xl bg-mist-50 p-4 text-sm text-ink-600">No executions yet.</p>
              ) : (
                user.executions.map((execution) => (
                  <details
                    key={execution.id}
                    className="rounded-xl border border-line p-3 open:bg-mist-50/60"
                  >
                    <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink-950">
                          {formatMinor(execution.salaryAmount)} · {execution.trigger}
                        </p>
                        <p className="text-xs text-ink-600">
                          {new Date(execution.createdAt).toLocaleString('en-GB')} · remainder{' '}
                          {formatMinor(execution.remainderAmount)}
                        </p>
                      </div>
                      <StatusBadge status={execution.status} />
                    </summary>
                    <div className="mt-3 space-y-1.5 border-t border-line pt-3">
                      {execution.items.map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span>
                            <span className="font-medium text-ink-950">{item.ruleName}</span>
                            <span className="ml-1.5 text-ink-600">
                              {item.destinationType} · {item.destinationName} · P{item.priority}
                            </span>
                            {item.reason ? (
                              <span className="mt-0.5 block text-[11px] text-amber-800">{item.reason}</span>
                            ) : null}
                          </span>
                          <span className="flex items-center gap-2">
                            <span className="tabular-nums text-ink-700">
                              {formatMinor(item.allocated)} / {formatMinor(item.requested)}
                            </span>
                            <StatusBadge status={item.status} />
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                ))
              )}
            </div>
          </AdminPanel>
        </div>

        <div className="space-y-6">
          <AdminPanel title="Salary payments">
            <div className="space-y-2">
              {user.salaryPayments.length === 0 ? (
                <p className="rounded-xl bg-mist-50 p-4 text-sm text-ink-600">No confirmed salary yet.</p>
              ) : (
                user.salaryPayments.map((payment) => (
                  <div key={payment.id} className="rounded-xl border border-line p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold tabular-nums text-ink-950">{formatMinor(payment.amount)}</p>
                      <StatusBadge status={payment.status === 'confirmed' ? 'success' : payment.status} />
                    </div>
                    <p className="mt-1 text-[11px] text-ink-600">
                      {payment.source} · {payment.providerRef}
                    </p>
                  </div>
                ))
              )}
            </div>
          </AdminPanel>

          <Card className="p-5 text-xs leading-relaxed text-ink-600">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
              <Landmark className="h-4 w-4 text-brand-600" aria-hidden /> Pay-in notes
            </div>
            <p className="mt-2">
              Admin pay-ins use the provider&apos;s real credit-wallet salary API against the test balance.
              The confirmation is synchronous; the split runs immediately with the same engine as the
              customer flow.
            </p>
            <p className="mt-2">
              Every run records the admin, amount, timestamp, provider reference and split result in the
              audit log.
            </p>
          </Card>
        </div>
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
            <div className="rounded-xl bg-mist-50 p-3 text-sm">
              <p className="font-semibold text-ink-950">{preview.user.name}</p>
              <p className="text-xs text-ink-600">{preview.user.email}</p>
              <p className="mt-1 text-xs text-ink-600">
                {preview.user.salaryAccount?.bankName} · {preview.user.salaryAccount?.accountNumberMasked}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-600">Active rules</p>
              {preview.rules.length === 0 ? (
                <p className="mt-2 text-sm text-ink-600">No active rules. Salary will be confirmed with no split.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-sm">
                  {preview.rules.map((rule) => (
                    <li key={rule.id} className="flex justify-between gap-3">
                      <span>
                        <span className="font-medium">{rule.name}</span>
                        <span className="ml-2 text-xs text-ink-600">
                          {rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value))} · P
                          {rule.priority}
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
                      <StatusBadge status={result.execution.status} />
                    </div>
                    {result.execution.items.map((item) => (
                      <div key={item.id} className="flex justify-between gap-2 text-xs">
                        <span>
                          {item.ruleName} · {item.destinationName}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="tabular-nums">{formatMinor(item.allocated)}</span>
                          <StatusBadge status={item.status} />
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-brand-200 pt-1.5 text-xs font-semibold">
                      <span>Remaining salary</span>
                      <span className="tabular-nums">{formatMinor(result.execution.remainderAmount)}</span>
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
