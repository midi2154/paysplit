import { applyBpsFloor } from './money.js';

export type EngineMethod = 'fixed' | 'percentage';

export interface EngineRule {
  id: string;
  name: string;
  method: EngineMethod;
  /** fixed => minor units; percentage => basis points */
  value: bigint;
  priority: number;
  /** creation ordering; equal priority is broken by earliest creation */
  createdAt: Date | string | number;
  destinationType?: 'wallet' | 'beneficiary';
  destinationId?: string;
}

export type AllocationStatus = 'allocated' | 'skipped_insufficient_funds';

export interface Allocation {
  ruleId: string;
  ruleName: string;
  method: EngineMethod;
  value: string;
  priority: number;
  requested: bigint;
  allocated: bigint;
  availableAtEvaluation: bigint;
  status: AllocationStatus;
}

export interface AllocationResult {
  allocations: Allocation[];
  totalAllocated: bigint;
  /** available pool left after this run (salary account remainder for a single-payment run) */
  remainderMinor: bigint;
  overallStatus: 'successful' | 'partially_completed' | 'failed';
  baseMinor: bigint;
}

export interface AllocationInput {
  /** original confirmed salary amount — the percentage base (FR-15) */
  salaryMinor: bigint;
  /** funds available for this run; defaults to salaryMinor */
  availableMinor?: bigint;
  rules: EngineRule[];
}

function timestamp(value: Date | string | number): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Deterministic priority order: priority ascending (1 is highest), then earliest creation,
 * then rule id (stable tie-break).
 */
export function sortRules<T extends EngineRule>(rules: readonly T[]): T[] {
  return [...rules].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const ta = timestamp(a.createdAt);
    const tb = timestamp(b.createdAt);
    if (ta !== tb) return ta - tb;
    return a.id.localeCompare(b.id);
  });
}

/** The requested amount for a rule. Percentages use the ORIGINAL salary as the base and floor. */
export function requestedAmount(rule: EngineRule, salaryMinor: bigint): bigint {
  if (salaryMinor < 0n) throw new Error('Salary cannot be negative');
  if (rule.method === 'fixed') return rule.value;
  if (rule.value < 0n || rule.value > 10_000n) throw new Error('Invalid basis points');
  return applyBpsFloor(salaryMinor, Number(rule.value));
}

/**
 * Pure allocation engine.
 *
 * - rules run in ascending priority (ties: earliest created first)
 * - percent requested is floor(originalSalary * bps / 10000)
 * - a rule that cannot be fully funded is skipped WHOLE, never partially paid
 * - allocations never exceed the available pool
 * - the remainder stays in the salary account
 */
export function runAllocation(input: AllocationInput): AllocationResult {
  const { salaryMinor, rules } = input;
  if (salaryMinor < 0n) throw new Error('Salary cannot be negative');
  const availableStart = input.availableMinor ?? salaryMinor;
  if (availableStart < 0n) throw new Error('Available funds cannot be negative');
  let remaining = availableStart;
  const allocations: Allocation[] = [];

  for (const rule of sortRules(rules)) {
    const requested = requestedAmount(rule, salaryMinor);
    const availableAtEvaluation = remaining;
    if (requested <= remaining) {
      allocations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        method: rule.method,
        value: rule.value.toString(),
        priority: rule.priority,
        requested,
        allocated: requested,
        availableAtEvaluation,
        status: 'allocated',
      });
      remaining -= requested;
    } else {
      allocations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        method: rule.method,
        value: rule.value.toString(),
        priority: rule.priority,
        requested,
        allocated: 0n,
        availableAtEvaluation,
        status: 'skipped_insufficient_funds',
      });
    }
  }

  const totalAllocated = allocations.reduce((sum, a) => sum + a.allocated, 0n);
  const allocatedCount = allocations.filter((a) => a.status === 'allocated').length;
  let overallStatus: AllocationResult['overallStatus'];
  if (allocations.length === 0) overallStatus = 'successful';
  else if (allocatedCount === allocations.length) overallStatus = 'successful';
  else if (allocatedCount === 0) overallStatus = 'failed';
  else overallStatus = 'partially_completed';

  return {
    allocations,
    totalAllocated,
    remainderMinor: availableStart - totalAllocated,
    overallStatus,
    baseMinor: salaryMinor,
  };
}
