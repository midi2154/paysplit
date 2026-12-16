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
