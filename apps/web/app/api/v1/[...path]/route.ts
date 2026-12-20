import { after } from 'next/server';
import { injectApiRequest, scheduleBackgroundDrain } from '@paysplit/api/serverless';

// The API runs inside the Next.js server on Vercel: same origin as the web app, so the
// httpOnly session cookie and CSRF double-submit cookie stay first-party.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

async function handle(request: Request): Promise<Response> {
  const { response, container } = await injectApiRequest(request);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    // Vercel has no long-lived worker: drain the Postgres job table and email outbox
    // after the response is sent. The GitHub Actions cron tick is the safety net.
    after(async () => {
      await scheduleBackgroundDrain(container);
    });
  }
  return response;
}

export {
  handle as GET,
  handle as HEAD,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
  handle as OPTIONS,
};
