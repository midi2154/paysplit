/**
 * Money helpers — integer minor units only (kobo for NGN).
 *
 * Rules enforced across the product:
 *  - amounts are bigint minor units, never floats;
 *  - percentages are basis points (10% = 1000 bps);
 *  - percentage allocations floor to whole minor units;
 *  - allocations never exceed available funds.
 */

export const CURRENCY = 'NGN' as const;
export const MINOR_UNITS_PER_UNIT = 100n;
export const MAX_AMOUNT_MINOR = 10_000_000_000n; // HePaid per-transaction max (₦100m)

export type MoneyString = string; // canonical wire format: base-10 integer string

const AMOUNT_RE = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/;

/** Parse a human decimal amount ("1,234.56", "₦500", "1234") into minor units. Throws on invalid. */
export function parseAmountToMinor(input: string): bigint {
  if (typeof input !== 'string') throw new Error('Amount must be a string');
  let cleaned = input.trim().replace(/^NGN\s*/i, '').replace(/^₦\s*/, '').trim();
  if (!AMOUNT_RE.test(cleaned)) throw new Error('Invalid amount');
  cleaned = cleaned.replace(/,/g, '');
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const whole = BigInt(wholePart || '0');
  const frac = BigInt((fracPart + '00').slice(0, 2));
  return whole * MINOR_UNITS_PER_UNIT + frac;
}

/** Safe variant used by form validation. */
export function tryParseAmountToMinor(input: string): bigint | null {
  try {
    return parseAmountToMinor(input);
  } catch {
    return null;
  }
}

/** Parse a canonical wire amount ("5000000") into minor units. */
export function parseMinorString(input: string): bigint {
  if (!/^\d+$/.test(input)) throw new Error('Invalid minor amount');
  return BigInt(input);
}

/** Canonical wire string for a minor amount. */
export function toMinorString(value: bigint | number | string): string {
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new Error('Unsafe money number');
    return BigInt(value).toString();
  }
  if (!/^-?\d+$/.test(value)) throw new Error('Invalid minor amount');
  return value;
}

export interface FormatOptions {
  symbol?: boolean;
  grouping?: boolean;
  decimals?: boolean;
}

/** Format minor units for display, e.g. 60000000n => "₦600,000.00". */
export function formatMinor(
  value: bigint | string | number,
  options: FormatOptions = {},
): string {
  const { symbol = true, grouping = true, decimals = true } = options;
  let n = typeof value === 'bigint' ? value : BigInt(toMinorString(value));
  const negative = n < 0n;
  if (negative) n = -n;
  const whole = n / MINOR_UNITS_PER_UNIT;
  const frac = n % MINOR_UNITS_PER_UNIT;
  let wholeStr = whole.toString();
  if (grouping) wholeStr = wholeStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fracStr = frac.toString().padStart(2, '0');
  const body = decimals ? `${wholeStr}.${fracStr}` : wholeStr;
  return `${negative ? '-' : ''}${symbol ? '₦' : ''}${body}`;
}

/** Format a percentage from basis points, e.g. 1000 => "10%", 1234 => "12.34%". */
export function formatBps(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const rest = Math.abs(bps % 100);
  if (rest === 0) return `${whole}%`;
  return `${whole}.${rest.toString().padStart(2, '0')}%`;
}

/** Convert a decimal percentage string ("12.5", "10") to basis points. Throws on invalid. */
export function percentToBps(input: string): number {
  const cleaned = input.trim().replace(/%$/, '').trim();
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(cleaned)) throw new Error('Invalid percentage');
  const [whole, frac = ''] = cleaned.split('.');
  const bps = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (bps <= 0 || bps > 10_000) throw new Error('Percentage must be between 0 and 100');
  return bps;
}

/** Convert basis points to a decimal percentage string for form inputs. */
export function bpsToPercentInput(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const rest = bps % 100;
  return rest === 0 ? String(whole) : `${whole}.${rest.toString().padStart(2, '0')}`;
}

/** floor(amount * bps / 10000) using integer arithmetic only. */
export function applyBpsFloor(amountMinor: bigint, bps: number): bigint {
  if (!Number.isInteger(bps) || bps < 0) throw new Error('Invalid basis points');
  return (amountMinor * BigInt(bps)) / 10_000n;
}

/** Sum a list of minor amounts. */
export function sumMinor(values: Iterable<bigint>): bigint {
  let total = 0n;
  for (const v of values) total += v;
  return total;
}

export function maxMinor(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}

export function minMinor(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

export function clampMinorZero(value: bigint): bigint {
  return value < 0n ? 0n : value;
}

/** Difference with a floor at zero and a flag when the input was negative. */
export function subtractNonNegative(a: bigint, b: bigint): { value: bigint; negative: boolean } {
  const value = a - b;
  return value < 0n ? { value: 0n, negative: true } : { value, negative: false };
}
