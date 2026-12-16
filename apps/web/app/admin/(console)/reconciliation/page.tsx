'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAdminReconciliation } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  StatusBadge,
} from '@/components/ui';

export default function AdminReconciliationPage() {
  const reconciliation = useAdminReconciliation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [running, setRunning] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);

  if (reconciliation.isLoading) return <PageSkeleton />;
  if (reconciliation.isError) return <ErrorState onRetry={() => reconciliation.refetch()} />;
  const { runs, findings } = reconciliation.data!;
  const open = findings.filter((finding) => !finding.resolvedAt);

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
      toast({ kind: 'success', title: 'Finding resolved' });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not resolve', description: errorMessage(error) });
    } finally {
      setResolving(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reconciliation"
        description="Provider wallet balances versus ledger-backed holdings, plus stale transfers and missed executions."
        actions={
          <Button onClick={run} loading={running} icon={<RefreshCw className="h-4 w-4" />}>
            Run reconciliation
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-600">Runs on record</p>
          <p className="mt-2 text-2xl font-semibold">{runs.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-600">Open findings</p>
          <p className="mt-2 text-2xl font-semibold">{open.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-600">Last run</p>
          <p className="mt-2 text-sm font-semibold">
            {runs[0] ? new Date(runs[0].startedAt).toLocaleString('en-GB') : 'Never'}
          </p>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <SectionHeading title="Findings" description="A finding is only created once per unresolved kind and user." />
        {findings.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6" />}
              title="No findings"
              description="Provider balances match the ledger and no stale transfers or missed splits were detected."
            />
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {findings.map((finding) => (
              <div
                key={finding.id}
                className="flex flex-col gap-3 rounded-xl border border-ink-950/5 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={
                      finding.severity === 'critical'
                        ? 'grid h-9 w-9 place-items-center rounded-xl bg-red-50 text-red-700'
                        : 'grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700'
                    }
                  >
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{finding.kind.replaceAll('_', ' ')}</p>
                      <Badge tone={finding.severity === 'critical' ? 'danger' : finding.severity === 'warning' ? 'warn' : 'neutral'}>
                        {finding.severity}
                      </Badge>
                      {finding.resolvedAt ? <StatusBadge status="success" /> : <Badge tone="pending">Open</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-ink-700">{finding.message}</p>
                    <p className="mt-1 text-[11px] text-ink-600">
                      {new Date(finding.createdAt).toLocaleString('en-GB')}
                      {finding.userId ? ` · user ${finding.userId}` : ''}
                    </p>
                    {finding.details ? (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer text-[11px] font-medium text-ink-600">Details</summary>
                        <pre className="mt-1 max-h-32 overflow-auto rounded-lg bg-mist-50 p-2 text-[10px] text-ink-700">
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
                    onClick={() => resolve(finding.id)}
                    loading={resolving === finding.id}
                  >
                    Resolve
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mt-6 p-5">
        <SectionHeading title="Runs" />
        {runs.length === 0 ? (
          <p className="mt-4 rounded-xl bg-mist-50 p-4 text-sm text-ink-600">No reconciliation runs yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="pb-2 font-medium">Started</th>
                  <th className="pb-2 font-medium">Completed</th>
                  <th className="pb-2 text-right font-medium">Accounts checked</th>
                  <th className="pb-2 text-right font-medium">Findings</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((item) => (
                  <tr key={item.id} className="border-t border-ink-950/5">
                    <td className="py-2.5 text-xs">{new Date(item.startedAt).toLocaleString('en-GB')}</td>
                    <td className="py-2.5 text-xs">{item.completedAt ? new Date(item.completedAt).toLocaleString('en-GB') : 'Running'}</td>
                    <td className="py-2.5 text-right tabular-nums">{item.checkedAccounts}</td>
                    <td className="py-2.5 text-right tabular-nums">{item.findings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
