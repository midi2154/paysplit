import { z } from 'zod';
import {
  paginationQuerySchema,
  runNowConfirmSchema,
  runNowPreviewSchema,
} from '@paysplit/shared';
import type { Container } from '../../container.js';
import { runIdempotent } from '../../application/idempotency.js';
import { idempotencyKey, requestMeta } from './auth.js';

const idParams = z.object({ id: z.string().uuid() });

export function registerSplitRoutes(app: any, container: Container): void {
  app.get(
    '/splits',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Splits'],
        summary: 'Split execution history with full breakdowns',
        querystring: paginationQuerySchema,
      },
    },
    async (request: any) => {
      const query = request.query as z.infer<typeof paginationQuerySchema>;
      return container.splits.list(request.auth!.user.id, query.limit, query.cursor);
    },
  );

  app.get(
    '/splits/:id',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Splits'], summary: 'Split execution breakdown', params: idParams },
    },
    async (request: any) => container.splits.get(request.auth!.user.id, request.params.id),
  );

  app.post(
    '/splits/run-now/preview',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Splits'],
        summary: 'Preview a manual split against unallocated salary funds',
        body: runNowPreviewSchema,
      },
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (request: any) =>
      container.splits.preview(request.auth!.user.id, request.body.salaryPaymentId),
  );

  app.post(
    '/splits/run-now',
    {
      preHandler: [app.authenticate, app.requireKyc, app.requireSalaryAccount],
      schema: {
        tags: ['Splits'],
        summary: 'Execute a manual split (requires Idempotency-Key)',
        body: runNowConfirmSchema,
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const userId = request.auth!.user.id;
      const key = idempotencyKey(request);
      const meta = requestMeta(request);
      const result = await runIdempotent<any>({
        userId,
        endpoint: 'split.run-now',
        key,
        requestBody: request.body,
        fn: async () => {
          const executed = await container.splits.execute({
            userId,
            salaryPaymentId: request.body.salaryPaymentId,
            trigger: 'manual',
            idempotencyKey: `user:${key}`,
            createdByUserId: userId,
            ip: meta.ip,
            userAgent: meta.userAgent,
          });
          if (!executed.execution) {
            return {
              status: 200,
              body: { execution: null, reason: executed.reason ?? 'nothing_to_split' },
            };
          }
          return { status: 201, body: { execution: executed.execution, reason: null } };
        },
      });
      reply.header('Idempotent-Replayed', result.replayed ? 'true' : 'false');
      reply.status(result.status);
      return result.body;
    },
  );

  app.get(
    '/salary-payments',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Salary'],
        summary: 'Confirmed salary payments received',
        querystring: paginationQuerySchema,
      },
    },
    async (request: any) => {
      const query = request.query as z.infer<typeof paginationQuerySchema>;
      return container.salary.list(request.auth!.user.id, query.limit, query.cursor);
    },
  );

  app.get(
    '/salary-payments/:id',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Salary'], summary: 'Salary payment detail', params: idParams },
    },
    async (request: any) => container.salary.get(request.auth!.user.id, request.params.id),
  );
}
