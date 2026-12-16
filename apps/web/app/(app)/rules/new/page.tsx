'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calculator,
  Loader2,
  Save,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatBps,
  formatMinor,
  parseAmountToMinor,
  percentToBps,
  runAllocation,
  type EngineRule,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useBeneficiaries, useRules, useWallets } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  ButtonLink,
  Card,
  Field,
  Input,
  MoneyInput,
  PageHeader,
  SectionHeading,
  Select,
  StatusBadge,
  cn,
} from '@/components/ui';

function RuleBuilder() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const wallets = useWallets();
  const beneficiaries = useBeneficiaries();
  const activeRules = useRules('active');

  const initialType = params.get('destinationType') === 'beneficiary' ? 'beneficiary' : 'wallet';
  const initialDestination = params.get('destinationId') ?? '';
  const [name, setName] = useState('');
  const [destinationType, setDestinationType] = useState<'wallet' | 'beneficiary'>(initialType);
  const [destinationId, setDestinationId] = useState(initialDestination);
  const [method, setMethod] = useState<'fixed' | 'percentage'>('fixed');
  const [value, setValue] = useState('');
  const [priority, setPriority] = useState(1);
  const [sampleSalary, setSampleSalary] = useState('600,000');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const destinations =
    destinationType === 'wallet' ? wallets.data ?? [] : beneficiaries.data ?? [];

  const preview = useMemo(() => {
    if (!value.trim()) return null;
    let salary = 0n;
    try {
      salary = parseAmountToMinor(sampleSalary || '0');
    } catch {
      return null;
    }
    if (salary <= 0n) return null;
    let engineValue: bigint;
    try {
      engineValue = method === 'fixed' ? parseAmountToMinor(value) : BigInt(percentToBps(value));
    } catch {
      return null;
    }
    const existing: EngineRule[] = (activeRules.data ?? [])
      .filter((rule) => rule.destinationId !== destinationId)
      .map((rule) => ({
        id: rule.id,
        name: rule.name,
        method: rule.method,
        value: BigInt(rule.value),
        priority: rule.priority,
        createdAt: rule.createdAt,
      }));
    const draft: EngineRule = {
      id: 'draft',
      name: name || 'This rule',
      method,
      value: engineValue,
      priority,
      createdAt: new Date(Date.now() + 60_000).toISOString(),
    };
    return runAllocation({ salaryMinor: salary, rules: [...existing, draft] });
  }, [value, sampleSalary, method, activeRules.data, priority, name, destinationId]);

  const submit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Give the rule a name.');
      return;
    }
    if (!destinationId) {
      setError('Choose a destination.');
      return;
    }
    let wireValue: string;
    try {
      wireValue = method === 'fixed' ? parseAmountToMinor(value).toString() : String(percentToBps(value));
    } catch {
      setError(method === 'fixed' ? 'Enter a valid fixed amount.' : 'Enter a percentage between 0 and 100.');
      return;
    }
    setSaving(true);
    try {
      const rule = await api.rules.create({
        name: name.trim(),
        destinationType,
        destinationId,
        method,
        value: wireValue,
        priority,
        activate: false,
      });
      await queryClient.invalidateQueries();
      toast({ kind: 'info', title: 'Draft saved', description: 'Review the rule, then activate it.' });
      router.push(`/rules/${rule.id}?review=1`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/rules" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Split rules
      </Link>
      <PageHeader
        eyebrow="Rule builder"
        title="Create a split rule"
        description="Save as a draft, review it, then activate. Activation requires approved KYC; drafts never execute."
      />
      {error ? (
        <div className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-6">
          <div className="space-y-5">
            <Field label="Rule name" htmlFor="rule-name" hint="Shown in split breakdowns, e.g. “Mother” or “Rent 10%”.">
              <Input id="rule-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} />
            </Field>

            <fieldset>
              <legend className="field-label">Destination type</legend>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['wallet', 'Wallet', Wallet],
                    ['beneficiary', 'Beneficiary', Users],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={destinationType === key}
                    onClick={() => {
                      setDestinationType(key);
                      setDestinationId('');
                    }}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold transition',
                      destinationType === key
                        ? 'border-brand-500 bg-brand-50'
                        : 'border-ink-950/10 bg-white hover:border-ink-950/20',
                    )}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <Field label="Destination" htmlFor="rule-destination">
              <Select
                id="rule-destination"
                value={destinationId}
                onChange={(event) => setDestinationId(event.target.value)}
              >
                <option value="">Choose a destination</option>
                {destinations.map((destination: any) => (
                  <option key={destination.id} value={destination.id} disabled={Boolean(destination.rule)}>
                    {destination.name}
                    {destination.rule ? ' — already has a rule' : ''}
                  </option>
                ))}
              </Select>
              {destinations.length === 0 ? (
                <p className="mt-2 text-xs text-ink-600">
                  No {destinationType === 'wallet' ? 'wallets' : 'beneficiaries'} yet.{' '}
                  <Link href={destinationType === 'wallet' ? '/wallets/new' : '/beneficiaries/new'} className="link">
                    Create one first
                  </Link>
                  .
                </p>
              ) : null}
            </Field>

            <fieldset>
              <legend className="field-label">Allocation method</legend>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['fixed', 'Fixed amount'],
                    ['percentage', 'Percentage'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={method === key}
                    onClick={() => setMethod(key)}
                    className={cn(
                      'rounded-xl border p-3 text-left transition',
                      method === key ? 'border-brand-500 bg-brand-50' : 'border-ink-950/10 bg-white hover:border-ink-950/20',
                    )}
                  >
                    <span className="text-sm font-semibold">{label}</span>
                    <span className="mt-0.5 block text-xs text-ink-600">
                      {key === 'fixed' ? 'A whole amount each payday' : 'Of the original salary'}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={method === 'fixed' ? 'Amount' : 'Percentage'}
                htmlFor="rule-value"
                hint={
                  method === 'percentage'
                    ? 'Percentages use the original confirmed salary as the base, floored to the kobo.'
                    : 'Must be fully fundable from the remaining salary, or the rule is skipped whole.'
                }
              >
                {method === 'fixed' ? (
                  <MoneyInput id="rule-value" value={value} onChange={setValue} />
                ) : (
                  <div className="relative">
                    <Input
                      id="rule-value"
                      inputMode="decimal"
                      value={value}
                      onChange={(event) => setValue(event.target.value.replace(/[^\d.]/g, ''))}
                      placeholder="10"
                      className="pr-9"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-600">
                      %
                    </span>
                  </div>
                )}
              </Field>
              <Field label="Priority" htmlFor="rule-priority" hint="1 is highest; rules run in ascending order.">
                <Select
                  id="rule-priority"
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

            <div className="rounded-xl border border-ink-950/10 bg-mist-50 p-4">
              <p className="text-sm font-semibold">Live allocation preview</p>
              <p className="mt-0.5 text-xs text-ink-600">
                Uses the same allocation engine as the API. This is a simulation, not money movement.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs font-medium text-ink-600">Sample salary</span>
                <input
                  aria-label="Sample salary"
                  inputMode="decimal"
                  value={sampleSalary}
                  onChange={(event) => setSampleSalary(event.target.value.replace(/[^\d.,]/g, ''))}
                  className="w-36 rounded-lg border border-ink-950/10 bg-white px-2.5 py-1.5 text-sm font-semibold tabular-nums"
                />
              </div>
              {preview ? (
                <div className="mt-3 space-y-1.5">
                  {preview.allocations.map((allocation) => (
                    <div key={allocation.ruleId} className="flex items-center justify-between text-xs">
                      <span className={allocation.ruleId === 'draft' ? 'font-semibold text-brand-800' : 'text-ink-700'}>
                        {allocation.ruleName}
                        {allocation.ruleId === 'draft' ? ' (draft)' : ''}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="tabular-nums text-ink-700">{formatMinor(allocation.allocated)}</span>
                        <StatusBadge status={allocation.status} />
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-ink-950/10 pt-1.5 text-xs font-semibold">
                    <span>Remainder</span>
                    <span className="tabular-nums">{formatMinor(preview.remainderMinor)}</span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-ink-600">Enter a value to see the preview.</p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <ButtonLink href="/rules" variant="ghost">
              Cancel
            </ButtonLink>
            <Button onClick={submit} loading={saving} icon={<Save className="h-4 w-4" />}>
              Save draft and review
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeading title="What happens next" />
            <ol className="mt-3 space-y-3 text-xs leading-relaxed text-ink-600">
              {[
                'Your rule is saved as a draft. Drafts never execute.',
                'You review the full configuration on the next screen.',
                'Activation requires approved KYC. The backend blocks it otherwise.',
                'On the next confirmed salary, active rules run in priority order.',
                'Every execution snapshots the rule, so editing later never rewrites history.',
              ].map((item, index) => (
                <li key={item} className="flex gap-2.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700">
                    {index + 1}
                  </span>
                  {item}
                </li>
              ))}
            </ol>
          </Card>
          {preview ? (
            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Calculator className="h-4 w-4 text-brand-600" /> Simulated outcome
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-600">
                Allocated {formatMinor(preview.totalAllocated)}; remainder{' '}
                {formatMinor(preview.remainderMinor)}. The draft requests{' '}
                {method === 'fixed'
                  ? formatMinor(value ? parseAmountToMinor(value).toString() : 0n)
                  : formatBps(Number(value || 0) * 100)}{' '}
                of the sample salary.
              </p>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function NewRulePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-ink-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading builder…
        </div>
      }
    >
      <RuleBuilder />
    </Suspense>
  );
}
