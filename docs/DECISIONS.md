# Decisions (ADR log)

Format: date · decision · why · alternatives. Append as you go; feeds `docs/TOOL_CHOICES.md`.
Status legend: **Accepted**, **Open**, **Superseded**.

## 2026-12-15 · Monorepo package manager: npm workspaces

**Decision:** npm workspaces, TypeScript everywhere.
**Why:** `pnpm` is not installed in the build environment and `corepack` is unavailable; npm 11 is present and workspaces are sufficient for `apps/*` + `packages/*`.
**Alternatives:** install pnpm globally (extra environment dependency), separate repos (worse for shared zod contracts).

## 2026-12-15 · HePaid integration model: wallet funding account is the dedicated collection account

**Decision:** Create one HePaid **wallet** per KYC-approved user; its `fundingAccount.accounts[0]` (bank name / account number / account name) is the dedicated salary collection account shown to the user. Beneficiary payouts use `POST /v1/transfers` with `sourceWallet` set to that user's wallet, so each user's provider balance is isolated and failures/reversals return funds to the same wallet. Incoming salary normally arrives as a bank transfer into the funding account → `wallet.credited` webhook.
**Why:** Verified HePaid docs: wallets give a dedicated reserved account number per customer, hold the customer's balance separately, support `wallet.credited` webhooks, and support withdrawals with `sourceWallet`. Virtual accounts credit the platform's pooled balance and are not per-user at the provider; wallets are a cleaner fit for per-user funds and reconciliation.
**Alternatives:** virtual accounts (pooled balance, no per-user provider balance), internal-only ledger (no real integration).

## 2026-12-15 · Admin pay-in uses HePaid "Credit a wallet" (real salary primitive)

**Decision:** Admin-initiated test pay-in calls `POST /v1/wallets/{wallet}/credits` with a deterministic credit reference, then treats the **synchronous success response** as the provider confirmation, posts the salary to the ledger and executes the split. Real bank-transfer salary uses the `wallet.credited` webhook path.
**Why:** Verified docs describe credit-wallet as the way to "pay salaries or earnings into wallets"; HePaid exposes no API to simulate an incoming bank credit in sandbox, and fabricating a webhook in the running app would be a mock. The credit is a real provider money movement, not a fake.
**Limitation (documented):** credit-wallet emits no webhook; confirmation is the API response. FR-32's "exercise the provider event flow" is satisfied for real bank pay-ins (`wallet.credited`), but admin test pay-ins are confirmed synchronously. HePaid's organisation test balance must be funded (see HUMAN_TODO).

## 2026-12-15 · KYC provider: Dojah combined selfie verification

**Decision:** Nigeria KYC uses `POST /api/v1/kyc/bvn/verify` or `/api/v1/kyc/nin/verify` with `selfie_image` (identity + face match in one provider call), plus Dojah's `Liveness Check` on the same capture where available. Status mapping is centralised in the adapter. Sandbox identifiers: BVN `22222222222`, NIN `70123456789`.
**Why:** Verified Dojah docs: combined endpoint returns the identity record plus `selfie_verification { confidence_value, match }`; sandbox is free and deterministic. One call reduces partial states.
**Alternatives:** separate lookup + liveness widget (more moving parts, more failure states).

## 2026-12-15 · Identifiers at rest

**Decision:** BVN/NIN is accepted only over TLS, encrypted with AES-256-GCM in `kyc_verifications.identifier_enc`, and used once to create the HePaid wallet. Only the masked last-4 and provider reference remain after successful provisioning. Bank account numbers are encrypted with the same service and masked in every API response.
**Why:** HePaid requires the raw BVN/NIN to reserve an account; retaining it encrypted between KYC and provisioning is the minimum needed. CLAUDE.md permits encrypted storage of sensitive fields when required.

## 2026-12-15 · Session auth: opaque httpOnly session + CSRF double-submit

