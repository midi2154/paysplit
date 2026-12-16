'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Scale,
  Users,
  WalletCards,
} from 'lucide-react';
import { formatMinor } from '@paysplit/shared';
import { useAdminOverview, useAdminPayIns, useAdminReconciliation, useMe } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  ErrorState,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';
import {
  AdminMetric,
  AdminPageHeader,
  AdminPanel,
  AdminTable,
} from '@/components/admin-shell';

export default function AdminOverviewPage() {
  const me = useMe();
  const overview = useAdminOverview();
  const payIns = useAdminPayIns();
  const recon = useAdminReconciliation();

  if (overview.isLoading) return <PageSkeleton />;
  if (overview.isError || !overview.data) return <ErrorState onRetry={() => overview.refetch()} />;
  const data = overview.data;
  const unresolved = recon.data?.findings.filter((finding) => !finding.resolvedAt) ?? [];
  const firstName = me.data?.user.firstName;

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Overview' }]}
        title="Overview"
        description={`${firstName ? `Welcome back, ${firstName}. ` : ''}Registered users, verification, confirmed salary and split health. Administrative actions are audit-logged.`}
        actions={
          <>
            <ButtonLink href="/admin/users" icon={<Users className="h-4 w-4" aria-hidden />}>
              Find a user
            </ButtonLink>
            <ButtonLink href="/admin/reconciliation" variant="secondary">
              Reconciliation
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Registered users"
          value={data.totalUsers}
          hint="Customer accounts"
          icon={<Users className="h-4 w-4" />}
        />
        <AdminMetric
          label="Verified users"
          value={data.verifiedUsers}
          hint={`${data.unverifiedUsers} awaiting verification`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <AdminMetric
          label="Confirmed salary paid"
          value={formatMinor(data.totalSalaryPaid)}
          hint="Sum of confirmed salary receipts"
          icon={<Banknote className="h-4 w-4" />}
        />
        <AdminMetric
          label="Split executions"
          value={data.totalExecutions}
          hint={`${data.pendingTransfers} transfers in progress`}
          icon={<WalletCards className="h-4 w-4" />}
        />
      </div>

      {unresolved.length > 0 ? (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {unresolved.length} unresolved reconciliation finding
                {unresolved.length === 1 ? '' : 's'}
              </p>
              <p className="mt-0.5 text-sm text-amber-900">
                Review provider-versus-ledger differences and stuck transfers.
              </p>
            </div>
          </div>
          <ButtonLink href="/admin/reconciliation" size="sm" variant="secondary">
            Review now
          </ButtonLink>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-700" aria-hidden />
          <span>
            No unresolved reconciliation findings
            {recon.data?.runs.length
              ? ` (last run ${new Date(recon.data.runs[0]!.startedAt).toLocaleString('en-GB')})`
              : ''}
            .
          </span>
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <AdminPanel
          title="Recent admin pay-in runs"
          description="Sandbox salary credits initiated from this console."
          action={
            <Link href="/admin/payins" className="text-sm font-medium text-brand-700 hover:underline">
              View all
            </Link>
          }
          bodyClassName="p-0"
        >
          {payIns.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="skeleton h-12" />
              ))}
            </div>
          ) : payIns.data?.length ? (
            <AdminTable minWidth={560}>
              <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {payIns.data.slice(0, 6).map((run) => (
                  <tr key={run.salaryPaymentId} className="border-t border-line hover:bg-mist-50/60">
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink-950">{run.userName}</p>
                      <p className="font-mono text-[11px] text-ink-600">{run.providerRef}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold tabular-nums">
                      {formatMinor(run.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={run.status === 'confirmed' ? 'success' : run.status} />
                        {run.executionId ? (
                          <Badge tone="neutral">
                            {run.executionStatus?.replaceAll('_', ' ') ?? 'no execution'}
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-600">
                      {new Intl.DateTimeFormat('en-GB', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'Africa/Lagos',
                      }).format(new Date(run.createdAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          ) : (
            <div className="p-5">
              <p className="rounded-xl bg-mist-50 p-4 text-sm text-ink-600">
                No admin pay-ins yet. Open a verified user and run a sandbox pay-in.
              </p>
            </div>
          )}
        </AdminPanel>

        <div className="space-y-6">
          <AdminPanel title="Reconciliation">
            <div className="flex items-center gap-2 text-sm text-ink-600">
              <Scale className="h-4 w-4 text-brand-600" aria-hidden />
              Provider versus ledger
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-600">
              Provider wallet balances are compared with ledger-backed holdings. Mismatches and stale
              transfers are surfaced as findings.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-mist-50 p-3">
                <p className="text-lg font-semibold tabular-nums">{recon.data?.runs.length ?? 0}</p>
                <p className="text-[11px] text-ink-600">runs on record</p>
              </div>
              <div className="rounded-xl bg-mist-50 p-3">
                <p className="text-lg font-semibold tabular-nums">{unresolved.length}</p>
                <p className="text-[11px] text-ink-600">open findings</p>
              </div>
            </div>
            <Link
              href="/admin/reconciliation"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              Open reconciliation <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </AdminPanel>

          <AdminPanel title="Admin pay-in flow">
            <ol className="space-y-2 text-xs leading-relaxed text-ink-600">
              <li>1. Find a KYC-approved user with an active salary account.</li>
              <li>2. Review their active rules and eligibility.</li>
              <li>3. Enter the amount and confirm the provider credit.</li>
              <li>4. Inspect the split breakdown and remaining salary.</li>
            </ol>
            <ButtonLink href="/admin/users" size="sm" className="mt-4">
              Start with users
            </ButtonLink>
          </AdminPanel>
        </div>
      </div>
    </div>
  );
}
