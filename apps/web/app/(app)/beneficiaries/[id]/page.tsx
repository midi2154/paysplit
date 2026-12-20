'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { CATEGORY_LABELS, BENEFICIARY_CATEGORIES } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useBanks, useBeneficiary, useTransactions } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  CopyButton,
  Dialog,
  ErrorState,
  Field,
  Input,
  PageSkeleton,
  Select,
  Textarea,
} from '@/components/ui';
import { DesktopPageHeading } from '@/components/destinations/desktop-heading';
import { MobileDetailHeader, MobileMoreMenu } from '@/components/destinations/mobile-detail-header';
import { DesktopActivityPanel, MobileActivityList } from '@/components/destinations/activity';
import { DesktopLinkedRuleCard, MobileLinkedRuleCard } from '@/components/destinations/rule-card';
import { formatLongDate, formatMoney } from '@/components/destinations/wallet-visual';

function AccountDetail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd className="mt-0.5 text-base font-medium text-ink-950">{children}</dd>
    </div>
  );
}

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
  if (beneficiaryQuery.isError || !beneficiary)
    return <ErrorState onRetry={() => beneficiaryQuery.refetch()} />;

  const transactionItems = transactions.data?.items ?? [];
  const successfulTransfers = transactionItems.filter(
    (transaction) => transaction.type === 'beneficiary_transfer' && transaction.status === 'success',
  );
  const transferTotal = successfulTransfers.reduce(
    (sum, transaction) => sum + BigInt(transaction.amount),
    0n,
  );
  const transferHint = transactions.isLoading
    ? 'Loading transfer history…'
    : successfulTransfers.length
      ? `${successfulTransfers.length} successful ${
          successfulTransfers.length === 1 ? 'transfer' : 'transfers'
        } in recent history`
      : 'No successful transfers yet';
  const createRuleHref = `/rules/new?destinationType=beneficiary&destinationId=${beneficiary.id}`;

  const openEdit = () => {
    setError(null);
    setEditOpen(true);
  };
  const openRemove = () => {
    setError(null);
    setRemoveOpen(true);
  };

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
      toast({
        kind: 'success',
        title: 'Beneficiary removed',
        description: 'Transfer history is retained.',
      });
      router.push('/beneficiaries');
    } catch (err) {
      setError(errorMessage(err));
      setWorking(false);
    }
  };

  const categoryLabel = CATEGORY_LABELS[beneficiary.category] ?? beneficiary.category;

  const accountCard = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-600">Account Number:</p>
          <p className="mt-1.5 font-display text-[26px] font-semibold leading-tight tracking-[0.06em] tabular-nums text-ink-950">
            {beneficiary.accountNumberMasked}
          </p>
          <span className="mt-2 inline-flex rounded-full border border-line bg-[#f9f9f9] px-2.5 py-1 text-xs font-medium text-ink-700">
            Masked
          </span>
        </div>
        <CopyButton value={beneficiary.accountNumberMasked} label="Copy" />
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
        <AccountDetail label="Account Name:">{beneficiary.accountName}</AccountDetail>
        <AccountDetail label="Bank Name:">{beneficiary.bankName}</AccountDetail>
        <AccountDetail label="Category">
          <span className="inline-flex rounded-lg border border-line bg-[#f9f9f9] px-3 py-1.5 text-sm font-normal text-ink-950">
            {categoryLabel}
          </span>
        </AccountDetail>
        <AccountDetail label="Narration:">{beneficiary.narration ?? '—'}</AccountDetail>
        <AccountDetail label="Label:">{beneficiary.name}</AccountDetail>
        <AccountDetail label="Added:">{formatLongDate(beneficiary.createdAt)}</AccountDetail>
      </dl>
    </>
  );

  return (
    <div>
      {/* Web App design (lg+) */}
      <div className="hidden lg:block">
        <DesktopPageHeading
          title="Destinations"
          crumbs={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Destinations', href: '/beneficiaries' },
            { label: beneficiary.name },
          ]}
        />

        <div className="rounded-[24px] border border-line bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
            <div className="flex min-w-0 items-center gap-4">
              <Link
                href="/beneficiaries"
                aria-label="Back to destinations"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-900 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </Link>
              <h2 className="truncate text-xl font-medium text-ink-950">{beneficiary.name}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={openEdit}
                icon={<Pencil className="h-4 w-4" />}
              >
                Edit
              </Button>
              <button
                type="button"
                onClick={openRemove}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#a93226] transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
              >
                <Trash2 className="h-4 w-4" aria-hidden /> Remove
              </button>
            </div>
          </div>

          <div className="grid gap-4 p-1 xl:grid-cols-[420px_minmax(0,1fr)]">
            <div className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
              <div className="flex min-h-[168px] flex-col rounded-[20px] border border-brand-50 bg-gradient-to-b from-[#EAF6FF] to-transparent p-5">
                <p className="text-base text-ink-950">Total transferred</p>
                <p className="mt-6 font-display text-[36px] font-bold leading-none tabular-nums text-ink-950">
                  {transactions.isLoading ? '—' : formatMoney(transferTotal)}
                </p>
                <p className="mt-3 text-sm text-ink-600">{transferHint}</p>
              </div>

              <div className="mt-4 rounded-[20px] border border-line bg-white p-4">
                <div className="flex items-center gap-2 text-ink-600">
                  <span
                    className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700"
                    aria-hidden
                  >
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-medium uppercase tracking-[0.12em]">
                    Payment details
                  </span>
                </div>
                <div className="mt-4">{accountCard}</div>
              </div>

              <div className="mt-4 px-2 pb-2">
                <DesktopLinkedRuleCard rule={beneficiary.rule} createHref={createRuleHref} />
              </div>
            </div>

            <div className="min-w-0 space-y-4">
              <DesktopActivityPanel
                title="Transfer History"
                transactions={transactionItems}
                loading={transactions.isLoading}
                error={transactions.isError}
                onRetry={() => transactions.refetch()}
                showSearch={false}
                showFilter={false}
                viewAllHref={`/transactions?beneficiaryId=${beneficiary.id}`}
                footerLabel={`Showing ${transactionItems.length} ${
                  transactionItems.length === 1 ? 'transfer' : 'transfers'
                }`}
                emptyTitle="No transfers yet"
                emptyDescription="Completed and failed transfers stay visible here for traceability."
              />

              <div className="rounded-[20px] border border-line bg-white p-5 text-xs leading-relaxed text-ink-600">
                <p className="text-sm font-semibold text-ink-900">
                  How beneficiary transfers work
                </p>
                <p className="mt-2">
                  Transfers leave PaySplit to the recipient’s bank. Each transfer carries a unique
                  idempotency key and an uncertain provider response stays pending until reconciled —
                  it is never marked failed or retried blindly.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* App Design (below lg) */}
      <div className="-mx-4 bg-mobile-canvas px-4 pb-10 lg:hidden">
        <MobileDetailHeader
          title={beneficiary.name}
          backHref="/beneficiaries"
          menu={
            <MobileMoreMenu
              label={`Actions for ${beneficiary.name}`}
              items={[
                { label: 'Edit', onSelect: openEdit },
                { label: 'Delete', onSelect: openRemove, tone: 'danger' },
              ]}
            />
          }
        />

        <div className="overflow-hidden rounded-2xl border border-brand-50 bg-white">
          <div className="bg-gradient-to-b from-[#EAF6FF] to-white p-4 pb-5">
            <p className="text-sm text-ink-950">Total transferred</p>
            <p className="mt-3 font-display text-[36px] font-bold leading-none tabular-nums text-ink-950">
              {transactions.isLoading ? '—' : formatMoney(transferTotal)}
            </p>
            <p className="mt-2 text-xs text-ink-600">{transferHint}</p>
          </div>
          <div className="border-t border-brand-50 px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-ink-600">Account No</p>
                <p className="mt-1 text-lg font-semibold tracking-[0.04em] tabular-nums text-ink-950">
                  {beneficiary.accountNumberMasked}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-lg border border-line bg-[#f9f9f9] px-3 py-1.5 text-sm text-ink-950">
                {categoryLabel}
              </span>
            </div>
            <div className="mt-3">
              <CopyButton value={beneficiary.accountNumberMasked} label="Copy" />
            </div>
            <dl className="mt-4 space-y-3">
              <AccountDetail label="Account Name:">{beneficiary.accountName}</AccountDetail>
              <AccountDetail label="Bank Name:">{beneficiary.bankName}</AccountDetail>
              {beneficiary.narration ? (
                <AccountDetail label="Narration:">{beneficiary.narration}</AccountDetail>
              ) : null}
              <AccountDetail label="Added:">{formatLongDate(beneficiary.createdAt)}</AccountDetail>
            </dl>
          </div>
        </div>

        <div className="mt-4">
          <MobileLinkedRuleCard rule={beneficiary.rule} createHref={createRuleHref} />
        </div>

        <section className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-ink-950">Transfer History</h2>
            <Link
              href={`/transactions?beneficiaryId=${beneficiary.id}`}
              className="text-sm font-medium text-brand-700 hover:underline"
            >
              See all
            </Link>
          </div>
          <div className="mt-4 rounded-2xl border border-[#e4e4e4]/60 bg-white p-3">
            <MobileActivityList
              transactions={transactionItems}
              loading={transactions.isLoading}
              error={transactions.isError}
              onRetry={() => transactions.refetch()}
              emptyTitle="No transfers yet"
              emptyDescription="Completed and failed transfers stay visible here for traceability."
            />
          </div>
        </section>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#e4e4e4]/60 bg-white p-4 text-xs leading-relaxed text-ink-600">
          <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
          <p>
            Beneficiaries do not hold a PaySplit balance. Transfers are external payments reconciled
            with the provider before any retry.
          </p>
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
        {error ? (
          <p className="mb-3 text-sm text-[#a93226]" role="alert">
            {error}
          </p>
        ) : null}
        <div className="space-y-4">
          <Field label="Beneficiary name" htmlFor="edit-b-name">
            <Input
              id="edit-b-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
            />
          </Field>
          <Field label="Category" htmlFor="edit-b-category">
            <Select
              id="edit-b-category"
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
          <Field label="Narration" htmlFor="edit-b-narration" optional>
            <Textarea
              id="edit-b-narration"
              value={narration}
              onChange={(event) => setNarration(event.target.value)}
              maxLength={100}
            />
          </Field>
          <div className="rounded-xl border border-line bg-[#fbfdff] p-4">
            <p className="text-sm font-semibold text-ink-950">Change bank details</p>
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
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-xs text-ink-600">
                {resolvedName ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0F9523]" aria-hidden /> Resolved:{' '}
                    {resolvedName}
                  </>
                ) : (
                  'Not validated yet'
                )}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={lookup}
                loading={lookingUp}
                icon={<Search className="h-3.5 w-3.5" />}
              >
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
        {error ? (
          <p className="text-sm text-[#a93226]" role="alert">
            {error}
          </p>
        ) : null}
      </Dialog>
    </div>
  );
}
