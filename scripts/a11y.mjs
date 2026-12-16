import { chromium } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';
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
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();

async function audit(name, path) {
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''));
  const other = results.violations.filter((v) => !['serious', 'critical'].includes(v.impact ?? ''));
  console.log(`\n${name} (${path}) — ${results.violations.length} violations, ${serious.length} serious/critical`);
  for (const violation of [...serious, ...other]) {
    console.log(`  [${violation.impact}] ${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`);
    for (const node of violation.nodes.slice(0, 3)) {
      console.log(`    ${node.target.join(' ')}`);
    }
  }
  return serious.length;
}

let seriousTotal = 0;
for (const [name, path] of [
  ['Landing', '/'],
  ['Login', '/login'],
  ['Signup', '/signup'],
]) {
  seriousTotal += await audit(name, path);
}

await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.fill('#email', process.env.DEMO_EMAIL ?? 'demo@paysplit.test');
await page.fill('#password', process.env.DEMO_PASSWORD ?? 'Demo-Passw0rd!2026');
await page.click('button[type=submit]');
await page.waitForURL(/dashboard/, { timeout: 20000 });
for (const [name, path] of [
  ['Dashboard', '/dashboard'],
  ['Wallets', '/wallets'],
  ['Beneficiaries', '/beneficiaries'],
  ['Rules', '/rules'],
  ['Transactions', '/transactions'],
  ['Settings', '/settings'],
  ['KYC', '/onboarding/kyc'],
]) {
  seriousTotal += await audit(name, path);
}

const admin = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const adminPage = await admin.newPage();
await adminPage.goto(`${base}/admin/login`, { waitUntil: 'networkidle' });
await adminPage.waitForTimeout(1500);
await adminPage.fill('#admin-email', process.env.ADMIN_EMAIL ?? 'admin@paysplit.test');
await adminPage.fill('#admin-password', process.env.ADMIN_PASSWORD ?? 'Admin-Password-2026!');
await adminPage.click('button[type=submit]');
await adminPage.waitForURL(/\/admin$/, { timeout: 20000 });
for (const [name, path] of [
  ['Admin overview', '/admin'],
  ['Admin users', '/admin/users'],
]) {
  await adminPage.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await adminPage.waitForTimeout(1200);
  const results = await new AxeBuilder({ page: adminPage })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''));
  console.log(`\n${name} (${path}) — ${results.violations.length} violations, ${serious.length} serious/critical`);
  for (const violation of results.violations) {
    console.log(`  [${violation.impact}] ${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`);
    for (const node of violation.nodes.slice(0, 3)) console.log(`    ${node.target.join(' ')}`);
  }
  seriousTotal += serious.length;
}

await admin.close();
await context.close();
await browser.close();
if (seriousTotal > 0) {
  console.error(`\nAccessibility FAILED: ${seriousTotal} serious/critical issues.`);
  process.exitCode = 1;
} else {
  console.log('\nAccessibility: no serious/critical WCAG 2.2 AA issues detected.');
}
