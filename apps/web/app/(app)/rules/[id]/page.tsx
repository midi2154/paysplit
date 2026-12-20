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
  MoreVertical,
  Pause,
  Pencil,
  Play,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  formatMinor,
  parseAmountToMinor,
  percentToBps,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe, useRule, useSplits } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { MobileBackHeader } from '@/components/mobile';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Dialog,
  ErrorState,
  InfoRow,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  StatusBadge,
  cn,
} from '@/components/ui';
import { RuleActionSheet, type SheetAction } from '@/components/rules/action-sheet';
import {
  BuilderSubmitButton,
  RuleFields,
  RuleFormOverlay,
  type RuleFormErrors,
  type RuleFormValues,
} from '@/components/rules/rule-form';
import {
  formatDate,
  ruleAmountLabel,
  ruleCategoryLabel,
  ruleMethodLongLabel,
  ruleMethodShortLabel,
} from '@/components/rules/shared';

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
  const [sheetOpen, setSheetOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editErrors, setEditErrors] = useState<RuleFormErrors>({});
  const [editValues, setEditValues] = useState<RuleFormValues>({
    name: '',
    priority: 1,
    destinationType: 'wallet',
    destinationId: '',
    method: 'fixed',
    value: '',
  });

  const rule = ruleQuery.data;
  useEffect(() => {
    if (!rule) return;
    setEditValues({
      name: rule.name,
      priority: rule.priority,
      destinationType: rule.destinationType,
      destinationId: rule.destinationId,
      method: rule.method,
      value:
        rule.method === 'fixed'
          ? formatMinor(rule.value, { symbol: false, grouping: false })
          : ruleAmountLabel(rule).replace('%', ''),
    });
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
  if (ruleQuery.isError || !rule || !me.data)
    return <ErrorState onRetry={() => ruleQuery.refetch()} />;

  const kycApproved = me.data.kyc.status === 'approved';
  const destinationTypeLabel = rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary';
  const categoryLabel = rule.destinationCategory ? ruleCategoryLabel(rule) : null;

  const activate = async () => {
    setError(null);
    setWorking(true);
    try {
      await api.rules.activate(rule.id);
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Rule activated',
        description: 'It will run on the next confirmed salary split.',
      });
      setActivating(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const pause = async () => {
    setError(null);
    setWorking(true);
    try {
      await api.rules.pause(rule.id);
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Rule paused',
        description: 'Future executions will skip this rule.',
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const saveEdit = async () => {
    setEditError(null);
    const nextErrors: RuleFormErrors = {};
    if (!editValues.name.trim()) nextErrors.name = 'Give the rule a name.';
    let wireValue = '';
    if (!editValues.value.trim()) {
      nextErrors.value =
        editValues.method === 'fixed' ? 'Enter a fixed amount.' : 'Enter a percentage.';
    } else {
      try {
        wireValue =
          editValues.method === 'fixed'
            ? parseAmountToMinor(editValues.value).toString()
            : String(percentToBps(editValues.value));
      } catch {
        nextErrors.value =
          editValues.method === 'fixed'
            ? 'Enter a valid fixed amount.'
            : 'Enter a percentage between 0 and 100.';
      }
    }
    setEditErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setWorking(true);
    try {
      await api.rules.update(rule.id, {
        name: editValues.name.trim(),
        method: editValues.method,
        value: wireValue,
        priority: editValues.priority,
      });
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Rule updated',
        description: 'Changes apply to future executions only.',
      });
      setEditOpen(false);
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const remove = async () => {
    setWorking(true);
    setError(null);
    try {
      await api.rules.remove(rule.id);
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Rule deleted',
        description: 'Historical executions remain available.',
      });
      router.push('/rules');
    } catch (err) {
      setError(errorMessage(err));
      setWorking(false);
    }
  };

  const kycBanner =
    !kycApproved && rule.status !== 'active' ? (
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
    ) : null;

  const errorBanner = error ? (
    <div
      className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {error}
    </div>
  ) : null;

  const mobileRows: Array<{ label: string; value: ReactNode }> = [
    { label: 'Rule Name', value: rule.name },
    { label: 'Destination', value: rule.destinationName ?? 'Removed' },
    { label: 'Destination Type', value: destinationTypeLabel },
    { label: 'Priority', value: `P${rule.priority}` },
    { label: 'Method', value: ruleMethodLongLabel(rule) },
    ...(categoryLabel ? [{ label: 'Category', value: categoryLabel }] : []),
    { label: 'Status', value: <StatusBadge status={rule.status} /> },
    { label: 'Created', value: formatDate(rule.createdAt) },
    {
      label: 'Allocated this month',
      value: rule.lastExecution ? formatMinor(rule.lastExecution.allocated) : '—',
    },
    {
      label: 'Last execution',
      value: rule.lastExecution ? formatDate(rule.lastExecution.executedAt) : 'Not run yet',
    },
  ];

  const sheetActions: SheetAction[] = [
    {
      label: 'Edit',
      onSelect: () => {
        setEditError(null);
        setEditErrors({});
        setEditOpen(true);
      },
    },
    rule.status === 'active'
      ? {
          label: 'Pause',
          onSelect: () => {
            void pause();
          },
          disabled: working,
        }
      : {
          label: rule.status === 'draft' ? 'Review & activate' : 'Resume',
          onSelect: () => setActivating(true),
          disabled: !kycApproved || working,
        },
    {
      label: 'Delete',
      tone: 'danger',
      onSelect: () => {
        setError(null);
        setDeleteOpen(true);
      },
    },
  ];

  return (
    <div className="-mx-4 bg-mobile-canvas px-4 pb-10 lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-0">
      <MobileBackHeader
        title="Details"
        backHref="/rules"
        right={
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Rule actions"
            aria-haspopup="dialog"
            className="grid h-10 w-10 place-items-center rounded-full text-ink-950 transition hover:bg-ink-100 focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <MoreVertical className="h-5 w-5" aria-hidden />
          </button>
        }
      />

      {/* ---------------------------- Mobile (App Design 6501:16077) ---------------------------- */}
      <div className="lg:hidden">
        {errorBanner}
        {kycBanner}

        <div className="rounded-[10px] bg-white p-2.5">
          <div className="flex flex-col gap-2.5">
            <span className="inline-flex w-fit items-center rounded-lg border border-line bg-[#F9F9F9] px-3 py-1.5 text-xs text-ink-950">
              {ruleMethodShortLabel(rule)}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="font-display text-[28px] font-semibold leading-none tabular-nums text-ink-950">
                {ruleAmountLabel(rule)}
              </p>
              {rule.lastExecution ? (
                <span className="rounded-md bg-[#EEF5F0] px-2 py-1 text-xs font-medium text-[#589E67]">
                  Allocated this month
                </span>
              ) : (
                <span
                  className={cn(
                    'rounded-md px-2 py-1 text-xs font-medium capitalize',
                    rule.status === 'active'
                      ? 'bg-[#EEF5F0] text-[#589E67]'
                      : 'bg-ink-100 text-ink-700',
                  )}
                >
                  {rule.status}
                </span>
              )}
            </div>
          </div>

          <div className="my-3 border-t border-[#F0F0F0]" />

          <dl className="space-y-3 text-xs">
            {mobileRows.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-ink-500">{row.label}</dt>
                <dd className="min-w-0 text-right font-medium text-ink-950">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* ---------------------------- Desktop (Web App design) ---------------------------- */}
      <div className="hidden lg:block">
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
                <Button
                  variant="secondary"
                  onClick={pause}
                  loading={working}
                  icon={<Pause className="h-4 w-4" aria-hidden />}
                >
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
                onClick={() => {
                  setEditError(null);
                  setEditErrors({});
                  setEditOpen(true);
                }}
                icon={<Pencil className="h-4 w-4" aria-hidden />}
              >
                Edit
              </Button>
            </>
          }
        />

        {errorBanner}
        {kycBanner}

        <section className="mb-5 rounded-[24px] border border-line bg-[#f9f9f9] p-2">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2">
              <span
                className="grid h-8 w-8 place-items-center rounded-lg bg-white text-brand-600"
                aria-hidden
              >
                <ListTree className="h-4 w-4" />
              </span>
              <h2 className="text-lg text-ink-950">Rule overview</h2>
            </div>
            <StatusBadge status={rule.status} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricTile
              label="Allocation"
              value={ruleAmountLabel(rule)}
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
                  <span
                    className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"
                    aria-hidden
                  >
                    <ListTree className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink-950">Rule configuration</p>
                    <p className="text-xs text-ink-600">
                      A snapshot is taken each time this rule executes.
                    </p>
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
                <InfoRow label="Allocation method" value={ruleMethodLongLabel(rule)} />
                <InfoRow label="Allocation value" value={ruleAmountLabel(rule)} />
                <InfoRow
                  label="Priority"
                  value={`${rule.priority}${rule.priority === 1 ? ' (highest)' : ''}`}
                />
                <InfoRow label="Created" value={formatDate(rule.createdAt)} />
                <InfoRow label="Last updated" value={formatDate(rule.updatedAt)} />
              </dl>

              <div className="mt-5 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setError(null);
                    setDeleteOpen(true);
                  }}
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
                      It will be evaluated when a confirmed salary arrives. Historical snapshots
                      remain even if you edit or delete this rule.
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
              <Link
                href="/rules/new"
                className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline"
              >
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
                  This rule will be evaluated on the next split. Pausing it prevents future
                  executions; history is not deleted.
                </p>
              </Card>
            ) : null}

            <Card className="p-5">
              <SectionHeading title="Why order matters" />
              <p className="mt-2 text-xs leading-relaxed text-ink-600">
                Rules run in ascending priority against the remaining salary. A rule that cannot be
                fully funded is skipped whole — never partially paid — and later rules still run.
              </p>
            </Card>
          </aside>
        </div>
      </div>

      <RuleActionSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={`Actions for ${rule.name}`}
        actions={sheetActions}
      />

      <Dialog
        open={activating}
        onClose={() => setActivating(false)}
        title="Review and activate"
        description="Confirm the complete configuration. Activation is explicit and audit-logged."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setActivating(false)}
              disabled={working}
            >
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
        {error ? (
          <p className="mb-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        <dl className="rounded-xl bg-mist-50 p-4">
          <InfoRow label="Rule" value={rule.name} />
          <InfoRow label="Destination" value={rule.destinationName ?? 'Removed'} />
          <InfoRow label="Method" value={rule.method === 'fixed' ? 'Fixed amount' : 'Percentage'} />
          <InfoRow label="Value" value={ruleAmountLabel(rule)} />
          <InfoRow label="Priority" value={String(rule.priority)} />
        </dl>
        {!kycApproved ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4" aria-hidden />
            KYC must be approved before activation.
          </div>
        ) : null}
      </Dialog>

      <RuleFormOverlay
        open={editOpen}
        onClose={() => {
          if (!working) setEditOpen(false);
        }}
        title="Edit Split Rule"
        subtitle="Changes apply to future executions. Past executions keep their original snapshot."
        closeLabel="Close edit form"
        footer={
          <BuilderSubmitButton saving={working} form="edit-rule-form">
            {working ? 'Saving…' : 'Save changes'}
          </BuilderSubmitButton>
        }
      >
        <form
          id="edit-rule-form"
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void saveEdit();
          }}
        >
          {editError ? (
            <div
              className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              {editError}
            </div>
          ) : null}
          <RuleFields
            idPrefix="edit-rule"
            values={editValues}
            onChange={(patch) => setEditValues((current) => ({ ...current, ...patch }))}
            errors={editErrors}
            lockedDestination={{
              name: rule.destinationName ?? 'Destination removed',
              type: rule.destinationType,
            }}
            disabled={working}
          />
        </form>
      </RuleFormOverlay>

      <Dialog
        open={deleteOpen}
        onClose={() => {
          if (!working) setDeleteOpen(false);
        }}
        title="Delete this rule?"
        description="Future splits will not use it. Historical executions, transactions and receipts stay available."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteOpen(false)}
              disabled={working}
            >
              Keep rule
            </Button>
            <Button variant="danger" onClick={remove} loading={working}>
              Delete rule
            </Button>
          </>
        }
      >
        {error ? (
          <p className="mb-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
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
