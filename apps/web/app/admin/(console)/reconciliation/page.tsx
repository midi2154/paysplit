'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import type { ReconciliationFinding } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useAdminReconciliation } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  PageSkeleton,
  cn,
} from '@/components/ui';
import { AdminMetric, AdminPageHeader, AdminPanel, AdminTable } from '@/components/admin-shell';
import {
  AdminPill,
  AdminStatusPill,
  adminTdClass,
  adminThClass,
  adminTrClass,
  formatShortDateTime,
  formatDateTime,
} from '@/components/admin/admin-ui';

export default function AdminReconciliationPage() {
  const reconciliation = useAdminReconciliation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [running, setRunning] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ReconciliationFinding | null>(null);

  if (reconciliation.isLoading) return <PageSkeleton />;
  if (reconciliation.isError) return <ErrorState onRetry={() => reconciliation.refetch()} />;
  const { runs, findings } = reconciliation.data!;
  const open = findings.filter((finding) => !finding.resolvedAt);
  const critical = open.filter((finding) => finding.severity === 'critical').length;
  const resolved = findings.length - open.length;

  const run = async () => {
    setRunning(true);
    try {
      const result = await api.admin.runReconciliation();
      await queryClient.invalidateQueries();
      toast({
        kind: result.findings > 0 ? 'info' : 'success',
        title: 'Reconciliation complete',
        description: `${result.findings} new finding${result.findings === 1 ? '' : 's'}.`,
      });
    } catch (error) {
      toast({ kind: 'error', title: 'Reconciliation failed', description: errorMessage(error) });
    } finally {
      setRunning(false);
    }
  };

  const resolve = async (id: string) => {
    setResolving(id);
    try {
      await api.admin.resolveFinding(id);
      await queryClient.invalidateQueries();
      setConfirming(null);
      toast({ kind: 'success', title: 'Finding resolved' });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not resolve', description: errorMessage(error) });
    } finally {
      setResolving(null);
    }
  };

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Reconciliation' }]}
        title="Reconciliation"
        actions={
          <Button onClick={run} loading={running} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>
            Run reconciliation
          </Button>
        }
      />

      <div className="grid gap-5 px-4 sm:grid-cols-2 lg:px-9 xl:grid-cols-4">
        <AdminMetric
          label="Runs on record"
          value={runs.length}
          hint={runs[0] ? `Last run ${formatDateTime(runs[0].startedAt)}` : 'Never run'}
        />
        <AdminMetric label="Open findings" value={open.length} hint="Awaiting review" />
        <AdminMetric label="Critical findings" value={critical} hint="Require investigation" />
        <AdminMetric label="Resolved findings" value={resolved} hint="Marked resolved" />
      </div>

      <AdminPanel
        className="mx-4 mt-5 lg:mx-5"
        title="Mismatches and findings"
        description="A finding is only created once per unresolved kind and user."
      >
        {findings.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6" />}
            title="No findings"
            description="Provider balances match the ledger and no stale transfers or missed splits were detected."
          />
        ) : (
          <div className="space-y-2">
            {findings.map((finding) => (
              <div
                key={finding.id}
                className="flex flex-col gap-3 rounded-xl border border-line p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={
                      finding.severity === 'critical'
                        ? 'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-50 text-red-700'
                        : 'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700'
                    }
                  >
                    <ShieldAlert className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold capitalize text-ink-950">
                        {finding.kind.replaceAll('_', ' ')}
                      </p>
                      <AdminPill
                        tone={
                          finding.severity === 'critical'
                            ? 'danger'
                            : finding.severity === 'warning'
                              ? 'pending'
                              : 'neutral'
                        }
                      >
                        {finding.severity}
                      </AdminPill>
                      {finding.resolvedAt ? (
                        <AdminStatusPill status="success" />
                      ) : (
                        <AdminPill tone="pending">Open</AdminPill>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-ink-700">{finding.message}</p>
                    <p className="mt-1 text-[11px] text-ink-600">
                      {formatDateTime(finding.createdAt)}
                      {finding.userId ? ` · user ${finding.userId}` : ''}
                    </p>
                    {finding.details ? (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer text-[11px] font-medium text-ink-600">
                          Details
                        </summary>
                        <pre className="mt-1 max-h-32 overflow-auto rounded-lg bg-mist-100 p-2 text-[10px] text-ink-700">
                          {JSON.stringify(finding.details, null, 2)}
                        </pre>
                      </details>
                    ) : null}
                  </div>
                </div>
                {!finding.resolvedAt ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirming(finding)}
                    aria-label={`Resolve ${finding.kind.replaceAll('_', ' ')} finding`}
                  >
                    Resolve
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </AdminPanel>

      <AdminPanel className="mx-4 mt-5 lg:mx-5" title="Reconciliation runs" bodyClassName="p-0">
        {runs.length === 0 ? (
          <div className="p-4">
            <p className="rounded-xl bg-[#F9F9F9] p-4 text-sm text-ink-600">
              No reconciliation runs yet.
            </p>
          </div>
        ) : (
          <AdminTable minWidth={640} caption="Reconciliation runs">
            <thead>
              <tr>
                <th className={adminThClass}>Started</th>
                <th className={adminThClass}>Completed</th>
                <th className={cn(adminThClass, 'text-right')}>Accounts checked</th>
                <th className={cn(adminThClass, 'text-right')}>Findings</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((item) => (
                <tr key={item.id} className={adminTrClass}>
                  <td className={cn(adminTdClass, 'text-sm')}>
                    {formatShortDateTime(item.startedAt)}
                  </td>
                  <td className={cn(adminTdClass, 'text-sm')}>
                    {item.completedAt ? formatShortDateTime(item.completedAt) : 'Running'}
                  </td>
                  <td className={cn(adminTdClass, 'text-right tabular-nums')}>
                    {item.checkedAccounts}
                  </td>
                  <td className={cn(adminTdClass, 'text-right tabular-nums')}>{item.findings}</td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}
      </AdminPanel>

      <Dialog
        open={Boolean(confirming)}
        onClose={() => {
          if (!resolving) setConfirming(null);
        }}
        title="Resolve this finding?"
        description="Marking a finding resolved records your decision. The finding and audit history are never deleted."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirming(null)}
              disabled={Boolean(resolving)}
            >
              Cancel
            </Button>
            <Button
              onClick={() => confirming && resolve(confirming.id)}
              loading={Boolean(resolving)}
              icon={<CheckCircle2 className="h-4 w-4" aria-hidden />}
            >
              Resolve finding
            </Button>
          </>
        }
      >
        {confirming ? (
          <div className="rounded-xl border border-line bg-mist-100 p-4 text-sm">
            <p className="font-semibold capitalize text-ink-950">
              {confirming.kind.replaceAll('_', ' ')}
            </p>
            <p className="mt-1 text-ink-700">{confirming.message}</p>
            <p className="mt-2 text-xs text-ink-600">
              Severity: {confirming.severity}
              {confirming.userId ? ` · user ${confirming.userId}` : ''}
            </p>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
