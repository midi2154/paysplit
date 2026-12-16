'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Loader2, PlayCircle } from 'lucide-react';
import type { RunNowPreview } from '@paysplit/shared';
import { formatMinor } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from './toast';
import { Button, Dialog, StatusBadge } from './ui';
import Link from 'next/link';

export function RunNowDialog({
  open,
  onClose,
  salaryPaymentId,
}: {
  open: boolean;
  onClose: () => void;
  salaryPaymentId?: string | null;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [preview, setPreview] = useState<RunNowPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ executionId: string | null; reason: string | null } | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);
    setResult(null);
    api.splits
      .preview(salaryPaymentId ?? undefined)
      .then((data) => {
        if (active) setPreview(data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, salaryPaymentId]);

  const confirm = async () => {
    if (!preview?.salaryPaymentId) return;
    setRunning(true);
    setError(null);
    try {
      const outcome = await api.splits.runNow(preview.salaryPaymentId);
      setResult({ executionId: outcome.execution?.id ?? null, reason: outcome.reason });
      await queryClient.invalidateQueries();
      if (outcome.execution) {
        toast({
          kind: outcome.execution.status === 'failed' ? 'error' : 'success',
          title:
            outcome.execution.status === 'successful'
              ? 'Split executed'
              : outcome.execution.status === 'partially_completed'
                ? 'Split partially completed'
                : 'Split started',
          description: `${formatMinor(outcome.execution.totalAllocated)} allocated; ${formatMinor(
            outcome.execution.remainderAmount,
          )} remains in your salary account.`,
        });
        onClose();
      } else {
        toast({
          kind: 'info',
          title: 'Nothing to split',
          description:
            outcome.reason === 'nothing_to_split'
              ? 'There are no unallocated salary funds right now.'
              : (outcome.reason ?? 'The split could not run.'),
        });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Review Run Now"
      description="This executes your active rules against salary funds that have not already been allocated."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={running}>
            Cancel
          </Button>
          <Button
            onClick={confirm}
            loading={running}
            disabled={!preview?.canRun || loading}
            icon={<PlayCircle className="h-4 w-4" />}
          >
            Confirm split
          </Button>
        </>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Calculating allocations…
        </div>
      ) : error ? (
        <div className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger" role="alert">
          {error}
        </div>
      ) : preview ? (
        <div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-mist-50 p-3">
              <p className="text-xs text-ink-600">Salary base</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{formatMinor(preview.baseAmount)}</p>
            </div>
            <div className="rounded-xl bg-mist-50 p-3">
              <p className="text-xs text-ink-600">Available to split</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{formatMinor(preview.availableAmount)}</p>
            </div>
          </div>
          {preview.blockedReason ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{preview.blockedReason}</span>
            </div>
          ) : null}
          <div className="mt-4 max-h-64 overflow-y-auto scrollbar-thin">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="pb-2 font-medium">Rule</th>
                  <th className="pb-2 text-right font-medium">Requested</th>
                  <th className="pb-2 text-right font-medium">Allocated</th>
                  <th className="pb-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {preview.allocations.map((allocation) => (
                  <tr key={allocation.ruleId} className="border-t border-ink-950/5">
                    <td className="py-2.5">
                      <p className="font-medium">{allocation.ruleName}</p>
                      <p className="text-xs text-ink-600">{allocation.destinationName}</p>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{formatMinor(allocation.requested)}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums">
                      {formatMinor(allocation.allocated)}
                    </td>
                    <td className="py-2.5 text-right">
                      <StatusBadge status={allocation.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-ink-950 px-4 py-3 text-white">
            <div>
              <p className="text-xs text-white/60">Remainder after this run</p>
              <p className="text-lg font-semibold tabular-nums">{formatMinor(preview.remainderAmount)}</p>
            </div>
            <p className="max-w-[46%] text-right text-[11px] leading-relaxed text-white/50">
              Skips are whole-rule. The remainder stays in your salary account.
            </p>
          </div>
          {result ? (
            <p className="mt-3 text-sm text-ink-600">
              {result.executionId ? (
                <Link href={`/splits/${result.executionId}`} className="link">
                  View the execution breakdown <ArrowRight className="inline h-3.5 w-3.5" />
                </Link>
              ) : (
                (result.reason ?? 'No execution created')
              )}
            </p>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
