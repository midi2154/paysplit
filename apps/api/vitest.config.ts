import { defineConfig } from 'vitest/config';

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:55432/paysplit_test';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    setupFiles: ['test/setup.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
    restoreMocks: true,
    reporters: ['default'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: databaseUrl,
      SESSION_SECRET: 'test-session-secret-0123456789abcdef0123456789abcdef',
      FIELD_ENCRYPTION_KEY: Buffer.from('0123456789abcdef0123456789abcdef').toString('base64'),
      CRON_SECRET: 'test-cron-secret-0123456789abcdef',
      HEPAID_SECRET_KEY: 'hp_test_sk_test_secret_do_not_use',
      HEPAID_WEBHOOK_SECRET: 'whsec_test_secret',
      DOJAH_APP_ID: 'test-app-id',
      DOJAH_SECRET_KEY: 'test-dojah-secret',
      MAIL_TRANSPORT: 'console',
      WORKER_ENABLED: 'false',
      LOG_LEVEL: 'silent',
      APP_BASE_URL: 'http://localhost:3000',
      API_BASE_URL: 'http://localhost:4000',
    },
  },
});
