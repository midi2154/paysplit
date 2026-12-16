# CLAUDE.md — PaySplit (Full Stack Engineer assessment)

You are building **PaySplit** end to end: web app + backend API + real sandbox integrations, deployed on free hosting.
A fintech that routes confirmed salary from a user's dedicated collection account into Wallets (internal savings) and Beneficiaries (external transfers) by user-defined rules, automatically each pay cycle or via "Run Now".

**Priorities, in order:** money correctness → security → reliability (idempotency/retries) → working end-to-end flow → UI fidelity → extras.
We would rather ship a **smaller, correct, well-built slice than a large, broken one.** (One-week timebox.)

## 1. Read these first (in this order)
1. `docs/source/ROLE_FULLSTACK.md` — the assignment & deliverables (source of truth for what is graded)
2. `docs/SCOPE_DECISIONS.md` — how to reconcile the three source docs + P0/P1/P2 priorities
3. `docs/ARCHITECTURE.md` — recommended stack, domain model, ledger, state machines
4. `docs/BUILD_PLAN.md` — phased plan with exit criteria
5. `docs/PROVIDERS.md` — HePaid (payments), Dojah (KYC), ZeptoMail (SMTP) integration notes
6. `docs/ACCEPTANCE_CHECKLIST.md` — what "done" means; tick items as you go
7. `docs/source/PRD.md` (behavioural detail, FR-01…FR-33) and `docs/source/PROJECT_SCOPE.md` (hard parts §5, cross-cutting §6, provider-agnostic architecture App. B) — consult per feature
8. `docs/fixtures/allocation-test-vectors.json` — use verbatim as unit-test fixtures

## 2. Non-negotiable engineering rules
**Money**
- Store/compute money ONLY as integer minor units (kobo) in `bigint` / `BigInt`. Never `number`/float for money. Currency is explicit (`NGN`). Percentages are **basis points** (10% = 1000).
- Rounding: **floor** for percentage rules; allocations can never exceed available funds. Document this in the README.
- Percent base = the **original confirmed salary amount**, not the remaining balance (PRD FR-15).
- Insufficient funds → rule is **skipped whole** (never partial), recorded `skipped_insufficient_funds` with requested & available amounts; continue to next rule (FR-19).
- Remainder stays in the salary account.

**Ledger**
- Double-entry, append-only, immutable. Each journal entry's lines sum to zero (enforce in code AND a DB constraint/trigger). Balances are **derived** from ledger lines (a cached balance column is allowed only if it is verified against the ledger by a reconciliation job). No UPDATE/DELETE on ledger tables (enforce with a trigger or revoked privileges).
- Reversals/refunds are new compensating entries. Never overwrite history.

**Idempotency & concurrency**
- Every external transfer has a unique idempotency key derived deterministically from `(split_execution_id, rule_id)`; send it to the provider and persist it before the call.
- Unique constraints are the real guard: one split execution per `(salary_payment_id)` and per `(user_id, pay_cycle_key)`. Webhook events de-duplicated by provider event id. Lock per user (`SELECT … FOR UPDATE` on the salary account row or advisory lock) during execution.
- An uncertain/timeout provider response → status `unknown`/`pending`, **reconcile with the provider before any retry**. Never mark uncertain as failed; never retry blindly. Funds for in-flight transfers are held in an "in-flight" ledger account.
- Webhooks: verify signature, store raw event, process idempotently, tolerate duplicates and out-of-order delivery, never regress a terminal status.

**Security**
- Backend enforces ALL authz and KYC gating (never UI-only). Every query scoped by authenticated user id (test IDOR explicitly). Admin is a separate role/area.
- Passwords: argon2id (or bcrypt cost ≥12). Sessions: httpOnly+Secure+SameSite cookies or short-lived JWT + rotating refresh; CSRF protection if cookies. Rate-limit auth, OTP, reset and verify endpoints. Validate every input with a schema (zod). Helmet/CORS locked to the web origin.
- PII (BVN/NIN): never log; store only what is needed (masked last-4 + provider reference; encrypt at rest if storing anything sensitive). Mask account numbers in API responses by default.
- **Secrets**: only via environment variables; never committed, never in the client bundle, never in logs. `.env` is gitignored; only `.env.example` (placeholders) is committed. Add secret scanning (gitleaks) to CI/pre-commit.
- Audit log for: login, password change/reset, KYC events, rule create/edit/pause/delete, disbursement, admin actions.

**Architecture**
- Provider-agnostic core (Scope App. B): `VerificationProvider` and `PaymentProvider` ports with adapters + a region router. The split engine, ledger and scheduler must **never import a provider SDK/HTTP client**.
- Real sandbox integrations for auth, KYC and payments. **No mocks in the running app.** (Test doubles are fine inside automated tests.)

## 3. How to work
- Work **phase by phase** per `docs/BUILD_PLAN.md`. Do not start a phase until the previous phase's exit criteria pass. Use `/phase <n>`.
- **Contract first**: write the OpenAPI spec for an area before building its UI. Keep it in `apps/api/openapi.yaml` (or generated) and served at `/docs`.
- **Test as you go**: pure allocation engine + ledger invariants + idempotency/concurrency tests are mandatory; use the fixtures file. Run `/verify` before every commit.
- Commit small and often with conventional commits. Keep `main` deployable.
- Record every non-obvious choice (and why) in `docs/DECISIONS.md` — it feeds the required tool-choice writeup.
- Tick items in `docs/ACCEPTANCE_CHECKLIST.md` only when verified (by test or by running it).
- **When blocked on a human-only task** (account signup, keys, Figma access, deploy accounts, recording video) STOP and list exactly what you need in `docs/HUMAN_TODO.md`; continue with unblocked work meanwhile.
- If the provider docs contradict `docs/PROVIDERS.md`, the **provider docs win** — update `PROVIDERS.md` and note it in `DECISIONS.md`.
- Never print, echo or commit secret values. You are denied reading `.env`; ask the user to verify env vars exist rather than reading them.
- Don't invent provider endpoints. Read the docs (HePaid: https://hepaid-docs.tobee.dev/) first; if you cannot fetch them, add it to `HUMAN_TODO.md` and ask the user to paste the relevant pages into `docs/provider-docs/`.
- UI: match the Figma (see `docs/HUMAN_TODO.md` for access). Include empty / loading / error / success states, keyboard support, labelled form fields, WCAG 2.2 AA contrast.

## 4. Repo layout (target)
```
paysplit/
  apps/
    web/                # Next.js frontend
    api/                # Fastify + TypeScript API, workers, scheduler endpoints
  packages/
    shared/             # zod schemas / generated API client types
  docs/                 # (this kit) + DECISIONS.md, TOOL_CHOICES.md, DEMO_SCRIPT.md
  .github/workflows/    # CI: lint, typecheck, test, gitleaks; cron trigger for scheduler
  README.md             # setup, run, architecture, approach (graded)
```
(Stack defaults live in `docs/ARCHITECTURE.md`. You may deviate if you record why.)

## 5. Final deliverables (see `docs/DELIVERABLES.md`)
Public repo + clear README · live deployment URL on a free host · 3–5 min demo video script/seed data (human records it) · tool-choice writeup (`docs/TOOL_CHOICES.md`).
