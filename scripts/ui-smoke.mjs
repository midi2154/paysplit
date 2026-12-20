import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';

// Reuse local .env credentials when run directly (never printed). Process env wins.
const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) loadEnv({ path: envPath, quiet: true });
for (const [target, source] of [
  ['ADMIN_EMAIL', 'ADMIN_SEED_EMAIL'],
  ['ADMIN_PASSWORD', 'ADMIN_SEED_PASSWORD'],
]) {
  if (!process.env[target] && process.env[source]) process.env[target] = process.env[source];
}

const base = process.env.WEB_BASE_URL ?? 'http://localhost:3000';
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const outDir = new URL('../docs/screens/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();
const issues = [];
page.on('pageerror', (error) => issues.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') {
    const text = message.text();
    const expected =
      text.includes('Download the React DevTools') ||
      (/Failed to load resource/.test(text) && /(401|404)/.test(text));
    if (!expected) issues.push(`console: ${text}`);
  }
});

async function waitForContent(target) {
  await target.waitForLoadState('networkidle').catch(() => {});
  await target.waitForFunction(() => !globalThis.document.querySelector('[aria-busy="true"]'), null, {
    timeout: 15000,
  }).catch(() => {});
  await target.waitForTimeout(600);
}

async function shot(name, path, pageOr = page) {
  await pageOr.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
  // Wait for client data to settle so screenshots show real content, not loading skeletons.
  await waitForContent(pageOr);
  const body = await pageOr.locator('body').innerText().catch(() => '');
  if (/Application error|Unhandled Runtime Error|This page could not be found/i.test(body)) {
    issues.push(`render: ${path} -> ${body.slice(0, 160)}`);
  }
  if (await pageOr.locator('[aria-busy="true"]').count()) {
    issues.push(`loading: ${path} still shows a loading skeleton after 15s`);
  }
  // caret: 'initial' — Playwright's default 'hide' injects inline style= before React hydrates,
  // which triggers a spurious hydration-mismatch console error.
  await pageOr.screenshot({ path: `${outDir}${name}.png`, fullPage: false, caret: 'initial' });
  console.log(`captured ${name} (${path})`);
}

await shot('01-landing', '/');
await shot('02-login', '/login');
await shot('03-signup', '/signup');

// Customer login
await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
await page.fill('#email', process.env.DEMO_EMAIL ?? 'demo@paysplit.test');
await page.fill('#password', process.env.DEMO_PASSWORD ?? 'Demo-Passw0rd!2026');
await page.click('button[type=submit]');
await page.waitForURL(/dashboard|verify-email/, { timeout: 20000 });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${outDir}04-dashboard.png` });
console.log(`logged in -> ${page.url()}`);

for (const [name, path] of [
  ['05-wallets', '/wallets'],
  ['06-beneficiaries', '/beneficiaries'],
  ['07-rules', '/rules'],
  ['08-splits', '/splits'],
  ['09-transactions', '/transactions'],
  ['10-settings', '/settings'],
  ['11-notifications', '/notifications'],
  ['12-onboarding', '/onboarding'],
  ['13-kyc', '/onboarding/kyc'],
  ['14-salary-account', '/onboarding/salary-account'],
  ['15-rule-builder', '/rules/new'],
]) {
  await shot(name, path);
}

// Mobile dashboard
await page.setViewportSize({ width: 390, height: 844 });
await shot('16-mobile-dashboard', '/dashboard');
await page.setViewportSize({ width: 1440, height: 960 });

// Admin
const admin = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const adminPage = await admin.newPage();
adminPage.on('pageerror', (error) => issues.push(`admin pageerror: ${error.message}`));
adminPage.on('console', (message) => {
  if (message.type() !== 'error') return;
  const text = message.text();
  const expected =
    text.includes('Download the React DevTools') ||
    (/Failed to load resource/.test(text) && /(401|404)/.test(text));
  if (!expected) issues.push(`admin console: ${text}`);
});
await adminPage.goto(`${base}/admin/login`, { waitUntil: 'networkidle' });
await adminPage.waitForSelector('#admin-email');
await adminPage.waitForTimeout(1500);
await adminPage.fill('#admin-email', process.env.ADMIN_EMAIL ?? 'admin@paysplit.test');
await adminPage.fill('#admin-password', process.env.ADMIN_PASSWORD ?? 'Admin-Password-2026!');
// The form is a client component; a click before hydration is a no-op, so retry.
for (let attempt = 0; attempt < 3; attempt += 1) {
  await adminPage.click('button[type=submit]');
  try {
    await adminPage.waitForURL(/\/admin$/, { timeout: 10000 });
    break;
  } catch (error) {
    if (attempt === 2) throw error;
  }
}
await waitForContent(adminPage);
await adminPage.screenshot({ path: `${outDir}17-admin-overview.png`, caret: 'initial' });
console.log('captured 17-admin-overview (/admin)');
for (const [name, path] of [
  ['18-admin-users', '/admin/users'],
  ['19-admin-payins', '/admin/payins'],
  ['20-admin-salary', '/admin/salary'],
  ['21-admin-reconciliation', '/admin/reconciliation'],
  ['22-admin-audit', '/admin/audit'],
  ['23-admin-settings', '/admin/settings'],
]) {
  await shot(name, path, adminPage);
}

await admin.close();
await context.close();
await browser.close();

if (issues.length > 0) {
  console.error('\nUI issues detected:');
  for (const issue of [...new Set(issues)]) console.error(` - ${issue}`);
  process.exitCode = 1;
} else {
  console.log('\nUI smoke passed with no console/page errors.');
}
