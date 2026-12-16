import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { runAllocation, sortRules, type EngineRule } from '../../src/domain/allocation-engine.js';
import fixtures from '../../../../docs/fixtures/allocation-test-vectors.json' with { type: 'json' };

interface FixtureRule {
  name: string;
  method: 'fixed' | 'percentage';
  value: number;
  priority: number;
  createdSeq: number;
}

function toEngineRules(rules: FixtureRule[]): EngineRule[] {
  return rules.map((rule, index) => ({
    id: `${rule.name}-${index}`,
    name: rule.name,
    method: rule.method,
    value: BigInt(rule.value),
    priority: rule.priority,
    // Equal priorities must be broken by earliest creation.
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, rule.createdSeq)),
  }));
}

describe('allocation engine — fixture vectors', () => {
  for (const fixture of fixtures.cases) {
    it(`matches fixture: ${fixture.name}`, () => {
      const rules = toEngineRules(fixture.rules as FixtureRule[]);
      const byName = new Map(rules.map((rule) => [rule.name, rule]));
      const result = runAllocation({
        salaryMinor: BigInt(fixture.salaryMinor),
        rules,
      });

      expect(result.allocations).toHaveLength(fixture.expected.allocations.length);
      for (const [index, expected] of fixture.expected.allocations.entries()) {
        const actual = result.allocations[index]!;
        const engineRule = byName.get(expected.rule)!;
        expect(actual.ruleId).toBe(engineRule.id);
        expect(actual.requested).toBe(BigInt(expected.requested));
        expect(actual.allocated).toBe(BigInt(expected.allocated));
        expect(actual.status).toBe(expected.status);
        expect(actual.availableAtEvaluation).toBe(BigInt(expected.availableAtEvaluation));
      }
      expect(result.remainderMinor).toBe(BigInt(fixture.expected.remainderMinor));
      expect(result.overallStatus).toBe(fixture.expected.overallStatus);
    });
  }

  it('sorts by priority then earliest creation', () => {
    const rules: EngineRule[] = [
      { id: 'b', name: 'B', method: 'fixed', value: 1n, priority: 1, createdAt: 2 },
      { id: 'a', name: 'A', method: 'fixed', value: 1n, priority: 1, createdAt: 1 },
      { id: 'c', name: 'C', method: 'fixed', value: 1n, priority: 2, createdAt: 0 },
    ];
    expect(sortRules(rules).map((rule) => rule.id)).toEqual(['a', 'b', 'c']);
  });

  it('returns successful with the full salary as remainder when there are no rules', () => {
    const result = runAllocation({ salaryMinor: 500n, rules: [] });
    expect(result.totalAllocated).toBe(0n);
    expect(result.remainderMinor).toBe(500n);
    expect(result.overallStatus).toBe('successful');
  });
});

describe('allocation engine — properties', () => {
  const ruleArb = fc.record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 8 }),
    method: fc.constantFrom('fixed' as const, 'percentage' as const),
    value: fc.oneof(fc.bigInt({ min: 1n, max: 10_000_000_000n }), fc.bigInt({ min: 1n, max: 10_000n })),
    priority: fc.integer({ min: 1, max: 10 }),
    createdAt: fc.integer({ min: 0, max: 10_000 }),
  });

  it('never allocates more than the available pool, and never exceeds a rule request', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: 10_000_000_000n }),
        fc.array(ruleArb, { minLength: 0, maxLength: 12 }),
        (salaryMinor, rawRules) => {
          const rules: EngineRule[] = rawRules.map((rule) => ({
            ...rule,
            // percentage rules must carry valid basis points
            value:
              rule.method === 'percentage'
                ? BigInt(((Number(rule.value % 10_000n) + 10_000) % 10_000) || 1)
                : rule.value,
          }));
          const result = runAllocation({ salaryMinor, rules });
          const total = result.allocations.reduce((sum, a) => sum + a.allocated, 0n);
          expect(total).toBeLessThanOrEqual(salaryMinor);
          expect(result.totalAllocated).toBe(total);
          expect(result.remainderMinor).toBe(salaryMinor - total);
          for (const allocation of result.allocations) {
            expect(allocation.allocated).toBeLessThanOrEqual(allocation.requested);
            expect(allocation.allocated).toBeLessThanOrEqual(
              allocation.availableAtEvaluation,
            );
          }
        },
      ),
      { numRuns: 300 },
    );
  });

  it('is deterministic regardless of input order', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 1n, max: 1_000_000_000n }),
        fc.array(ruleArb, { minLength: 1, maxLength: 8 }),
        (salaryMinor, rawRules) => {
          const rules: EngineRule[] = rawRules.map((rule) => ({
            ...rule,
            value:
              rule.method === 'percentage'
                ? BigInt(((Number(rule.value % 10_000n) + 10_000) % 10_000) || 1)
                : rule.value,
          }));
          const shuffled = [...rules].sort(() => Math.random() - 0.5);
          const a = runAllocation({ salaryMinor, rules });
          const b = runAllocation({ salaryMinor, rules: shuffled });
          expect(a.allocations.map((x) => [x.ruleId, x.allocated.toString(), x.status])).toEqual(
            b.allocations.map((x) => [x.ruleId, x.allocated.toString(), x.status]),
          );
        },
      ),
      { numRuns: 150 },
    );
  });

  it('always uses the original salary as the percentage base', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: 1_000_000_000n }),
        fc.integer({ min: 1, max: 10_000 }),
        fc.bigInt({ min: 1n, max: 100_000_000n }),
        (salaryMinor, bps, fixed) => {
          const rules: EngineRule[] = [
            { id: 'f', name: 'F', method: 'fixed', value: fixed, priority: 1, createdAt: 0 },
            { id: 'p', name: 'P', method: 'percentage', value: BigInt(bps), priority: 2, createdAt: 1 },
          ];
          const result = runAllocation({ salaryMinor, rules });
          const percent = result.allocations.find((a) => a.ruleId === 'p')!;
          expect(percent.requested).toBe((salaryMinor * BigInt(bps)) / 10_000n);
        },
      ),
      { numRuns: 200 },
    );
  });
});
