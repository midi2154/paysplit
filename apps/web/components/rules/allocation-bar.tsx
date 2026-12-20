'use client';

import { formatMinor } from '@paysplit/shared';
import { cn } from '@/components/ui';
import { barWidthPercent, formatRuleMinor, SEGMENT_CLASSES } from './shared';

export interface AllocationSegment {
  id: string;
  name: string;
  allocated: bigint;
}

/**
 * Segmented allocation progress bar with legend, shared by the desktop summary
 * card and the mobile "Allocation Progress" card (App Design 6334:11769).
 */
export function AllocationBar({
  segments,
  baselineMinor,
  remainderMinor,
  percent,
  variant = 'desktop',
}: {
  segments: AllocationSegment[];
  baselineMinor: bigint;
  remainderMinor: bigint;
  percent: number;
  variant?: 'desktop' | 'mobile';
}) {
  const ariaLabel =
    baselineMinor > 0n
      ? `${percent}% of the salary baseline allocated across ${segments.length} active rule${
          segments.length === 1 ? '' : 's'
        }. ${formatRuleMinor(remainderMinor)} unallocated.`
      : 'No confirmed salary baseline yet.';

  return (
    <div>
      {variant === 'desktop' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-ink-600">
            Allocation Progress:<span className="font-semibold text-ink-950">{percent}% of Salary</span>
          </p>
          <p className="text-[#696969]">
            <span className="tabular-nums">{formatRuleMinor(remainderMinor)}</span> unallocated
          </p>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 text-sm">
          <p className="text-ink-600">Allocation Progress</p>
          <p className="font-semibold text-ink-950">{percent}% of Salary</p>
        </div>
      )}

      <div
        className="relative mt-2 flex h-[26px] w-full overflow-hidden rounded-lg bg-[#ECECECAB]"
        role="img"
        aria-label={ariaLabel}
      >
        {segments.map((segment, index) => (
          <span
            key={segment.id}
            className={cn('h-full first:rounded-l-lg last:rounded-r-lg', SEGMENT_CLASSES[index % SEGMENT_CLASSES.length])}
            style={{
              width: barWidthPercent(segment.allocated, baselineMinor),
              minWidth: segment.allocated > 0n ? '2px' : undefined,
            }}
            title={`${segment.name}: ${formatMinor(segment.allocated)}`}
          />
        ))}
        {remainderMinor > 0n && baselineMinor > 0n ? (
          <span
            className="h-full bg-[#F0F2F3] last:rounded-r-lg"
            style={{ width: barWidthPercent(remainderMinor, baselineMinor) }}
            title={`Spend Balance: ${formatRuleMinor(remainderMinor)}`}
          />
        ) : null}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-lg"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, rgba(255,255,255,0.10) 0px, rgba(255,255,255,0.10) 4px, transparent 4px, transparent 8px)',
          }}
        />
      </div>

      <ul
        className={cn(
          'mt-3 flex flex-wrap text-xs text-ink-950',
          variant === 'desktop' ? 'gap-x-[18px] gap-y-2.5' : 'gap-x-3 gap-y-2.5',
        )}
      >
        {segments.map((segment, index) => (
          <li key={segment.id} className="inline-flex min-w-0 max-w-full items-center gap-2">
            <span
              className={cn(
                'h-2.5 w-2.5 shrink-0 rounded-full',
                SEGMENT_CLASSES[index % SEGMENT_CLASSES.length],
              )}
              aria-hidden
            />
            <span className="truncate">{segment.name}</span>
          </li>
        ))}
        <li className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#D7D7D7]" aria-hidden />
          <span>Spend Balance</span>
        </li>
      </ul>
    </div>
  );
}

/** 2x2 stat tiles inside the mobile Allocation Progress card. */
export function MobileAllocationTiles({
  baselineMinor,
  allocatedMinor,
  remainderMinor,
}: {
  baselineMinor: bigint;
  allocatedMinor: bigint;
  remainderMinor: bigint;
}) {
  const tiles = [
    { label: 'Monthly Salary Baseline', value: formatRuleMinor(baselineMinor) },
    { label: 'Spend Account Remainder', value: formatRuleMinor(remainderMinor), tone: 'success' as const },
    { label: 'Total Allocated', value: formatRuleMinor(allocatedMinor) },
    { label: 'Total Unallocated', value: formatRuleMinor(remainderMinor) },
  ];

  return (
    <div className="mt-4 rounded-[20px] bg-[#EBF6FE] p-1.5">
      <dl className="grid grid-cols-2 gap-1.5">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="flex min-h-[70px] flex-col justify-between gap-2 rounded-xl bg-white px-2.5 py-2"
          >
            <dt className="text-[10px] font-medium leading-tight text-[#555653]">{tile.label}</dt>
            <dd
              className={cn(
                'break-words text-xl font-medium leading-tight tabular-nums',
                tile.tone === 'success' ? 'text-[#0A7A1E]' : 'text-ink-950',
              )}
            >
              {tile.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
