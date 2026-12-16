'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ListTree, Save, Wallet as WalletIcon } from 'lucide-react';
import { CATEGORY_LABELS, WALLET_CATEGORIES, parseAmountToMinor } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import {
  Button,
  ButtonLink,
  Field,
  Input,
  MoneyInput,
  Select,
  Textarea,
} from '@/components/ui';

export default function NewWalletPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('savings');
  const [target, setTarget] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState<'save' | 'rule' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (next: 'save' | 'rule') => {
    setError(null);
    if (!name.trim()) {
      setError('Give the wallet a name.');
      return;
    }
    let targetMinor: string | undefined;
    if (target.trim()) {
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
    <div className="mx-auto max-w-[678px]">
      <Link
        href="/wallets"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 transition hover:text-ink-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Destinations
      </Link>

      <div className="overflow-hidden rounded-[24px] border border-line bg-white">
        <div className="border-b border-line px-5 py-5 sm:px-6 sm:py-6">
          <h1 className="text-2xl font-semibold text-ink-950">Create a wallet</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-600">
            Wallets are internal PaySplit destinations. A newly created wallet starts at a zero balance.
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
              label="Wallet name"
              htmlFor="wallet-name"
              hint="Something recognisable, like “Emergency fund” or “December rent”."
            >
              <Input
                id="wallet-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Emergency fund"
                maxLength={80}
              />
            </Field>
            <Field label="Category" htmlFor="wallet-category">
              <Select
                id="wallet-category"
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
            <Field
              label="Target amount"
              htmlFor="wallet-target"
              optional
              hint="Progress uses the current balance against this target. It does not lock funds or change split execution."
            >
              <MoneyInput id="wallet-target" value={target} onChange={setTarget} placeholder="500,000.00" />
            </Field>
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
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line bg-[#f9f9f9] px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <ButtonLink href="/wallets" variant="secondary" className="sm:mr-auto">
            Cancel
          </ButtonLink>
          <Button
            variant="secondary"
            onClick={() => submit('save')}
            loading={saving === 'save'}
            icon={<Save className="h-4 w-4" />}
          >
            Save wallet
          </Button>
          <Button
            onClick={() => submit('rule')}
            loading={saving === 'rule'}
            icon={<ListTree className="h-4 w-4" />}
          >
            Save and create split rule
          </Button>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-[20px] border border-line bg-white p-4 text-xs leading-relaxed text-ink-600">
        <WalletIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
        <p>
          A wallet can have at most one split rule. If you already have a rule for a destination, open it
          from the wallet detail page to reconfigure it instead.
        </p>
      </div>
    </div>
  );
}
