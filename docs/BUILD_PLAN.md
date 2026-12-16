# Build plan (7 days). Do not skip exit criteria. Use `/phase <n>`.

## Phase 0 — Discovery & scaffold (≈0.5 day)
- Read all docs in CLAUDE.md order. Fetch HePaid docs and Dojah sandbox docs; fill the **verified** details into `docs/PROVIDERS.md` (endpoints, auth, webhook signature scheme, statuses, sandbox pay-in simulation, supported banks, transfer idempotency support, wallet→account support).
- Create monorepo, lint/format/tsc, Vitest, CI (incl. gitleaks), `.env` loader with zod-validated config that fails fast, pino logger with redaction, `/health`.
- Write `docs/DECISIONS.md` (ADR-style, short) and start `docs/HUMAN_TODO.md`.
**Exit:** CI green on empty app; provider facts documented; unknowns listed for the user.

## Phase 1 — Foundations: DB, auth, audit (≈1 day)
- Migrations; users, sessions, email verification (ZeptoMail), login, logout, reset, rate limits, password policy, audit log, notification + outbox tables, request-id middleware, error envelope.
- OpenAPI served at `/docs`.
**Exit:** can sign up → receive real verification email → verify → log in. Tests for auth + rate limit + authz middleware.

## Phase 2 — Money core (≈1 day) ← most heavily graded
- `money.ts` (BigInt helpers, formatting NGN, parse from decimal string without float), basis-point helpers.
- `allocation-engine.ts` + tests from fixtures + property tests.
- Ledger tables, triggers (balanced entries, immutability), posting service, balance queries, invariant checker (`pnpm ledger:verify`: Σ all lines = 0, per-entry zero, derived balances ≥ 0 where required).
- Idempotency-key middleware/table.
**Exit:** all fixtures pass; ledger invariants enforced at DB level (attempt to violate → test passes by failing); concurrency test: N parallel executions of the same payment produce exactly one.

## Phase 3 — Providers (≈1 day)
- `PaymentProvider` HePaid adapter: virtual account, bank list, account lookup, transfer, transfer status, sandbox pay-in, webhook verify/parse. `VerificationProvider` Dojah adapter + region router (NG→Dojah; others→documented unsupported/stub).
- Webhook endpoints: raw-body signature verification, `webhook_events` store, dedupe, async processing, out-of-order safe.
- Contract tests for adapters using recorded fixtures (in tests only).
**Exit:** real sandbox: KYC reaches approved (or in_review) with status mapped; virtual account created; a real sandbox pay-in arrives via webhook and posts to ledger exactly once even if webhook replayed 3×.

## Phase 4 — Domain features (≈1.5 days)
- Profile/expected salary day; KYC endpoints & gating; salary account provisioning after KYC approved.
- Wallets, beneficiaries (lookup + mask), rules (validation, one-per-destination, priority, review/activate, pause, delete-keeps-history).
- Split execution orchestrator, transfer worker, reconciliation job, Run Now preview/confirm, wallet→salary move, scheduler tick, notifications & emails, receipts/statements (PDF/CSV), dashboard & history endpoints (filters, pagination, search), minimal admin pay-in endpoint.
**Exit:** API-level e2e test of the whole story: signup→KYC→account→wallet+beneficiary+rules→pay-in→split→transfers→history/receipts; plus failure paths (provider timeout → reconcile → single payment; insufficient funds; unverified user blocked via direct API call).

## Phase 5 — Web app (≈1.5 days; start pieces earlier against OpenAPI)
- Match Figma: auth, onboarding/KYC (incl. liveness), dashboard, wallets, beneficiaries, rule builder (live preview of allocation using the same math via shared package or preview endpoint), split history/detail, transactions/detail/receipt, settings, notifications.
- Every screen: loading, empty, error, success states; form validation; a11y (labels, focus, contrast, keyboard); responsive (tables→cards on mobile).
**Exit:** manual run-through of the demo script in the deployed env; Lighthouse a11y ≥ 90 on main pages.

## Phase 6 — Admin & extras (≈0.5 day, P1)
Admin sign-in/reset, overview counts, user list/detail, salary tx list, pay-in with split breakdown, admin run history, audit-log viewer, reconciliation findings.

## Phase 7 — Harden, deploy, document (≈1 day)
- Security pass (`/security-review`): authz/IDOR tests, headers, CORS, rate limits, secret scan, log redaction check, dependency audit.
- Deploy: Neon + Render (API) + Vercel (web); register webhook URLs with providers; env vars set in hosts (never in repo); cron tick wired; seed admin + demo user via script.
- README (setup, run, architecture, approach, rounding/idempotency/ledger explanations, limitations), `docs/TOOL_CHOICES.md`, OpenAPI export, `docs/DEMO_SCRIPT.md`.
**Exit:** `/finalize` checklist fully green; live URL works from a clean browser.
