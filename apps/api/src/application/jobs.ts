import type { DbExecutor } from '../db/client.js';
import { sqlClient } from '../db/client.js';
import { jobs } from '../db/schema.js';

export type JobKind =
  | 'transfer'
  | 'reconcile_transfer'
  | 'poll_wallet'
  | 'email_outbox'
  | 'reconcile_ledger';

export interface EnqueueJobInput {
  kind: JobKind;
  payload: Record<string, unknown>;
  dedupeKey?: string;
  runAt?: Date;
  maxAttempts?: number;
}

export async function enqueueJob(tx: DbExecutor, input: EnqueueJobInput): Promise<void> {
  await tx
    .insert(jobs)
    .values({
      kind: input.kind,
      payload: input.payload,
      dedupeKey: input.dedupeKey ?? null,
      runAt: input.runAt ?? new Date(),
      maxAttempts: input.maxAttempts ?? 10,
    })
    .onConflictDoNothing({ target: jobs.dedupeKey });
}

export interface ClaimedJob {
  id: string;
  kind: string;
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
}

/** Atomically claim due jobs with SKIP LOCKED. Rows are hidden from other workers for 2 minutes. */
export async function claimJobs(limit = 10): Promise<ClaimedJob[]> {
  const rows = await sqlClient`
    update jobs
    set status = 'running', locked_at = now(), attempts = attempts + 1, updated_at = now()
    where id in (
      select id from jobs
      where status = 'queued' and run_at <= now()
      order by run_at
      limit ${limit}
      for update skip locked
    )
    returning id, kind, payload, attempts, max_attempts
  `;
  return rows as unknown as ClaimedJob[];
}

export async function completeJob(id: string): Promise<void> {
  await sqlClient`update jobs set status = 'done', locked_at = null, updated_at = now() where id = ${id}`;
}

export async function failJob(job: ClaimedJob, error: unknown): Promise<void> {
  const message = error instanceof Error ? error.message : String(error);
  const final = job.attempts >= job.max_attempts;
  const backoffSeconds = Math.min(2 ** Math.min(job.attempts, 8) * 15, 3600);
  await sqlClient`
    update jobs
    set status = ${final ? 'failed' : 'queued'},
        last_error = ${message.slice(0, 1000)},
        locked_at = null,
        run_at = now() + ${`${backoffSeconds} seconds`}::interval,
        updated_at = now()
    where id = ${job.id}
  `;
}

/** Recover jobs left running by a crashed worker. */
export async function recoverStuckJobs(): Promise<void> {
  await sqlClient`
    update jobs
    set status = 'queued', locked_at = null
    where status = 'running' and locked_at < now() - interval '5 minutes'
  `;
}
