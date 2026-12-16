import type { Database, DbExecutor } from '../db/client.js';
import { db } from '../db/client.js';
import { notifications, profiles, users } from '../db/schema.js';
import { and, eq } from 'drizzle-orm';
import type { NotificationType } from '@paysplit/shared';
import type { EmailService } from './email-service.js';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
  dedupeKey: string;
  email?: {
    template: string;
    data: Record<string, string | number | bigint | null | undefined>;
    /** Optional preference-gated categories; security and KYC are always sent. */
    category?: 'transactions' | 'summaries';
  };
}

export class NotificationService {
  constructor(
    private readonly emails: EmailService,
    private readonly executor: Database = db,
  ) {}

  /**
   * Create an in-app notification (deduped) and optionally enqueue an email.
   * Returns true when a new notification was created (false for a deduped repeat).
   * The in-app notification is always created; the email respects user preferences.
   */
  async notify(tx: DbExecutor, input: NotifyInput): Promise<boolean> {
    const inserted = await tx
      .insert(notifications)
      .values({
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
        dedupeKey: input.dedupeKey,
      })
      .onConflictDoNothing({ target: notifications.dedupeKey })
      .returning({ id: notifications.id });

    if (input.email) {
      const [row] = await tx
        .select({
          email: users.email,
          notifyTransactions: profiles.notifyTransactions,
          notifySummaries: profiles.notifySummaries,
        })
        .from(users)
        .leftJoin(profiles, eq(profiles.userId, users.id))
        .where(eq(users.id, input.userId))
        .limit(1);
      const allowed =
        !input.email.category ||
        (input.email.category === 'transactions' && row?.notifyTransactions !== false) ||
        (input.email.category === 'summaries' && row?.notifySummaries !== false);
      if (row?.email && allowed) {
        await this.emails.enqueue(tx, {
          to: row.email,
          template: input.email.template,
          data: input.email.data,
          dedupeKey: `email:${input.dedupeKey}`,
        });
      }
    }
    return inserted.length > 0;
  }

  async markRead(userId: string, notificationId: string): Promise<boolean> {
    const updated = await this.executor
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .returning({ id: notifications.id });
    return updated.length > 0;
  }
}
