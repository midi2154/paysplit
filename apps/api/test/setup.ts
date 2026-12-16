process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:55432/paysplit_test';
process.env.SESSION_SECRET = 'test-session-secret-0123456789abcdef0123456789abcdef';
process.env.FIELD_ENCRYPTION_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString(
  'base64',
);
process.env.CRON_SECRET = 'test-cron-secret-0123456789abcdef';
process.env.HEPAID_SECRET_KEY = 'hp_test_sk_test_secret_do_not_use';
process.env.HEPAID_WEBHOOK_SECRET = 'whsec_test_secret';
process.env.DOJAH_APP_ID = 'test-app-id';
process.env.DOJAH_SECRET_KEY = 'test-dojah-secret';
process.env.MAIL_TRANSPORT = 'console';
process.env.WORKER_ENABLED = 'false';
process.env.LOG_LEVEL = 'silent';
process.env.APP_BASE_URL = 'http://localhost:3000';
process.env.API_BASE_URL = 'http://localhost:4000';

import { afterAll } from 'vitest';
import { closeDatabase } from '../src/db/client.js';

afterAll(async () => {
  await closeDatabase().catch(() => undefined);
});
