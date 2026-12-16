import type { Container } from '../../container.js';
import { config } from '../../config.js';
import { safeEqual } from '../../application/crypto.js';
import { Errors } from '../../application/errors.js';

export function registerInternalRoutes(app: any, container: Container): void {
  app.post(
    '/internal/cron/tick',
    {
      schema: {
        tags: ['Internal'],
        summary: 'Idempotent scheduler tick (GitHub Actions / cron-job.org)',
        security: [{ cronSecret: [] }],
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request: any) => {
      const header = request.headers.authorization;
      const provided = header?.startsWith('Bearer ') ? header.slice(7) : '';
      if (!provided || !safeEqual(provided, config.cronSecret)) {
        throw Errors.unauthorized('Invalid cron secret');
      }
      const result = await container.scheduler.tick();
      return { ok: true, ...result };
    },
  );
}
