import { injectApiRequest } from '@paysplit/api/serverless';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const { response } = await injectApiRequest(request);
  return response;
}