**Decision:** Random 32-byte session token stored as SHA-256 hash in `sessions`; httpOnly, Secure (production), SameSite=Lax cookie. A per-session CSRF token is issued in a readable cookie and must be echoed in `X-CSRF-Token` on unsafe methods; the web app talks to the API through a Next.js same-origin rewrite so cookies stay first-party.
**Why:** Server-side revocation, no JWT key-management pitfalls, and cross-site form posts are blocked by the double-submit check even beyond SameSite.
**Alternatives:** JWT + refresh rotation (more moving parts), cookie-only SameSite (weaker CSRF defence).

## 2026-12-15 · Database & local test strategy

**Decision:** PostgreSQL everywhere. Local development/tests use `embedded-postgres` (real PostgreSQL binaries) started by scripts; CI uses a Postgres service container; production uses Neon.
**Why:** No Docker/psql in the build environment; mocked databases cannot exercise triggers, row locks or unique constraints, which are part of the money guarantees.
**Alternatives:** pg-mem (no real locking/triggers), SQLite (no bigint/trigger parity).

## 2026-12-15 · Background jobs: Postgres job table + idempotent cron tick (not pg-boss)

**Decision:** A small `jobs` table with `FOR UPDATE SKIP LOCKED`, exponential backoff, and an idempotent `POST /internal/cron/tick` plus an in-process interval worker. GitHub Actions cron calls the tick. This also drives transfer reconciliation, email outbox and missed-split recovery.
**Why:** Removes a Redis/queue dependency on free hosting and keeps every job retry safe; the tick is idempotent so cold starts and duplicate cron hits are harmless. Architecture allows deviation with a recorded reason.

## 2026-12-15 · Run Now semantics (PRD vs architecture)

**Decision:** An automatic execution is unique per `salary_payment_id`. A manual Run Now is also tied to a specific confirmed salary payment and may consume only that payment's **unallocated remainder**; it selects the oldest confirmed payment with unallocated funds. It is guarded by `SELECT … FOR UPDATE` on the salary payment, a unique client idempotency key, and ledger balance checks, so concurrent auto/manual runs cannot allocate the same funds twice. Percentage base is always that payment's original confirmed amount.
**Why:** PRD FR-18 asks Run Now to use "eligible salary funds currently available and not previously allocated" (which includes a remainder); the architecture's "payments that have no execution yet" is stricter. This satisfies both duplicate-prevention requirements without making the remainder unreachable.
**Alternatives:** one execution per payment only (never re-splits remainder; PRD gap), one per pay cycle only (manual block after auto).

## 2026-12-15 · Money & rounding

**Decision:** All money is `bigint` minor units (kobo). Percentages are basis points. Percentage amounts are `floor(base * bps / 10000)` using BigInt. Percentage base is the original confirmed salary payment. Insufficient funds skips the rule whole and records requested/available. Remainder stays in the salary account.
**Why:** CLAUDE.md non-negotiables and the fixture vectors.

## 2026-12-15 · Ledger model

**Decision:** Append-only `journal_entries` + `ledger_lines` (debit/credit, positive amounts). Per-user accounts: `provider_holding` (asset), `user_salary` (liability), `user_wallet` (liability), `in_flight` (liability). Salary in: DR provider_holding / CR user_salary. Wallet allocation: DR user_salary / CR user_wallet. Transfer hold: DR user_salary / CR in_flight; success: DR in_flight / CR provider_holding; failure: DR in_flight / CR user_salary. A deferred constraint trigger enforces per-entry balance; triggers reject UPDATE/DELETE. Balances are always derived (`SUM`), and `ledger:verify` checks global assets = liabilities and non-negative user liabilities.
**Why:** Double-entry, immutable, auditable; in-flight funds are visibly held.

## 2026-12-15 · International KYC

**Decision:** Ship the `VerificationProvider` port + region router with a documented `InternationalVerificationProvider` stub that returns `unsupported_region` (no mock approval). README explains how Persona/Didit/Sumsub would plug in.
**Why:** P2 scope; honest behaviour beats a fake approval.

## Open questions

