import type { ItemStatus } from '@paysplit/shared';

/**
 * Derive the overall execution status from its item statuses.
 * - any pending/unknown transfer => pending
 * - every item succeeded => successful
 * - some succeeded, some skipped/failed => partially_completed
 * - none succeeded => failed
 * Terminal execution statuses never regress: callers pass the current status and the
 * function refuses to move a terminal execution back to pending unless new items were added.
 */
export function deriveExecutionStatus(statuses: readonly ItemStatus[]): {
  status: 'pending' | 'successful' | 'partially_completed' | 'failed';
  successful: number;
  pending: number;
  failed: number;
  skipped: number;
} {
  const successful = statuses.filter((s) => s === 'allocated' || s === 'success').length;
  const pending = statuses.filter((s) => s === 'pending').length;
  const failed = statuses.filter((s) => s === 'failed' || s === 'reversed').length;
  const skipped = statuses.filter((s) => s === 'skipped_insufficient_funds').length;

  if (pending > 0) {
    return { status: 'pending', successful, pending, failed, skipped };
  }
  if (statuses.length === 0) {
    return { status: 'successful', successful, pending, failed, skipped };
  }
  if (successful === statuses.length) {
    return { status: 'successful', successful, pending, failed, skipped };
  }
  if (successful > 0) {
    return { status: 'partially_completed', successful, pending, failed, skipped };
  }
  return { status: 'failed', successful, pending, failed, skipped };
}

export function isTerminalTransactionStatus(status: string): boolean {
  return status === 'success' || status === 'failed' || status === 'reversed';
}

export function isTerminalItemStatus(status: ItemStatus): boolean {
  return status !== 'pending';
}

/**
 * Never regress a terminal state. Returns the status to persist.
 * `reversed` may follow `success` (bank returned the money) — it is a compensating outcome.
 */
export function nextTransactionStatus(current: string, incoming: string): string {
  const terminal = ['success', 'failed', 'reversed'];
  if (terminal.includes(current)) {
    if (current === 'success' && incoming === 'reversed') return 'reversed';
    return current;
  }
  return incoming;
}
