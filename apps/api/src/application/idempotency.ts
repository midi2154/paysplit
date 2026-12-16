import { and, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { idempotencyKeys } from '../db/schema.js';
import { stableHash } from './crypto.js';
import { Errors } from './errors.js';

export interface IdempotentResult<T> {
  status: number;
  body: T;
  replayed: boolean;
}

/**
 * Execute a money mutation at most once per (user, endpoint, Idempotency-Key).
 * The response is persisted and replayed for repeats; a different body with the same
 * key is rejected. Concurrent in-flight requests receive 409.
 */
export async function runIdempotent<T>(args: {
  userId: string;
  endpoint: string;
  key: string;
  requestBody: unknown;
  ttlHours?: number;
  fn: () => Promise<{ status: number; body: T }>;
}): Promise<IdempotentResult<T>> {
  const requestHash = stableHash(args.requestBody);
  const inserted = await db
    .insert(idempotencyKeys)
    .values({
      userId: args.userId,
      endpoint: args.endpoint,
      key: args.key,
      requestHash,
      expiresAt: new Date(Date.now() + (args.ttlHours ?? 24) * 60 * 60 * 1000),
    })
    .onConflictDoNothing()
    .returning({ id: idempotencyKeys.id });

  if (inserted.length === 0) {
    const [existing] = await db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.userId, args.userId),
          eq(idempotencyKeys.endpoint, args.endpoint),
          eq(idempotencyKeys.key, args.key),
        ),
      )
      .limit(1);
    if (!existing) throw Errors.internal('Idempotency lookup failed');
    if (existing.requestHash !== requestHash) throw Errors.idempotencyConflict();
    if (existing.responseStatus === null) {
      throw Errors.conflict('A request with this idempotency key is still in progress');
    }
    return {
      status: existing.responseStatus,
      body: existing.responseBody as T,
      replayed: true,
    };
  }

  const rowId = inserted[0]!.id;
  try {
    const result = await args.fn();
    await db
      .update(idempotencyKeys)
      .set({ responseStatus: result.status, responseBody: result.body as unknown })
      .where(eq(idempotencyKeys.id, rowId));
    return { ...result, replayed: false };
  } catch (error) {
    // A refused request did not happen; release the key so a corrected retry is possible.
    await db.delete(idempotencyKeys).where(eq(idempotencyKeys.id, rowId));
    throw error;
  }
}
