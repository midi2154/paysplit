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
import { useAdminOverview, useAdminPayIns, useAdminReconciliation } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  Card,
  ErrorState,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  StatCard,
  StatusBadge,
} from '@/components/ui';

export default function AdminOverviewPage() {
  const overview = useAdminOverview();
  const payIns = useAdminPayIns();
  const recon = useAdminReconciliation();

  if (overview.isLoading) return <PageSkeleton />;
  if (overview.isError || !overview.data) return <ErrorState onRetry={() => overview.refetch()} />;
  const data = overview.data;
  const unresolved = recon.data?.findings.filter((finding) => !finding.resolvedAt) ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Admin console"
        title="Platform overview"
        description="Registered users, verification, confirmed salary and split health. Administrative actions are audit-logged."
        actions={
          <>
            <ButtonLink href="/admin/users" icon={<Users className="h-4 w-4" />}>
              Find a user
            </ButtonLink>
            <ButtonLink href="/admin/reconciliation" variant="secondary">
              Reconciliation
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered users" value={data.totalUsers} icon={<Users className="h-4 w-4 text-brand-700" />} hint="Customer accounts" />
        <StatCard label="Verified users" value={data.verifiedUsers} icon={<CheckCircle2 className="h-4 w-4 text-brand-700" />} hint={`${data.unverifiedUsers} unverified`} />
        <StatCard
          label="Confirmed salary paid"
          value={formatMinor(data.totalSalaryPaid)}
          tone="dark"
          icon={<Banknote className="h-4 w-4 text-brand-300" />}
          hint="Sum of confirmed salary receipts"
        />
        <StatCard
          label="Split executions"
          value={data.totalExecutions}
          icon={<WalletCards className="h-4 w-4 text-brand-700" />}
          hint={`${data.pendingTransfers} transfers in progress`}
        />
      </div>

      {unresolved.length > 0 ? (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
            <div>
              <p className="text-sm font-semibold text-amber-950">{unresolved.length} unresolved reconciliation finding{unresolved.length === 1 ? '' : 's'}</p>
              <p className="mt-0.5 text-sm text-amber-900">Review provider-versus-ledger differences and stuck transfers.</p>
            </div>
          </div>
          <ButtonLink href="/admin/reconciliation" size="sm" variant="secondary">
            Review now
          </ButtonLink>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          <CheckCircle2 className="h-5 w-5 text-brand-700" />
          No unresolved reconciliation findings{recon.data?.runs.length ? ` (last run ${new Date(recon.data.runs[0]!.startedAt).toLocaleString('en-GB')})` : ''}.
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <SectionHeading
            title="Recent admin pay-in runs"
            description="Sandbox salary credits initiated from this console."
            action={<Link href="/admin/payins" className="link text-sm">View all</Link>}
          />
          {payIns.isLoading ? (
            <div className="mt-4 space-y-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="skeleton h-14" />
              ))}
            </div>
          ) : payIns.data?.length ? (
            <div className="mt-3 divide-y divide-ink-950/5">
              {payIns.data.slice(0, 6).map((run) => (
                <div key={run.salaryPaymentId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{run.userName}</p>
                    <p className="text-xs text-ink-600">
                      {new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(
                        new Date(run.createdAt),
                      )}{' '}
                      · {run.providerRef}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold tabular-nums">{formatMinor(run.amount)}</p>
                    <div className="mt-1 flex justify-end gap-1.5">
                      <StatusBadge status={run.status === 'confirmed' ? 'success' : run.status} />
                      {run.executionId ? (
                        <Badge tone="neutral">
                          {run.executionStatus?.replaceAll('_', ' ') ?? 'no execution'}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-mist-50 p-4 text-sm text-ink-600">
              No admin pay-ins yet. Open a verified user and run a sandbox pay-in.
            </p>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Scale className="h-4 w-4 text-brand-600" /> Reconciliation
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-600">
              Provider wallet balances are compared with ledger-backed holdings. Mismatches and stale
              transfers are surfaced as findings.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-mist-50 p-3">
                <p className="text-lg font-semibold">{recon.data?.runs.length ?? 0}</p>
                <p className="text-[11px] text-ink-600">runs on record</p>
              </div>
              <div className="rounded-xl bg-mist-50 p-3">
                <p className="text-lg font-semibold">{unresolved.length}</p>
                <p className="text-[11px] text-ink-600">open findings</p>
              </div>
            </div>
            <Link href="/admin/reconciliation" className="link mt-4 inline-flex items-center gap-1 text-sm">
              Open reconciliation <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <WalletCards className="h-4 w-4 text-brand-600" /> Admin pay-in flow
            </div>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-ink-600">
              <li>1. Find a KYC-approved user with an active salary account.</li>
              <li>2. Review their active rules and eligibility.</li>
              <li>3. Enter the amount and initiate the provider credit.</li>
              <li>4. Inspect the split breakdown and remaining salary.</li>
            </ol>
            <ButtonLink href="/admin/users" size="sm" className="mt-4">
              Start with users
            </ButtonLink>
          </Card>
        </div>
      </div>
    </div>
  );
}
