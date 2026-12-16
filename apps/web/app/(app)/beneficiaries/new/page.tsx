'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ListTree, Loader2, Save, Search, UserPlus } from 'lucide-react';
import { BENEFICIARY_CATEGORIES, CATEGORY_LABELS } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useBanks } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  ButtonLink,
  Field,
  Input,
  Select,
  Textarea,
} from '@/components/ui';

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
  const [resolved, setResolved] = useState<{ accountName: string; bankName: string | null } | null>(null);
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
      toast({ kind: 'success', title: 'Beneficiary saved', description: `${beneficiary.name} can now be a split destination.` });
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
    <div className="mx-auto max-w-[678px]">
      <Link
        href="/beneficiaries"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 transition hover:text-ink-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Destinations
      </Link>

      <div className="overflow-hidden rounded-[24px] border border-line bg-white">
        <div className="border-b border-line px-5 py-5 sm:px-6 sm:py-6">
          <h1 className="text-2xl font-semibold text-ink-950">Add a beneficiary</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-600">
            We validate the account name with the bank before saving. Creating a beneficiary never
            initiates a transfer.
          </p>
        </div>

        <div className="px-5 py-5 sm:px-6 sm:py-6">
          {error ? (
            <div
              className="mb-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
              role="alert"
            >
              {error}
            </div>
          ) : null}

          <div className="space-y-5">
            <Field
              label="Beneficiary name"
              htmlFor="beneficiary-name"
              hint="A label for you, e.g. “Mother” or “Landlord”."
            >
              <Input
                id="beneficiary-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                placeholder="Funke Adebayo"
              />
            </Field>

            <Field label="Category" htmlFor="beneficiary-category">
              <Select
                id="beneficiary-category"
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

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Bank" htmlFor="beneficiary-bank">
                {banks.isLoading ? (
                  <div className="field-input flex items-center gap-2 text-ink-600">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading banks…
                  </div>
                ) : banks.isError ? (
                  <div className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger">
                    Banks could not be loaded from the provider.{' '}
                    <button type="button" className="font-semibold underline" onClick={() => banks.refetch()}>
                      Retry
                    </button>
                  </div>
                ) : (
                  <Select
                    id="beneficiary-bank"
                    value={bankCode}
                    onChange={(event) => {
                      setBankCode(event.target.value);
                      setResolved(null);
                    }}
                  >
                    <option value="">Choose a bank</option>
                    {banks.data!.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Account number" htmlFor="beneficiary-account">
                <Input
                  id="beneficiary-account"
                  inputMode="numeric"
                  maxLength={10}
                  value={accountNumber}
                  onChange={(event) => {
                    setAccountNumber(event.target.value.replace(/\D/g, '').slice(0, 10));
                    setResolved(null);
                  }}
                  placeholder="0123456789"
                />
              </Field>
            </div>

            <div
              className={
                resolved
                  ? 'flex flex-col gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 sm:flex-row sm:items-center sm:justify-between'
                  : 'flex flex-col gap-3 rounded-xl border border-line bg-[#fbfdff] p-4 sm:flex-row sm:items-center sm:justify-between'
              }
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-950">Account name</p>
                <p
                  id="beneficiary-account-name"
                  className={
                    resolved
                      ? 'mt-1 flex items-center gap-1.5 text-sm font-medium text-brand-800'
                      : 'mt-1 text-xs text-ink-600'
                  }
                >
                  {resolved ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                      <span className="truncate">{resolved.accountName}</span>
                    </>
                  ) : (
                    'Resolve the account with the bank to continue.'
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={lookup}
                loading={lookingUp}
                icon={resolved ? <CheckCircle2 className="h-4 w-4 text-brand-600" /> : <Search className="h-4 w-4" />}
              >
                {resolved ? 'Re-check account' : 'Verify account'}
              </Button>
            </div>

            <Field
              label="Payment narration"
              htmlFor="beneficiary-narration"
              optional
              hint="What the recipient sees on their statement."
            >
              <Textarea
                id="beneficiary-narration"
                value={narration}
                onChange={(event) => setNarration(event.target.value)}
                maxLength={100}
                placeholder="Family support"
              />
            </Field>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line bg-[#f9f9f9] px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <ButtonLink href="/beneficiaries" variant="secondary" className="sm:mr-auto">
            Cancel
          </ButtonLink>
          <Button
            variant="secondary"
            onClick={() => submit('save')}
            loading={saving === 'save'}
            icon={<Save className="h-4 w-4" />}
          >
            Save beneficiary
          </Button>
          <Button onClick={() => submit('rule')} loading={saving === 'rule'} icon={<ListTree className="h-4 w-4" />}>
            Save and create split rule
          </Button>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-[20px] border border-line bg-white p-4 text-xs leading-relaxed text-ink-600">
        <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
        <p>
          A beneficiary can have at most one split rule. Account numbers are encrypted at rest and only
          the last four digits are shown back to you.
        </p>
      </div>
    </div>
  );
}
