# Acceptance checklist (tick only when verified by test or by running it)

Evidence commands: `npm test` (86 passing), `npm run ledger:verify`, `node scripts/a11y.mjs`,
`node scripts/ui-smoke.mjs`, `npm audit --omit=dev`, Lighthouse 12 (accessibility). Live provider
items require valid sandbox credentials and are marked blocked.

## Money & ledger

- [x] All money is integer minor units (bigint); no float on money paths — `src` grep + money tests
- [x] Allocation engine passes every fixture in `docs/fixtures/allocation-test-vectors.json` + property tests (`test/unit/allocation.test.ts`)
- [x] Percent base = original salary; floor rounding; documented (tests + README)
- [x] Insufficient funds → whole-rule skip with requested/available; later rules evaluated (`test/integration/split.test.ts`)
- [x] Ledger entries always balance (DB constraint trigger); UPDATE/DELETE rejected; balances derived (`test/integration/ledger-integrity.test.ts`)
- [x] `ledger:verify` passes after the API e2e run (script + e2e assertion)
- [x] Dashboard/wallet/history/statement totals reconcile to ledger; internal allocations not income (e2e + statement assertions)

## Idempotency & reliability

- [x] Same pay-in webhook ×3 (parallel) → one salary_payment, one ledger posting, one execution (`test/integration/webhook.test.ts`)
- [x] Concurrent Run Now + auto split on same funds → allocated once, never above salary (`test/integration/split.test.ts`)
- [x] Transfer retry with same idempotency key never sends a second transfer (`test/integration/transfers.test.ts`)
- [x] Uncertain provider result stays unknown/retrying, reconciled before retry, never prematurely failed (`test/integration/transfers.test.ts`)
- [x] Terminal statuses never regress; out-of-order webhooks handled (webhook test)
- [x] Scheduler tick is idempotent; missed run recovered; no duplicate auto run per pay-cycle (`test/integration/reconciliation.test.ts`)

## Security

- [x] KYC gate enforced on backend for restricted actions; direct API test as unverified user (`test/integration/authz.test.ts`)
- [x] IDOR tests: user A cannot read/modify user B's wallets, beneficiaries, rules, transactions, receipts, splits, salary payments (`test/integration/authz.test.ts`)
- [x] Admin routes forbidden to normal users; admin actions audited (`test/integration/authz.test.ts`, reconciliation test)
- [x] Passwords hashed Argon2id; rate limits on auth/verify/reset (tests); secure cookies + CSRF double-submit (test)
- [x] Webhook signatures verified with raw body; replay-safe (tests)
- [x] No secrets in repo/history — gitleaks 8.30.1 scanned all commits (`gitleaks git .`): no leaks; CI runs the same action
- [x] Input validation on every endpoint; consistent error envelope (zod + tests)
- [x] Provider error messages redacted for account numbers/emails before storage/return
- [x] Log redaction includes auth/cookies/passwords/tokens/identifiers; request query strings omitted

## Product (PRD refs)

- [x] Signup + email verification via SMTP adapter (console transport verified locally; live SMTP needs credentials) (FR-01/02)
- [~] Dojah BVN/NIN + liveness; status mapping; gating (FR-04…06) — code + fake-provider tests pass; **live sandbox call blocked on credentials**
- [x] Virtual account provisioned & displayed/copyable (FR-07); expected salary day (FR-08) — provider provisioning code paths tested with test double; live blocked
- [x] Wallets incl. optional target & progress (FR-09/10); beneficiaries lookup & masking (FR-12/13)
- [x] Rules: fixed/percent, priority, one per destination, review/activate, pause, delete keeps history (FR-14…17)
- [x] Auto split on confirmed pay-in + Run Now with review; results show success/pending/failed/skipped (FR-18/19)
- [x] Split history + breakdown (FR-20); dashboard (FR-21); history filters/search/pagination (FR-22)
- [x] Transaction detail + PDF receipt (FR-23); CSV + PDF statements reconcile with transactions
- [x] In-app + email notifications for key events, deduped (FR-24); profile/settings (FR-25)
- [x] Monthly split summary notification + email (one per user per completed month in their timezone; deduped; respects summary-email preference) (`test/integration/limits.test.ts`)
- [x] Tiered disbursement limits by KYC status: unverified tier cannot disburse; verified tier capped per transfer (₦1,000,000) and per pay cycle (₦5,000,000); breach holds the split whole (`test/unit/limits.test.ts`, `test/integration/limits.test.ts`)
- [x] Audit log · structured logs · health checks · rate limiting · data export (P1)
- [x] (P1) Wallet→salary move (internal ledger), scheduler, admin area, reconciliation view

