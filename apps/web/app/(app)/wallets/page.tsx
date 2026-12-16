'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronRight, Plus, Target, Wallet as WalletIcon } from 'lucide-react';
import { CATEGORY_LABELS, formatMinor } from '@paysplit/shared';
import { useWallets } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  ErrorState,
  PageHeader,
  PageSkeleton,
  Progress,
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

function EmptyDestinations({ action }: { action: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[24px] border border-line bg-white px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600" aria-hidden>
        <WalletIcon className="h-6 w-6" />
      </span>
      <p className="mt-4 text-xl font-medium text-ink-950">No wallet yet</p>
      <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-ink-950">
        You have no wallet to display yet. Create a wallet for savings, rent, bills or a goal — you can
        add a split rule now or later.
      </p>
      <div className="mt-5">{action}</div>
    </div>
  );
}

export default function WalletsPage() {
  const wallets = useWallets();
  const count = wallets.data?.length ?? 0;

  return (
    <div>
      <PageHeader
        title="Destinations"
        description="Money from every split lands in a destination: an internal wallet you hold, or a beneficiary’s bank account. Targets are informational and never lock your funds."
        actions={
          <ButtonLink href="/wallets/new" icon={<Plus className="h-4 w-4" />}>
            Create wallet
          </ButtonLink>
        }
      />

      <DestinationTabs active="wallets" />

      {wallets.isLoading ? (
        <PageSkeleton />
      ) : wallets.isError ? (
        <ErrorState onRetry={() => wallets.refetch()} />
      ) : count === 0 ? (
        <EmptyDestinations
          action={
            <ButtonLink href="/wallets/new" icon={<Plus className="h-4 w-4" />}>
              Create a wallet
            </ButtonLink>
          }
        />
      ) : (
        <section className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <h2 className="text-lg text-ink-950">Wallets</h2>
            <span className="text-sm text-ink-600">
              {count} wallet{count === 1 ? '' : 's'}
            </span>
          </div>

          <div className="overflow-hidden rounded-[20px] border border-line bg-white">
            <div className="hidden grid-cols-[minmax(0,1fr)_160px_200px_150px] gap-4 border-b border-line px-4 py-3 text-xs text-ink-600 md:grid">
              <span>Wallet</span>
              <span>Balance</span>
              <span>Target</span>
              <span className="text-right">Status</span>
            </div>
            <ul className="divide-y divide-line">
              {wallets.data!.map((wallet) => (
                <li key={wallet.id}>
                  <Link
                    href={`/wallets/${wallet.id}`}
                    aria-label={`Open wallet ${wallet.name}`}
                    className="group grid grid-cols-1 gap-3 px-4 py-4 transition hover:bg-ink-50 md:grid-cols-[minmax(0,1fr)_160px_200px_150px] md:items-center md:gap-4"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"
                        aria-hidden
                      >
                        <WalletIcon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink-950">
                          {wallet.name}
                        </span>
                        <span className="mt-0.5 block truncate text-xs capitalize text-ink-600">
                          {CATEGORY_LABELS[wallet.category] ?? wallet.category}
                          {wallet.rule ? ` · ${wallet.rule.name}` : ' · No split rule'}
                        </span>
                      </span>
                    </span>

                    <span className="flex items-center justify-between gap-2 md:block">
                      <span className="text-xs text-ink-600 md:hidden">Balance</span>
                      <span className="text-sm font-medium tabular-nums text-ink-950">
                        {formatMinor(wallet.balance)}
                      </span>
                    </span>

                    <span className="block">
                      {wallet.targetAmount ? (
                        <Progress
                          value={BigInt(wallet.balance)}
                          max={BigInt(wallet.targetAmount)}
                          label={`of ${formatMinor(wallet.targetAmount)}`}
                        />
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-ink-600">
                          <Target className="h-3.5 w-3.5" aria-hidden /> No target set
                        </span>
                      )}
                    </span>

                    <span className="flex items-center justify-between gap-2 md:justify-end">
                      {wallet.rule ? (
                        <StatusBadge status={wallet.rule.status} />
                      ) : (
                        <Badge tone="neutral">No rule</Badge>
                      )}
                      <ChevronRight
                        className="h-4 w-4 text-ink-500 transition group-hover:translate-x-0.5 group-hover:text-ink-950"
                        aria-hidden
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="mt-4 flex items-start gap-2.5 rounded-[20px] border border-line bg-white p-4 text-xs leading-relaxed text-ink-600">
        <WalletIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
        <p>
          Wallet balances are derived from the double-entry ledger. A wallet can hold at most one split
          rule and receives funds only while that rule is active.
        </p>
      </div>
    </div>
  );
}
