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
  suffix,
  suffixClassName,
}: {
  walletAllocated: bigint;
  beneficiaryAllocated: bigint;
  remaining: bigint;
  inFlight?: bigint;
  size?: number;
  centerLabel?: string;
  centerValue?: string;
  percentLeft?: number | null;
  /** Text after the percentage, e.g. "Left" or "Left for Living". */
  suffix?: string;
  suffixClassName?: string;
}) {
  const total = walletAllocated + beneficiaryAllocated + remaining + inFlight;
  const radius = 86;
  const stroke = 16;
  const circumference = 2 * Math.PI * radius;

  // Figma order, clockwise from 12 o'clock: beneficiaries (ink) → remaining
  // (light grey) → wallets (blue) → in-flight (pale blue). The ring starts at
  // the top and sweeps clockwise; the pie is the same shape, rotated -90°.
  const segments = [
    { value: beneficiaryAllocated, color: '#171918', label: 'Beneficiaries' },
    { value: remaining, color: '#E7E7E7', label: 'Remaining' },
    { value: walletAllocated, color: '#33A7F5', label: 'Wallets' },
    { value: inFlight, color: '#85CAF9', label: 'In flight' },
  ].filter((segment) => segment.value > 0n);

  // A visible gap between arcs comes from trimming each arc (round caps add
  // half the stroke back on each end).
  const gap = 4;
  const trim = segments.length > 1 ? stroke + gap : 0;

  let cursor = 0;
  const arcs = segments.map((segment) => {
    const share = (Number(segment.value) / Number(total)) * circumference;
    const draw = Math.max(share - trim, 0.5);
    const arc = {
      ...segment,
      length: draw,
      offset: -(cursor + trim / 2),
    };
    cursor += share;
    return arc;
  });

  const pct =
    percentLeft === undefined
      ? total > 0n
        ? Number((remaining * 100n) / total)
        : null
      : percentLeft;
  const suffixText = suffix ?? 'Left';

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
        {total === 0n ? (
          <circle cx="100" cy="100" r={radius} fill="none" stroke="#E7E7E7" strokeWidth={stroke} />
        ) : null}
        {arcs.map((arc) => (
          <circle
            key={arc.label}
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke={arc.color}
            strokeWidth={stroke}
            strokeLinecap={arcs.length > 1 ? 'round' : 'butt'}
            strokeDasharray={`${arc.length} ${circumference}`}
            strokeDashoffset={arc.offset}
            transform="rotate(-90 100 100)"
          />
        ))}
        <circle
          cx="100"
          cy="100"
          r="72"
          fill="#FFFFFF"
          stroke="#CACACA"
          strokeWidth="1"
          strokeDasharray="4 5"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-9 text-center">
        <span className="text-[11px] font-medium leading-[13px] text-ink-950">{centerLabel}</span>
        <span className="font-display text-[25px] font-bold leading-none tracking-tight text-ink-950">
          {centerValue ?? formatMinor(remaining)}
        </span>
        <span className={cn('text-[11px] font-medium', suffixClassName ?? 'text-[#1b7f2a]')}>
          {pct === null ? '—' : `${pct}%`} {suffixText}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Salary Allocation & Split Cash Flow bar chart                       */
/* ------------------------------------------------------------------ */

function fullDay(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

function desktopAxis(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    year: '2-digit',
    timeZone: 'Africa/Lagos',
  })
    .format(new Date(value))
    .replace(/\s+/g, ' ');
}

function mobileAxis(value: string): { month: string; year: string } {
  const date = new Date(value);
  return {
    month: new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'Africa/Lagos' }).format(date),
    year: new Intl.DateTimeFormat('en-GB', { year: '2-digit', timeZone: 'Africa/Lagos' }).format(date),
  };
}

