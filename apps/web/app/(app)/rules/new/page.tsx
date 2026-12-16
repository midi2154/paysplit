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
  SectionHeading,
  Select,
  StatusBadge,
  cn,
} from '@/components/ui';

const destinationTypes = [
  {
    key: 'wallet',
    title: 'Move to Wallet',
    description: 'Internal budget or savings account',
    Icon: Wallet,
  },
  {
    key: 'beneficiary',
    title: 'Send to Beneficiary',
    description: 'External bank payout',
    Icon: Users,
  },
] as const;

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
    destinationType === 'wallet'
      ? (wallets.data ?? []).map((wallet) => ({
          id: wallet.id,
          name: wallet.name,
          disabled: Boolean(wallet.rule),
          rule: wallet.rule,
          balance: wallet.balance as string | null,
        }))
      : (beneficiaries.data ?? []).map((beneficiary) => ({
          id: beneficiary.id,
          name: beneficiary.name,
          disabled: Boolean(beneficiary.rule),
          rule: beneficiary.rule,
          balance: null as string | null,
        }));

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
    <div className="mx-auto max-w-[1120px]">
      <Link
        href="/rules"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 transition hover:text-ink-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Split Rules
      </Link>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,760px)_minmax(280px,1fr)] lg:items-start">
        <section
          aria-labelledby="builder-title"
          className="overflow-hidden rounded-[28px] border border-line bg-white"
        >
          <header className="relative overflow-hidden border-b border-line bg-gradient-to-b from-[#f5f5f5] to-white px-5 py-7 text-center sm:px-7">
            <div
              className="pointer-events-none absolute -left-12 -top-24 h-48 w-80 rounded-full bg-white/90 blur-2xl"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute -bottom-24 -right-12 h-48 w-80 rounded-full bg-brand-100/70 blur-2xl"
              aria-hidden
            />
            <p className="relative text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">
              Rule builder
            </p>
            <h1
              id="builder-title"
              className="relative mt-1 font-display text-2xl font-semibold text-ink-950 sm:text-[28px]"
            >
              Create a split rule
            </h1>
            <p className="relative mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-ink-600">
              Configure an automatic allocation of each confirmed salary. Save it as a draft, review it,
              then activate.
            </p>
          </header>

          <form
            className="p-5 sm:p-7"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            {error ? (
              <div
                className="mb-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Rule name *"
                  htmlFor="rule-name"
                  hint="Shown in split breakdowns, e.g. “Mother” or “Rent 10%”."
                >
                  <Input
                    id="rule-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    autoComplete="off"
                    placeholder="e.g. Mother’s monthly allowance"
                    aria-describedby="rule-name-hint"
                    aria-required="true"
                  />
                </Field>

                <Field
                  label="Priority"
                  htmlFor="rule-priority"
                  hint="1 is highest; rules run in ascending order."
                >
                  <Select
                    id="rule-priority"
                    value={priority}
                    onChange={(event) => setPriority(Number(event.target.value))}
                    aria-describedby="rule-priority-hint"
                  >
                    {Array.from({ length: 10 }, (_, index) => index + 1).map((number) => (
                      <option key={number} value={number}>
                        {number}
                        {number === 1 ? ' (highest)' : number === 10 ? ' (lowest)' : ''}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <fieldset aria-describedby="destination-type-hint">
                <legend className="field-label">
                  Destination type <span className="text-danger" aria-hidden>*</span>
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {destinationTypes.map(({ key, title, description, Icon }) => {
                    const selected = destinationType === key;
                    return (
                      <label
                        key={key}
                        className={cn(
                          'relative flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 transition focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2',
                          selected
                            ? 'border-ink-950 shadow-[0_0_0_1px_#171918]'
                            : 'border-line hover:border-ink-300',
                        )}
                      >
                        <input
                          type="radio"
                          name="destination-type"
                          value={key}
                          checked={selected}
                          onChange={() => {
                            setDestinationType(key);
                            setDestinationId('');
                          }}
                          className="sr-only"
                        />
                        <span
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist-100 text-ink-950"
                          aria-hidden
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink-950">{title}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">
                            {description}
                          </span>
                        </span>
                        <span
                          className={cn(
                            'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition',
                            selected ? 'border-ink-950' : 'border-ink-300',
                          )}
                          aria-hidden
                        >
                          {selected ? <span className="h-2.5 w-2.5 rounded-full bg-ink-950" /> : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p id="destination-type-hint" className="mt-1.5 text-xs leading-relaxed text-ink-600">
                  Wallets are internal savings; beneficiaries receive an external bank transfer.
                </p>
              </fieldset>

              <Field
                label={`Select ${destinationType === 'wallet' ? 'wallet' : 'beneficiary'} *`}
                htmlFor="rule-destination"
                hint={
                  destinationType === 'wallet'
                    ? 'Choose the wallet that should receive this allocation.'
                    : 'Choose the beneficiary account that should receive this transfer.'
                }
              >
                <Select
                  id="rule-destination"
                  value={destinationId}
                  onChange={(event) => setDestinationId(event.target.value)}
                  aria-describedby="rule-destination-hint"
                  aria-required="true"
                >
                  <option value="">Choose a destination</option>
                  {destinations.map((destination) => (
                    <option
                      key={destination.id}
                      value={destination.id}
                      disabled={Boolean(destination.rule)}
                    >
                      {destination.name}
                      {destination.rule ? ' — already has a rule' : ''}
                    </option>
                  ))}
                </Select>
                {destinations.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-600">
                    No {destinationType === 'wallet' ? 'wallets' : 'beneficiaries'} yet.{' '}
                    <Link
                      href={destinationType === 'wallet' ? '/wallets/new' : '/beneficiaries/new'}
                      className="font-medium text-brand-700 underline-offset-4 hover:underline"
                    >
                      Create one first
                    </Link>
                    .
                  </p>
                ) : null}
              </Field>

              <fieldset>
                <legend className="field-label">
                  Allocation method &amp; value <span className="text-danger" aria-hidden>*</span>
                </legend>
                <div
                  role="group"
                  aria-label="Allocation method"
                  className="inline-flex rounded-xl border border-line bg-mist-100 p-1"
                >
                  {(
                    [
                      ['fixed', 'Fixed amount (₦)'],
                      ['percentage', 'Percentage (%)'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={method === key}
                      onClick={() => setMethod(key)}
                      className={cn(
                        'rounded-lg px-3 py-2 text-sm transition',
                        method === key
                          ? 'bg-white font-medium text-ink-950 shadow-sm'
                          : 'text-ink-600 hover:text-ink-950',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mt-4">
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
                          aria-describedby="rule-value-hint"
                          aria-required="true"
                        />
                        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-600">
                          %
                        </span>
                      </div>
                    )}
                  </Field>
                </div>
              </fieldset>

              <div className="rounded-[20px] border border-brand-100 bg-[#f5fbff] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink-950">Live allocation preview</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-600">
                      Uses the same allocation engine as the API. This is a simulation, not money
                      movement.
                    </p>
                  </div>
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand-600"
                    aria-hidden
                  >
                    <Calculator className="h-4 w-4" />
                  </span>
                </div>

                <div className="mt-4 max-w-[240px]">
                  <Field
                    label="Sample salary"
                    htmlFor="sample-salary"
                    hint="Used only for this simulation."
                  >
                    <MoneyInput id="sample-salary" value={sampleSalary} onChange={setSampleSalary} />
                  </Field>
                </div>

                {preview ? (
                  <div className="mt-4 overflow-hidden rounded-xl border border-line bg-white">
                    <ul className="divide-y divide-line">
                      {preview.allocations.map((allocation) => (
                        <li
                          key={allocation.ruleId}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                        >
                          <span
                            className={cn(
                              'min-w-0 truncate',
                              allocation.ruleId === 'draft'
                                ? 'font-semibold text-brand-800'
                                : 'text-ink-700',
                            )}
                          >
                            {allocation.ruleName}
                            {allocation.ruleId === 'draft' ? ' (draft)' : ''}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums text-ink-700">
                              {formatMinor(allocation.allocated)}
                            </span>
                            <StatusBadge status={allocation.status} />
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between border-t border-line bg-[#fbfdff] px-3.5 py-2.5 text-xs font-semibold">
                      <span>Remainder</span>
                      <span className="tabular-nums">{formatMinor(preview.remainderMinor)}</span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-ink-600">Enter a value to see the preview.</p>
                )}
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                <ButtonLink href="/rules" variant="secondary" className="sm:w-auto">
                  Cancel
                </ButtonLink>
                <Button
                  type="submit"
                  loading={saving}
                  icon={<Save className="h-4 w-4" aria-hidden />}
                  className="flex-1"
                >
                  Save draft and review
                </Button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-600">
                Drafts never execute. Activation requires approved KYC and is audit-logged.
              </p>
            </div>
          </form>
        </section>

        <aside className="space-y-4">
          <Card className="p-5">
            <SectionHeading title="What happens next" description="Drafts never move money." />
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-ink-600">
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
              <div className="flex items-center gap-2 text-sm font-semibold text-ink-950">
                <Calculator className="h-4 w-4 text-brand-600" aria-hidden /> Simulated outcome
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

          <Card className="p-5">
            <p className="text-sm font-semibold text-ink-950">One rule per destination</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              To allocate more than one amount to the same person or wallet, create another
              destination. The API rejects a second rule for the same destination.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function NewRulePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-ink-600">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading builder…
        </div>
      }
    >
      <RuleBuilder />
    </Suspense>
  );
}