- **OPEN:** HePaid test-balance funding mechanism (console). Needed for admin pay-in.
- **OPEN:** Figma access (screenshots) for pixel-fidelity refinement.
- **OPEN:** Dojah liveness-check endpoint semantics on a still selfie vs the combined selfie verification; will use the combined endpoint as the primary signal and map `match=false` to `rejected`, provider errors to `action_required`.

## 2026-12-16 · Provider-native errors replaced with a port-level `ProviderError`

**Decision:** Adapters throw a provider-neutral `ProviderError` (kind: http/network/configuration,
stable code, status, redacted message). Application/domain code catches only that type; it imports no
adapter module or provider SDK.
**Why:** The architecture rule says the split engine, ledger, scheduler and application services must
not depend on providers. A grep now shows zero adapter imports in `application/`, `domain/` or the
worker.
**Alternatives:** Keep catching HePaid/Dojah error classes (violates the boundary and couples retry
classification to one vendor).

## 2026-12-16 · Reconciliation compares the whole provider wallet balance

**Decision:** HePaid reconciliation uses `wallet.balance.available + wallet.balance.inTransit` against
the ledger's `provider_holding` balance. The ledger holds in-flight funds as a user liability until the
provider settles or releases them, so `available` alone would show a false mismatch during every
pending transfer.
**Why:** Verified HePaid wallet DTO: `inTransit` is already deducted from `available` and includes the
withdrawal fee. Total balance is the correct like-for-like comparison.

## 2026-12-16 · Dependency security upgrades

**Decision:** Next.js 16.5.2 (Turbopack), React 19, Zod 4.6.7 + fastify-type-provider-zod 7,
nodemailer 10, @fastify/swagger-ui 6. Removed the webpack-only `.js` → `.ts` extension alias; shared
package imports are extensionless so Turbopack resolves them, while the API uses bundler resolution
and tsup.
**Why:** `npm audit --omit=dev` now reports **0 vulnerabilities** (previously PostCSS, Zod,
@fastify/static and nodemailer advisories). Next 16 required migrating the build to Turbopack; the web
build, browser smoke test and accessibility audit pass.
**Trade-off:** A webpack-specific extension alias is no longer needed, but shared source imports must
stay extensionless for Turbopack; the API's TypeScript config uses `moduleResolution: Bundler` while
tsup bundles for production.

## 2026-12-16 · Notification email preferences are enforced in the outbox

**Decision:** Transactional emails are tagged `transactions` or `summaries`; the notification service
checks the user's preference before enqueueing. Security, verification and KYC emails are mandatory.
**Why:** FR-24 distinguishes mandatory service/security notices from optional preferences. In-app
notifications remain available regardless.

## 2026-12-16 · Admin "total salary paid" excludes administrative test credits

**Decision:** The admin overview sums only `source = provider` confirmed salary receipts. Admin test
pay-ins appear in their own run history.
**Why:** FR-32 requires administrative test activity not to be represented as live customer salary.

## 2026-12-16 · UI source and fidelity

**Decision:** Build the web UI to the PRD/scope screen descriptions and measured modern fintech
patterns (dashboard, rule builder, history, settings, onboarding/KYC, wallets, beneficiaries,
transactions, admin). Record the Figma file as inaccessible in `HUMAN_TODO.md`.
**Why:** The Figma URL requires account access that was not available in this environment. Claiming
pixel parity would be dishonest; the UX covers every required screen/state and passes axe WCAG 2.2 AA
checks on 12 key pages.

## 2026-12-16 · KYC-tiered disbursement limits and monthly summary

