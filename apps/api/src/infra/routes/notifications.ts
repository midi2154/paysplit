import { z } from 'zod';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { notificationQuerySchema } from '@paysplit/shared';
import type { Container } from '../../container.js';
import { db } from '../../db/client.js';
import { notifications } from '../../db/schema.js';
import { Errors } from '../../application/errors.js';

const idParams = z.object({ id: z.string().uuid() });

function dto(row: typeof notifications.$inferSelect) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    link: row.link,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function registerNotificationRoutes(app: any, container: Container): void {
  app.get(
    '/notifications',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Notifications'],
        summary: 'Your in-app notifications',
        querystring: notificationQuerySchema,
      },
    },
    async (request: any) => {
      const query = request.query as z.infer<typeof notificationQuerySchema>;
      const conditions = [eq(notifications.userId, request.auth!.user.id)];
      if (query.unreadOnly) conditions.push(isNull(notifications.readAt));
      if (query.cursor) {
        const [timestamp, id] = Buffer.from(query.cursor, 'base64url').toString('utf8').split('|');
        if (timestamp && id) {
          conditions.push(
            sql`(${notifications.createdAt} < ${timestamp} or (${notifications.createdAt} = ${timestamp} and ${notifications.id} < ${id}))`,
          );
        }
      }
      const rows = await db
        .select()
        .from(notifications)
        .where(and(...conditions))
        .orderBy(desc(notifications.createdAt))
        .limit(query.limit + 1);
      const hasMore = rows.length > query.limit;
      const page = hasMore ? rows.slice(0, query.limit) : rows;
      const last = page[page.length - 1];
      return {
        items: page.map(dto),
        nextCursor:
          hasMore && last
            ? Buffer.from(`${last.createdAt.toISOString()}|${last.id}`).toString('base64url')
            : null,
      };
    },
  );

  app.post(
    '/notifications/:id/read',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Notifications'],
        summary: 'Mark one notification as read',
        params: idParams,
      },
    },
    async (request: any) => {
      const ok = await container.notifications.markRead(
        request.auth!.user.id,
        request.params.id,
      );
      if (!ok) throw Errors.notFound('Notification');
      return { ok: true };
    },
  );

  app.post(
    '/notifications/read-all',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Notifications'], summary: 'Mark all notifications as read' },
    },
    async (request: any) => {
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(
          and(eq(notifications.userId, request.auth!.user.id), isNull(notifications.readAt)),
        );
      return { ok: true };
    },
  );
}
