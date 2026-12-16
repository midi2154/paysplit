import { z } from 'zod';
import {
  beneficiaryCreateSchema,
  beneficiaryLookupSchema,
  beneficiaryUpdateSchema,
} from '@paysplit/shared';
import type { Container } from '../../container.js';
import { requestMeta } from './auth.js';

const idParams = z.object({ id: z.string().uuid() });

export function registerBeneficiaryRoutes(app: any, container: Container): void {
  app.get(
    '/beneficiaries',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Beneficiaries'], summary: 'List beneficiaries (account numbers masked)' },
    },
    async (request: any) => container.beneficiaries.list(request.auth!.user.id),
  );

  app.post(
    '/beneficiaries/lookup',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Beneficiaries'],
        summary: 'Resolve an account name with the payment provider',
        body: beneficiaryLookupSchema,
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request: any) =>
      container.beneficiaries.lookup(request.auth!.user.id, request.body),
  );

  app.post(
    '/beneficiaries',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Beneficiaries'],
        summary: 'Save a beneficiary after server-side account-name validation',
        body: beneficiaryCreateSchema,
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const beneficiary = await container.beneficiaries.create(
        request.auth!.user.id,
        request.body as any,
        requestMeta(request),
      );
      reply.status(201);
      return beneficiary;
    },
  );

  app.get(
    '/beneficiaries/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Beneficiaries'],
        summary: 'Beneficiary detail with masked account and linked rule',
        params: idParams,
      },
    },
    async (request: any) => container.beneficiaries.get(request.auth!.user.id, request.params.id),
  );

  app.patch(
    '/beneficiaries/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Beneficiaries'],
        summary: 'Update beneficiary details (bank details are re-validated)',
        params: idParams,
        body: beneficiaryUpdateSchema,
      },
    },
    async (request: any) =>
      container.beneficiaries.update(
        request.auth!.user.id,
        request.params.id,
        request.body as any,
        requestMeta(request),
      ),
  );

  app.delete(
    '/beneficiaries/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Beneficiaries'],
        summary: 'Remove a beneficiary (history is retained)',
        params: idParams,
      },
    },
    async (request: any, reply: any) => {
      await container.beneficiaries.remove(
        request.auth!.user.id,
        request.params.id,
        requestMeta(request),
      );
      reply.status(204);
      return null;
    },
  );
}
