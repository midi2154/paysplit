import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {
  serializerCompiler,
  validatorCompiler,
  jsonSchemaTransform,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { config } from './config.js';
import { logger } from './logger.js';
import { buildContainer, type Container, type ContainerOverrides } from './container.js';
import { registerErrorHandler } from './infra/error-handler.js';
import authPlugin from './infra/auth-plugin.js';
import { pingDatabase } from './db/client.js';
import { registerAuthRoutes } from './infra/routes/auth.js';
import { registerProfileRoutes } from './infra/routes/profile.js';
import { registerKycRoutes } from './infra/routes/kyc.js';
import { registerWalletRoutes } from './infra/routes/wallets.js';
import { registerBeneficiaryRoutes } from './infra/routes/beneficiaries.js';
import { registerRuleRoutes } from './infra/routes/rules.js';
import { registerSplitRoutes } from './infra/routes/splits.js';
import { registerTransactionRoutes } from './infra/routes/transactions.js';
import { registerNotificationRoutes } from './infra/routes/notifications.js';
import { registerDashboardRoutes } from './infra/routes/dashboard.js';
import { registerAdminRoutes } from './infra/routes/admin.js';
import { registerWebhookRoutes } from './infra/routes/webhooks.js';
import { registerInternalRoutes } from './infra/routes/internal.js';

export interface BuildAppOptions {
  container?: Container;
  overrides?: ContainerOverrides;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<{
  app: FastifyInstance;
  container: Container;
}> {
  const container = options.container ?? buildContainer(options.overrides);

  const app = Fastify({
    loggerInstance: logger,
    trustProxy: true,
    bodyLimit: 12 * 1024 * 1024,
    genReqId: (request) => {
      const header = request.headers['x-request-id'];
      if (typeof header === 'string' && /^[A-Za-z0-9._-]{8,100}$/.test(header)) return header;
      return randomUUID();
    },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: config.isProduction ? { maxAge: 15552000, includeSubDomains: true } : false,
  });
  await app.register(cookie);
  await app.register(cors, {
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Idempotency-Key', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id', 'Content-Disposition'],
    maxAge: 600,
  });
  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: '1 minute',
    allowList: [],
  });

  // Keep raw bytes for webhook HMAC verification; still expose parsed JSON to handlers.
  app.addContentTypeParser(
    'application/json',
    { parseAs: 'buffer' },
    (request, body: Buffer, done) => {
      request.rawBody = body;
      if (body.length === 0) {
        done(null, undefined);
        return;
      }
      try {
        done(null, JSON.parse(body.toString('utf8')));
      } catch {
        done(new Error('Invalid JSON body'), undefined);
      }
    },
  );

  await app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'PaySplit API',
        version: '1.0.0',
        description:
          'PaySplit routes confirmed salary into wallets and beneficiaries with a double-entry ledger. Money is integer minor units (kobo). Authenticated browser routes use the httpOnly session cookie plus the X-CSRF-Token header on unsafe methods.',
      },
      servers: [{ url: config.apiBaseUrl }],
      tags: [
        { name: 'Auth' },
        { name: 'Profile' },
        { name: 'KYC' },
        { name: 'Salary' },
        { name: 'Wallets' },
        { name: 'Beneficiaries' },
        { name: 'Rules' },
        { name: 'Splits' },
        { name: 'Transactions' },
        { name: 'Notifications' },
        { name: 'Dashboard' },
        { name: 'Admin' },
        { name: 'Webhooks' },
        { name: 'Internal' },
      ],
      components: {
        securitySchemes: {
          cookieAuth: {
            type: 'apiKey',
            in: 'cookie',
            name: 'ps_session',
            description: 'Session cookie set by POST /api/v1/auth/login',
          },
          cronSecret: {
            type: 'http',
            scheme: 'bearer',
            description: 'CRON_SECRET for /internal/cron/tick',
          },
        },
      },
      security: [{ cookieAuth: [] }],
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: true, persistAuthorization: false },
  });

  registerErrorHandler(app as any);
  await app.register(authPlugin as any, { container });

  app.get('/health', { schema: { tags: ['Internal'], security: [] } }, async () => ({
    status: 'ok',
    service: 'paysplit-api',
    time: new Date().toISOString(),
  }));

  app.get('/ready', { schema: { tags: ['Internal'], security: [] } }, async (_request, reply) => {
    const database = await pingDatabase();
    const ready = database;
    reply.status(ready ? 200 : 503);
    return {
      status: ready ? 'ready' : 'degraded',
      database,
      providers: {
        hepaid: Boolean(config.hepaid.secretKey),
        hepaidWebhook: Boolean(config.hepaid.webhookSecret),
        dojah: Boolean(config.dojah.appId && config.dojah.secretKey),
        email: config.mail.transport === 'smtp' ? Boolean(config.mail.password) : true,
      },
      time: new Date().toISOString(),
    };
  });

  await app.register(
    async (api) => {
      registerAuthRoutes(api, container);
      registerProfileRoutes(api, container);
      registerKycRoutes(api, container);
      registerWalletRoutes(api, container);
      registerBeneficiaryRoutes(api, container);
      registerRuleRoutes(api, container);
      registerSplitRoutes(api, container);
      registerTransactionRoutes(api, container);
      registerNotificationRoutes(api, container);
      registerDashboardRoutes(api, container);
      registerAdminRoutes(api, container);
      registerWebhookRoutes(api, container);
      registerInternalRoutes(api, container);
    },
    { prefix: '/api/v1' },
  );

  return { app: app as unknown as FastifyInstance, container };
}