/** Round max/3 up to a "nice" minor-unit step (1, 2, 2.5, 5 × 10^n). */
function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const candidate = [1, 2, 2.5, 5, 10].find((n) => normalized <= n) ?? 10;
  return Math.round(candidate * magnitude);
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
  const activeIndex =
    active !== null && active < bars.length ? active : bars.length > 0 ? bars.length - 1 : null;
  const activeBar = activeIndex !== null ? bars[activeIndex] : null;

  const max = bars.reduce((highest, bar) => {
    const value = bar.wallet > bar.beneficiary ? bar.wallet : bar.beneficiary;
    return value > highest ? value : highest;
  }, 0n);
  const step = max > 0n ? niceStep(Math.max(1, Math.round(Number(max) / 3))) : 1;
  const scaleMax = step * 3;
  // Top → bottom: +max, +2/3, +1/3, 0, −1/3, −2/3, −max.
  const ticks = [3, 2, 1, 0, -1, -2, -3].map((n) => BigInt(step * n));
  const total = executions.reduce((sum, execution) => sum + BigInt(execution.totalAllocated || '0'), 0n);
  const plotHeight = compact ? 270 : 298;
  const barWidth = compact ? 'w-[74%] max-w-[48px]' : 'w-[80%] max-w-[77px]';

  return (
    <section className={cn('flex min-w-0 flex-col', compact ? 'gap-3' : 'gap-4')}>
      <div
        className={cn(
          'flex flex-col gap-3',
          compact ? '' : 'sm:flex-row sm:items-start sm:justify-between',
        )}
      >
        <div className="min-w-0">
          <h2 className={cn('text-ink-950', compact ? 'text-sm leading-5' : 'text-base leading-5')}>
            Salary Allocation &amp; Split Cash Flow
          </h2>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p
              className={cn(
                'font-display font-bold leading-none tracking-tight text-ink-950',
                compact ? 'text-[28px]' : 'text-[32px]',
              )}
            >
              {formatMinor(total)}
            </p>
            <p className="text-xs text-ink-600">
              {executions.length === 0
                ? 'No split executions yet'
                : `Across your last ${executions.length} split execution${executions.length === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>

        <div
          className={cn(
            'flex flex-wrap items-center',
            compact ? 'gap-x-4 gap-y-2' : 'gap-x-5 sm:pt-0.5',
          )}
        >
          <div
            className={cn(
              'flex items-center text-ink-950',
              compact ? 'gap-4 text-[11px]' : 'gap-[18px] text-sm',
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn('rounded-full bg-brand-500', compact ? 'h-[6px] w-[6px]' : 'h-[7px] w-[7px]')}
                aria-hidden
              />
              Wallets
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn('rounded-full bg-ink-950', compact ? 'h-[6px] w-[6px]' : 'h-[7px] w-[7px]')}
                aria-hidden
              />
              {compact ? 'Recipient/Beneficiaries' : 'Beneficiaries'}
            </span>
          </div>
          <button
            type="button"
            disabled
            title="Cash flow totals cover the current statement period"
            className={cn(
              'inline-flex cursor-default items-center gap-2 rounded-[10px] border border-line bg-white px-4 text-sm text-ink-950 disabled:opacity-100',
              compact ? 'h-9' : 'h-10',
            )}
          >
            {periodLabel}
            <ChevronDown className="h-4 w-4 text-ink-600" aria-hidden />
          </button>
        </div>
      </div>

      {bars.length === 0 ? (
        <div
          className="relative flex items-center justify-center overflow-hidden rounded-lg border-b border-l border-line"
          style={{ height: plotHeight }}
          role="img"
          aria-label="No cash flow data yet"
        >
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden>
            {[0, 1, 2, 3, 4, 5, 6].map((line) => (
              <div
                key={line}
                className={cn(
                  'border-t',
                  line === 3 ? 'border-dashed border-ink-600/60' : 'border-[#F1F1F1]',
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
          <div className="flex gap-2.5">
            <div
              className="relative w-7 shrink-0 text-right text-[10px] tabular-nums text-ink-600"
              style={{ height: plotHeight }}
              aria-hidden
            >
              {ticks.map((tick, index) => (
                <span
                  key={index}
                  className="absolute right-0 -translate-y-1/2 leading-none"
                  style={{ top: `${(index / 6) * 100}%` }}
                >
                  {compactMoney(tick)}
                </span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              <div
                className="relative box-content border-b border-l border-line"
                style={{ height: plotHeight }}
                role="group"
                aria-label="Split cash flow by execution. Use the bars to read each execution's wallet and beneficiary split."
              >
                {/* Horizontal grid: 7 lines, the middle one is the dashed zero line */}
                {[0, 1, 2, 3, 4, 5, 6].map((line) => (
                  <div
                    key={`h-${line}`}
                    className={cn(
                      'pointer-events-none absolute inset-x-0',
                      line === 3
                        ? 'border-t border-dashed border-ink-600/70'
                        : 'border-t border-[#F1F1F1]',
                    )}
                    style={{ top: `${(line / 6) * 100}%` }}
                    aria-hidden
                  />
                ))}
                {/* Vertical dashed separators at every slot boundary */}
                {bars.map((bar, index) => (
                  <div
                    key={`v-${bar.execution.id}`}
                    className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#E5E5E5]"
                    style={{ left: `${((index + 1) / bars.length) * 100}%` }}
                    aria-hidden
                  />
                ))}

                <div className="relative flex h-full">
                  {bars.map((bar, index) => {
                    const walletHeight = (Number(bar.wallet) / scaleMax) * 50;
                    const beneficiaryHeight = (Number(bar.beneficiary) / scaleMax) * 50;
                    const selected = index === activeIndex;
                    return (
                      <button
                        key={bar.execution.id}
                        type="button"
                        onMouseEnter={() => setActive(index)}
                        onFocus={() => setActive(index)}
                        onClick={() => setActive(index)}
                        aria-pressed={selected}
                        aria-label={`${activityDate(bar.execution.createdAt)}: ${formatMinor(
                          bar.wallet,
                        )} to wallets, ${formatMinor(bar.beneficiary)} to beneficiaries`}
                        className={cn(
                          'group relative h-full min-w-0 flex-1 cursor-pointer focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                          selected && 'z-10',
                        )}
                      >
                        {selected ? (
                          <span
                            className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-ink-700/80"
                            aria-hidden
                          />
                        ) : null}

                        {bar.wallet > 0n ? (
                          <span
                            className={cn(
                              'pointer-events-none absolute bottom-1/2 left-1/2 flex -translate-x-1/2 flex-col overflow-hidden',
                              barWidth,
                              selected
                                ? 'rounded-[10px] bg-brand-500'
                                : 'rounded-t-[12px] bg-gradient-to-b from-[#E4F3FF] to-[#FFFFFF00]',
                            )}
                            style={{ height: `${Math.max(walletHeight, 1.5)}%` }}
                            aria-hidden
                          >
                            {!selected ? (
                              <span className="h-[2px] w-full shrink-0 rounded-full bg-brand-500" />
                            ) : null}
                          </span>
                        ) : null}

                        {bar.beneficiary > 0n ? (
                          <span
                            className={cn(
                              'pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 flex-col justify-end overflow-hidden',
                              barWidth,
                              selected
                                ? 'rounded-b-[10px] bg-ink-950'
                                : 'rounded-b-[12px] bg-gradient-to-t from-[#EFEFED] to-[#FFFFFF00]',
                            )}
                            style={{ height: `${Math.max(beneficiaryHeight, 1.5)}%` }}
                            aria-hidden
                          >
                            {!selected ? (
                              <span className="mt-auto h-[2px] w-full shrink-0 rounded-full bg-ink-950" />
                            ) : null}
                          </span>
                        ) : null}

                        {selected ? (
                          <span
                            className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-brand-500 bg-white"
                            aria-hidden
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {!compact && activeBar && activeIndex !== null ? (
                  <div
                    className="pointer-events-none absolute top-9 z-20 w-[166px] rounded-xl border border-line bg-white p-3 shadow-sm"
                    style={{
                      left: `clamp(0px, calc(${((activeIndex + 0.5) / bars.length) * 100}% + 10px), calc(100% - 172px))`,
                    }}
                    aria-hidden
                  >
                    <p className="text-xs text-ink-600">{fullDay(activeBar.execution.createdAt)}</p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <span className="h-[7px] w-[7px] rounded-full bg-brand-500" />
                      <span className="text-sm font-medium tabular-nums text-ink-950">
                        +{formatMinor(activeBar.wallet)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="h-[7px] w-[7px] rounded-full bg-ink-950" />
                      <span className="text-sm font-medium tabular-nums text-ink-950">
                        {activeBar.beneficiary > 0n ? '-' : ''}
                        {formatMinor(activeBar.beneficiary)}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 flex" aria-hidden>
                {bars.map((bar) => {
                  if (compact) {
                    const axis = mobileAxis(bar.execution.createdAt);
                    return (
                      <span
                        key={bar.execution.id}
                        className="flex min-w-0 flex-1 flex-col items-center text-xs leading-4 text-ink-600"
                      >
                        <span>{axis.month}</span>
                        <span>{axis.year}</span>
                      </span>
                    );
                  }
                  return (
                    <span
                      key={bar.execution.id}
                      className="min-w-0 flex-1 truncate text-center text-sm text-ink-600"
                    >
                      {desktopAxis(bar.execution.createdAt)}
                    </span>
                  );
                })}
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
