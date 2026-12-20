/**
 * Types for the serverless bridge (compiled to dist/serverless.js by tsup).
 * Kept hand-written because the bridge is consumed by apps/web during `next build`.
 */
export interface ApiRuntime {
  app: unknown;
  container: unknown;
}

export function getApiRuntime(): Promise<ApiRuntime>;
export function injectApiRequest(
  request: Request,
): Promise<{ response: Response; container: unknown }>;
export function scheduleBackgroundDrain(container: unknown): Promise<void>;