## UX

- [x] Matches Figma (web) — duplicate file `SSkAXuZpJfvYI8PqcDI1CO` used as the visual source of truth; design system and all customer/admin screens reskinned (see `docs/DECISIONS.md` 2026-12-16). Original file `lvhOGOmnrBQYJDRNdbIP9D` remains unshared, so exact parity with it cannot be confirmed.
- [x] Empty/loading/error/success states on screens; responsive mobile/desktop; keyboard focus; labelled fields
- [x] WCAG 2.2 AA basics — axe: 0 serious/critical violations on 12 key pages (re-run 2026-12-16 after the Figma reskin)
- [x] Browser smoke: no console/page errors on 23 page views (`scripts/ui-smoke.mjs`, screenshots in `docs/screens/`; re-run 2026-12-16 after the reskin — fixed the script to wait for data and to avoid Playwright's caret-hiding style triggering spurious hydration warnings)

## Deliverables

- [x] Public repo (local git; push pending) + comprehensive README
- [ ] Live URL — **pending human deployment (Neon/Render/Vercel)**
- [x] Demo script/seed data (`docs/DEMO_SCRIPT.md`, `seed:demo`) — recording is human
- [x] `docs/TOOL_CHOICES.md`
- [x] OpenAPI exported (`docs/openapi.json`, 58 paths) and served at `/docs`
- [x] CI workflow (lint, typecheck, tests, ledger verify, build, gitleaks) + scheduler cron workflow
- [ ] Live provider verification (HePaid pay-in/webhook, Dojah approval, ZeptoMail delivery) — **partially verified (2026-12-16)**
      - **HePaid ✅ (sandbox adapter, real HTTP):** with the supplied Test/Secret key, `npm run hepaid:check` passed
        (product `PaySpit`, mode Test, NGN balance funded, 374 banks). Live adapter smoke passed for
        `createCollectionAccount` → `getCollectionAccount` → `creditSalary` (confirmed) → `getCollectionBalance`
        → `resolveAccount` (`011/3046507407` → `SALIU MOSHOOD KOLAWOLE`) → `transfer` (first transfer Succeeded and
        debited the wallet; a second same-recipient/same-amount transfer was correctly reported Failed by the
        gateway) → `getTransfer`. The app-level `GET /banks` now returns 374 banks from the running API.
      - **HePaid webhook ❌:** `HEPAID_WEBHOOK_SECRET` in `.env` still equals the `.env.example` placeholder
        (`whsec_REPLACE_ME`); register a Test-mode endpoint against a tunnel, copy the real `whsec_…`, and send
        the console test ping.
      - **Dojah ❌:** `DOJAH_APP_ID` / `DOJAH_SECRET_KEY` still equal the placeholders; a sandbox liveness probe
        returns `401 Enter Correct AppId`. Real approval flow (BVN `22222222222` / NIN `70123456789` + selfie)
        still needs real sandbox keys.
      - **ZeptoMail ❌:** `MAIL_TRANSPORT=console` and `SMTP_PASSWORD` is still the placeholder; emails are written
        to `.dev-mail/*.eml`, not sent. Switch `MAIL_TRANSPORT=smtp` and set a real ZeptoMail password to verify
        delivery.
      - Also in `.env`: `SESSION_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET`, `DEMO_PASSWORD`,
        `ADMIN_SEED_PASSWORD` still equal the `.env.example` sample values — fine for local dev, but they must be
        replaced with fresh random values before any deployment.
- [x] Lighthouse accessibility ≥90 — 100 on landing, login and signup (Lighthouse 12); authenticated
      pages covered by the axe run (0 serious/critical)
