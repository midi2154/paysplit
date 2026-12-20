import Link from 'next/link';
import { ListTree, RefreshCw } from 'lucide-react';
import { formatBps, type RuleSummary } from '@paysplit/shared';
import { StatusBadge } from '@/components/ui';
import { formatMoney } from './wallet-visual';

export function ruleValueLabel(rule: RuleSummary): string {
  return rule.method === 'fixed' ? formatMoney(rule.value) : formatBps(Number(rule.value));
}

export function DesktopLinkedRuleCard({
  rule,
  createHref,
}: {
  rule: RuleSummary | null;
  createHref: string;
}) {
  return (
    <div>
      <h3 className="mb-3 text-lg font-normal text-ink-950">Linked Rule</h3>
      {rule ? (
        <div className="flex flex-col gap-4 rounded-[20px] border border-line bg-white p-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-ink-600">Allocation Method/Value</p>
            <p className="mt-1.5 text-lg font-semibold text-ink-950">{ruleValueLabel(rule)}</p>
            <p className="mt-1 truncate text-xs text-ink-600">
              {rule.name} · Priority {rule.priority}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={rule.status} />
            <Link
              href={`/rules/${rule.id}`}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-brand-150 bg-brand-50 px-3.5 text-sm font-medium text-brand-700 transition hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden /> Reconfigure Rule
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-[20px] border border-dashed border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-600">
            No split rule yet. This destination will not receive salary until a rule is active.
          </p>
          <Link
            href={createHref}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-3.5 text-sm font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
          >
            <ListTree className="h-4 w-4" aria-hidden /> Create Rule
          </Link>
        </div>
      )}
    </div>
  );
}

export function MobileLinkedRuleCard({
  rule,
  createHref,
}: {
  rule: RuleSummary | null;
  createHref: string;
}) {
  return (
    <section>
      <h2 className="text-sm font-medium text-ink-950">Linked Rule</h2>
      <div className="mt-2.5 rounded-xl border border-line bg-white p-3">
        {rule ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-ink-600">Allocation Method/Value</p>
                <p className="mt-1 text-lg font-semibold text-ink-950">{ruleValueLabel(rule)}</p>
                <p className="mt-0.5 truncate text-xs text-ink-600">
                  {rule.name} · Priority {rule.priority}
                </p>
              </div>
              <StatusBadge status={rule.status} />
            </div>
            <Link
              href={`/rules/${rule.id}`}
              className="mt-3 inline-flex h-[37px] w-full items-center justify-center gap-2 rounded-xl border border-brand-150 bg-brand-50 text-sm font-medium text-brand-700 transition hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden /> Reconfigure Rule
            </Link>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-ink-600">
              No split rule yet. This destination will not receive salary until a rule is active.
            </p>
            <Link
              href={createHref}
              className="mt-3 inline-flex h-[37px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 text-sm font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
            >
              <ListTree className="h-4 w-4" aria-hidden /> Create Rule
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
