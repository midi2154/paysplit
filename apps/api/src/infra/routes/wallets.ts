import { z } from 'zod';
import {
  moveToSalarySchema,
  walletCreateSchema,
  walletUpdateSchema,
} from '@paysplit/shared';
import type { Container } from '../../container.js';
import { idempotencyKey, requestMeta } from './auth.js';

const idParams = z.object({ id: z.string().uuid() });

export function registerWalletRoutes(app: any, container: Container): void {
  app.get(
    '/wallets',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Wallets'], summary: 'List your wallets with derived balances' },
    },
    async (request: any) => container.wallets.list(request.auth!.user.id),
  );

  app.post(
    '/wallets',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Wallets'],
        summary: 'Create a savings wallet (configuration allowed before KYC)',
        body: walletCreateSchema,
      },
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const wallet = await container.wallets.create(
        request.auth!.user.id,
        request.body,
        requestMeta(request),
      );
      reply.status(201);
      return wallet;
    },
  );

  app.get(
    '/wallets/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Wallets'],
        summary: 'Wallet detail with balance, totals and linked rule',
        params: idParams,
      },
    },
    async (request: any) => container.wallets.get(request.auth!.user.id, request.params.id),
  );

  app.patch(
    '/wallets/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Wallets'],
        summary: 'Update wallet details or target amount',
        params: idParams,
        body: walletUpdateSchema,
      },
    },
    async (request: any) =>
      container.wallets.update(
        request.auth!.user.id,
        request.params.id,
        request.body,
        requestMeta(request),
      ),
  );

  app.delete(
    '/wallets/:id',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Wallets'],
        summary: 'Archive an empty wallet (history and rules are retained)',
        params: idParams,
      },
    },
    async (request: any, reply: any) => {
      await container.wallets.archive(
        request.auth!.user.id,
        request.params.id,
        requestMeta(request),
      );
      reply.status(204);
      return null;
    },
  );

  app.post(
    '/wallets/:id/move-to-salary',
    {
      preHandler: [app.authenticate, app.requireKyc, app.requireSalaryAccount],
      schema: {
        tags: ['Wallets'],
        summary: 'Move funds from a wallet back to your salary account',
        params: idParams,
        body: moveToSalarySchema,
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const result = await container.wallets.moveToSalary({
        userId: request.auth!.user.id,
        walletId: request.params.id,
        amountMinor: BigInt(request.body.amount),
        idempotencyKey: idempotencyKey(request),
        ...requestMeta(request),
      });
      reply.header('Idempotent-Replayed', result.replayed ? 'true' : 'false');
      reply.status(201);
      const { replayed: _replayed, ...body } = result;
      return body;
    },
  );
}
