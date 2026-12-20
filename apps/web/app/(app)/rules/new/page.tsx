'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import {
  formatMinor,
  parseAmountToMinor,
  percentToBps,
  runAllocation,
  type EngineRule,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useBeneficiaries, useRules, useWallets } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { MoneyInput, StatusBadge, cn } from '@/components/ui';
import {
  BuilderSubmitButton,
  RuleFields,
  RuleFormPanel,
  type RuleFormErrors,
  type RuleFormValues,
} from '@/components/rules/rule-form';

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

  const [values, setValues] = useState<RuleFormValues>({
    name: '',
    priority: 1,
    destinationType: initialType,
    destinationId: initialDestination,
    method: 'fixed',
    value: '',
  });
  const [errors, setErrors] = useState<RuleFormErrors>({});
  const [sampleSalary, setSampleSalary] = useState('600,000');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patch = (next: Partial<RuleFormValues>) => {
    setValues((current) => ({ ...current, ...next }));
  };

  const preview = useMemo(() => {
    if (!values.value.trim()) return null;
    let salary = 0n;
    try {
      salary = parseAmountToMinor(sampleSalary || '0');
    } catch {
      return null;
    }
    if (salary <= 0n) return null;
    let engineValue: bigint;
    try {
      engineValue =
        values.method === 'fixed'
          ? parseAmountToMinor(values.value)
          : BigInt(percentToBps(values.value));
    } catch {
      return null;
    }
    const existing: EngineRule[] = (activeRules.data ?? [])
      .filter((rule) => rule.destinationId !== values.destinationId)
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
      name: values.name || 'This rule',
      method: values.method,
      value: engineValue,
      priority: values.priority,
      createdAt: new Date(Date.now() + 60_000).toISOString(),
    };
    try {
      return runAllocation({ salaryMinor: salary, rules: [...existing, draft] });
    } catch {
      return null;
    }
  }, [values, sampleSalary, activeRules.data]);

  const submit = async () => {
    setError(null);
    const nextErrors: RuleFormErrors = {};
    if (!values.name.trim()) nextErrors.name = 'Give the rule a name.';
    if (!values.destinationId) {
      nextErrors.destination = `Choose a ${
        values.destinationType === 'wallet' ? 'wallet' : 'beneficiary'
      }.`;
    }
    let wireValue = '';
    if (!values.value.trim()) {
      nextErrors.value = values.method === 'fixed' ? 'Enter a fixed amount.' : 'Enter a percentage.';
    } else {
      try {
        wireValue =
          values.method === 'fixed'
            ? parseAmountToMinor(values.value).toString()
            : String(percentToBps(values.value));
      } catch {
        nextErrors.value =
          values.method === 'fixed'
            ? 'Enter a valid fixed amount.'
            : 'Enter a percentage between 0 and 100.';
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const rule = await api.rules.create({
        name: values.name.trim(),
        destinationType: values.destinationType,
        destinationId: values.destinationId,
        method: values.method,
        value: wireValue,
        priority: values.priority,
        activate: false,
      });
      await queryClient.invalidateQueries();
      toast({
        kind: 'info',
        title: 'Draft saved',
        description: 'Review the rule, then activate it.',
      });
      router.push(`/rules/${rule.id}?review=1`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="-mx-4 -mt-6 min-h-screen bg-mobile-canvas pb-10 lg:mx-0 lg:mt-0 lg:min-h-0 lg:bg-transparent lg:pb-0">
      <div className="mx-auto w-full max-w-[678px] px-3 pt-4 lg:px-0 lg:pt-6">
        <RuleFormPanel
          title="Create Split Rule"
          subtitle="Configure automatic distribution of incoming funds according to your rules."
          onClose={() => router.push('/rules')}
          closeLabel="Close and return to Split Rules"
          footer={
            <BuilderSubmitButton saving={saving} form="create-rule-form">
              {saving ? 'Saving…' : 'Save & Review Rule'}
            </BuilderSubmitButton>
          }
        >
          <form
            id="create-rule-form"
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            {error ? (
              <div
                className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            <RuleFields
              idPrefix="create-rule"
              values={values}
              onChange={patch}
              errors={errors}
              wallets={wallets.data}
              beneficiaries={beneficiaries.data}
              destinationsLoading={wallets.isLoading || beneficiaries.isLoading}
              disabled={saving}
            />

            <div className="rounded-xl border border-brand-100 bg-[#F5FBFF] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-ink-950">Live allocation preview</p>
                <span className="text-xs text-ink-600">Simulation only</span>
              </div>
              <div className="mt-3 max-w-[220px]">
                <label
                  htmlFor="sample-salary"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Sample salary
                </label>
                <MoneyInput id="sample-salary" value={sampleSalary} onChange={setSampleSalary} />
              </div>
              {preview ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-line bg-white">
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
                  <div className="flex items-center justify-between border-t border-line bg-[#FBFDFF] px-3.5 py-2.5 text-xs font-semibold">
                    <span>Remainder</span>
                    <span className="tabular-nums">{formatMinor(preview.remainderMinor)}</span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-ink-600">
                  Enter an amount to see how this rule would run.
                </p>
              )}
            </div>

            <p className="text-xs leading-relaxed text-ink-600">
              Drafts never execute. You will review the full rule and activate it on the next step;
              activation requires approved KYC and is audit-logged.
            </p>
          </form>
        </RuleFormPanel>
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
