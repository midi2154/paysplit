'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ListTree, Plus, Target } from 'lucide-react';
import { formatBps, formatMinor } from '@paysplit/shared';
import { useRules } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  cn,
} from '@/components/ui';

const tabs = [
  { key: undefined, label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'draft', label: 'Draft' },
] as const;

export default function RulesPage() {
  const [status, setStatus] = useState<string | undefined>(undefined);
  const rules = useRules(status);

  return (
    <div>
      <PageHeader
        title="Split rules"
        description="Your instructions for each payday. Rules run in priority order; a destination can have only one rule."
        actions={
          <ButtonLink href="/rules/new" icon={<Plus className="h-4 w-4" />}>
            New rule
          </ButtonLink>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter rules">
        {tabs.map((tab) => (
          <button
            key={tab.label}
            type="button"
            role="tab"
            aria-selected={status === tab.key}
            onClick={() => setStatus(tab.key)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-sm font-medium transition',
              status === tab.key
                ? 'bg-ink-950 text-white'
                : 'bg-white text-ink-600 hover:bg-mist-100 hover:text-ink-950',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {rules.isLoading ? (
        <PageSkeleton />
      ) : rules.isError ? (
        <ErrorState onRetry={() => rules.refetch()} />
      ) : rules.data!.length === 0 ? (
        <EmptyState
          icon={<ListTree className="h-6 w-6" />}
          title={status ? `No ${status} rules` : 'No split rules yet'}
          description="A rule tells PaySplit how much to allocate to one wallet or beneficiary. Rules execute in priority order when salary is confirmed."
          action={
            <ButtonLink href="/rules/new" icon={<Plus className="h-4 w-4" />}>
              Create a split rule
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-3">
          {rules.data!.map((rule) => (
            <Card key={rule.id} className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist-100 text-sm font-bold text-ink-700">
                    {rule.priority}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/rules/${rule.id}`} className="truncate text-sm font-semibold text-ink-950 hover:underline">
                        {rule.name}
                      </Link>
                      <StatusBadge status={rule.status} />
                      <Badge tone="neutral">
                        {rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-600">
                      {rule.destinationName ?? 'Destination removed'}
                      {rule.destinationCategory ? ` · ${rule.destinationCategory}` : ''}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:w-72">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-ink-600">Allocation</p>
                    <p className="mt-0.5 text-sm font-semibold">
                      {rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value))}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-ink-600">Last execution</p>
                    <p className="mt-0.5 text-sm font-medium">
                      {rule.lastExecution ? formatMinor(rule.lastExecution.allocated) : 'Not yet run'}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/rules/${rule.id}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 self-start rounded-lg border border-ink-950/10 px-3 text-sm font-semibold text-ink-700 hover:bg-mist-100 sm:self-auto"
                >
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
          <div className="flex items-start gap-2.5 rounded-2xl bg-white p-4 text-xs leading-relaxed text-ink-600">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            Priority 1 runs first. Equal priorities break by earliest creation. A rule that cannot be
            fully funded is skipped whole and later rules still run against the remaining balance.
          </div>
        </div>
      )}
    </div>
  );
}
