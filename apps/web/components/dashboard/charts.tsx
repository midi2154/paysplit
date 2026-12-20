'use client';

import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatMinor, type SplitExecution } from '@paysplit/shared';
import { activityDate, compactMoney } from './format';
import { cn } from '@/components/ui';

/* ------------------------------------------------------------------ */
/* Salary Partition donut                                              */
/* ------------------------------------------------------------------ */

export function PartitionRing({
  walletAllocated,
  beneficiaryAllocated,
  remaining,
  inFlight = 0n,
  size = 200,
  centerLabel = 'Salary Remaining',
  centerValue,
  percentLeft,
}: {
  walletAllocated: bigint;
  beneficiaryAllocated: bigint;
  remaining: bigint;
  inFlight?: bigint;
  size?: number;
  centerLabel?: string;
  centerValue?: string;
  percentLeft?: number | null;
}) {
  const total = walletAllocated + beneficiaryAllocated + remaining + inFlight;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const arc = (value: bigint) => (total > 0n ? (Number(value) / Number(total)) * circumference : 0);

  const segments = [
    { value: walletAllocated, color: '#33A7F5', label: 'Wallets' },
    { value: beneficiaryAllocated, color: '#171918', label: 'Beneficiaries' },
    { value: inFlight, color: '#85CAF9', label: 'In flight' },
  ].filter((segment) => segment.value > 0n);

  let offset = 0;
  const rings = segments.map((segment) => {
    const length = arc(segment.value);
    const current = { ...segment, length, offset };
    offset += length;
    return current;
  });

  const pct =
    percentLeft === undefined
      ? total > 0n
        ? Number((remaining * 100n) / total)
        : null
      : percentLeft;

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Salary partition: ${formatMinor(walletAllocated)} to wallets, ${formatMinor(
        beneficiaryAllocated,
      )} to beneficiaries, ${formatMinor(remaining)} remaining in the salary account${
        inFlight > 0n ? `, ${formatMinor(inFlight)} in flight` : ''
      }.`}
    >
      <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden>
        <circle cx="100" cy="100" r={radius} fill="none" stroke="#EBEBEB" strokeWidth="16" />
        {rings.map((ring) => (
          <circle
            key={ring.label}
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke={ring.color}
            strokeWidth="16"
            strokeLinecap={rings.length > 1 ? 'butt' : 'round'}
            strokeDasharray={`${Math.max(0, ring.length - (rings.length > 1 ? 1.5 : 0))} ${circumference}`}
            strokeDashoffset={-ring.offset}
            transform="rotate(-90 100 100)"
          />
        ))}
        <circle
          cx="100"
          cy="100"
          r="64"
          fill="#FFFFFF"
          stroke="#CACACA"
          strokeWidth="1"
          strokeDasharray="5 5"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-8 text-center">
        <span className="text-[10px] font-medium leading-tight text-ink-950">{centerLabel}</span>
        <span className="font-display text-[22px] font-semibold leading-none tracking-tight text-ink-950">
          {centerValue ?? formatMinor(remaining)}
        </span>
        <span className="text-[10px] font-medium text-[#137A2A]">
          {pct === null ? '—' : `${pct}%`} Left
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Salary Allocation & Split Cash Flow bar chart                       */
/* ------------------------------------------------------------------ */

function chartDay(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

function fullDay(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

export function SplitCashFlowChart({
  executions,
  periodLabel,
  compact = false,
}: {
  executions: SplitExecution[];
  periodLabel: string;
  compact?: boolean;
}) {
  const ordered = useMemo(() => [...executions].reverse(), [executions]);
  const bars = useMemo(
    () =>
      ordered.map((execution) => ({
        execution,
        wallet: BigInt(execution.totalWallet || '0'),
        beneficiary: BigInt(execution.totalBeneficiary || '0'),
      })),
    [ordered],
  );

  const [active, setActive] = useState<number | null>(
    bars.length > 0 ? bars.length - 1 : null,
  );
  const activeIndex = active !== null && active < bars.length ? active : bars.length > 0 ? bars.length - 1 : null;
  const activeBar = activeIndex !== null ? bars[activeIndex] : null;

  const max = bars.reduce((highest, bar) => {
    const value = bar.wallet > bar.beneficiary ? bar.wallet : bar.beneficiary;
    return value > highest ? value : highest;
  }, 0n);
  const maxNumber = max > 0n ? Number(max) : 1;

  const total = executions.reduce((sum, execution) => sum + BigInt(execution.totalAllocated || '0'), 0n);
  const ticks = [1, 0.5, 0, -0.5, -1].map((ratio) => {
    if (max === 0n) return 0n;
    const value = BigInt(Math.round(Number(max) * Math.abs(ratio)));
    return ratio < 0 ? -value : value;
  });

  return (
    <section className={cn('flex min-w-0 flex-col', compact ? 'gap-4' : 'gap-5')}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className={cn('text-ink-950', compact ? 'text-sm' : 'text-base')}>
            Salary Allocation &amp; Split Cash Flow
          </h2>
          <p
            className={cn(
              'mt-2 font-display font-medium leading-none text-ink-950',
              compact ? 'text-[28px]' : 'text-[32px]',
            )}
          >
            {formatMinor(total)}
          </p>
          <p className="mt-2 text-xs text-ink-600">
            {executions.length === 0
              ? 'No split executions yet'
              : `Across your last ${executions.length} split execution${executions.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className={cn('flex flex-wrap items-center gap-x-5 gap-y-3', compact && 'flex-col items-start gap-3')}>
          <div className="flex items-center gap-4 text-sm text-ink-950">
            <span className="inline-flex items-center gap-2">
              <span className="h-[7px] w-[7px] rounded-full bg-brand-500" aria-hidden />
              Wallets
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-[7px] w-[7px] rounded-full bg-ink-950" aria-hidden />
              Beneficiaries
            </span>
          </div>
          <span className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-[#FAF9F6] px-4 text-sm text-ink-950">
            {periodLabel}
            <ChevronDown className="h-4 w-4 text-ink-600" aria-hidden />
          </span>
        </div>
      </div>

      {bars.length === 0 ? (
        <div
          className={cn(
            'relative flex items-center justify-center overflow-hidden rounded-lg border-b border-l border-line',
            compact ? 'h-[280px]' : 'h-[298px]',
          )}
          role="img"
          aria-label="No cash flow data yet"
        >
          <div className="absolute inset-0 flex flex-col justify-between py-0" aria-hidden>
            {[0, 1, 2, 3, 4].map((line) => (
              <div
                key={line}
                className={cn(
                  'border-t',
                  line === 2 ? 'border-dashed border-ink-600/50' : 'border-[#F1F1F1]',
                )}
              />
            ))}
          </div>
          <div className="relative flex flex-col items-center gap-2 px-6 text-center">
            {compact ? (
              <svg width="120" height="70" viewBox="0 0 120 70" fill="none" aria-hidden>
                <circle cx="24" cy="14" r="4" fill="#9A9A9A" />
                <rect x="34" y="10" width="34" height="8" rx="4" fill="#EFEFEF" />
                <circle cx="24" cy="56" r="4" fill="#9A9A9A" />
                <rect x="34" y="52" width="34" height="8" rx="4" fill="#EFEFEF" />
                <rect x="14" y="30" width="76" height="10" rx="5" fill="#EBEBEB" />
                <circle cx="24" cy="35" r="4" fill="#7C7C7C" />
                <rect x="34" y="32" width="24" height="6" rx="3" fill="#D7D7D7" />
              </svg>
            ) : null}
            <p className="text-base font-medium text-ink-600">No Information Yet</p>
            <p className="max-w-xs text-xs leading-relaxed text-ink-600">
              Your salary allocation and split cash flow will appear after your first split.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-3">
            <div
              className="flex h-[298px] w-8 shrink-0 flex-col justify-between py-0 text-right text-[11px] tabular-nums text-ink-600"
              aria-hidden
            >
              {ticks.map((tick, index) => (
                <span key={index} className="-translate-y-1/2 first:translate-y-0 last:-translate-y-full">
                  {compactMoney(tick)}
                </span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              <div
                className="relative h-[298px] overflow-visible rounded-bl-lg border-b border-l border-line"
                role="group"
                aria-label="Split cash flow by execution. Use the bars to read each execution's wallet and beneficiary split."
              >
                {[0, 1, 2, 3, 4].map((line) => (
                  <div
                    key={line}
                    className={cn(
                      'pointer-events-none absolute inset-x-0',
                      line === 2
                        ? 'top-1/2 border-t border-dashed border-ink-600/50'
                        : 'border-t border-[#F1F1F1]',
                    )}
                    style={line === 2 ? undefined : { top: `${(line / 4) * 100}%` }}
                    aria-hidden
                  />
                ))}

                <div className="relative flex h-full">
                  {bars.map((bar, index) => {
                    const walletHeight = maxNumber > 0 ? (Number(bar.wallet) / maxNumber) * 50 : 0;
                    const beneficiaryHeight =
                      maxNumber > 0 ? (Number(bar.beneficiary) / maxNumber) * 50 : 0;
                    const selected = index === activeIndex;
                    return (
                      <button
                        key={bar.execution.id}
                        type="button"
                        onMouseEnter={() => setActive(index)}
                        onFocus={() => setActive(index)}
                        onClick={() => setActive(index)}
                        aria-pressed={selected}
                        aria-label={`${chartDay(bar.execution.createdAt)}: ${formatMinor(
                          bar.wallet,
                        )} to wallets, ${formatMinor(bar.beneficiary)} to beneficiaries`}
                        className={cn(
                          'group relative h-full min-w-0 flex-1 cursor-pointer border-l border-dashed border-[#F1F1F1] first:border-l-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                          selected && 'z-10',
                        )}
                      >
                        {selected ? (
                          <span
                            className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-ink-600/60"
                            aria-hidden
                          />
                        ) : null}

                        {bar.wallet > 0n ? (
                          <span
                            className={cn(
                              'pointer-events-none absolute bottom-1/2 left-1/2 flex w-[62%] max-w-[64px] -translate-x-1/2 flex-col overflow-hidden rounded-t-[16px]',
                              selected ? 'bg-brand-500' : 'bg-gradient-to-b from-[#EAF6FF] to-[#FFFFFF00]',
                            )}
                            style={{ height: `${Math.max(walletHeight, 1.2)}%` }}
                            aria-hidden
                          >
                            <span className="h-[2px] w-full shrink-0 bg-brand-500" />
                          </span>
                        ) : null}

                        {bar.beneficiary > 0n ? (
                          <span
                            className={cn(
                              'pointer-events-none absolute left-1/2 top-1/2 flex w-[62%] max-w-[64px] -translate-x-1/2 flex-col justify-end overflow-hidden rounded-b-[16px]',
                              selected ? 'bg-[#191A19]' : 'bg-gradient-to-t from-[#F4F4F3] to-[#FFFFFF00]',
                            )}
                            style={{ height: `${Math.max(beneficiaryHeight, 1.2)}%` }}
                            aria-hidden
                          >
                            <span className="mt-auto h-[2px] w-full shrink-0 bg-ink-950" />
                          </span>
                        ) : null}

                        {selected ? (
                          <span
                            className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-brand-500 bg-[#D6EFFF]"
                            aria-hidden
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {!compact && activeBar && activeIndex !== null ? (
                  <div
                    className="pointer-events-none absolute top-6 z-20 w-[166px] rounded-xl border border-line bg-white p-3 shadow-sm"
                    style={{
                      left: `clamp(0px, calc(${((activeIndex + 0.5) / bars.length) * 100}% + 10px), calc(100% - 172px))`,
                    }}
                    aria-hidden
                  >
                    <p className="text-xs text-ink-600">{fullDay(activeBar.execution.createdAt)}</p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <span className="h-[7px] w-[7px] rounded-full bg-brand-500" />
                      <span className="text-sm font-medium text-ink-950">
                        +{formatMinor(activeBar.wallet)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="h-[7px] w-[7px] rounded-full bg-ink-950" />
                      <span className="text-sm font-medium text-ink-950">
                        -{formatMinor(activeBar.beneficiary)}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 flex" aria-hidden>
                {bars.map((bar) => (
                  <span
                    key={bar.execution.id}
                    className="min-w-0 flex-1 truncate text-center text-xs text-ink-600"
                  >
                    {chartDay(bar.execution.createdAt)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <ul className="sr-only">
            {bars.map((bar) => (
              <li key={bar.execution.id}>
                {activityDate(bar.execution.createdAt)}: {formatMinor(bar.wallet)} to wallets,{' '}
                {formatMinor(bar.beneficiary)} to beneficiaries.
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
