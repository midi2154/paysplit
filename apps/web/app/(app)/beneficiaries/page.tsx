'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Eye, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { CATEGORY_LABELS, formatBps, type Beneficiary } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useBeneficiaries } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  ButtonLink,
  Dialog,
  ErrorState,
  Skeleton,
  StatusBadge,
  cn,
} from '@/components/ui';
import { MobileHeader } from '@/components/mobile';
import { DesktopPageHeading } from '@/components/destinations/desktop-heading';
import { DestinationToggle } from '@/components/destinations/destination-toggle';
import { MobileCtaLink } from '@/components/destinations/mobile-cta';
import { formatMoney } from '@/components/destinations/wallet-visual';

type StatusFilter = 'all' | 'active' | 'paused';

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
];

function ruleSummary(beneficiary: Beneficiary): string {
  if (!beneficiary.rule) return 'No rule';
  return beneficiary.rule.method === 'fixed'
    ? formatMoney(beneficiary.rule.value)
    : formatBps(Number(beneficiary.rule.value));
}

function DesktopBeneficiaryPanel({
  beneficiaries,
  onRemove,
}: {
  beneficiaries: Beneficiary[];
  onRemove: (beneficiary: Beneficiary) => void;
}) {
  const searchId = useId();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return beneficiaries.filter((beneficiary) => {
      const active = beneficiary.rule?.status === 'active';
      if (filter === 'active' && !active) return false;
      if (filter === 'paused' && active) return false;
      if (!query) return true;
      return [beneficiary.name, beneficiary.bankName, beneficiary.accountName, beneficiary.accountNumberMasked]
        .some((value) => value.toLowerCase().includes(query));
    });
  }, [beneficiaries, search, filter]);

  const hasLocalFilter = Boolean(search.trim()) || filter !== 'all';

  return (
    <section className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
      <div className="flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <h2 className="text-lg font-normal text-ink-950">All Beneficiary</h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <label htmlFor={searchId} className="sr-only">
              Search beneficiaries
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600"
              aria-hidden
            />
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search"
              className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm text-ink-950 placeholder:text-ink-600 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 sm:w-[160px]"
            />
          </div>
          <div
            role="group"
            aria-label="Filter beneficiaries by rule status"
            className="flex h-10 items-center rounded-xl border border-line bg-[#E4E4E445] p-0.5"
          >
            {STATUS_FILTERS.map((item) => {
              const active = filter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(item.value)}
                  className={cn(
                    'h-full rounded-lg px-3 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
                    active
                      ? 'bg-white font-medium text-ink-950 shadow-sm'
                      : 'text-ink-600 hover:text-ink-950',
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-white">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <caption className="sr-only">Beneficiaries</caption>
              <thead>
                <tr className="border-b border-line text-xs text-ink-600">
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Recipient / Entity
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Bank Name
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Account Number
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Category
                  </th>
                  <th scope="col" className="px-3.5 py-3 font-normal">
                    Rule
                  </th>
                  <th scope="col" className="px-3.5 py-3 text-right font-normal">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((beneficiary) => (
                  <tr
                    key={beneficiary.id}
                    className="border-b border-line transition-colors last:border-0 hover:bg-mist-50"
                  >
                    <td className="px-3.5 py-3">
                      <Link
                        href={`/beneficiaries/${beneficiary.id}`}
                        className="block max-w-[220px] truncate text-sm font-medium text-ink-950 hover:text-brand-700"
                      >
                        {beneficiary.name}
                      </Link>
                      <span className="mt-0.5 block max-w-[220px] truncate text-xs text-ink-600">
                        {beneficiary.accountName}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-sm text-ink-950">{beneficiary.bankName}</td>
                    <td className="px-3.5 py-3 text-sm tabular-nums text-ink-950">
                      {beneficiary.accountNumberMasked}
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="inline-flex whitespace-nowrap rounded-lg border border-line bg-[#f9f9f9] px-3 py-[5px] text-sm text-ink-950">
                        {CATEGORY_LABELS[beneficiary.category] ?? beneficiary.category}
                      </span>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-2">
                        {beneficiary.rule ? (
                          <>
                            <StatusBadge status={beneficiary.rule.status} />
                            <span className="whitespace-nowrap text-xs tabular-nums text-ink-600">
                              {ruleSummary(beneficiary)}
                            </span>
                          </>
                        ) : (
                          <Badge tone="neutral">No rule</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/beneficiaries/${beneficiary.id}`}
                          aria-label={`View ${beneficiary.name}`}
                          className="grid h-8 w-8 place-items-center rounded-lg text-ink-700 transition hover:bg-mist-100 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                        >
                          <Eye className="h-4 w-4" aria-hidden />
                        </Link>
                        <Link
                          href={`/beneficiaries/${beneficiary.id}`}
                          aria-label={`Edit ${beneficiary.name}`}
                          className="grid h-8 w-8 place-items-center rounded-lg text-ink-700 transition hover:bg-mist-100 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                        </Link>
                        <button
                          type="button"
                          onClick={() => onRemove(beneficiary)}
                          aria-label={`Remove ${beneficiary.name}`}
                          className="grid h-8 w-8 place-items-center rounded-lg text-[#a93226] transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span
              className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"
              aria-hidden
            >
              <Users className="h-5 w-5" />
            </span>
            <p className="mt-3 text-base font-medium text-ink-950">
              {hasLocalFilter ? 'No matching beneficiaries' : 'No beneficiary yet'}
            </p>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-600">
              {hasLocalFilter
                ? 'Try a different search or filter.'
                : 'Add the people or businesses you pay regularly.'}
            </p>
          </div>
        )}
      </div>

      <div className="px-4 py-3 text-sm text-ink-600">
        Showing {filtered.length} of {beneficiaries.length}{' '}
        {beneficiaries.length === 1 ? 'beneficiary' : 'beneficiaries'}
      </div>
    </section>
  );
}

function DesktopEmptyBeneficiaries() {
  return (
    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-line bg-[#f9f9f9] px-6 py-14 text-center">
      <span
        className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-700"
        aria-hidden
      >
        <Users className="h-6 w-6" />
      </span>
      <p className="mt-4 text-xl font-medium text-ink-950">No beneficiary yet</p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-600">
        Add the people or businesses you pay regularly. Creating a beneficiary does not initiate a
        transfer.
      </p>
      <div className="mt-5">
        <ButtonLink href="/beneficiaries/new" icon={<Plus className="h-4 w-4" />}>
          Add beneficiary
        </ButtonLink>
      </div>
    </div>
  );
}

function MobileEmptyBeneficiaries() {
  return (
    <div className="mt-10 flex flex-col items-center px-4 text-center">
      <div className="relative h-[66px] w-[103px]" aria-hidden>
        <span className="absolute left-0 top-0 flex h-6 w-16 items-center gap-1 rounded-md border border-line bg-white px-1.5 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-ink-700" />
          <span className="h-0.5 flex-1 bg-line" />
        </span>
        <span className="absolute left-2 top-6 flex h-8 w-[72px] items-center gap-1.5 rounded-md border border-ink-700 bg-white px-2 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-ink-700" />
          <span className="h-0.5 flex-1 bg-ink-700" />
        </span>
        <span className="absolute bottom-0 right-0 flex h-6 w-16 items-center gap-1 rounded-md border border-line bg-white px-1.5 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-ink-700" />
          <span className="h-0.5 flex-1 bg-line" />
        </span>
      </div>
      <p className="mt-5 text-lg font-semibold text-[#0F324A]">No Saved Beneficiary Yet</p>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-600">
        Add the people or businesses you pay regularly. Creating a beneficiary does not initiate a
        transfer.
      </p>
      <div className="mt-5">
        <MobileCtaLink
          href="/beneficiaries/new"
          icon={<Plus className="h-5 w-5" aria-hidden />}
        >
          Add Beneficiary
        </MobileCtaLink>
      </div>
    </div>
  );
}

export default function BeneficiariesPage() {
  const beneficiaries = useBeneficiaries();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [removeTarget, setRemoveTarget] = useState<Beneficiary | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const list = beneficiaries.data ?? [];

  const openRemove = (beneficiary: Beneficiary) => {
    setRemoveError(null);
    setRemoveTarget(beneficiary);
  };

  const remove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await api.beneficiaries.remove(removeTarget.id);
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Beneficiary removed',
        description: 'Transfer history is retained.',
      });
      setRemoveTarget(null);
    } catch (err) {
      setRemoveError(errorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div>
      {/* Web App design (lg+) */}
      <div className="hidden lg:block">
        <DesktopPageHeading
          title="Destinations"
          crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Destinations' }]}
        />

        <div className="rounded-[24px] border border-line bg-white p-4">
          <div className="flex items-center justify-between gap-4 px-4 pb-4 pt-2">
            <DestinationToggle active="beneficiaries" />
            <ButtonLink href="/beneficiaries/new" icon={<Plus className="h-4 w-4" />}>
              Add beneficiary
            </ButtonLink>
          </div>

          {beneficiaries.isLoading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading beneficiaries">
              <Skeleton className="h-12 rounded-xl" />
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-14 rounded-xl" />
              ))}
            </div>
          ) : beneficiaries.isError ? (
            <ErrorState onRetry={() => beneficiaries.refetch()} />
          ) : list.length === 0 ? (
            <DesktopEmptyBeneficiaries />
          ) : (
            <DesktopBeneficiaryPanel beneficiaries={list} onRemove={openRemove} />
          )}
        </div>
      </div>

      {/* App Design (below lg) */}
      <div className="-mx-4 bg-mobile-canvas px-4 pb-10 lg:hidden">
        <MobileHeader title="Destination" />

        <DestinationToggle active="beneficiaries" />

        {beneficiaries.isLoading ? (
          <div className="mt-5 space-y-3" aria-busy="true" aria-label="Loading beneficiaries">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-[78px] rounded-2xl" />
            ))}
          </div>
        ) : beneficiaries.isError ? (
          <div className="mt-5">
            <ErrorState onRetry={() => beneficiaries.refetch()} />
          </div>
        ) : list.length === 0 ? (
          <MobileEmptyBeneficiaries />
        ) : (
          <>
            <ul className="mt-5 space-y-3">
              {list.map((beneficiary) => (
                <li key={beneficiary.id}>
                  <Link
                    href={`/beneficiaries/${beneficiary.id}`}
                    aria-label={`Open beneficiary ${beneficiary.name}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E4E4]/70 bg-white p-4 transition hover:border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium text-ink-950">
                        {beneficiary.name}
                      </span>
                      <span className="mt-1 block truncate text-xs text-ink-600">
                        {beneficiary.bankName}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="flex flex-col items-end gap-1.5">
                        <span className="whitespace-nowrap text-sm font-medium text-ink-950">
                          {ruleSummary(beneficiary)}
                        </span>
                        {beneficiary.rule ? (
                          <StatusBadge status={beneficiary.rule.status} />
                        ) : null}
                      </span>
                      <ChevronRight className="h-4 w-4 text-ink-500" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex justify-center">
              <MobileCtaLink
                href="/beneficiaries/new"
                icon={<Plus className="h-5 w-5" aria-hidden />}
              >
                Add Beneficiary
              </MobileCtaLink>
            </div>
          </>
        )}
      </div>

      <Dialog
        open={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title="Remove this beneficiary?"
        description="The beneficiary and its rule are removed from future splits. Historical transfers and receipts stay available."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRemoveTarget(null)}
              disabled={removing}
            >
              Keep beneficiary
            </Button>
            <Button variant="danger" onClick={remove} loading={removing}>
              Remove beneficiary
            </Button>
          </>
        }
      >
        {removeError ? (
          <p className="text-sm text-[#a93226]" role="alert">
            {removeError}
          </p>
        ) : null}
      </Dialog>
    </div>
  );
}
