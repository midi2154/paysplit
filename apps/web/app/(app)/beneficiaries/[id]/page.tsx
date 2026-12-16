'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, Ban, ListTree, Pencil, Search, ShieldCheck } from 'lucide-react';
import { CATEGORY_LABELS, BENEFICIARY_CATEGORIES, formatBps, formatMinor } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useBanks, useBeneficiary, useTransactions } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { TransactionRow } from '@/components/transaction-row';
import {
  Button,
  ButtonLink,
  Card,
  Dialog,
  ErrorState,
  Field,
  InfoRow,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui';

export default function BeneficiaryDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const beneficiaryQuery = useBeneficiary(id);
  const banks = useBanks();
  const transactions = useTransactions({ beneficiaryId: id, limit: 10 });
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('family');
  const [narration, setNarration] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [resolvedName, setResolvedName] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const beneficiary = beneficiaryQuery.data;
  useEffect(() => {
    if (!beneficiary) return;
    setName(beneficiary.name);
    setCategory(beneficiary.category);
    setNarration(beneficiary.narration ?? '');
    setBankCode(beneficiary.bankCode);
  }, [beneficiary]);

  if (beneficiaryQuery.isLoading) return <PageSkeleton />;
  if (beneficiaryQuery.isError || !beneficiary) return <ErrorState onRetry={() => beneficiaryQuery.refetch()} />;

  const lookup = async () => {
    setError(null);
    if (!/^\d{10}$/.test(accountNumber)) {
      setError('Enter the full 10-digit account number to change bank details.');
      return;
    }
    setLookingUp(true);
    try {
      const result = await api.beneficiaries.lookup({ bankCode, accountNumber });
      setResolvedName(result.accountName);
      if (!result.bankName) setError('Bank name missing from provider; you can still save.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLookingUp(false);
    }
  };

  const save = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Give the beneficiary a name.');
      return;
    }
    const changingBank = Boolean(accountNumber) || bankCode !== beneficiary.bankCode;
    if (changingBank) {
      if (!accountNumber || !resolvedName) {
        setError('Verify the new account details before saving.');
        return;
      }
    }
    setWorking(true);
    try {
      await api.beneficiaries.update(id, {
        name: name.trim(),
        category,
        narration: narration.trim(),
        ...(changingBank
          ? {
              bankCode,
              accountNumber,
              accountName: resolvedName ?? beneficiary.accountName,
            }
          : {}),
      });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Beneficiary updated' });
      setEditOpen(false);
      setAccountNumber('');
      setResolvedName(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const remove = async () => {
    setWorking(true);
    setError(null);
    try {
      await api.beneficiaries.remove(id);
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Beneficiary removed', description: 'Transfer history is retained.' });
      router.push('/beneficiaries');
    } catch (err) {
      setError(errorMessage(err));
      setWorking(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/beneficiaries" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Beneficiaries
      </Link>
      <PageHeader
        eyebrow={CATEGORY_LABELS[beneficiary.category] ?? beneficiary.category}
        title={beneficiary.name}
        description={`Added ${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Lagos' }).format(new Date(beneficiary.createdAt))}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(true)} icon={<Pencil className="h-4 w-4" />}>
              Edit
            </Button>
            {beneficiary.rule ? (
              <ButtonLink href={`/rules/${beneficiary.rule.id}`} variant="secondary" icon={<ListTree className="h-4 w-4" />}>
                Reconfigure rule
              </ButtonLink>
            ) : (
              <ButtonLink
                href={`/rules/new?destinationType=beneficiary&destinationId=${beneficiary.id}`}
                icon={<ListTree className="h-4 w-4" />}
              >
                Create rule
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="bg-hero-glow p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-brand-200">
                  <ShieldCheck className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-[0.14em]">Payment details</span>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold">Masked</span>
              </div>
              <p className="mt-4 text-3xl font-semibold tabular-nums tracking-[0.08em]">{beneficiary.accountNumberMasked}</p>
              <p className="mt-1 text-sm text-white/70">{beneficiary.bankName}</p>
              <p className="text-sm text-white/50">{beneficiary.accountName}</p>
            </div>
            <div className="p-5">
              <dl>
                <InfoRow label="Name" value={beneficiary.name} />
                <InfoRow label="Category" value={CATEGORY_LABELS[beneficiary.category] ?? beneficiary.category} />
                <InfoRow label="Bank code" value={beneficiary.bankCode} />
                <InfoRow label="Narration" value={beneficiary.narration ?? '—'} />
                <InfoRow
                  label="Linked rule"
                  value={
                    beneficiary.rule ? (
                      <Link href={`/rules/${beneficiary.rule.id}`} className="inline-flex items-center gap-1 font-semibold text-brand-700">
                        {beneficiary.rule.name} <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      'None'
                    )
                  }
                />
              </dl>
              <p className="mt-4 rounded-lg bg-mist-50 p-3 text-xs leading-relaxed text-ink-600">
                Beneficiaries do not hold a PaySplit balance. Transfers are external payments and are
                reconciled with the provider before any retry.
              </p>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading
              title="Transfer history"
              action={
                <Link href={`/transactions?beneficiaryId=${beneficiary.id}`} className="link text-sm">
                  View all
                </Link>
              }
            />
            {transactions.isLoading ? (
              <div className="mt-4 space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="skeleton h-14" />
                ))}
              </div>
            ) : transactions.data?.items.length ? (
              <div className="mt-2 divide-y divide-ink-950/5">
                {transactions.data.items.map((transaction) => (
                  <TransactionRow key={transaction.id} transaction={transaction} />
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-mist-50 p-4 text-sm text-ink-600">
                No transfers yet. Completed and failed transfers stay visible here for traceability.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {beneficiary.rule ? (
            <Card className="p-5">
              <SectionHeading title="Split rule" />
              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-600">Name</span>
                  <span className="font-medium">{beneficiary.rule.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-600">Allocation</span>
                  <span className="font-medium">
                    {beneficiary.rule.method === 'fixed'
                      ? formatMinor(beneficiary.rule.value)
                      : formatBps(Number(beneficiary.rule.value))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-600">Priority</span>
                  <span className="font-medium">{beneficiary.rule.priority}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-600">Status</span>
                  <StatusBadge status={beneficiary.rule.status} />
                </div>
              </div>
              <ButtonLink href={`/rules/${beneficiary.rule.id}`} variant="secondary" size="sm" className="mt-4 w-full">
                Open rule
              </ButtonLink>
            </Card>
          ) : (
            <Card className="p-5">
              <p className="text-sm font-semibold">No split rule yet</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">
                This beneficiary will not receive a salary allocation until a rule is created and activated.
              </p>
              <ButtonLink
                href={`/rules/new?destinationType=beneficiary&destinationId=${beneficiary.id}`}
                size="sm"
                className="mt-4"
              >
                Create split rule
              </ButtonLink>
            </Card>
          )}
          <Card className="p-5">
            <p className="text-sm font-semibold">Danger zone</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              Removing a beneficiary keeps historical transfers but deletes its active rule. Pending
              transfers must finish first.
            </p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => setRemoveOpen(true)} icon={<Ban className="h-4 w-4" />}>
              Remove beneficiary
            </Button>
          </Card>
        </div>
      </div>

      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit beneficiary"
        description="Changing bank details requires re-validation with the bank."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)} disabled={working}>
              Cancel
            </Button>
            <Button onClick={save} loading={working}>
              Save changes
            </Button>
          </>
        }
      >
        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
        <div className="space-y-4">
          <Field label="Beneficiary name" htmlFor="edit-b-name">
            <Input id="edit-b-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} />
          </Field>
          <Field label="Category" htmlFor="edit-b-category">
            <Select id="edit-b-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              {BENEFICIARY_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value] ?? value}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Narration" htmlFor="edit-b-narration" optional>
            <Textarea
              id="edit-b-narration"
              value={narration}
              onChange={(event) => setNarration(event.target.value)}
              maxLength={100}
            />
          </Field>
          <div className="rounded-xl border border-ink-950/10 p-4">
            <p className="text-sm font-semibold">Change bank details</p>
            <p className="mt-1 text-xs text-ink-600">
              Leave the account number blank to keep the current masked account.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Bank" htmlFor="edit-b-bank">
                <Select
                  id="edit-b-bank"
                  value={bankCode}
                  onChange={(event) => {
                    setBankCode(event.target.value);
                    setResolvedName(null);
                  }}
                >
                  {banks.data?.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.name}
                    </option>
                  )) ?? <option value={bankCode}>{beneficiary.bankName}</option>}
                </Select>
              </Field>
              <Field label="New account number" htmlFor="edit-b-account">
                <Input
                  id="edit-b-account"
                  inputMode="numeric"
                  maxLength={10}
                  value={accountNumber}
                  onChange={(event) => {
                    setAccountNumber(event.target.value.replace(/\D/g, '').slice(0, 10));
                    setResolvedName(null);
                  }}
                  placeholder="10 digits"
                />
              </Field>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-ink-600">{resolvedName ? `Resolved: ${resolvedName}` : 'Not validated yet'}</p>
              <Button type="button" variant="secondary" size="sm" onClick={lookup} loading={lookingUp} icon={<Search className="h-3.5 w-3.5" />}>
                Verify
              </Button>
            </div>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        title="Remove this beneficiary?"
        description="The beneficiary and its rule are removed from future splits. Historical transfers and receipts stay available."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoveOpen(false)} disabled={working}>
              Keep beneficiary
            </Button>
            <Button variant="danger" onClick={remove} loading={working}>
              Remove beneficiary
            </Button>
          </>
        }
      >
        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </Dialog>
    </div>
  );
}
