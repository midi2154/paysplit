import type { Container } from './container.js';

/**
 * Serverless bridge.
 *
 * The API is a normal Fastify app. On a long-lived host `src/index.ts` calls
 * `app.listen()`. On Vercel (no long-lived process) the Next.js route handlers import
 * this module, build the same app once per function instance, and route Web `Request`s
 * through `app.inject()` — so validation, auth, CSRF, CORS, raw-body webhook signatures,
 * rate limits and OpenAPI behave identically in both runtimes.
 *
 * Everything that reads configuration is loaded dynamically inside `getApiRuntime()`:
 * `next build` loads route modules to collect page data, and the API's production-only
 * env validation must not run (or throw) at build time.
 */

export interface ApiRuntime {
  app: any;
  container: Container;
}

let runtimePromise: Promise<ApiRuntime> | null = null;

export function getApiRuntime(): Promise<ApiRuntime> {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const [{ buildApp }, { logger }] = await Promise.all([
        import('./server.js'),
        import('./logger.js'),
      ]);
      const { app, container } = await buildApp();
      await (app as any).ready();
      logger.info({ env: process.env.NODE_ENV }, 'PaySplit API runtime ready');
      return { app, container };
    })().catch((error) => {
      runtimePromise = null;
      throw error;
    });
  }
  return runtimePromise;
}

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length',
  'date',
]);

/**
 * Inject a Web Request into Fastify and convert the light-my-request response back to a
 * Web Response. Raw body bytes are preserved (required for HePaid webhook HMAC checks).
 */
export async function injectApiRequest(
  request: Request,
): Promise<{ response: Response; container: Container }> {
  const { app, container } = await getApiRuntime();
  const url = new URL(request.url);

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  let payload: Buffer | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    payload = Buffer.from(await request.arrayBuffer());
  }

  const forwardedFor = headers['x-forwarded-for']?.split(',')[0]?.trim();
  const remoteAddress = forwardedFor || headers['x-real-ip'] || undefined;

  const result = await app.inject({
    method: request.method,
    url: `${url.pathname}${url.search}`,
    headers,
    payload,
    remoteAddress,
  });

  const responseHeaders = new Headers();
  for (const [key, value] of Object.entries(result.headers)) {
    if (value === undefined || value === null) continue;
    const lower = key.toLowerCase();
    if (HOP_BY_HOP.has(lower)) continue;
    if (Array.isArray(value)) {
      for (const item of value) responseHeaders.append(key, String(item));
    } else {
      responseHeaders.set(key, String(value));
    }
  }

  const status = result.statusCode;
  const hasNoBody = request.method === 'HEAD' || status === 204 || status === 304;
  let body: Uint8Array | null = null;
  if (!hasNoBody) {
    const raw = result.rawPayload as Buffer;
    body = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }

  return {
    response: new Response(body, { status, headers: responseHeaders }),
    container,
  };
}

/**
 * Drain queued jobs and the email outbox. On Vercel there is no long-lived worker, so
 * mutating route handlers call this from `after()` once the response has been sent.
 * Bounded so it finishes well inside the function maxDuration; anything left over is
 * picked up by the idempotent cron tick (`POST /api/v1/internal/cron/tick`).
 */
export async function scheduleBackgroundDrain(container: Container): Promise<void> {
  const deadline = Date.now() + 25_000;
  for (let pass = 0; pass < 8 && Date.now() < deadline; pass += 1) {
    try {
      const jobs = await container.runner.run(25);
      const mail = await container.emails.processOutbox(50);
      if (jobs.processed === 0 && jobs.failed === 0 && mail.sent === 0 && mail.failed === 0) {
        break;
      }
      // Failed items are rescheduled with backoff; give the loop a moment before re-checking.
      if (jobs.failed > 0 || mail.failed > 0) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    } catch (error) {
      const { logger } = await import('./logger.js');
      logger.error({ err: error }, 'background drain pass failed');
      break;
    }
  }
}
