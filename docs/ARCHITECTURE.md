# Architecture (recommended defaults — deviate only with a note in DECISIONS.md)

## Stack
| Concern | Default | Why |
|---|---|---|
| Language | TypeScript everywhere | one language, shared zod schemas/types |
| Web | Next.js (App Router) + Tailwind + shadcn/ui + TanStack Query + react-hook-form + zod | fast to match Figma, accessible primitives; deploy on Vercel free |
| API | Fastify + TypeScript + zod (fastify-type-provider-zod) + @fastify/swagger (OpenAPI at `/docs`) | schema-first, fast, simple |
| DB | PostgreSQL (Neon free) + Drizzle ORM (or Prisma) with SQL migrations | real transactions, constraints, triggers, row locks |
| Jobs/scheduler | **pg-boss** (Postgres-backed queue) + a protected `POST /internal/cron/tick` endpoint hit by GitHub Actions / cron-job.org | free tiers sleep/no Redis; cron tick is idempotent so wake-ups are safe |
| API host | Render free web service (or Fly/Railway) | long-running Node, webhooks need a public URL |
| Email | ZeptoMail SMTP via nodemailer (creds provided) | provided |
| KYC | Dojah sandbox (Nigeria: BVN/NIN + liveness) | Nigerian provider listed in brief |
| Payments | HePaid sandbox (provided): virtual account, pay-in, transfers, account lookup, webhooks | provided in brief |
| PDF | pdfkit or @react-pdf/renderer (receipts, statements) | no headless browser needed |
| Tests | Vitest (unit) + Testcontainers/Postgres or a CI Postgres service (integration) + Playwright (a few e2e) | |
| Observability | pino JSON logs w/ redaction, `/health` + `/ready`, Sentry free (P1) | |
| CI | GitHub Actions: lint, typecheck, test, gitleaks | |

Free-tier caveat: Render free instances sleep. The scheduler must therefore be **pull-based and idempotent** (a tick finds due/missed cycles by querying the DB), and webhook processing must tolerate cold-start delays/provider retries. Mention in README.

## Hexagonal boundaries
```
apps/api/src/
  domain/            # PURE: money.ts, allocation-engine.ts, ledger.ts (rules), state machines. No I/O, no provider imports.
  application/       # use cases: executeSplit, runNow, initiateTransfer, handleWebhook, reconcile, ...
  ports/             # PaymentProvider, VerificationProvider, Mailer, Clock, Queue
  adapters/
    payments/hepaid/ # implements PaymentProvider
    kyc/dojah/       # implements VerificationProvider (NG); kyc/international/ = documented stub
    mail/zeptomail/
  infra/             # db, repos, http server, auth, rate limit, logging
  region-router.ts   # country -> VerificationProvider
```
Ports (normalised statuses):
- `VerificationProvider`: `startKyc()`, `submitIdentifier()`, `submitCode()?`, `startLiveness()`, `getStatus()`, `handleWebhook()` → `pending | in_review | approved | rejected` (+ `action_required`).
- `PaymentProvider`: `createCollectionAccount()`, `simulatePayIn()` (sandbox), `lookupAccount()`, `listBanks()`, `transfer(idempotencyKey,…)`, `getTransfer(ref)`, `verifyWebhook()`, `parseWebhook()` → `pending | success | failed | unknown`.

## Data model (minimum)
Money columns are `bigint` minor units + `currency char(3)`.
- `users`, `email_verifications`, `sessions`/`refresh_tokens`, `password_resets`, `profiles(country, phone, expected_salary_day)`
- `kyc_verifications(user_id, provider, status, provider_ref, masked_identifier, raw_event_ref)`
- `salary_accounts(user_id unique, provider_ref, bank_name, account_number, account_name, status)`
- `wallets(user_id, name, category, target_minor?, description, archived_at)`
- `beneficiaries(user_id, name, category, bank_code, bank_name, account_number_enc, account_name, narration, removed_at)` (mask on read)
- `split_rules(user_id, name, destination_type, wallet_id|beneficiary_id, method, value, priority, status[draft|active|paused|deleted], created_at)` — **unique** per destination among non-deleted; CHECK exactly one destination FK; CHECK value>0; percentage 1..10000 bps; priority 1..10
- `salary_payments(user_id, amount_minor, provider_event_id UNIQUE, provider_ref UNIQUE, status[pending|confirmed|…], confirmed_at, source[provider|admin_test])`
- `split_executions(id, user_id, salary_payment_id, trigger[auto|manual|scheduled], pay_cycle_key, base_minor, status[pending|successful|partially_completed|failed], remainder_minor, …)` — **UNIQUE(salary_payment_id)** (auto) and partial unique `(user_id, pay_cycle_key)`; manual Run Now consumes only *unallocated* funds (see below)
- `split_execution_items(execution_id, rule_id, rule_snapshot jsonb, requested_minor, allocated_minor, status[allocated|pending|failed|skipped_insufficient_funds|…], reason, transaction_id)`
- `transactions(id, ref UNIQUE, type[salary_in|wallet_allocation|beneficiary_transfer|wallet_to_salary|fee|reversal], status[pending|success|failed|retrying|reversed|unknown], amount_minor, user_id, execution_item_id?, provider_ref?, idempotency_key UNIQUE?, attempts, last_error)`
- `transfer_attempts(transaction_id, attempt_no, request_hash, provider_response_ref, outcome, at)`
- **Ledger**: `ledger_accounts(id, owner_user_id?, kind[user_salary|user_wallet|in_flight|provider_settlement|fees|external_payout…], wallet_id?, currency)`; `journal_entries(id, transaction_id, posted_at, memo)`; `ledger_lines(entry_id, account_id, direction[debit|credit] or signed amount_minor, …)`. Trigger: per entry Σ signed = 0; no UPDATE/DELETE. Balance = SUM(lines) (optionally cached + reconciled).
- `webhook_events(provider, event_id UNIQUE, signature_ok, payload jsonb(redacted), received_at, processed_at, error)`
- `notifications(user_id, type, title, body, read_at, dedupe_key UNIQUE)`, `email_outbox(…dedupe_key UNIQUE)`
- `audit_log(actor_id, actor_role, action, entity, entity_id, ip, ua, meta jsonb, at)`
- `reconciliation_runs / reconciliation_findings`
- `admin_users` or `users.role`

