import pino from 'pino';
import { config } from './config.js';

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'req.body.password',
  'req.body.confirmPassword',
  'req.body.currentPassword',
  'req.body.token',
  'req.body.selfieImage',
  'req.body.idNumber',
  'req.body.bvn',
  'req.body.nin',
  'req.body.accountNumber',
  '*.password',
  '*.confirmPassword',
  '*.currentPassword',
  '*.token',
  '*.selfieImage',
  '*.idNumber',
  '*.bvn',
  '*.nin',
  '*.accountNumber',
  '*.authorization',
  '*.cookie',
];

export const logger = pino({
  level: config.logLevel,
  base: { service: 'paysplit-api', env: config.env },
  redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
  timestamp: pino.stdTimeFunctions.isoTime,
  serializers: {
    req(request: any) {
      return {
        id: request.id,
        method: request.method,
        url: String(request.url).split('?')[0],
        remoteAddress: request.ip,
      };
    },
    res(response: any) {
      return { statusCode: response.statusCode };
    },
    err(error: Error & { code?: string }) {
      return {
        type: error.name,
        message: error.message,
        code: error.code,
        stack: config.isProduction ? undefined : error.stack,
      };
    },
  },
});

/** Mask an email for logs/notifications: ada@example.com -> a***@example.com */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const first = local?.slice(0, 1) ?? '';
  return `${first}***@${domain}`;
}

/** Mask an account/identifier: show last four only. */
export function maskIdentifier(value: string): string {
  const digits = value.replace(/\s+/g, '');
  if (digits.length <= 4) return '****';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}