**Decision:** KYC status selects a tier: unverified accounts cannot disburse (enforced by the existing
KYC gate); approved accounts have a verified tier capped at ₦1,000,000 per beneficiary transfer and
₦5,000,000 allocated per pay cycle (`domain/limits.ts`, integer minor units). Limits are evaluated on
the proposed allocation before anything is written: manual runs fail `422 limit_exceeded` with
`{reason, requested, limit}`; automatic runs leave the salary unallocated and notify the user once
(in-app + email). A breach holds the split whole and never partially pays. A monthly summary
notification and email are sent for the last completed calendar month in the user's profile timezone,
deduped per user + month; the in-app notification is always created and the email respects
`notifySummaries` (`NotificationService.notify` returns whether a new row was inserted, so the
scheduler's count reflects real deliveries).
**Why:** PROJECT_SCOPE requires tiered verified/unverified limits, PRD FR-24 lists a monthly split
summary, and a failed split must not leave money partially moved. `maxPerTransfer` / `maxPerCycle`
are exposed on `/auth/me` and shown in Settings.
**Trade-off:** Caps are code constants (not admin-configurable). The monthly summary's "left
unallocated after splits" figure is the unallocated amount computed at split time, not a live salary
balance, and is labelled that way.

## 2026-12-16 · No WebSocket/SSE client for HePaid — webhooks + reconciliation polling

**Decision:** Do not build a WebSocket (or SSE) channel. HePaid event delivery stays on signed HTTP
webhooks (`POST /api/v1/webhooks/hepaid`) plus the existing reconciliation job polling
`GET /v1/transfers/{reference}` for pending/unknown transfers.
**Why:** Checked the HePaid docs (`/webhooks`, the full `llms.txt` page index and
`hepaid-openapi.json`) on 2026-12-16 — HePaid exposes no WebSocket, SSE or streaming endpoint; its
only push mechanism is signed webhooks and its documented fallback is polling. The PRD/scope ask for
webhook reconciliation, not realtime sockets. Building or simulating a socket would be a mock and add
surface with no provider behind it.
**Alternatives:** Client-side polling of our own API only (already covered by TanStack Query refetch);
fabricating a local socket fed by our webhook handler (rejected: no provider support, extra attack
surface).

## 2026-12-16 · Figma is now the UI source of truth (supersedes "UI source and fidelity")

**Decision:** The PaySplit duplicate Figma file (`SSkAXuZpJfvYI8PqcDI1CO`) is the visual source of
truth. The UI adopts its design system and layouts: Inter for text and Arimo for display numerals,
primary blue `#33A7F5` (Blue 50–850), gray ramp `#F5F5F5→#323232`, accents `#FF383C` / `#34C759` /
`#FF9538`, `#E4E4E4` borders on a `#FBFDFF` canvas, 12–32px radii and a light top-nav shell.
**Why:** The original file (`lvhOGOmnrBQYJDRNdbIP9D`) is not shared with the connected Figma account,
but a duplicate with the same pages is. The PRD/scope still define behaviour; Figma defines
presentation. All existing money, idempotency, authz and a11y guarantees are unchanged by the reskin.
**Trade-off:** Where the Figma shows placeholder data (e.g. the dashboard chart and lorem-ipsum
notification cards), the implementation renders real API data or an honest empty state instead of
fabricating figures. Analytics is not built because no application screen or PRD feature depends on
it; the Admin area keeps its own shell rather than reusing the customer top nav.

## 2026-12-20 · Single-project Vercel deployment (API inside Next.js route handlers)

**Decision:** Deploy both the Next.js web app and the Fastify API as one Vercel project rooted at
`apps/web`. The API is built to `apps/api/dist/serverless.js` and invoked from Next.js route handlers
(`/api/v1/[...path]`, `/docs/[[...path]]`, `/health`, `/ready`) through `app.inject()` on a cached
Fastify instance. Locally the two processes still run separately (`npm run dev`, `API_PROXY_TARGET`).
**Why:** Vercel Hobby is the free host; it has no long-lived Node process, so the previous
Render-API + Vercel-web plan needed two services and cross-site cookie handling. Running Fastify
in-process keeps validation, auth, CSRF, raw-body webhook HMAC, rate limits and OpenAPI identical and
keeps the session/CSRF cookies first-party on one origin.
**Trade-offs:** There is no background worker on Vercel; mutating requests drain the job table and
email outbox from `after()` (bounded to 25s) and the GitHub Actions cron tick (15 min) is the safety
net. `WORKER_ENABLED=false` on Vercel. `@fastify/swagger-ui` was replaced by a small built-in `/docs`
handler (`apps/api/src/infra/docs-ui.ts` + swagger-ui-dist assets in `apps/web/public/docs/static`)
because `@fastify/static` pulls ESM-only `content-disposition`, which Next's require hook rejects
with `ERR_REQUIRE_ESM` inside the serverless bundle.

## 2026-12-20 · Web + mobile App Design implemented via Figwright (responsive Next.js)

**Decision:** Both Figma pages — "Web App design" (1440px frames) and "App Design" (390px mobile
frames) — are implemented in the single Next.js app using responsive breakpoints. At `lg` and above
the desktop shell and Web App layouts apply; below `lg` the mobile App Design chrome applies: a
full-bleed dark hero on Home, the floating glass bottom tab bar (Home, History, Destination, Split
Rules) on the four tab roots, iOS-style centred/back page headers, `#F7F7F7` canvas, white 16px
cards, and blue `#33A7F5` pill actions. Shared mobile chrome lives in `apps/web/components/mobile.tsx`
and is mounted by `AppShell`; pages own their mobile headers so detail screens can show a back
button without the tab bar.
**Why:** The assessment deliverable is one deployed web app, not a separate native binary; the
App Design frames describe the same product on a phone, so responsive layouts share the same API,
auth, ledger and tests. Figwright (`get_design_context` / `get_screenshot`) is the visual source of
truth for measurements, colours and spacing.
**Trade-off:** Native-only affordances (device status bar, glass material, biometrics toggle,
2FA, delete-account) are not fabricated: where no backend feature exists the UI shows an honest
disabled/unavailable state rather than a fake control. Placeholder figures in the frames are never
hard-coded — screens render real API data or an honest empty state.

## 2026-12-20 · Figma pixel-fidelity pass, export/Run Now fixes

**Decision:** A second pass against the Figma frames tightened the UI to the design measurements
(landing hero with the Figma laptop artwork, desktop auth modals on the blurred landing backdrop,
dashboard hero/KPI/chart/partition cards, mobile history/home, rules allocation bar, settings and
KYC layouts, admin console). White-text buttons keep `brand-700` (`#1F6493`) rather than the Figma
`#33A7F5` because white on `#33A7F5` is 2.6:1 and fails WCAG 2.2 AA; `#33A7F5` is used only for
non-text accents, icons, borders, progress and chart fills. Two backend bugs surfaced by the live
E2E were fixed: the profile data export returned 500 for any wallet with a target (raw Drizzle
`BigInt` was passed to Fastify's JSON serialiser — now a decimal string), and manual Run Now
computed available funds as `salary payment − allocated items`, ignoring wallet funds moved back
to the salary account. Preview/execute now derive availability from the ledger salary balance
(net of other payments' unallocated remainders), so the execution remainder agrees with the
dashboard and ledger after a wallet-to-salary move.
**Why:** The E2E asserts ledger-derived balances after moving wallet funds back and running the
split again; the ledger is the source of truth for every balance in the product.
**Trade-off:** Availability is read from the ledger inside the advisory-locked transaction, adding
one aggregate query per preview/execution; the alternative (tracking a mutable counter) would
violate the ledger-derived-balances rule.

## 2026-12-20 · `move-to-salary` replay signalling matches the other idempotent mutations

**Decision:** `POST /wallets/:id/move-to-salary` now sends `Idempotent-Replayed: true|false` on the
response (like admin pay-in and Run Now) and the `replayed` flag stays out of the JSON body, which
keeps the documented `{ transactionId, reference }` contract. Covered by an integration test
(`split.test.ts`) that replays the same `Idempotency-Key` and asserts the header, identical body,
`idempotency_conflict` on a changed amount, and a single ledger movement.
**Why:** The live E2E (`scripts/e2e-live.mjs`) asserts the replay header on this endpoint; without
it the retry path was indistinguishable from a fresh move in the API response.
**Trade-off:** The service method's return type carries `replayed` internally so the route can set
the header and strip it from the body; callers that ignore the header are unaffected.