## Ledger postings (illustrative)
- Salary pay-in confirmed: `DR provider_settlement` / `CR user_salary` (amount) — idempotent on provider event id.
- Wallet allocation (internal): `DR user_salary` / `CR user_wallet(w)`.
- Beneficiary transfer: initiate: `DR user_salary` / `CR in_flight`; success: `DR in_flight` / `CR external_payout` (provider_settlement); failed (confirmed): `DR in_flight` / `CR user_salary` (reversal entry); unknown: stays in `in_flight` until reconciled.
- Wallet → salary: `DR user_wallet` / `CR user_salary`.
- Fees (if any) are separate lines/transactions, shown in detail.
Dashboard "salary received" counts only `salary_in`; internal allocations are never income.

## Split execution algorithm (inside one DB transaction per phase)
1. Resolve `salary_payment` (confirmed, funds posted to ledger). Insert `split_execution` — unique constraint makes duplicates impossible; on conflict return the existing one.
2. Lock user (row lock). Check KYC approved + not blocked. Snapshot active rules (immutable `rule_snapshot`).
3. `remaining = min(salary_payment.amount, user_salary_balance − already_in_flight/allocated_from_this_payment)`; `base = salary_payment.amount`.
4. Sort by `(priority asc, created_at asc)`. For each rule: `requested = fixed | floor(base*bps/10000)`; if `requested <= remaining` → reserve (post ledger entry: wallet = immediate; beneficiary = in-flight hold) and `remaining -= requested`; else mark skipped (record requested & available). Pure function in `domain/allocation-engine.ts` — unit-tested with `fixtures/allocation-test-vectors.json` + property tests (Σ allocated ≤ salary; deterministic; order-independent input).
5. Commit. Then enqueue one transfer job per beneficiary item (idempotency key `exec:{id}:rule:{id}`).
6. Transfer job: load transaction, if `success` exit; if `unknown/pending` → `getTransfer` first; only call `transfer` if provider confirms no prior attempt with this key. Record attempt. Retry with backoff for definite transient failures only; after N attempts mark `failed` + reverse hold.
7. Webhooks and a periodic reconciliation job move pending→terminal; terminal states never regress. Execution status derived from items: all allocated→successful; some→partially_completed; none & executed→failed; any pending→pending.
8. Notifications + receipt email per successful disbursement (deduped by `dedupe_key`).

**Run Now**: previews (dry run, same engine) → user confirms with a client-generated idempotency key → executes against *unallocated confirmed salary funds* of payments that have no execution yet (never re-splits a payment already executed). If none → clear "nothing to split" state.

**Scheduler** (pay cycle = calendar month in user's timezone, `pay_cycle_key = YYYY-MM`): tick finds (a) confirmed payments without executions (missed webhook/crash) → execute, (b) uncertain transfers → reconcile, (c) upcoming-split reminders. Expected salary day only drives UI/reminders; it never creates money or triggers a split.

## Auth & access
- Roles: `user`, `admin`. Admin routes under `/admin/*` with separate guard, audit-logged. Seed the first admin via a CLI script reading env (no default password in repo).
- KYC gate middleware `requireKycApproved` on: activate rule, run split, transfer, wallet→salary, virtual account funding actions, pay-in simulation target eligibility.

## API conventions
`/api/v1`, cursor pagination, consistent error envelope `{error:{code,message,details?,requestId}}`, `Idempotency-Key` header on mutating money endpoints, request ids in logs, all inputs zod-validated, OpenAPI generated from schemas.
