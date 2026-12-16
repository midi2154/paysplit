import { kycSubmitSchema } from '@paysplit/shared';
import { eq } from 'drizzle-orm';
import type { Container } from '../../container.js';
import { db } from '../../db/client.js';
import { salaryAccounts } from '../../db/schema.js';
import { salaryAccountDto } from '../../application/dto.js';
import { requestMeta } from './auth.js';

let bankCache: { at: number; banks: Awaited<ReturnType<Container['payments']['listBanks']>> } | null =
  null;

async function salaryAccountFor(container: Container, userId: string) {
  void container;
  const [row] = await db
    .select()
    .from(salaryAccounts)
    .where(eq(salaryAccounts.userId, userId))
    .limit(1);
  return row ? salaryAccountDto(row, true) : null;
}

export function registerKycRoutes(app: any, container: Container): void {
  app.get(
    '/kyc',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['KYC'], summary: 'Current verification status and salary account' },
    },
    async (request: any) => {
      const userId = request.auth!.user.id;
      return {
        kyc: await container.kyc.get(userId),
        salaryAccount: await salaryAccountFor(container, userId),
      };
    },
  );

  app.post(
    '/kyc',
    {
      preHandler: [app.authenticate, app.requireEmailVerified],
      schema: {
        tags: ['KYC'],
        summary: 'Submit BVN or NIN with a selfie for verification (Nigeria)',
        body: kycSubmitSchema,
      },
      config: { rateLimit: { max: 6, timeWindow: '10 minutes' } },
    },
    async (request: any) => {
      const userId = request.auth!.user.id;
      const meta = requestMeta(request);
      const kyc = await container.kyc.submit({
        userId,
        country: request.body.country,
        idType: request.body.idType,
        idNumber: request.body.idNumber,
        selfieImage: request.body.selfieImage,
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      return { kyc, salaryAccount: await salaryAccountFor(container, userId) };
    },
  );

  app.post(
    '/kyc/provision-salary-account',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['KYC'],
        summary: 'Retry salary account provisioning after verification approval',
      },
      config: { rateLimit: { max: 6, timeWindow: '10 minutes' } },
    },
    async (request: any) => {
      const userId = request.auth!.user.id;
      await container.kyc.provisionSalaryAccount(userId);
      return { salaryAccount: await salaryAccountFor(container, userId) };
    },
  );

  app.get(
    '/salary-account',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Salary'], summary: 'Your dedicated salary collection account' },
    },
    async (request: any) => salaryAccountFor(container, request.auth!.user.id),
  );

  app.post(
    '/salary-account/refresh',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Salary'], summary: 'Refresh provisioning status from the provider' },
      config: { rateLimit: { max: 12, timeWindow: '1 minute' } },
    },
    async (request: any) => {
      const userId = request.auth!.user.id;
      await container.kyc.refreshSalaryAccount(userId);
      return salaryAccountFor(container, userId);
    },
  );

  app.get(
    '/banks',
    {
      preHandler: [app.authenticate],
      schema: { tags: ['Beneficiaries'], summary: 'Supported payout banks' },
    },
    async () => {
      if (bankCache && Date.now() - bankCache.at < 60 * 60 * 1000) return bankCache.banks;
      const banks = await container.payments.listBanks();
      bankCache = { at: Date.now(), banks };
      return banks;
    },
  );
}
