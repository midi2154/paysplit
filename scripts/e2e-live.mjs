/* global document */
import { chromium } from 'playwright-core';
import postgres from 'postgres';
import { execFileSync, execSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { config as loadEnv } from 'dotenv';

/**
 * Live end-to-end test against the deployed PaySplit stack (Vercel + Neon + real
 * HePaid / Dojah / ZeptoMail sandboxes), driven through the real UI with Playwright.
 *
 *   node scripts/e2e-live.mjs              # headed (default)
 *   E2E_HEADLESS=1 node scripts/e2e-live.mjs
 *
 * The test reads verification / password-reset tokens from the production
 * email_outbox table (the same tokens the real ZeptoMail email carries), because
 * the test has no access to the recipient inbox.
 */

const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) loadEnv({ path: envPath, quiet: true });

const BASE = (process.env.E2E_BASE_URL ?? 'https://paysplit-sigma-ebon.vercel.app').replace(
  /\/$/,
  '',
);
const HEADLESS = process.env.E2E_HEADLESS === '1';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// Live admin credentials. Do not fall back to ADMIN_SEED_PASSWORD from .env: that is
// the local seeding password and may differ from the password seeded on production.
const ADMIN_EMAIL =
  process.env.E2E_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL ?? 'admin@paysplit.test';
const ADMIN_PASSWORD =
  process.env.E2E_ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD ?? 'Admin-Password-2026!';

const RUN_ID = Date.now().toString(36);
const EMAIL = `e2e+${RUN_ID}@paysplit.test`;
const PASSWORD = 'E2e-Test-Passw0rd!2026';
const NEW_PASSWORD = 'E2e-New-Passw0rd!2026';
const RESET_PASSWORD = 'E2e-Reset-Passw0rd!2026';

const SHOTS = resolve(process.cwd(), 'test-results', 'e2e');
await mkdir(SHOTS, { recursive: true });

function databaseUrl() {
  if (process.env.E2E_DATABASE_URL) return process.env.E2E_DATABASE_URL;
  const out = execSync('neon connection-string --project-id tiny-waterfall-60994559 --pooled', {
    encoding: 'utf8',
    shell: true,
  });
  return out.trim();
}

const sql = postgres(databaseUrl(), { max: 2, ssl: 'require', prepare: false });

async function outboxRow(email, template, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const rows = await sql`
      select template, status, attempts, text, html, created_at
      from email_outbox
      where to_email = ${email} and template = ${template}
      order by created_at desc
      limit 1
    `;
    if (rows[0]) return rows[0];
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No ${template} email enqueued for ${email}`);
}

function extractLink(text, pathPart) {
  const re = new RegExp(
    `https?://[^\\s"'<>]+${pathPart.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\s"'<>]*`,
  );
  const match = text.match(re);
  if (!match) throw new Error(`No ${pathPart} link in email body`);
  return match[0];
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: HEADLESS,
  args: ['--window-size=1440,980', '--window-position=40,40'],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  acceptDownloads: true,
});
const page = await context.newPage();

const consoleIssues = [];
function watch(target, label) {
  target.on('pageerror', (error) => consoleIssues.push(`${label} pageerror: ${error.message}`));
  target.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    const expected =
      text.includes('Download the React DevTools') ||
      (/Failed to load resource/.test(text) && /(401|403|404|409|422)/.test(text));
    if (!expected) consoleIssues.push(`${label} console: ${text}`);
  });
}
watch(page, 'customer');

async function snap(name, target = page) {
  await target.waitForLoadState('networkidle').catch(() => {});
  await target.waitForTimeout(350);
  await target.screenshot({
    path: resolve(SHOTS, `${name}.png`),
    fullPage: false,
    caret: 'initial',
  });
}

async function waitText(target, text, timeout = 30000) {
  await target.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
}

const passed = [];
let currentStep = '';
async function step(name, fn) {
  currentStep = name;
  const started = Date.now();
  try {
    await fn();
    passed.push(name);
    console.log(`  PASS  ${name} (${Date.now() - started}ms)`);
  } catch (error) {
    console.error(`  FAIL  ${name}: ${error.message}`);
    await page
      .screenshot({ path: resolve(SHOTS, `FAIL-${name.replace(/[^a-z0-9]+/gi, '-')}.png`) })
      .catch(() => {});
    throw error;
  }
}

async function loginCustomer(target, email, password, expectUrl = /\/dashboard/) {
  await target.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await target.fill('#email', email);
  await target.fill('#password', password);
  await target.getByRole('button', { name: 'Sign in', exact: true }).click();
  await target.waitForURL(expectUrl, { timeout: 30000 });
}

