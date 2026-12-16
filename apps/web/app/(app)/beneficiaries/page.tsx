'use client';

import Link from 'next/link';
import { ChevronRight, Plus, UserRound, Users } from 'lucide-react';
import { CATEGORY_LABELS } from '@paysplit/shared';
import { useBeneficiaries } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  ErrorState,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  cn,
} from '@/components/ui';

function DestinationTabs({ active }: { active: 'wallets' | 'beneficiaries' }) {
  const tabs = [
    { value: 'wallets', label: 'Wallets', href: '/wallets' },
    { value: 'beneficiaries', label: 'Beneficiaries', href: '/beneficiaries' },
  ] as const;

  return (
    <nav
      aria-label="Destination type"
      className="mb-5 flex w-full items-center gap-1 rounded-xl border border-line bg-[#e4e4e445] p-0.5 sm:w-auto sm:self-start"
    >
      {tabs.map((tab) => {
        const current = tab.value === active;
        return (
          <Link
            key={tab.value}
            href={tab.href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'flex-1 rounded-lg px-4 py-2.5 text-center text-sm transition sm:flex-none',
              current
                ? 'bg-white font-medium text-ink-950 shadow-sm'
                : 'text-ink-700 hover:text-ink-950',
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join('');
}

export default function BeneficiariesPage() {
  const beneficiaries = useBeneficiaries();
  const count = beneficiaries.data?.length ?? 0;

  return (
    <div>
      <PageHeader
        title="Destinations"
        description="External recipients for your salary transfers. Account numbers are validated with the bank and only ever shown masked."
        actions={
          <ButtonLink href="/beneficiaries/new" icon={<Plus className="h-4 w-4" />}>
            Add beneficiary
          </ButtonLink>
        }
      />

      <DestinationTabs active="beneficiaries" />

      {beneficiaries.isLoading ? (
        <PageSkeleton />
      ) : beneficiaries.isError ? (
        <ErrorState onRetry={() => beneficiaries.refetch()} />
      ) : count === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-line bg-white px-6 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600" aria-hidden>
            <Users className="h-6 w-6" />
          </span>
          <p className="mt-4 text-xl font-medium text-ink-950">No beneficiary yet</p>
          <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-ink-950">
            Add the people or businesses you pay regularly. Creating a beneficiary does not initiate a
            transfer.
          </p>
          <div className="mt-5">
            <ButtonLink href="/beneficiaries/new" icon={<Plus className="h-4 w-4" />}>
              Add a beneficiary
            </ButtonLink>
          </div>
        </div>
      ) : (
        <section className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <h2 className="text-lg text-ink-950">Beneficiaries</h2>
            <span className="text-sm text-ink-600">
              {count} recipient{count === 1 ? '' : 's'}
            </span>
          </div>

          <div className="overflow-hidden rounded-[20px] border border-line bg-white">
            <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,220px)_140px_150px] gap-4 border-b border-line px-4 py-3 text-xs text-ink-600 md:grid">
              <span>Beneficiary</span>
              <span>Bank account</span>
              <span>Category</span>
              <span className="text-right">Status</span>
            </div>
            <ul className="divide-y divide-line">
              {beneficiaries.data!.map((beneficiary) => (
                <li key={beneficiary.id}>
                  <Link
                    href={`/beneficiaries/${beneficiary.id}`}
                    aria-label={`Open beneficiary ${beneficiary.name}`}
                    className="group grid grid-cols-1 gap-3 px-4 py-4 transition hover:bg-ink-50 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)_140px_150px] md:items-center md:gap-4"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-950 text-xs font-semibold text-white"
                        aria-hidden
                      >
                        {initials(beneficiary.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink-950">
                          {beneficiary.name}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-ink-600 md:hidden">
                          {beneficiary.bankName} · {beneficiary.accountNumberMasked}
                        </span>
                        <span className="mt-0.5 hidden truncate text-xs text-ink-600 md:block">
                          {beneficiary.accountName}
                        </span>
                      </span>
                    </span>

                    <span className="hidden min-w-0 md:block">
                      <span className="block truncate text-sm text-ink-950">{beneficiary.bankName}</span>
                      <span className="mt-0.5 block text-xs tabular-nums text-ink-600">
                        {beneficiary.accountNumberMasked}
                      </span>
                    </span>

                    <span className="flex items-center justify-between gap-2 md:block">
                      <span className="text-xs capitalize text-ink-600">
                        {CATEGORY_LABELS[beneficiary.category] ?? beneficiary.category}
                      </span>
                      <span className="md:hidden">
                        {beneficiary.rule ? (
                          <StatusBadge status={beneficiary.rule.status} />
                        ) : (
                          <Badge tone="neutral">No rule</Badge>
                        )}
                      </span>
                    </span>

                    <span className="hidden justify-end md:flex">
                      <span className="flex items-center gap-2">
                        {beneficiary.rule ? (
                          <StatusBadge status={beneficiary.rule.status} />
                        ) : (
                          <Badge tone="neutral">No rule</Badge>
                        )}
                        <ChevronRight
                          className="h-4 w-4 text-ink-500 transition group-hover:translate-x-0.5 group-hover:text-ink-950"
                          aria-hidden
                        />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="mt-4 flex items-start gap-2.5 rounded-[20px] border border-line bg-white p-4 text-xs leading-relaxed text-ink-600">
        <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
        <p>
          Beneficiary transfers are external and reconciled with the provider. Uncertain outcomes stay
          pending until confirmed — never silently marked failed or retried blindly.
        </p>
      </div>
    </div>
  );
}
