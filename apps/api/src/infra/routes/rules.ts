import { z } from 'zod';
import {
  ruleCreateSchema,
  ruleListQuerySchema,
  ruleStatusSchema,
  ruleUpdateSchema,
} from '@paysplit/shared';
import type { Container } from '../../container.js';
import { requestMeta } from './auth.js';

const idParams = z.object({ id: z.string().uuid() });

export function registerRuleRoutes(app: any, container: Container): void {
  app.get(
    '/rules',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Rules'],
        summary: 'List split rules in priority order',
        querystring: ruleListQuerySchema,
      },
    },
    async (request: any) =>
      container.rules.list(request.auth!.user.id, (request.query as any).status),
  );

  app.post(
    '/rules',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Rules'],
        summary: 'Create a draft split rule (or activate with activate=true when KYC approved)',
        body: ruleCreateSchema,
      },
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const rule = await container.rules.create(
        request.auth!.user.id,
        request.body as any,
        requestMeta(request),
      );
      reply.status(201);
      return rule;
    },
  );

  app.get(
    '/rules/:id',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Rules'], summary: 'Rule detail', params: idParams },
    },
    async (request: any) => container.rules.get(request.auth!.user.id, request.params.id),
  );

  app.patch(
    '/rules/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Rules'],
        summary: 'Edit a rule (changes apply to future executions only)',
        params: idParams,
        body: ruleUpdateSchema,
      },
    },
    async (request: any) =>
      container.rules.update(
        request.auth!.user.id,
        request.params.id,
        request.body as any,
        requestMeta(request),
      ),
  );

  app.post(
    '/rules/:id/activate',
    {
      preHandler: [app.authenticate, app.requireKyc],
      schema: {
        tags: ['Rules'],
        summary: 'Activate a reviewed rule (requires approved KYC)',
        params: idParams,
        body: ruleStatusSchema.partial().optional(),
      },
    },
    async (request: any) =>
      container.rules.setStatus(request.auth!.user.id, request.params.id, 'active', requestMeta(request)),
  );

  app.post(
    '/rules/:id/pause',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Rules'],
        summary: 'Pause a rule so it is skipped in future executions',
        params: idParams,
      },
    },
    async (request: any) =>
      container.rules.setStatus(request.auth!.user.id, request.params.id, 'paused', requestMeta(request)),
  );

  app.delete(
    '/rules/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Rules'],
        summary: 'Delete a rule (historical executions are retained)',
        params: idParams,
      },
    },
    async (request: any, reply: any) => {
      await container.rules.delete(request.auth!.user.id, request.params.id, requestMeta(request));
      reply.status(204);
      return null;
    },
  );
}
