import { CATEGORY_LABELS, formatBps, formatMinor, type SplitRule } from '@paysplit/shared';

/** Segment fills for the allocation progress bar (sampled from Figma 6057:29667). */
export const SEGMENT_CLASSES = [
  'bg-[#33A7F5]',
  'bg-[#39ECE9]',
  'bg-[#1D2225]',
  'bg-[#0D466D]',
  'bg-[#0F3795]',
  'bg-[#36A8F5]',
  'bg-[#8B7CF6]',
] as const;

export const SEGMENT_HEX = [
  '#33A7F5',
  '#39ECE9',
  '#1D2225',
  '#0D466D',
  '#0F3795',
  '#36A8F5',
  '#8B7CF6',
] as const;

/** Whole-naira formatting without ".00" (matches the Figma summaries). */
export function formatRuleMinor(value: bigint | string | number): string {
  let minor: bigint;
  try {
    minor = typeof value === 'bigint' ? value : BigInt(value);
  } catch {
    return formatMinor(0n, { decimals: false });
  }
  return formatMinor(minor, { decimals: minor % 100n !== 0n });
}

export const WALLET_AVATAR_COLORS = [
  '#0F9523',
  '#D92D20',
  '#33A7F5',
  '#7C3AED',
  '#EA8A00',
  '#0E9384',
] as const;

export function walletAvatarColor(index: number): string {
  return WALLET_AVATAR_COLORS[index % WALLET_AVATAR_COLORS.length];
}

/** "₦50,000" for fixed rules, "15%" for percentage rules. */
export function ruleAmountLabel(rule: Pick<SplitRule, 'method' | 'value'>): string {
  return rule.method === 'fixed' ? formatMinor(rule.value) : formatBps(Number(rule.value));
}

/** Short badge label used on mobile rule cards and the details chip. */
export function ruleMethodShortLabel(rule: Pick<SplitRule, 'method'>): string {
  return rule.method === 'fixed' ? 'Fixed Amount' : 'Percentage';
}

export function ruleMethodLongLabel(rule: Pick<SplitRule, 'method'>): string {
  return rule.method === 'fixed' ? 'Fixed amount' : 'Percentage of original salary';
}

export function ruleCategoryLabel(rule: Pick<SplitRule, 'destinationCategory'>): string {
  if (!rule.destinationCategory) return '—';
  return CATEGORY_LABELS[rule.destinationCategory] ?? rule.destinationCategory;
}

/** "Nov 21, 2025" in Lagos time. */
export function formatDate(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback;
  const date = new Date(value.length <= 10 ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(date);
}

/** "Nov 21, 2025 | 12:00PM" in Lagos time, as shown in the rules table. */
export function formatCreatedAt(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const day = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(date);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Africa/Lagos',
  })
    .format(date)
    .replace(' ', '');
  return `${day} | ${time}`;
}

/** Width percentage of a minor amount against the salary baseline (bigint-safe). */
export function barWidthPercent(value: bigint, baseline: bigint): string {
  if (baseline <= 0n || value <= 0n) return '0%';
  const clamped = value > baseline ? baseline : value;
  const basisPoints = (clamped * 10_000n) / baseline;
  return `${Number(basisPoints) / 100}%`;
}
