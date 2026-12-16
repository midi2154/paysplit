'use client';

import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ListTree,
  Pause,
  Pencil,
  Play,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatBps,
  formatMinor,
  parseAmountToMinor,
  percentToBps,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe, useRule, useSplits } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Dialog,
  ErrorState,
  Field,
  InfoRow,
  Input,
  MoneyInput,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  Select,
  StatusBadge,
  cn,
} from '@/components/ui';

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(date);
}

function MetricTile({
  label,
  value,
  hint,
  emphasis,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex min-h-[124px] flex-col justify-between rounded-[20px] border border-line p-5',
        emphasis ? 'bg-gradient-to-b from-[#eaf6ff] to-[#eaf6ff00]' : 'bg-white',
      )}
    >
      <p className="text-sm text-ink-600">{label}</p>
      <p className="mt-3 break-words font-display text-[22px] font-semibold leading-tight tabular-nums text-ink-950">
        {value}
      </p>
      {hint ? <p className="mt-2 text-xs text-ink-600">{hint}</p> : null}
    </div>
  );
}

function MethodPicker({
  value,
  onChange,
  idPrefix,
}: {
  value: 'fixed' | 'percentage';
  onChange: (method: 'fixed' | 'percentage') => void;
  idPrefix: string;
}) {
  return (
    <div>
      <p className="field-label" id={`${idPrefix}-method-label`}>
        Method
      </p>
      <div
        role="group"
        aria-labelledby={`${idPrefix}-method-label`}
        className="inline-flex rounded-xl border border-line bg-mist-100 p-1"
      >
        {(
          [
            ['fixed', 'Fixed amount'],
            ['percentage', 'Percentage'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => onChange(key)}
            className={cn(
              'rounded-lg px-3 py-2 text-sm transition',
              value === key
                ? 'bg-white font-medium text-ink-950 shadow-sm'
                : 'text-ink-600 hover:text-ink-950',
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function RuleDetail() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const ruleQuery = useRule(params.id);
  const me = useMe();
  const splits = useSplits();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const [activating, setActivating] = useState(search.get('review') === '1');
  const [editOpen, setEditOpen] = useState(search.get('edit') === '1');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [method, setMethod] = useState<'fixed' | 'percentage'>('fixed');
  const [value, setValue] = useState('');
  const [priority, setPriority] = useState(1);

  const rule = ruleQuery.data;
  useEffect(() => {
    if (!rule) return;
    setName(rule.name);
    setMethod(rule.method);
    setValue(
      rule.method === 'fixed'
        ? formatMinor(rule.value, { symbol: false, grouping: false })
        : formatBps(Number(rule.value)).replace('%', ''),
    );
    setPriority(rule.priority);
  }, [rule]);

  const relatedExecutions = useMemo(() => {
    if (!rule || !splits.data) return [];
    return splits.data.items
      .map((execution) => ({
        execution,
        item: execution.items.find((item) => item.ruleId === rule.id),
      }))
      .filter((row) => row.item);
  }, [rule, splits.data]);

  if (ruleQuery.isLoading || me.isLoading) return <PageSkeleton />;
  if (ruleQuery.isError || !rule || !me.data) return <ErrorState onRetry={() => ruleQuery.refetch()} />;

  const kycApproved = me.data.kyc.status === 'approved';
  const destinationTypeLabel = rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary';
  const categoryLabel = rule.destinationCategory
    ? CATEGORY_LABELS[rule.destinationCategory] ?? rule.destinationCategory
    : null;

  const activate = async () => {
    setError(null);
    setWorking(true);
    try {
      await api.rules.activate(rule.id);
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Rule activated', description: 'It will run on the next confirmed salary split.' });
      setActivating(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const pause = async () => {
    setWorking(true);
    try {
      await api.rules.pause(rule.id);
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Rule paused', description: 'Future executions will skip this rule.' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const saveEdit = async () => {
    setError(null);
    let wireValue: string;
    try {
      wireValue = method === 'fixed' ? parseAmountToMinor(value).toString() : String(percentToBps(value));
    } catch {
      setError(method === 'fixed' ? 'Enter a valid fixed amount.' : 'Enter a percentage between 0 and 100.');
      return;
    }
    setWorking(true);
    try {
      await api.rules.update(rule.id, { name: name.trim(), method, value: wireValue, priority });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Rule updated', description: 'Changes apply to future executions only.' });
      setEditOpen(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const remove = async () => {
    setWorking(true);
    try {
      await api.rules.remove(rule.id);
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Rule deleted', description: 'Historical executions remain available.' });
      router.push('/rules');
    } catch (err) {
      setError(errorMessage(err));
      setWorking(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1120px]">
      <Link
        href="/rules"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 transition hover:text-ink-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Split Rules
      </Link>

      <PageHeader
        eyebrow="Split rule"
        title={rule.name}
        description={`${destinationTypeLabel} · ${rule.destinationName ?? 'Destination removed'}`}
        actions={
          <>
            {rule.status === 'active' ? (
              <Button variant="secondary" onClick={pause} loading={working} icon={<Pause className="h-4 w-4" aria-hidden />}>
                Pause rule
              </Button>
            ) : (
              <Button
                onClick={() => setActivating(true)}
                disabled={!kycApproved}
                icon={<Play className="h-4 w-4" aria-hidden />}
              >
                Review &amp; activate
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => setEditOpen(true)}
              icon={<Pencil className="h-4 w-4" aria-hidden />}
            >
              Edit
            </Button>
          </>
        }
      />

      {error ? (
        <div className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      ) : null}

      {!kycApproved && rule.status !== 'active' ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
            <div className="text-sm text-amber-950">
              <p className="font-semibold">Verification required to activate</p>
              <p className="mt-0.5">
                You can edit this draft, but the backend blocks activation until KYC is approved.
              </p>
            </div>
          </div>
          <ButtonLink href="/onboarding/kyc" size="sm" variant="secondary">
            Complete KYC
          </ButtonLink>
        </div>
      ) : null}

      <section className="mb-5 rounded-[24px] border border-line bg-[#f9f9f9] p-2">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-brand-600" aria-hidden>
              <ListTree className="h-4 w-4" />
            </span>
            <h2 className="text-lg text-ink-950">Rule overview</h2>
          </div>
          <StatusBadge status={rule.status} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricTile
            label="Allocation"
            value={rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value))}
            hint={rule.method === 'fixed' ? 'Fixed amount each payday' : 'Of the original salary'}
            emphasis
          />
          <MetricTile
            label="Priority"
            value={`P${rule.priority}`}
            hint={rule.priority === 1 ? 'Runs first' : 'Lower numbers run first'}
          />
          <MetricTile
            label="Destination"
            value={rule.destinationName ?? 'Removed'}
            hint={destinationTypeLabel}
          />
          <MetricTile
            label="Last execution"
            value={rule.lastExecution ? formatMinor(rule.lastExecution.allocated) : '—'}
            hint={
              rule.lastExecution
                ? formatDate(rule.lastExecution.executedAt)
                : 'Will run on the next confirmed salary'
            }
          />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] xl:items-start">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700" aria-hidden>
                  <ListTree className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink-950">Rule configuration</p>
                  <p className="text-xs text-ink-600">A snapshot is taken each time this rule executes.</p>
                </div>
              </div>
              <StatusBadge status={rule.status} />
            </div>

            <dl className="mt-5">
              <InfoRow label="Destination" value={rule.destinationName ?? 'Removed'} />
              <InfoRow
                label="Destination type"
                value={<Badge tone="neutral">{destinationTypeLabel}</Badge>}
              />
              <InfoRow
                label="Category"
                value={
                  categoryLabel ? (
                    <span className="capitalize">{categoryLabel}</span>
                  ) : (
                    '—'
                  )
                }
              />
              <InfoRow
                label="Allocation method"
                value={rule.method === 'fixed' ? 'Fixed amount' : 'Percentage of original salary'}
              />
              <InfoRow
                label="Allocation value"
                value={rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value))}
              />
              <InfoRow label="Priority" value={`${rule.priority}${rule.priority === 1 ? ' (highest)' : ''}`} />
              <InfoRow label="Created" value={formatDate(rule.createdAt)} />
              <InfoRow label="Last updated" value={formatDate(rule.updatedAt)} />
            </dl>

            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setDeleteOpen(true)}
                icon={<Trash2 className="h-4 w-4" aria-hidden />}
              >
                Delete rule
              </Button>
              {rule.status !== 'active' ? (
                <Button
                  onClick={() => setActivating(true)}
                  disabled={!kycApproved}
                  icon={<Play className="h-4 w-4" aria-hidden />}
                >
                  Review &amp; activate
                </Button>
              ) : null}
            </div>
          </Card>

          <section className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <h2 className="text-lg text-ink-950">Execution history</h2>
              <span className="text-xs text-ink-600">
                {relatedExecutions.length} run{relatedExecutions.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="overflow-hidden rounded-[20px] border border-line bg-white">
              {relatedExecutions.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <p className="text-base font-medium text-ink-950">This rule has not run yet</p>
                  <p className="mt-1 text-sm text-ink-600">
                    It will be evaluated when a confirmed salary arrives. Historical snapshots remain even
                    if you edit or delete this rule.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {relatedExecutions.slice(0, 8).map(({ execution, item }) => (
                    <li key={execution.id}>
                      <Link
                        href={`/splits/${execution.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-ink-50"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink-950">
                            {formatDate(execution.createdAt)}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-600">
                            Requested {formatMinor(item!.requested)} · Allocated{' '}
                            {formatMinor(item!.allocated)}
                          </p>
                        </div>
                        <StatusBadge status={item!.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
              <CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden /> Before you activate
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-600">
              <li>• Missing or invalid values block activation.</li>
              <li>• KYC approval is enforced by the backend.</li>
              <li>• Drafts never initiate a financial transaction.</li>
              <li>• A rule can be edited or cancelled before activation.</li>
            </ul>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-semibold text-ink-950">One rule per destination</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              To allocate more than one amount to the same person or wallet, create another
              destination. The API rejects a second rule for the same destination.
            </p>
            <Link href="/rules/new" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">
              Create another rule
            </Link>
          </Card>

          {rule.status === 'active' ? (
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
                <p className="text-sm font-semibold text-ink-950">Active</p>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                This rule will be evaluated on the next split. Pausing it prevents future executions;
                history is not deleted.
              </p>
            </Card>
          ) : null}

          <Card className="p-5">
            <SectionHeading title="Why order matters" />
            <p className="mt-2 text-xs leading-relaxed text-ink-600">
              Rules run in ascending priority against the remaining salary. A rule that cannot be fully
              funded is skipped whole — never partially paid — and later rules still run.
            </p>
          </Card>
        </aside>
      </div>

      <Dialog
        open={activating}
        onClose={() => setActivating(false)}
        title="Review and activate"
        description="Confirm the complete configuration. Activation is explicit and audit-logged."
        footer={
          <>
            <Button variant="secondary" onClick={() => setActivating(false)} disabled={working}>
              Cancel
            </Button>
            <Button
              onClick={activate}
              loading={working}
              disabled={!kycApproved}
              icon={<Play className="h-4 w-4" aria-hidden />}
            >
              Activate rule
            </Button>
          </>
        }
      >
        {error ? <p className="mb-3 text-sm text-red-700" role="alert">{error}</p> : null}
        <dl className="rounded-xl bg-mist-50 p-4">
          <InfoRow label="Rule" value={rule.name} />
          <InfoRow label="Destination" value={rule.destinationName ?? 'Removed'} />
          <InfoRow label="Method" value={rule.method === 'fixed' ? 'Fixed amount' : 'Percentage'} />
          <InfoRow
            label="Value"
            value={rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value))}
          />
          <InfoRow label="Priority" value={String(rule.priority)} />
        </dl>
        {!kycApproved ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4" aria-hidden />
            KYC must be approved before activation.
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit rule"
        description="Edits apply to future executions. Past executions keep their original snapshot."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)} disabled={working}>
              Cancel
            </Button>
            <Button onClick={saveEdit} loading={working}>
              Save changes
            </Button>
          </>
        }
      >
        {error ? <p className="mb-3 text-sm text-red-700" role="alert">{error}</p> : null}
        <div className="space-y-4">
          <Field label="Rule name" htmlFor="edit-rule-name">
            <Input
              id="edit-rule-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
            />
          </Field>

          <MethodPicker value={method} onChange={setMethod} idPrefix="edit" />

          <Field label={method === 'fixed' ? 'Amount' : 'Percentage'} htmlFor="edit-rule-value">
            {method === 'fixed' ? (
              <MoneyInput id="edit-rule-value" value={value} onChange={setValue} />
            ) : (
              <div className="relative">
                <Input
                  id="edit-rule-value"
                  inputMode="decimal"
                  value={value}
                  onChange={(event) => setValue(event.target.value.replace(/[^\d.]/g, ''))}
                  className="pr-9"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-600">
                  %
                </span>
              </div>
            )}
          </Field>

          <Field label="Priority" htmlFor="edit-rule-priority">
            <Select
              id="edit-rule-priority"
              value={priority}
              onChange={(event) => setPriority(Number(event.target.value))}
            >
              {Array.from({ length: 10 }, (_, index) => index + 1).map((number) => (
                <option key={number} value={number}>
                  Priority {number}
                  {number === 1 ? ' (highest)' : number === 10 ? ' (lowest)' : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this rule?"
        description="Future splits will not use it. Historical executions, transactions and receipts stay available."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={working}>
              Keep rule
            </Button>
            <Button variant="danger" onClick={remove} loading={working}>
              Delete rule
            </Button>
          </>
        }
      >
        {error ? <p className="mb-3 text-sm text-red-700" role="alert">{error}</p> : null}
        <p className="text-sm text-ink-600">
          Deletion is soft: the rule is removed from future runs but its history is retained.
        </p>
      </Dialog>
    </div>
  );
}

export default function RuleDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-ink-600">
          Loading rule…
        </div>
      }
    >
      <RuleDetail />
    </Suspense>
  );
}
