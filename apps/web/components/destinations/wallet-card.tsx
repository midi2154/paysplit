'use client';

import Link from 'next/link';
import { ArrowRight, Target } from 'lucide-react';
import { CATEGORY_LABELS, type Wallet } from '@paysplit/shared';
import { cn } from '@/lib/cn';
import {
  accentFor,
  formatCardDate,
  formatMoney,
  progressPercent,
  WalletGlyph,
} from './wallet-visual';

/** Striped progress track with a glass thumb, matching the destination cards. */
export function TargetProgressBar({
  balance,
  target,
  size = 'md',
}: {
  balance: string;
  target: string;
  size?: 'sm' | 'md';
}) {
  const percent = progressPercent(balance, target);
  const knob = size === 'sm' ? 24 : 41;
  const knobHalf = knob / 2;
  return (
    <div
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${percent}% of target ${formatMoney(target)}`}
      className={cn(
        'relative w-full rounded-[8px] bg-[#ECECEC]',
        size === 'sm' ? 'h-[17px] rounded-[7px]' : 'h-[26px]',
      )}
    >
      {percent > 0 ? (
        <div
          className={cn('h-full', size === 'sm' ? 'rounded-[7px]' : 'rounded-[8px]')}
          style={{
            width: `${percent}%`,
            background:
              'repeating-linear-gradient(135deg, #272727 0px, #272727 3px, #121212 3px, #121212 6px)',
          }}
        />
      ) : null}
      <span
        aria-hidden
        className="absolute top-1/2 -translate-y-1/2 rounded-full border border-[#121212] bg-white/55 shadow-[0_0_2px_rgba(0,0,0,0.25)] backdrop-blur-[2px]"
        style={{
          width: knob,
          height: knob,
          left: `clamp(0px, calc(${percent}% - ${knobHalf}px), calc(100% - ${knob}px))`,
        }}
      />
    </div>
  );
}

function TargetBlock({
  wallet,
  size,
}: {
  wallet: Wallet;
  size: 'sm' | 'md';
}) {
  if (!wallet.targetAmount) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-600">
        <Target className="h-3.5 w-3.5" aria-hidden /> No target set
      </span>
    );
  }
  const percent = progressPercent(wallet.balance, wallet.targetAmount);
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <span
          className={cn(
            'truncate text-xs text-ink-600',
            size === 'sm' ? 'font-medium' : 'font-medium',
          )}
        >
          Target: {formatMoney(wallet.targetAmount)}
        </span>
        <span className="text-xs font-semibold text-ink-950">{percent}%</span>
      </div>
      <div className={cn(size === 'sm' ? 'mt-1' : 'mt-2')}>
        <TargetProgressBar balance={wallet.balance} target={wallet.targetAmount} size={size} />
      </div>
    </div>
  );
}

/** Desktop destination wallet card (Web App design). */
export function DesktopWalletCard({ wallet }: { wallet: Wallet }) {
  const accent = accentFor(wallet.category);
  return (
    <Link
      href={`/wallets/${wallet.id}`}
      aria-label={`Open wallet ${wallet.name}`}
      className="group flex flex-col rounded-[20px] border border-[#e4e4e4]/50 p-[30px] transition hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      style={{
        background: `linear-gradient(180deg, ${accent.tint} 0%, rgba(255,255,255,0) 100%), #ffffff`,
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-[9px]">
          <WalletGlyph category={wallet.category} size="lg" />
          <span className="min-w-0">
            <span className="block truncate text-base font-medium text-ink-950">{wallet.name}</span>
            <span className="mt-1 block truncate text-xs text-ink-600">
              {CATEGORY_LABELS[wallet.category] ?? wallet.category}
            </span>
          </span>
        </div>
        <span className="shrink-0 text-[28px] leading-none tabular-nums text-ink-950">
          {formatMoney(wallet.balance)}
        </span>
      </div>

      <div className="mt-[34px]">
        <TargetBlock wallet={wallet} size="md" />
      </div>

      <div className="mt-auto pt-[34px]">
        <div className="border-t border-dashed border-[#E7E7F4] pt-5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-ink-600">Created: {formatCardDate(wallet.createdAt)}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-xs font-medium text-ink-950 transition group-hover:gap-2.5">
              View wallet <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/** Horizontally scrolling wallet card from the mobile Destination screen. */
export function MobileWalletCard({ wallet }: { wallet: Wallet }) {
  const accent = accentFor(wallet.category);
  return (
    <Link
      href={`/wallets/${wallet.id}`}
      aria-label={`Open wallet ${wallet.name}`}
      className="flex w-[336px] shrink-0 snap-center flex-col rounded-[20px] border border-white/70 p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      style={{
        background: `linear-gradient(180deg, ${accent.tint} 14%, rgba(255,255,255,0) 100%), #ffffff`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <WalletGlyph category={wallet.category} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-ink-950">{wallet.name}</span>
            <span className="mt-1 block truncate text-xs text-ink-600">
              {CATEGORY_LABELS[wallet.category] ?? wallet.category}
            </span>
          </span>
        </div>
        <span className="shrink-0 text-[18px] leading-[22px] tabular-nums text-ink-950">
          {formatMoney(wallet.balance)}
        </span>
      </div>

      <div className="mt-5">
        <TargetBlock wallet={wallet} size="sm" />
      </div>

      <div className="mt-3 border-t border-dashed border-[#E7E7F4] pt-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-600">Created: {formatCardDate(wallet.createdAt)}</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-950">
            View wallet <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
