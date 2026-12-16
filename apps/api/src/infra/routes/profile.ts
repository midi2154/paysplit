import {
  expectedSalaryDaySchema,
  notificationPreferencesSchema,
  profileSchema,
} from '@paysplit/shared';
import type { Container } from '../../container.js';
import { requestMeta } from './auth.js';

export function registerProfileRoutes(app: any, container: Container): void {
  app.put(
    '/profile',
    {
      preHandler: [app.authenticate, app.requireEmailVerified],
      schema: {
        tags: ['Profile'],
        summary: 'Set country, phone number and timezone',
        body: profileSchema,
      },
    },
    async (request: any) => {
      return container.profile.updateProfile(
        request.auth!.user.id,
        request.body,
        requestMeta(request),
      );
    },
  );

  app.put(
    '/profile/expected-salary-day',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Profile'],
        summary: 'Set the expected monthly salary day (1–31, informational only)',
        body: expectedSalaryDaySchema,
      },
    },
    async (request: any) => {
      return container.profile.updateExpectedSalaryDay(
        request.auth!.user.id,
        request.body.expectedSalaryDay,
        requestMeta(request),
      );
    },
  );

  app.put(
    '/profile/notifications',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Profile'],
        summary: 'Update optional email notification preferences',
        body: notificationPreferencesSchema,
      },
    },
    async (request: any) => {
      return container.profile.updateNotificationPreferences(
        request.auth!.user.id,
        request.body,
        requestMeta(request),
      );
    },
  );

  app.get(
    '/profile/export',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Profile'], summary: 'Download your data as JSON (privacy export)' },
    },
    async (request: any, reply: any) => {
      const data = await container.profile.exportData(request.auth!.user.id);
      reply.header(
        'Content-Disposition',
        `attachment; filename="paysplit-export-${new Date().toISOString().slice(0, 10)}.json"`,
      );
      reply.type('application/json');
      return data;
    },
  );
}