async function pollLatestSplit(predicate, timeoutMs = 120000) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeoutMs) {
    const res = await context.request.get(`${BASE}/api/v1/splits?limit=5`);
    if (res.ok()) {
      const body = await res.json();
      last = body.items?.[0] ?? null;
      if (last && predicate(last)) return last;
    }
    await page.waitForTimeout(2000);
  }
  throw new Error(`Timed out waiting for split: ${JSON.stringify(last)?.slice(0, 300)}`);
}

async function downloadVia(target, buttonName, timeout = 30000) {
  const [download] = await Promise.all([
    target.waitForEvent('download', { timeout }),
    target.getByRole('button', { name: buttonName }).click(),
  ]);
  const path = await download.path();
  return { download, path };
}

const ids = {};
let adminContext = null;
const t0 = Date.now();
console.log(`\nPaySplit live E2E — ${BASE}`);
console.log(`User: ${EMAIL} | headed: ${!HEADLESS}\n`);

try {
  // ------------------------------------------------------------------ landing
  await step('landing page renders', async () => {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'PaySplit');
    const body = await page.locator('body').innerText();
    assert.match(body, /salary/i);
    await snap('01-landing');
  });

  // ------------------------------------------------------------------ signup
  await step('sign up a new customer', async () => {
    await page.goto(`${BASE}/signup`, { waitUntil: 'domcontentloaded' });
    await page.fill('#firstName', 'Eve');
    await page.fill('#lastName', 'Tester');
    await page.fill('#email', EMAIL);
    await page.fill('#password', PASSWORD);
    await page.fill('#confirmPassword', PASSWORD);
    await page.locator('input[type=checkbox]').check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await waitText(page, 'Check your inbox');
    await snap('02-signup-check-inbox');
  });

  await step('verification email enqueued and link works', async () => {
    const row = await outboxRow(EMAIL, 'verify_email');
    const link = extractLink(row.text, '/verify-email');
    assert.ok(link.startsWith(BASE), `verification link should use APP_BASE_URL (${link})`);
    await page.goto(link, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Email verified', 30000);
    await snap('03-email-verified');
    await page.getByRole('link', { name: 'Continue onboarding' }).click();
    await page.waitForURL(/\/onboarding$/, { timeout: 30000 });
  });

  // ------------------------------------------------------------ onboarding
  await step('complete profile onboarding (phone + expected day)', async () => {
    await page.fill('#phone', '08012345678');
    await page.selectOption('#expected-day', '25');
    await page.getByRole('button', { name: 'Save and continue' }).click();
    await page.waitForURL(/\/onboarding\/kyc/, { timeout: 30000 });
    await waitText(page, 'Verify your identity');
    await snap('04-kyc-form');
  });

  await step('live Dojah KYC: BVN + liveness selfie approved', async () => {
    // Generate a real JPEG in the browser so the upload path (FileReader -> canvas -> base64) runs.
    const gen = await context.newPage();
    const selfieB64 = await gen.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 320;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#c9a98d';
      ctx.fillRect(0, 0, 320, 320);
      ctx.fillStyle = '#2d2d2d';
      ctx.beginPath();
      ctx.arc(160, 150, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0d7c2';
      ctx.beginPath();
      ctx.arc(160, 150, 48, 0, Math.PI * 2);
      ctx.fill();
      return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    });
    await gen.close();
    assert.ok(selfieB64.length > 500, 'selfie jpeg generated');

    await page.locator('#id-number').fill('22222222222');
    await page.locator('input[type=file]').setInputFiles({
      name: 'selfie.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from(selfieB64, 'base64'),
    });
    await waitText(page, 'Selfie captured', 15000);
    await page.locator('input[type=checkbox]').check();
    await page.getByRole('button', { name: /Submit for verification/ }).click();
    await waitText(page, 'Identity approved', 90000);
    await waitText(page, 'KYC approved');
    await snap('05-kyc-approved');
  });

  await step('HePaid collection account provisioned and shown', async () => {
    await page
      .getByRole('link', { name: /View salary account|Continue to setup checklist/ })
      .click();
    await page.waitForURL(/\/onboarding\/salary-account/, { timeout: 30000 });
    await waitText(page, 'Dedicated salary collection account', 30000);
    const body = await page.locator('body').innerText();
    assert.match(body, /active/i);
    assert.match(body, /Wema|bank/i);
    await snap('06-salary-account');
    const me = await (await context.request.get(`${BASE}/api/v1/auth/me`)).json();
    assert.equal(me.kyc.status, 'approved');
    assert.equal(me.salaryAccount?.status, 'active');
    ids.salaryAccountNumber = me.salaryAccount.accountNumber;
  });

  // ------------------------------------------------------------ destinations
  await step('create first wallet (E2E Savings)', async () => {
    await page.goto(`${BASE}/wallets/new`, { waitUntil: 'domcontentloaded' });
    await page.fill('#wallet-name', 'E2E Savings');
    await page.selectOption('#wallet-category', 'savings');
    await page.fill('#wallet-target', '50000');
    await page.fill('#wallet-description', 'E2E savings wallet');
    await page.getByRole('button', { name: 'Save wallet' }).click();
    await page.waitForURL(/\/wallets\/[0-9a-f-]+$/, { timeout: 30000 });
    ids.wallet1 = page.url().split('/wallets/')[1].split('?')[0];
    await waitText(page, 'Wallet overview');
    await waitText(page, 'Available balance');
    await snap('07-wallet-created');
  });

  await step('create second wallet (E2E Big Goal)', async () => {
    await page.goto(`${BASE}/wallets/new`, { waitUntil: 'domcontentloaded' });
    await page.fill('#wallet-name', 'E2E Big Goal');
    await page.selectOption('#wallet-category', 'other');
    await page.getByRole('button', { name: 'Save wallet' }).click();
    await page.waitForURL(/\/wallets\/[0-9a-f-]+$/, { timeout: 30000 });
    ids.wallet2 = page.url().split('/wallets/')[1].split('?')[0];
    await waitText(page, 'Wallet overview');
  });

  await step('create beneficiary with live HePaid account-name lookup', async () => {
    await page.goto(`${BASE}/beneficiaries/new`, { waitUntil: 'domcontentloaded' });
    await page.fill('#beneficiary-name', 'E2E Mother');
    await page.selectOption('#beneficiary-category', 'family');
    await page
      .locator('#beneficiary-bank option[value="011"]')
      .waitFor({ state: 'attached', timeout: 30000 });
    await page.selectOption('#beneficiary-bank', '011');
    await page.fill('#beneficiary-account', '3046507407');
    await page.getByRole('button', { name: 'Verify account' }).click();
    await waitText(page, 'SALIU MOSHOOD KOLAWOLE', 30000);
    await page.fill('#beneficiary-narration', 'Family support');
    await snap('08-beneficiary-resolved');
    await page.getByRole('button', { name: 'Save beneficiary' }).click();
    await page.waitForURL(/\/beneficiaries\/[0-9a-f-]+$/, { timeout: 30000 });
    ids.beneficiary = page.url().split('/beneficiaries/')[1].split('?')[0];
    await waitText(page, 'E2E Mother');
  });

  // ------------------------------------------------------------ rules
  await step('rule 1: 10% of salary to E2E Savings (wallet)', async () => {
    await page.goto(`${BASE}/wallets/${ids.wallet1}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Create rule' }).click();
    await page.waitForURL(/\/rules\/new/, { timeout: 30000 });
    await page.fill('#rule-name', 'E2E Ten Percent');
    await page.selectOption('#rule-priority', '1');
    await page.getByRole('button', { name: 'Percentage (%)' }).click();
    await page.fill('#rule-value', '10');
    await waitText(page, 'Live allocation preview');
    await snap('09-rule-builder-preview');
    await page.getByRole('button', { name: 'Save draft and review' }).click();
    await page.waitForURL(/\/rules\/[0-9a-f-]+\?review=1/, { timeout: 30000 });
    ids.rule1 = page.url().split('/rules/')[1].split('?')[0];
    await page.getByRole('dialog').waitFor({ state: 'visible', timeout: 20000 });
    await snap('10-rule-review-dialog');
    await page.getByRole('dialog').getByRole('button', { name: 'Activate rule' }).click();
    await waitText(page, 'Rule activated', 20000);
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 20000 });
  });

  await step('rule 2: fixed ₦100,000 to E2E Mother (beneficiary)', async () => {
    await page.goto(`${BASE}/beneficiaries/${ids.beneficiary}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Create split rule' }).click();
    await page.waitForURL(/\/rules\/new/, { timeout: 30000 });
    await page.fill('#rule-name', 'E2E Mother');
    await page.selectOption('#rule-priority', '2');
    await page.fill('#rule-value', '100000');
    await page.getByRole('button', { name: 'Save draft and review' }).click();
    await page.waitForURL(/\/rules\/[0-9a-f-]+\?review=1/, { timeout: 30000 });
    ids.rule2 = page.url().split('/rules/')[1].split('?')[0];
    await page.getByRole('dialog').waitFor({ state: 'visible', timeout: 20000 });
    await page.getByRole('dialog').getByRole('button', { name: 'Activate rule' }).click();
    await waitText(page, 'Rule activated', 20000);
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 20000 });
  });

  await step('rule 3: fixed ₦1,000,000 to E2E Big Goal (will be skipped whole)', async () => {
    await page.goto(`${BASE}/wallets/${ids.wallet2}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Create rule' }).click();
    await page.waitForURL(/\/rules\/new/, { timeout: 30000 });
    await page.fill('#rule-name', 'E2E Big Goal');
    await page.selectOption('#rule-priority', '3');
    await page.fill('#rule-value', '1000000');
    await page.getByRole('button', { name: 'Save draft and review' }).click();
    await page.waitForURL(/\/rules\/[0-9a-f-]+\?review=1/, { timeout: 30000 });
    ids.rule3 = page.url().split('/rules/')[1].split('?')[0];
    await page.getByRole('dialog').waitFor({ state: 'visible', timeout: 20000 });
    await page.getByRole('dialog').getByRole('button', { name: 'Activate rule' }).click();
    await waitText(page, 'Rule activated', 20000);
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 20000 });
  });

  await step('rules list shows all three active rules', async () => {
    await page.goto(`${BASE}/rules`, { waitUntil: 'domcontentloaded' });
    // "Split Rules" also appears in the nav, so wait for the loaded rule cards instead.
    await waitText(page, 'E2E Ten Percent', 20000);
    await waitText(page, '3 active rules', 20000);
    const body = await page.locator('body').innerText();
    assert.ok(body.includes('E2E Ten Percent'), 'rule 1 listed');
    assert.ok(body.includes('E2E Mother'), 'rule 2 listed');
    assert.ok(body.includes('E2E Big Goal'), 'rule 3 listed');
    assert.ok(body.includes('3 active rules'), '3 active rules count');
    await snap('11-rules-active');
  });

  await step('dashboard onboarding checklist complete', async () => {
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Salary Account Balance');
    const body = await page.locator('body').innerText();
    assert.ok(
      !body.includes('Complete Onboarding'),
      'onboarding banner should be gone once all steps are done',
    );
    await snap('12-dashboard-pre-salary');
  });

  // ------------------------------------------------------------ admin pay-in
  adminContext = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const adminPage = await adminContext.newPage();
  watch(adminPage, 'admin');

  await step('admin signs in and finds the new customer', async () => {
    await adminPage.goto(`${BASE}/admin/login`, { waitUntil: 'domcontentloaded' });
    await adminPage.fill('#admin-email', ADMIN_EMAIL);
    await adminPage.fill('#admin-password', ADMIN_PASSWORD);
    await adminPage.getByRole('button', { name: 'Confirm' }).click();
    await adminPage.waitForURL(/\/admin$/, { timeout: 30000 });
    await waitText(adminPage, 'Overview');
    await adminPage.goto(`${BASE}/admin/users`, { waitUntil: 'domcontentloaded' });
    await waitText(adminPage, 'Users');
    await adminPage.getByLabel('Search users by name or email').fill(EMAIL);
    const row = adminPage.locator('tr', { hasText: EMAIL });
    await row.waitFor({ state: 'visible', timeout: 20000 });
    await row.getByRole('link', { name: 'View' }).click();
    await adminPage.waitForURL(/\/admin\/users\/[0-9a-f-]+/, { timeout: 30000 });
    await waitText(adminPage, 'Eve Tester');
    await waitText(adminPage, 'Pay-in eligible');
    await snap('13-admin-user-detail', adminPage);
  });

  await step('admin pay-in ₦600,000 triggers the split', async () => {
    await adminPage.getByRole('button', { name: 'Initiate pay-in' }).click();
    const dialog = adminPage.getByRole('dialog');
    await dialog.waitFor({ state: 'visible', timeout: 15000 });
    await waitText(adminPage, 'Active rules', 15000);
    await dialog.getByText('E2E Ten Percent').waitFor({ state: 'visible', timeout: 15000 });
    await adminPage.fill('#payin-amount', '600000');
    await adminPage.fill('#payin-note', `E2E run ${RUN_ID}`);
    await snap('14-admin-payin-dialog', adminPage);
    await adminPage.getByRole('button', { name: 'Credit salary and split' }).click();
    await waitText(adminPage, 'Pay-in result', 120000);
    await waitText(adminPage, 'Remaining salary', 10000);
    await snap('15-admin-payin-result', adminPage);
    await adminPage.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await adminPage.getByRole('dialog').waitFor({ state: 'hidden', timeout: 10000 });
  });

  // ------------------------------------------------------------ split results
  let firstSplit;
  await step('background drain completes the admin split and HePaid transfers', async () => {
    firstSplit = await pollLatestSplit(
      (ex) => ex.status === 'successful' && ex.items.every((i) => i.status !== 'pending'),
      120000,
    );
    assert.equal(firstSplit.trigger, 'admin');
    assert.equal(firstSplit.totalAllocated, '16000000'); // ₦160,000 (60k wallet + 100k transfer)
    assert.equal(firstSplit.remainderAmount, '44000000'); // ₦440,000
    const byName = Object.fromEntries(firstSplit.items.map((i) => [i.ruleName, i]));
    assert.equal(byName['E2E Ten Percent'].status, 'allocated');
    assert.equal(byName['E2E Ten Percent'].allocated, '6000000');
    assert.equal(byName['E2E Mother'].status, 'success');
    assert.equal(byName['E2E Mother'].allocated, '10000000');
    assert.equal(byName['E2E Big Goal'].status, 'skipped_insufficient_funds');
    assert.equal(byName['E2E Big Goal'].allocated, '0');
  });

  await step('dashboard shows ledger-derived balances after the split', async () => {
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Salary Account Balance');
    const body = await page.locator('body').innerText();
    assert.ok(body.includes('₦440,000.00'), 'salary account balance ₦440,000.00 shown');
    assert.ok(body.includes('Run Now'), 'Run Now available for the unallocated remainder');
    await snap('16-dashboard-post-split');
  });

  await step('split history and breakdown show skipped rule whole', async () => {
    await page.goto(`${BASE}/splits`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Split history');
    await waitText(page, 'Successful', 20000);
    await snap('17-splits-list');
    await page.locator('a[href^="/splits/"]').first().click();
    await page.waitForURL(/\/splits\/[0-9a-f-]+/, { timeout: 30000 });
    await waitText(page, 'Split execution');
    const body = await page.locator('body').innerText();
    assert.ok(body.includes('₦160,000.00'), 'allocated ₦160,000.00');
    assert.ok(body.includes('₦440,000.00'), 'remaining ₦440,000.00');
    assert.ok(body.includes('E2E Ten Percent'));
    assert.ok(body.includes('E2E Mother'));
    assert.ok(body.includes('E2E Big Goal'));
    assert.ok(body.includes('Skipped — insufficient funds'));
    assert.ok(body.includes('Successful'));
    await snap('18-split-detail');
  });

  await step('wallet balances reflect allocations', async () => {
    await page.goto(`${BASE}/wallets/${ids.wallet1}`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Available balance');
    await waitText(page, '₦60,000.00');
    await snap('19-wallet-funded');
    await page.goto(`${BASE}/wallets/${ids.wallet2}`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Available balance');
    const body = await page.locator('body').innerText();
    assert.ok(body.includes('₦0.00'), 'skipped rule wallet stays at ₦0.00');
  });

  await step('transactions list, receipt PDF and statements download', async () => {
    await page.goto(`${BASE}/transactions`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Transaction & Splits History');
    await waitText(page, 'Transfer to E2E Mother', 20000);
    await waitText(page, 'Allocation to E2E Savings');
    const body = await page.locator('body').innerText();
    assert.ok(body.includes('Salary received'));
    assert.ok(body.includes('Successful'));
    await snap('20-transactions');

    // CSV statement
    const csv = await downloadVia(page, 'Export Statement CSV');
    assert.match(csv.download.suggestedFilename(), /^paysplit-statement-.*\.csv$/);
    const csvText = await readFile(csv.path, 'utf8');
    assert.ok(csvText.includes('Reference'), 'csv header');
    assert.ok(csvText.includes('Transfer to E2E Mother'), 'csv contains the beneficiary transfer');
    assert.ok(csvText.includes('Salary received'), 'csv contains salary');

    // PDF statement
    const pdf = await downloadVia(page, 'PDF statement');
    assert.match(pdf.download.suggestedFilename(), /^paysplit-statement-.*\.pdf$/);
    const pdfBuf = await readFile(pdf.path);
    assert.equal(pdfBuf.subarray(0, 5).toString(), '%PDF-');

    // Receipt from a successful transfer transaction
    await page.goto(`${BASE}/transactions?type=beneficiary_transfer`, {
      waitUntil: 'domcontentloaded',
    });
    await waitText(page, 'Transfer to E2E Mother', 20000);
    await page
      .getByRole('link', { name: /Transfer to E2E Mother/ })
      .first()
      .click();
    await page.waitForURL(/\/transactions\/[0-9a-f-]+/, { timeout: 30000 });
    await waitText(page, 'Transaction receipt');
    await snap('21-transaction-detail');
    const receipt = await downloadVia(page, 'Receipt PDF');
    assert.match(receipt.download.suggestedFilename(), /^paysplit-receipt-.*\.pdf$/);
    const receiptBuf = await readFile(receipt.path);
    assert.equal(receiptBuf.subarray(0, 5).toString(), '%PDF-');
  });

  await step('notifications listed and marked read', async () => {
    await page.goto(`${BASE}/notifications`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Notifications');
    await waitText(page, 'Salary split complete', 20000);
    await waitText(page, 'Transfer complete');
    await snap('22-notifications');
    await page.getByRole('button', { name: 'Mark all read' }).click();
    await waitText(page, 'All notifications marked read', 15000);
    await page.getByRole('button', { name: /^Unread/ }).click();
    await waitText(page, "You're all caught up", 15000);
    await snap('23-notifications-read');
  });

  await step('settings: profile, salary day, notifications, data export', async () => {
    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Settings');
    await page.fill('#settings-phone', '08012345679');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await waitText(page, 'Profile saved', 15000);
    await page.selectOption('#settings-expected-day', '26');
    await page.getByRole('button', { name: 'Save salary day' }).click();
    await waitText(page, 'Expected salary day saved', 15000);
    await page.locator('#notify-summaries').uncheck({ force: true });
    await page.getByRole('button', { name: 'Save preferences' }).click();
    await waitText(page, 'Notification preferences saved', 15000);
    await page.locator('#notify-summaries').check({ force: true });
    await page.getByRole('button', { name: 'Save preferences' }).click();
    await waitText(page, 'Notification preferences saved', 15000);
    await snap('24-settings');

    const exp = await downloadVia(page, 'Download data export');
    assert.match(exp.download.suggestedFilename(), /^paysplit-export-.*\.json$/);
    const json = JSON.parse(await readFile(exp.path, 'utf8'));
    assert.equal(json.user.email, EMAIL);
    assert.ok(json.wallets.length >= 2, 'export includes wallets');
    assert.ok(json.rules.length >= 3, 'export includes rules');
    assert.ok(json.transactions.length >= 4, 'export includes transactions');
    assert.equal(
      JSON.stringify(json).includes('idNumber'),
      false,
      'export must not include raw identifiers',
    );
  });

  // ------------------------------------------------------------ move + run now
  await step('move ₦1,000 from wallet to salary account', async () => {
    await page.goto(`${BASE}/wallets/${ids.wallet1}`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Available balance');
    await page.getByRole('button', { name: 'Move to salary' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor({ state: 'visible', timeout: 10000 });
    await page.fill('#move-amount', '1000');
    await dialog.getByRole('button', { name: 'Confirm move' }).click();
    await waitText(page, 'Moved to salary account', 20000);
    await dialog.waitFor({ state: 'hidden', timeout: 15000 });
    await waitText(page, '₦59,000.00', 15000);
    await snap('25-wallet-moved');
  });

  await step('manual Run Now consumes the unallocated remainder', async () => {
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Salary Account Balance');
    await waitText(page, '₦441,000.00', 15000);
    await page.getByRole('button', { name: 'Run Now' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor({ state: 'visible', timeout: 10000 });
    await dialog.getByText('Review Run Now').waitFor({ state: 'visible', timeout: 10000 });
    await dialog.getByText('E2E Big Goal').waitFor({ state: 'visible', timeout: 20000 });
    await snap('26-run-now-preview');
    const confirm = dialog.getByRole('button', { name: 'Confirm split' });
    await confirm.waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForFunction(
      () => {
        const buttons = [...document.querySelectorAll('[role="dialog"] button')];
        const target = buttons.find((b) => b.textContent?.includes('Confirm split'));
        return target && !target.disabled;
      },
      null,
      { timeout: 20000 },
    );
    await confirm.click();
    await waitText(page, 'Split started', 20000);
    await dialog.waitFor({ state: 'hidden', timeout: 20000 });

    const manual = await pollLatestSplit(
      (ex) =>
        ex.trigger === 'manual' &&
        ex.status === 'successful' &&
        ex.items.every((i) => i.status !== 'pending'),
      120000,
    );
    assert.equal(manual.totalAllocated, '16000000');
    assert.equal(manual.remainderAmount, '28100000');
    const byName = Object.fromEntries(manual.items.map((i) => [i.ruleName, i]));
    assert.equal(byName['E2E Ten Percent'].status, 'allocated');
    assert.equal(byName['E2E Mother'].status, 'success');
    assert.equal(byName['E2E Big Goal'].status, 'skipped_insufficient_funds');
  });

  await step('post-manual-run balances match the ledger', async () => {
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Salary Account Balance');
    await waitText(page, '₦281,000.00', 15000);
    await snap('27-dashboard-after-run-now');
    await page.goto(`${BASE}/wallets/${ids.wallet1}`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Available balance');
    await waitText(page, '₦119,000.00', 15000);
  });

  await step('API idempotency, CSRF and authorization checks (Playwright request)', async () => {
    const cookies = await context.cookies(BASE);
    const csrf = cookies.find((c) => c.name === 'ps_csrf')?.value;
    assert.ok(csrf, 'csrf cookie present');
    const key = `e2e-idem-${RUN_ID}`;
    const headers = { 'X-CSRF-Token': csrf, 'Idempotency-Key': key };
    const url = `${BASE}/api/v1/wallets/${ids.wallet1}/move-to-salary`;

    // Missing CSRF header is rejected.
    const noCsrf = await context.request.post(url, { data: { amount: '50000' } });
    assert.equal(noCsrf.status(), 403);
    assert.equal((await noCsrf.json()).error.code, 'forbidden');

    // First move of ₦500 succeeds; replay with the same key returns the same result.
    const first = await context.request.post(url, { headers, data: { amount: '50000' } });
    assert.equal(first.status(), 201);
    const firstBody = await first.json();
    const second = await context.request.post(url, { headers, data: { amount: '50000' } });
    assert.equal(second.status(), 201);
    assert.equal(second.headers()['idempotent-replayed'], 'true');
    const secondBody = await second.json();
    assert.equal(secondBody.transactionId, firstBody.transactionId);

    // Same key with a different body is a conflict.
    const conflict = await context.request.post(url, { headers, data: { amount: '60000' } });
    assert.equal(conflict.status(), 409);
    assert.equal((await conflict.json()).error.code, 'idempotency_conflict');

    // Wallet balance moved only once: ₦119,000 - ₦500 = ₦118,500.
    const wallet = await (
      await context.request.get(`${BASE}/api/v1/wallets/${ids.wallet1}`)
    ).json();
    assert.equal(wallet.balance, '11850000');

    // Customer cannot reach admin endpoints.
    const adminForbidden = await context.request.get(`${BASE}/api/v1/admin/overview`);
    assert.equal(adminForbidden.status(), 403);
    assert.equal((await adminForbidden.json()).error.code, 'forbidden');

    // Unauthenticated request is rejected.
    const anon = await browser.newContext().then((c) => c.request.get(`${BASE}/api/v1/auth/me`));
    assert.equal(anon.status(), 401);
  });

  // ------------------------------------------------------------ password flows
  await step('change password from settings and sign in with the new password', async () => {
    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Settings');
    await page.getByRole('button', { name: 'Change password' }).click();
    await page.locator('#current-password').fill(PASSWORD);
    await page.locator('#new-password-settings').fill(NEW_PASSWORD);
    await page.locator('#confirm-password-settings').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Update password' }).click();
    await page.waitForURL(/\/login/, { timeout: 30000 });
    await loginCustomer(page, EMAIL, NEW_PASSWORD);
    await waitText(page, 'Salary Account Balance');
  });

  await step('sign out via account menu', async () => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await page.waitForURL(/\/login/, { timeout: 30000 });
  });

  await step('forgot-password email link resets the password', async () => {
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await page.waitForURL(/\/forgot-password/, { timeout: 30000 });
    await page.fill('#forgot-email', EMAIL);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await waitText(page, 'Check your inbox', 20000);

    const row = await outboxRow(EMAIL, 'password_reset');
    const link = extractLink(row.text, '/reset-password');
    assert.ok(link.startsWith(BASE), 'reset link uses APP_BASE_URL');
    await page.goto(link, { waitUntil: 'domcontentloaded' });
    await waitText(page, 'Choose a new password');
    await page.fill('#new-password', RESET_PASSWORD);
    await page.fill('#confirm-new-password', RESET_PASSWORD);
    await snap('28-reset-password-form');
    await page.getByRole('button', { name: 'Update password' }).click();
    await waitText(page, 'Password updated', 20000);
    await snap('29-reset-password-done');
    await page.getByRole('link', { name: 'Sign in' }).click();
    await page.waitForURL(/\/login/, { timeout: 30000 });

    // The previous password no longer works.
    await page.fill('#email', EMAIL);
    await page.fill('#password', NEW_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await waitText(page, 'Email or password is incorrect', 15000);
    await snap('30-login-old-password-rejected');

    await page.fill('#password', RESET_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 30000 });
    await waitText(page, 'Salary Account Balance');
  });

  // ------------------------------------------------------------ authz redirects
  await step('unauthenticated dashboard redirects to login with next param', async () => {
    const anonContext = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const anonPage = await anonContext.newPage();
    await anonPage.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await anonPage.waitForURL(/\/login\?next=%2Fdashboard/, { timeout: 30000 });
    await anonContext.close();
  });

  await step('customer is redirected away from the admin console', async () => {
    await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  });

  // ------------------------------------------------------------ admin pages
  await step('admin console pages render with real data', async () => {
    const adminChecks = [
      ['/admin', 'Overview'],
      ['/admin/users', 'Users'],
      ['/admin/payins', 'Salary pay-in runs'],
      ['/admin/salary', 'Salary transactions'],
      ['/admin/reconciliation', 'Reconciliation'],
      ['/admin/audit', 'Audit log'],
      ['/admin/settings', 'Settings'],
    ];
    let index = 0;
    for (const [path, heading] of adminChecks) {
      await adminPage.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
      await waitText(adminPage, heading, 30000);
      const body = await adminPage.locator('body').innerText();
      assert.ok(
        !/Something went wrong|Application error/i.test(body),
        `${path} has no error state`,
      );
      await snap(`31-admin-${index}-${path.replace(/\//g, '-')}`, adminPage);
      index += 1;
    }
    await adminPage.goto(`${BASE}/admin/salary`, { waitUntil: 'domcontentloaded' });
    await waitText(adminPage, 'Eve Tester', 20000);
    await waitText(adminPage, '₦600,000.00');
    await adminPage.goto(`${BASE}/admin/audit`, { waitUntil: 'domcontentloaded' });
    await waitText(adminPage, 'admin.payin.confirmed', 20000);
    await adminPage.goto(`${BASE}/admin/settings`, { waitUntil: 'domcontentloaded' });
    await adminPage.getByRole('button', { name: 'Save profile' }).click();
    await waitText(adminPage, 'Admin profile updated', 15000);
  });

  // ------------------------------------------------------------ email + ledger
  await step('all transactional emails were sent through ZeptoMail', async () => {
    const templates = [
      'verify_email',
      'kyc_approved',
      'salary_received',
      'split_executed',
      'receipt',
      'password_changed',
      'password_reset',
    ];
    const started = Date.now();
    let pending = [];
    while (Date.now() - started < 60000) {
      const rows = await sql`
        select template, status, attempts
        from email_outbox
        where to_email = ${EMAIL}
        order by created_at asc
      `;
      pending = rows.filter((r) => r.status !== 'sent' || r.attempts === 0);
      const failed = rows.filter((r) => r.status === 'failed');
      if (failed.length) {
        throw new Error(`Failed emails: ${JSON.stringify(failed.map((f) => f.template))}`);
      }
      const seen = new Set(rows.filter((r) => r.status === 'sent').map((r) => r.template));
      if (pending.length === 0 && templates.every((t) => seen.has(t))) break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    const rows = await sql`
      select template, status, count(*)::int as n
      from email_outbox
      where to_email = ${EMAIL}
      group by template, status
      order by template
    `;
    for (const t of templates) {
      assert.ok(
        rows.some((r) => r.template === t && r.status === 'sent'),
        `email template ${t} was sent (saw ${JSON.stringify(rows)})`,
      );
    }
    assert.ok(
      rows.every((r) => r.status === 'sent'),
      'no queued or failed emails remain',
    );
  });

  await step('ledger invariants hold on the production database', async () => {
    const dbUrl = databaseUrl();
    const out = execFileSync('node', ['apps/api/dist/scripts/ledger-verify.js'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      encoding: 'utf8',
    });
    assert.ok(out.includes('RESULT: OK'), out);
    console.log('    ' + out.trim().split('\n').slice(-1)[0]);
  });

  await step('no unexpected browser console or page errors', async () => {
    assert.deepEqual(consoleIssues, [], `browser issues: ${consoleIssues.join(' | ')}`);
  });

  console.log(
    `\nALL ${passed.length} E2E STEPS PASSED in ${Math.round((Date.now() - t0) / 1000)}s`,
  );
  console.log(`Screenshots: ${SHOTS}`);
} catch (error) {
  console.error(`\nE2E FAILED at step "${currentStep}": ${error.stack ?? error.message}`);
  console.error(`Passed before failure: ${passed.length}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 }).catch(() => undefined);
  if (adminContext) await adminContext.close().catch(() => undefined);
  await context.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}
