'use client';

import Link from 'next/link';
import { Plus, Wallet as WalletIcon } from 'lucide-react';
import { useTransactions, useWallets } from '@/lib/hooks';
import { ButtonLink, ErrorState, Skeleton } from '@/components/ui';
import { MobileHeader } from '@/components/mobile';
import { DesktopPageHeading } from '@/components/destinations/desktop-heading';
import { DestinationToggle } from '@/components/destinations/destination-toggle';
import { DesktopWalletCard } from '@/components/destinations/wallet-card';
import { MobileWalletCarousel } from '@/components/destinations/mobile-wallet-carousel';
import { DesktopActivityPanel, MobileActivityList } from '@/components/destinations/activity';
import { MobileCtaLink } from '@/components/destinations/mobile-cta';

function DesktopEmptyWallets() {
  return (
    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-line bg-[#f9f9f9] px-6 py-14 text-center">
      <span
        className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700"
        aria-hidden
      >
        <WalletIcon className="h-6 w-6" />
      </span>
      <p className="mt-4 text-xl font-medium text-ink-950">No wallet yet</p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-600">
        You have no wallet to display yet. Create a wallet for savings, rent, bills or a goal — you
        can add a split rule now or later.
      </p>
      <div className="mt-5">
        <ButtonLink href="/wallets/new" icon={<Plus className="h-4 w-4" />}>
          Create Wallet
        </ButtonLink>
      </div>
    </div>
  );
}

function MobileEmptyWallets() {
  return (
    <div className="mt-6 rounded-2xl border border-[#e4e4e4]/60 bg-white px-5 py-10 text-center">
      <span
        className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700"
        aria-hidden
      >
        <WalletIcon className="h-6 w-6" />
      </span>
      <p className="mt-4 text-lg font-semibold text-ink-950">No wallet yet</p>
      <p className="mt-1 text-sm leading-relaxed text-ink-600">
        Create a wallet for savings, rent, bills or a goal — you can add a split rule now or later.
      </p>
      <div className="mt-5 flex justify-center">
        <MobileCtaLink href="/wallets/new" icon={<Plus className="h-5 w-5" aria-hidden />}>
          Create Wallet
        </MobileCtaLink>
      </div>
    </div>
  );
}

export default function WalletsPage() {
  const wallets = useWallets();
  const transactions = useTransactions({ limit: 10 });
  const list = wallets.data ?? [];
  const items = transactions.data?.items ?? [];
  const recentItems = items.slice(0, 5);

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
            <DestinationToggle active="wallets" />
            <ButtonLink href="/wallets/new" icon={<Plus className="h-4 w-4" />}>
              Create Wallet
            </ButtonLink>
          </div>

          {wallets.isLoading ? (
            <div
              className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
              aria-busy="true"
              aria-label="Loading wallets"
            >
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-[290px] rounded-[20px]" />
              ))}
            </div>
          ) : wallets.isError ? (
            <ErrorState onRetry={() => wallets.refetch()} />
          ) : list.length === 0 ? (
            <DesktopEmptyWallets />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {list.map((wallet) => (
                <DesktopWalletCard key={wallet.id} wallet={wallet} />
              ))}
            </div>
          )}

          <div className="mt-5">
            <DesktopActivityPanel
              title="All Wallet Activity"
              transactions={items}
              loading={transactions.isLoading}
              error={transactions.isError}
              onRetry={() => transactions.refetch()}
              viewAllHref="/transactions"
              emptyTitle="No wallet activity yet"
              emptyDescription="Allocations and internal moves will appear here."
            />
          </div>
        </div>
      </div>

      {/* App Design (below lg) */}
      <div className="-mx-4 bg-mobile-canvas px-4 pb-10 lg:hidden">
        <MobileHeader title="Destination" />

        <DestinationToggle active="wallets" />

        {wallets.isLoading ? (
          <div className="mt-5 space-y-4" aria-busy="true" aria-label="Loading wallets">
            <Skeleton className="h-[166px] rounded-[20px]" />
            <Skeleton className="mx-auto h-10 w-[171px] rounded-xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        ) : wallets.isError ? (
          <div className="mt-5">
            <ErrorState onRetry={() => wallets.refetch()} />
          </div>
        ) : list.length === 0 ? (
          <MobileEmptyWallets />
        ) : (
          <>
            <div className="mt-5">
              <MobileWalletCarousel wallets={list} />
            </div>

            <div className="mt-4 flex justify-center">
              <MobileCtaLink href="/wallets/new" icon={<Plus className="h-5 w-5" aria-hidden />}>
                Create Wallet
              </MobileCtaLink>
            </div>

            <section className="mt-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-medium text-ink-950">Recent Activity</h2>
                <Link
                  href="/transactions"
                  className="text-sm font-medium text-brand-700 hover:underline"
                >
                  See all
                </Link>
              </div>
              <div className="mt-4 rounded-2xl border border-[#e4e4e4]/60 bg-white p-3">
                <MobileActivityList
                  transactions={recentItems}
                  loading={transactions.isLoading}
                  error={transactions.isError}
                  onRetry={() => transactions.refetch()}
                  emptyTitle="No activity yet"
                  emptyDescription="Allocations and transfers will appear here."
                />
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
