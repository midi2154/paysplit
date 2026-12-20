'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { BENEFICIARY_CATEGORIES, CATEGORY_LABELS } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useBanks } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { Button, Field, Input, Select } from '@/components/ui';
import { DestinationFormShell } from '@/components/destinations/form-shell';

export default function NewBeneficiaryPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const banks = useBanks();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('family');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [narration, setNarration] = useState('');
  const [resolved, setResolved] = useState<{ accountName: string; bankName: string | null } | null>(
    null,
  );
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState<'save' | 'rule' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const bank = banks.data?.find((item) => item.code === bankCode);

  const lookup = async () => {
    setError(null);
    setResolved(null);
    if (!bankCode) {
      setError('Choose a bank first.');
      return;
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      setError('Enter a 10-digit account number.');
      return;
    }
    setLookingUp(true);
    try {
      const result = await api.beneficiaries.lookup({ bankCode, accountNumber });
      setResolved({ accountName: result.accountName, bankName: result.bankName });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLookingUp(false);
    }
  };

  const submit = async (next: 'save' | 'rule') => {
    setError(null);
    if (!name.trim()) {
      setError('Give the beneficiary a name.');
      return;
    }
    if (!bank) {
      setError('Choose a bank.');
      return;
    }
    if (!resolved) {
      setError('Verify the account name before saving.');
      return;
    }
    setSaving(next);
    try {
      const beneficiary = await api.beneficiaries.create({
        name: name.trim(),
        category,
        bankCode,
        bankName: resolved.bankName ?? bank.name,
        accountNumber,
        accountName: resolved.accountName,
        narration: narration.trim() || undefined,
      });
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Beneficiary saved',
        description: `${beneficiary.name} can now be a split destination.`,
      });
      if (next === 'rule') {
        router.push(`/rules/new?destinationType=beneficiary&destinationId=${beneficiary.id}`);
      } else {
        router.push(`/beneficiaries/${beneficiary.id}`);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  return (
    <DestinationFormShell
      title="Add Beneficiary"
      subtitle="We validate the account name with the bank before saving. Creating a beneficiary never initiates a transfer. Save creates the beneficiary; Create Rule also opens the split-rule builder."
      closeHref="/beneficiaries"
      closeLabel="Close and return to destinations"
      error={error}
      footer={
        <>
          <Button
            variant="secondary"
            className="h-[50px] flex-1 rounded-xl border-[#D6EDFD] text-base font-normal lg:h-[60px]"
            onClick={() => submit('save')}
            loading={saving === 'save'}
          >
            Save
          </Button>
          <Button
            className="h-[50px] flex-1 rounded-xl !bg-brand-700 text-base font-medium lg:h-[60px]"
            onClick={() => submit('rule')}
            loading={saving === 'rule'}
          >
            Create Rule
          </Button>
        </>
      }
    >
      <Field
        label="Beneficiary Name *"
        htmlFor="beneficiary-name"
        hint="A label for you, e.g. “Mother” or “Landlord”."
      >
        <Input
          id="beneficiary-name"
          className="h-[52px]"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          placeholder="e.g Funke Adebayo"
        />
      </Field>

      <Field label="Bank Name *" htmlFor="beneficiary-bank">
        {banks.isLoading ? (
          <div className="field-input flex h-[52px] items-center gap-2 text-ink-600">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading banks…
          </div>
        ) : banks.isError ? (
          <div
            className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-[#a93226]"
            role="alert"
          >
            Banks could not be loaded from the provider.{' '}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => banks.refetch()}
            >
              Retry
            </button>
          </div>
        ) : (
          <Select
            id="beneficiary-bank"
            className="h-[52px]"
            value={bankCode}
            onChange={(event) => {
              setBankCode(event.target.value);
              setResolved(null);
            }}
          >
            <option value="">e.g Access bank</option>
            {banks.data!.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <Field label="Account Number (10 Digits)" htmlFor="beneficiary-account">
            <div className="relative">
              <Input
                id="beneficiary-account"
                className="h-[52px] pr-28"
                inputMode="numeric"
                maxLength={10}
                value={accountNumber}
                onChange={(event) => {
                  setAccountNumber(event.target.value.replace(/\D/g, '').slice(0, 10));
                  setResolved(null);
                }}
                placeholder="e.g 1234567898"
                aria-describedby="beneficiary-account-name"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={lookup}
                loading={lookingUp}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                {resolved ? 'Re-check' : 'Verify'}
              </Button>
            </div>
          </Field>
          <p
            id="beneficiary-account-name"
            aria-live="polite"
            className={
              resolved
                ? 'mt-1.5 flex items-center gap-1.5 text-sm font-medium text-[#0b6b1c]'
                : 'mt-1.5 text-xs leading-relaxed text-ink-600'
            }
          >
            {resolved ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F9523]" aria-hidden />
                <span className="truncate">{resolved.accountName}</span>
              </>
            ) : (
              'Resolve the account with the bank to continue.'
            )}
          </p>
        </div>

        <Field label="Select Category" htmlFor="beneficiary-category">
          <Select
            id="beneficiary-category"
            className="h-[52px]"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {BENEFICIARY_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value] ?? value}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field
        label="Payment Narration / Reference Note (optional)"
        htmlFor="beneficiary-narration"
        hint="What the recipient sees on their statement. Up to 100 characters."
      >
        <Input
          id="beneficiary-narration"
          className="h-[52px]"
          value={narration}
          onChange={(event) => setNarration(event.target.value)}
          maxLength={100}
          placeholder="e.g payment for rent"
        />
      </Field>
    </DestinationFormShell>
  );
}
