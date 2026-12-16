import { z } from 'zod';
import {
  adminPayInSchema,
  adminSalaryQuerySchema,
  adminUserQuerySchema,
  nameSchema,
} from '@paysplit/shared';
import type { Container } from '../../container.js';
import { runIdempotent } from '../../application/idempotency.js';
import { idempotencyKey, requestMeta } from './auth.js';

const idParams = z.object({ id: z.string().uuid() });
const limitQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) });
const adminProfileSchema = z.object({
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
  phone: z.string().trim().min(7).max(20).optional(),
});

export function registerAdminRoutes(app: any, container: Container): void {
  const adminGuard = [app.authenticate, app.requireAdmin];

  app.get(
    '/admin/overview',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Platform totals: users, verification, confirmed salary, transfers',
      },
    },
    async () => container.admin.overview(),
  );

  app.get(
    '/admin/users',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Search users with verification and pay-in eligibility',
        querystring: adminUserQuerySchema,
      },
    },
    async (request: any) => container.admin.listUsers(request.query as any),
  );

  app.get(
    '/admin/users/:id',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'User profile, KYC, account, destinations, rules, payments and executions',
        params: idParams,
      },
    },
    async (request: any) => container.admin.userDetail(request.params.id),
  );

  app.get(
    '/admin/users/:id/pay-in-preview',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Eligibility and active rules before an admin pay-in',
        params: idParams,
      },
    },
    async (request: any) => container.admin.payInPreview(request.params.id),
  );

  app.post(
    '/admin/pay-ins',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Initiate a sandbox salary pay-in and split for a verified user',
        body: adminPayInSchema,
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const adminId = request.auth!.user.id;
      const key = idempotencyKey(request);
      const meta = requestMeta(request);
      const result = await runIdempotent({
        userId: adminId,
        endpoint: 'admin.pay-in',
        key,
        requestBody: request.body,
        fn: async () => {
          const outcome = await container.admin.payIn({
            adminId,
            userId: request.body.userId,
            amountMinor: BigInt(request.body.amount),
            note: request.body.note,
            idempotencyKey: key,
            ip: meta.ip,
            userAgent: meta.userAgent,
          });
          return { status: 201, body: outcome };
        },
      });
      reply.header('Idempotent-Replayed', result.replayed ? 'true' : 'false');
      reply.status(result.status);
      return result.body;
    },
  );

  app.get(
    '/admin/salary-payments',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Platform-wide salary payments with search and filters',
        querystring: adminSalaryQuerySchema,
      },
    },
    async (request: any) => container.admin.listSalaryPayments(request.query as any),
  );

  app.get(
    '/admin/pay-ins',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'History of admin-initiated pay-in runs',
        querystring: limitQuery,
      },
    },
    async (request: any) => container.admin.listPayInRuns((request.query as any).limit),
  );

  app.get(
    '/admin/audit',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Audit log (logins, rule changes, disbursements, admin actions)',
        querystring: limitQuery,
      },
    },
    async (request: any) => container.admin.listAudit((request.query as any).limit),
  );

  app.get(
    '/admin/reconciliation/runs',
    {
      preHandler: adminGuard,
      schema: { tags: ['Admin'], summary: 'Recent reconciliation runs' },
    },
    async () => container.reconciliation.listRuns(),
  );

  app.get(
    '/admin/reconciliation/findings',
    {
      preHandler: adminGuard,
      schema: { tags: ['Admin'], summary: 'Open and recent reconciliation findings' },
    },
    async () => container.reconciliation.listFindings(),
  );

  app.post(
    '/admin/reconciliation/run',
    {
      preHandler: adminGuard,
      schema: { tags: ['Admin'], summary: 'Run reconciliation now' },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async () => container.reconciliation.run(),
  );

  app.post(
    '/admin/reconciliation/findings/:id/resolve',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Mark a reconciliation finding resolved',
        params: idParams,
      },
    },
    async (request: any) => {
      const ok = await container.reconciliation.resolve(request.params.id);
      return { ok };
    },
  );

  app.put(
    '/admin/profile',
    {
      preHandler: adminGuard,
      schema: {
        tags: ['Admin'],
        summary: 'Update admin first name, last name or phone',
        body: adminProfileSchema,
      },
    },
    async (request: any) => {
      await container.admin.updateAdminProfile({
        adminId: request.auth!.user.id,
        ...request.body,
      });
      return container.profile.me(request.auth!.user.id);
    },
  );
}
