'use client';

import Link from 'next/link';
import { ArrowRight, Plus, Target, Wallet as WalletIcon } from 'lucide-react';
import { CATEGORY_LABELS, formatMinor } from '@paysplit/shared';
import { useWallets } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  Progress,
  StatusBadge,
} from '@/components/ui';

export default function WalletsPage() {
  const wallets = useWallets();

  return (
    <div>
      <PageHeader
        title="Wallets"
        description="Internal savings destinations. Targets are informational and never lock your funds."
        actions={
          <ButtonLink href="/wallets/new" icon={<Plus className="h-4 w-4" />}>
            New wallet
          </ButtonLink>
        }
      />
      {wallets.isLoading ? (
        <PageSkeleton />
      ) : wallets.isError ? (
        <ErrorState onRetry={() => wallets.refetch()} />
      ) : wallets.data!.length === 0 ? (
        <EmptyState
          icon={<WalletIcon className="h-6 w-6" />}
          title="No wallets yet"
          description="Create a wallet for savings, rent, bills or a goal. You can save it now and add a split rule later."
          action={
            <ButtonLink href="/wallets/new" icon={<Plus className="h-4 w-4" />}>
              Create your first wallet
            </ButtonLink>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {wallets.data!.map((wallet) => (
            <Card key={wallet.id} className="flex flex-col p-5 transition hover:border-brand-200">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <WalletIcon className="h-5 w-5" aria-hidden />
                </span>
                {wallet.rule ? <StatusBadge status={wallet.rule.status} /> : <Badge tone="neutral">No rule</Badge>}
              </div>
              <Link href={`/wallets/${wallet.id}`} className="mt-4 block">
                <h2 className="text-base font-semibold text-ink-950">{wallet.name}</h2>
                <p className="text-xs capitalize text-ink-600">{CATEGORY_LABELS[wallet.category] ?? wallet.category}</p>
              </Link>
              <p className="mt-4 text-2xl font-semibold tabular-nums text-ink-950">{formatMinor(wallet.balance)}</p>
              {wallet.targetAmount ? (
                <div className="mt-3">
                  <Progress
                    value={BigInt(wallet.balance)}
                    max={BigInt(wallet.targetAmount)}
                    label={`of ${formatMinor(wallet.targetAmount)}`}
                  />
                </div>
              ) : (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-600">
                  <Target className="h-3.5 w-3.5" /> No target set
                </p>
              )}
              <div className="mt-4 flex items-center justify-between border-t border-ink-950/5 pt-4 text-xs text-ink-600">
                <span>Allocated {formatMinor(wallet.totalAllocated)}</span>
                <Link href={`/wallets/${wallet.id}`} className="inline-flex items-center gap-1 font-semibold text-brand-700">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
