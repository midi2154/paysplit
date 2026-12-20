'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { CATEGORY_LABELS, WALLET_CATEGORIES, parseAmountToMinor } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { Button, Field, Input, MoneyInput, Select, Textarea } from '@/components/ui';
import { DestinationFormShell } from '@/components/destinations/form-shell';
import { accentFor } from '@/components/destinations/wallet-visual';

export default function NewWalletPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('savings');
  const [target, setTarget] = useState('');
  const [noTarget, setNoTarget] = useState(false);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState<'save' | 'rule' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const accent = accentFor(category);

  const submit = async (next: 'save' | 'rule') => {
    setError(null);
    if (!name.trim()) {
      setError('Give the wallet a name.');
      return;
    }
    let targetMinor: string | undefined;
    if (!noTarget && target.trim()) {
      try {
        const minor = parseAmountToMinor(target);
        if (minor <= 0n) throw new Error('Target must be positive');
        targetMinor = minor.toString();
      } catch {
        setError('Enter a valid target amount, or leave it blank.');
        return;
      }
    }
    setSaving(next);
    try {
      const wallet = await api.wallets.create({
        name: name.trim(),
        category,
        targetAmount: targetMinor,
        description: description.trim() || undefined,
      });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Wallet created', description: `${wallet.name} is ready.` });
      if (next === 'rule') {
        router.push(`/rules/new?destinationType=wallet&destinationId=${wallet.id}`);
      } else {
        router.push(`/wallets/${wallet.id}`);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  return (
    <DestinationFormShell
      title="Create New Wallet"
      subtitle="Wallets are internal PaySplit destinations. Save creates the wallet; Create Rule also opens the split-rule builder."
      closeHref="/wallets"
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
      <div className="grid gap-5 lg:grid-cols-2">
        <Field label="Wallet Name *" htmlFor="wallet-name">
          <Input
            id="wallet-name"
            className="h-[52px]"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g Children school fees"
            maxLength={80}
          />
        </Field>
        <Field label="Select Category" htmlFor="wallet-category">
          <Select
            id="wallet-category"
            className="h-[52px]"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {WALLET_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value] ?? value}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <Field
            label="Budget Target Amount (₦)"
            htmlFor="wallet-target"
            hint="Progress uses the current balance against this target. It does not lock funds or change split execution."
          >
            <MoneyInput
              id="wallet-target"
              value={target}
              onChange={setTarget}
              placeholder="e.g ₦1,500,000"
              disabled={noTarget}
            />
          </Field>
          <label
            htmlFor="wallet-no-target"
            className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-ink-800"
          >
            <input
              id="wallet-no-target"
              type="checkbox"
              checked={noTarget}
              onChange={(event) => {
                setNoTarget(event.target.checked);
                if (event.target.checked) setTarget('');
              }}
              className="h-4 w-4 rounded border-line text-brand-700 focus:ring-brand-700"
            />
            No Targeted Amount
          </label>
        </div>

        <div>
          <span className="field-label">Accent Colour</span>
          <div className="field-input flex h-[52px] items-center gap-2.5 bg-[#f9f9f9]">
            <span
              aria-hidden
              className="h-6 w-6 shrink-0 rounded-full border border-black/5"
              style={{ backgroundColor: accent.tile }}
            />
            <span className="text-[15px] text-ink-950">{accent.label}</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
            Set automatically from the selected category.
          </p>
        </div>
      </div>

      <Field
        label="Description"
        htmlFor="wallet-description"
        optional
        hint="Shown on the wallet and its detail page. Up to 500 characters."
      >
        <Textarea
          id="wallet-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What is this wallet for?"
          maxLength={500}
        />
      </Field>
    </DestinationFormShell>
  );
}
