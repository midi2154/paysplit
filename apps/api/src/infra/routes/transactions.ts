import { z } from 'zod';
import { statementQuerySchema, transactionQuerySchema } from '@paysplit/shared';
import type { Container } from '../../container.js';

const idParams = z.object({ id: z.string().uuid() });

export function registerTransactionRoutes(app: any, container: Container): void {
  app.get(
    '/transactions',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Transactions'],
        summary: 'Search, filter and paginate transaction history',
        querystring: transactionQuerySchema,
      },
    },
    async (request: any) =>
      container.transactions.list(request.auth!.user.id, request.query as any),
  );

  app.get(
    '/transactions/:id',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Transactions'], summary: 'Transaction detail', params: idParams },
    },
    async (request: any) => container.transactions.get(request.auth!.user.id, request.params.id),
  );

  app.get(
    '/transactions/:id/receipt.pdf',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Transactions'],
        summary: 'Download a PDF receipt for a successful transaction',
        params: idParams,
      },
    },
    async (request: any, reply: any) => {
      const { buffer, filename } = await container.transactions.receiptPdf(
        request.auth!.user.id,
        request.params.id,
      );
      reply
        .type('application/pdf')
        .header('Content-Disposition', `attachment; filename="${filename}"`);
      return reply.send(buffer);
    },
  );

  app.get(
    '/statements',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Transactions'],
        summary: 'Download an account statement (CSV or PDF) that reconciles with transactions',
        querystring: statementQuerySchema,
      },
    },
    async (request: any, reply: any) => {
      const query = request.query as z.infer<typeof statementQuerySchema>;
      const userId = request.auth!.user.id;
      if (query.format === 'csv') {
        const statement = await container.transactions.statement(userId, query.from, query.to);
        const csv = container.transactions.statementCsv(statement);
        reply
          .type('text/csv; charset=utf-8')
          .header(
            'Content-Disposition',
            `attachment; filename="paysplit-statement-${query.from}-to-${query.to}.csv"`,
          );
        return reply.send(csv);
      }
      const buffer = await container.transactions.statementPdf(userId, query.from, query.to);
      reply
        .type('application/pdf')
        .header(
          'Content-Disposition',
          `attachment; filename="paysplit-statement-${query.from}-to-${query.to}.pdf"`,
        );
      return reply.send(buffer);
    },
  );
}
