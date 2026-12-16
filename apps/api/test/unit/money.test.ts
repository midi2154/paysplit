import { describe, expect, it } from 'vitest';
import {
  applyBpsFloor,
  bpsToPercentInput,
  formatBps,
  formatMinor,
  parseAmountToMinor,
  percentToBps,
  tryParseAmountToMinor,
} from '@paysplit/shared';

describe('money helpers', () => {
  it('parses human amounts into integer minor units without floats', () => {
    expect(parseAmountToMinor('600,000')).toBe(60_000_000n);
    expect(parseAmountToMinor('1,234.56')).toBe(123_456n);
    expect(parseAmountToMinor('₦0.01')).toBe(1n);
    expect(parseAmountToMinor('NGN 2500.5')).toBe(250_050n);
    expect(parseAmountToMinor('0')).toBe(0n);
  });

  it('rejects malformed amounts', () => {
    for (const value of ['1.234', 'abc', '1,2,3', '-5', '', '1,23.00', '₦']) {
      expect(tryParseAmountToMinor(value), value).toBeNull();
    }
  });

  it('formats minor units for display', () => {
    expect(formatMinor(60_000_000n)).toBe('₦600,000.00');
    expect(formatMinor('123456')).toBe('₦1,234.56');
    expect(formatMinor(1n)).toBe('₦0.01');
    expect(formatMinor('123456', { symbol: false, grouping: false })).toBe('1234.56');
  });

  it('floors percentage allocations using integer arithmetic', () => {
    expect(applyBpsFloor(100_001n, 3333)).toBe(33_330n);
    expect(applyBpsFloor(60_000_000n, 1000)).toBe(6_000_000n);
    expect(applyBpsFloor(5n, 1000)).toBe(0n);
  });

  it('converts percentages and basis points', () => {
    expect(percentToBps('10')).toBe(1000);
    expect(percentToBps('12.5')).toBe(1250);
    expect(percentToBps('100')).toBe(10_000);
    expect(() => percentToBps('100.01')).toThrow();
    expect(formatBps(1000)).toBe('10%');
    expect(formatBps(1234)).toBe('12.34%');
    expect(bpsToPercentInput(1250)).toBe('12.50');
  });
});
