'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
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
} from '@/components/ui';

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
  const [editOpen, setEditOpen] = useState(false);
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
    <div className="mx-auto max-w-4xl">
      <Link href="/rules" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Split rules
      </Link>
      <PageHeader
        eyebrow={`Priority ${rule.priority}`}
        title={rule.name}
        description={`${rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'} · ${rule.destinationName ?? 'Destination removed'}`}
        actions={
          <>
            {rule.status === 'active' ? (
              <Button variant="secondary" onClick={pause} loading={working} icon={<Pause className="h-4 w-4" />}>
                Pause rule
              </Button>
            ) : (
              <Button
                onClick={() => setActivating(true)}
                disabled={!kycApproved}
                icon={<Play className="h-4 w-4" />}
              >
                Review &amp; activate
              </Button>
            )}
            <Button variant="secondary" onClick={() => setEditOpen(true)} icon={<Pencil className="h-4 w-4" />}>
              Edit
            </Button>
          </>
        }
      />

      {error ? (
        <div className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </div>
      ) : null}

      {!kycApproved && rule.status !== 'active' ? (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-amber-700" />
            <div className="text-sm text-amber-950">
              <p className="font-semibold">Verification required to activate</p>
              <p className="mt-0.5">You can edit this draft, but the backend blocks activation until KYC is approved.</p>
            </div>
          </div>
          <ButtonLink href="/onboarding/kyc" size="sm" variant="secondary">
            Complete KYC
          </ButtonLink>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink-950 text-white">
                  <ListTree className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Rule configuration</p>
                  <p className="text-xs text-ink-600">A snapshot is taken each time this rule executes.</p>
                </div>
              </div>
              <StatusBadge status={rule.status} />
            </div>
            <dl className="mt-5">
              <InfoRow label="Destination" value={rule.destinationName ?? 'Removed'} />
              <InfoRow
                label="Destination type"
                value={<Badge tone="neutral">{rule.destinationType === 'wallet' ? 'Wallet' : 'Beneficiary'}</Badge>}
              />
              <InfoRow
                label="Category"
                value={rule.destinationCategory ? <span className="capitalize">{rule.destinationCategory}</span> : '—'}
              />
              <InfoRow label="Allocation method" value={rule.method === 'fixed' ? 'Fixed amount' : 'Percentage of original salary'} />
              <InfoRow
                label="Allocation value"
                value={rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value))}
              />
              <InfoRow label="Priority" value={`${rule.priority}${rule.priority === 1 ? ' (highest)' : ''}`} />
              <InfoRow label="Created" value={new Date(rule.createdAt).toLocaleDateString('en-GB')} />
              <InfoRow label="Last updated" value={new Date(rule.updatedAt).toLocaleDateString('en-GB')} />
            </dl>
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-ink-950/5 pt-5 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setDeleteOpen(true)} icon={<Trash2 className="h-4 w-4" />}>
                Delete rule
              </Button>
              {rule.status !== 'active' ? (
                <Button onClick={() => setActivating(true)} disabled={!kycApproved} icon={<Play className="h-4 w-4" />}>
                  Review &amp; activate
                </Button>
              ) : null}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading title="Execution history" description="Historical snapshots remain even if you edit or delete this rule." />
            {relatedExecutions.length === 0 ? (
              <p className="mt-4 rounded-xl bg-mist-50 p-4 text-sm text-ink-600">
                This rule has not run yet. It will be evaluated when a confirmed salary arrives.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {relatedExecutions.slice(0, 8).map(({ execution, item }) => (
                  <Link
                    key={execution.id}
                    href={`/splits/${execution.id}`}
                    className="flex items-center justify-between rounded-xl border border-ink-950/5 px-3.5 py-3 hover:bg-mist-50"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {new Date(execution.createdAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="text-xs text-ink-600">
                        Requested {formatMinor(item!.requested)} · Allocated {formatMinor(item!.allocated)}
                      </p>
                    </div>
                    <StatusBadge status={item!.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4 text-brand-600" /> Before you activate
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-600">
              <li>• Missing or invalid values block activation.</li>
              <li>• KYC approval is enforced by the backend.</li>
              <li>• Drafts never initiate a financial transaction.</li>
              <li>• A rule can be edited or cancelled before activation.</li>
            </ul>
          </Card>
          <Card className="p-5">
            <p className="text-sm font-semibold">One rule per destination</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              To allocate more than one amount to the same person or wallet, create another destination.
              The API rejects a second rule for the same destination.
            </p>
            <Link href="/rules/new" className="link mt-3 inline-block text-sm">
              Create another rule
            </Link>
          </Card>
          {rule.status === 'active' ? (
            <Card className="p-5">
              <p className="text-sm font-semibold text-ink-900">Active</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                This rule will be evaluated on the next split. Pausing it prevents future executions;
                history is not deleted.
              </p>
            </Card>
          ) : null}
        </div>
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
            <Button onClick={activate} loading={working} disabled={!kycApproved} icon={<Play className="h-4 w-4" />}>
              Activate rule
            </Button>
          </>
        }
      >
        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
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
            <AlertTriangle className="mt-0.5 h-4 w-4" />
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
        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
        <div className="space-y-4">
          <Field label="Rule name" htmlFor="edit-rule-name">
            <Input id="edit-rule-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} />
          </Field>
          <Field label="Method" htmlFor="edit-rule-method">
            <Select
              id="edit-rule-method"
              value={method}
              onChange={(event) => setMethod(event.target.value as 'fixed' | 'percentage')}
            >
              <option value="fixed">Fixed amount</option>
              <option value="percentage">Percentage</option>
            </Select>
          </Field>
          <Field label={method === 'fixed' ? 'Amount' : 'Percentage'} htmlFor="edit-rule-value">
            {method === 'fixed' ? (
              <MoneyInput id="edit-rule-value" value={value} onChange={setValue} />
            ) : (
              <Input
                id="edit-rule-value"
                inputMode="decimal"
                value={value}
                onChange={(event) => setValue(event.target.value.replace(/[^\d.]/g, ''))}
              />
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
        <p className="text-sm text-ink-600">Deletion is soft: the rule is removed from future runs but its history is retained.</p>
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
