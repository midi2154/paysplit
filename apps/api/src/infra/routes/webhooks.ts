import type { Container } from '../../container.js';

export function registerWebhookRoutes(app: any, container: Container): void {
  app.post(
    '/webhooks/hepaid',
    {
      schema: {
        tags: ['Webhooks'],
        summary: 'HePaid signed webhook receiver (raw-body HMAC verified)',
        security: [],
        hide: false,
      },
      config: { rateLimit: { max: 300, timeWindow: '1 minute' } },
    },
    async (request: any, reply: any) => {
      const rawBody =
        request.rawBody ?? Buffer.from(JSON.stringify(request.body ?? {}), 'utf8');
      const headers: Record<string, string | undefined> = {};
      for (const [key, value] of Object.entries(request.headers)) {
        headers[key.toLowerCase()] = Array.isArray(value) ? value[0] : value;
      }
      const result = await container.webhooks.handle(rawBody, headers);
      reply.status(200);
      return { received: true, status: result.status };
    },
  );
}
