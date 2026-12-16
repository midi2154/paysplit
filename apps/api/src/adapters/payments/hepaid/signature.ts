import { createHmac, timingSafeEqual } from 'node:crypto';

export interface HePaidSignatureParts {
  timestamp: number;
  signature: string;
}

export function parseSignatureHeader(header: string | undefined): HePaidSignatureParts | null {
  if (!header) return null;
  const parts = header.split(',').reduce<Record<string, string>>((acc, part) => {
    const index = part.indexOf('=');
    if (index > 0) acc[part.slice(0, index).trim()] = part.slice(index + 1).trim();
    return acc;
  }, {});
  const t = Number(parts.t);
  if (!Number.isFinite(t) || !parts.v1) return null;
  return { timestamp: t, signature: parts.v1 };
}

/**
 * HePaid signs `{t}.{raw body}` with HMAC-SHA256 using the endpoint's whsec_ secret.
 * Returns hex. Never re-serialise the parsed body — pass the raw bytes.
 */
export function computeSignature(secret: string, timestamp: number, rawBody: Buffer | string): string {
  return createHmac('sha256', secret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest('hex');
}

export function verifySignature(args: {
  secret: string | undefined;
  header: string | undefined;
  rawBody: Buffer | string;
  toleranceSeconds: number;
  nowSeconds?: number;
}): boolean {
  const { secret, header, rawBody, toleranceSeconds } = args;
  if (!secret) return false;
  const parsed = parseSignatureHeader(header);
  if (!parsed) return false;
  const now = args.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - parsed.timestamp) > toleranceSeconds) return false;
  const expected = computeSignature(secret, parsed.timestamp, rawBody);
  if (parsed.signature.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(parsed.signature), Buffer.from(expected));
  } catch {
    return false;
  }
}
