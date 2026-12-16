import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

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

async function shot(name, path) {
  await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  const body = await page.locator('body').innerText().catch(() => '');
  if (/Application error|Unhandled Runtime Error|This page could not be found/i.test(body)) {
    issues.push(`render: ${path} -> ${body.slice(0, 160)}`);
  }
  await page.screenshot({ path: `${outDir}${name}.png`, fullPage: false });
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
await adminPage.goto(`${base}/admin/login`, { waitUntil: 'networkidle' });
await adminPage.waitForTimeout(2000);
await adminPage.fill('#admin-email', process.env.ADMIN_EMAIL ?? 'admin@paysplit.test');
await adminPage.fill('#admin-password', process.env.ADMIN_PASSWORD ?? 'Admin-Password-2026!');
await adminPage.click('button[type=submit]');
await adminPage.waitForURL(/\/admin$/, { timeout: 20000 });
await adminPage.waitForTimeout(1600);
await adminPage.screenshot({ path: `${outDir}17-admin-overview.png` });
for (const [name, path] of [
  ['18-admin-users', '/admin/users'],
  ['19-admin-payins', '/admin/payins'],
  ['20-admin-salary', '/admin/salary'],
  ['21-admin-reconciliation', '/admin/reconciliation'],
  ['22-admin-audit', '/admin/audit'],
  ['23-admin-settings', '/admin/settings'],
]) {
  await adminPage.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
  await adminPage.waitForTimeout(1400);
  await adminPage.screenshot({ path: `${outDir}${name}.png` });
  console.log(`captured ${name} (${path})`);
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
