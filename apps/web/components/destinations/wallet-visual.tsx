import type { LucideIcon } from 'lucide-react';
import {
  Briefcase,
  GraduationCap,
  HeartPulse,
  Home,
  PiggyBank,
  Plane,
  ReceiptText,
  Wallet as WalletIcon,
} from 'lucide-react';
import { formatMinor, parseMinorString } from '@paysplit/shared';
import { cn } from '@/lib/cn';

export type WalletAccent = {
  tile: string;
  tint: string;
  soft: string;
  label: string;
  icon: LucideIcon;
};

const GREEN = { tile: '#0F9523', tint: '#EAFFED', soft: '#0F95230D', label: 'Green' };
const ORANGE = { tile: '#FC4F24', tint: '#FFEDE8', soft: '#F25A290D', label: 'Orange' };
const PURPLE = { tile: '#8A38F5', tint: '#F0E5FF', soft: '#7B3FE40D', label: 'Purple' };
const BLUE = { tile: '#1F6493', tint: '#EAF6FF', soft: '#33A7F50D', label: 'Blue' };

const CATEGORY_ACCENTS: Record<string, WalletAccent> = {
  travel: { ...GREEN, icon: Plane },
  savings: { ...GREEN, icon: PiggyBank },
  emergency: { ...ORANGE, icon: HeartPulse },
  bills: { ...ORANGE, icon: ReceiptText },
  investment: { ...PURPLE, icon: Briefcase },
  rent: { ...PURPLE, icon: Home },
  education: { ...PURPLE, icon: GraduationCap },
  other: { ...BLUE, icon: WalletIcon },
};

export function accentFor(category: string): WalletAccent {
  return CATEGORY_ACCENTS[category] ?? CATEGORY_ACCENTS.other;
}

/** Whole-naira amounts render without ".00" (matches Figma); kobo are always shown. */
export function formatMoney(value: string | bigint | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const minor = typeof value === 'bigint' ? value : parseMinorString(value);
  return formatMinor(minor, { decimals: minor % 100n !== 0n });
}

const TZ = 'Africa/Lagos';

function dateParts(iso: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: TZ,
  }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return { month: part('month'), day: part('day'), year: part('year') };
}

/** "Dec 23 2026" — wallet card created date. */
export function formatCardDate(iso: string): string {
  const { month, day, year } = dateParts(iso);
  return `${month} ${day} ${year}`;
}

/** "Nov 21, 2025" — long date used in details. */
export function formatLongDate(iso: string): string {
  const { month, day, year } = dateParts(iso);
  return `${month} ${day}, ${year}`;
}

export function formatActivityDate(iso: string): string {
  return formatLongDate(iso);
}

export function monthLabelFor(iso: string): { key: string; label: string } {
  const date = new Date(iso);
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: TZ }).format(date);
  const year = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: TZ }).format(date);
  return { key: `${year}-${label}`, label };
}

export function progressPercent(balance: string | bigint, target: string | bigint): number {
  const current = typeof balance === 'bigint' ? balance : parseMinorString(balance);
  const goal = typeof target === 'bigint' ? target : parseMinorString(target);
  if (goal <= 0n) return 0;
  const percent = Number((current * 100n) / goal);
  return Math.max(0, Math.min(100, percent));
}

/** Colored category icon tile from the wallet cards. */
export function WalletGlyph({
  category,
  size = 'md',
  className,
}: {
  category: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const accent = accentFor(category);
  const Icon = accent.icon;
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center',
        size === 'sm' && 'h-8 w-8 rounded-[5px]',
        size === 'md' && 'h-10 w-10 rounded-[6px]',
        size === 'lg' && 'h-[52px] w-[52px] rounded-[8px]',
        className,
      )}
      style={{ backgroundColor: accent.tile }}
    >
      <Icon
        className={cn(
          'text-white',
          size === 'sm' && 'h-4 w-4',
          size === 'md' && 'h-5 w-5',
          size === 'lg' && 'h-7 w-7',
        )}
        strokeWidth={1.75}
      />
    </span>
  );
}
