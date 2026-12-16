import type { DbExecutor } from '../db/client.js';
import { auditLog } from '../db/schema.js';

export interface AuditInput {
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  meta?: Record<string, unknown> | null;
}

/** Write an audit row inside the caller's transaction. Never include secrets/PII in meta. */
export async function audit(executor: DbExecutor, input: AuditInput): Promise<void> {
  await executor.insert(auditLog).values({
    actorId: input.actorId ?? null,
    actorRole: input.actorRole ?? null,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId ?? null,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
    meta: input.meta ?? null,
  });
}
