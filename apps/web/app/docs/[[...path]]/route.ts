import { injectApiRequest } from '@paysplit/api/serverless';

// Serves the Fastify Swagger UI + OpenAPI JSON at /docs in the single-project deployment.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const { response } = await injectApiRequest(request);
  return response;
}
