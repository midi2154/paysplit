import { describe, expect, it } from 'vitest';
import { deriveExecutionStatus, nextTransactionStatus } from '../../src/domain/status.js';

describe('execution status derivation', () => {
  it('is pending while any item is pending', () => {
    expect(deriveExecutionStatus(['success', 'pending']).status).toBe('pending');
  });
  it('is successful when every item succeeded', () => {
    expect(deriveExecutionStatus(['allocated', 'success']).status).toBe('successful');
  });
  it('is partially completed when some succeed and some skip or fail', () => {
    expect(deriveExecutionStatus(['allocated', 'skipped_insufficient_funds']).status).toBe(
      'partially_completed',
    );
    expect(deriveExecutionStatus(['success', 'failed']).status).toBe('partially_completed');
  });
  it('is failed when nothing succeeded', () => {
    expect(deriveExecutionStatus(['skipped_insufficient_funds']).status).toBe('failed');
    expect(deriveExecutionStatus(['failed', 'reversed']).status).toBe('failed');
  });
});

describe('terminal status protection', () => {
  it('never regresses terminal states', () => {
    expect(nextTransactionStatus('success', 'failed')).toBe('success');
    expect(nextTransactionStatus('failed', 'success')).toBe('failed');
    expect(nextTransactionStatus('success', 'pending')).toBe('success');
  });
  it('allows a compensating reversal after success', () => {
    expect(nextTransactionStatus('success', 'reversed')).toBe('reversed');
  });
  it('allows pending to become terminal', () => {
    expect(nextTransactionStatus('pending', 'success')).toBe('success');
    expect(nextTransactionStatus('unknown', 'failed')).toBe('failed');
  });
});
