# Scope decisions & priorities

Three source documents overlap. Precedence:
1. **Role brief** (`source/ROLE_FULLSTACK.md`) — what is graded, deliverables, timebox. Wins on scope.
2. **Project Scope** — hard parts (§5), cross-cutting (§6), provider-agnostic architecture (App. B).
3. **PRD** — detailed behaviour/acceptance criteria. Wins on *how a feature behaves* when included.

Where the PRD is bigger than the one-week brief, cut by the tiers below.
Differences to be aware of: the brief says "a savings wallet"; the PRD has many categorised Wallets with optional targets → build the general Wallet model, UI may stay simple. The brief mentions a manual "run now" + pay cycle; PRD adds that an *expected salary date never triggers a split by itself* — **follow the PRD** (split is triggered by a confirmed pay-in; the scheduler handles missed/late runs and reconciles).

## P0 — must work, correct, deployed (build first)
- Signup (first/last/email/password/confirm), email verification (ZeptoMail SMTP), login/logout, password reset, session security, rate limiting. (FR-01, FR-02)
- Profile (country, phone), **Nigeria KYC** via Dojah sandbox: BVN **or** NIN + liveness; status model Not started / In progress / Pending review / Action required / Approved / Rejected. Backend gating of restricted actions. (FR-03…06)
- Dedicated virtual collection account via HePaid sandbox; show bank/account no./name; copy. (FR-07)
- Expected salary day (clamped to month length; informational only). (FR-08)
- Wallets (categories, optional target, balance derived from ledger) and Beneficiaries (bank list, account-name lookup, masked number). (FR-09, 10, 12, 13)
- Split rules: fixed/percentage, priority 1–10, one rule per destination, draft/active/paused, review-and-activate. (FR-14…17)
- Split engine + execution: auto on confirmed pay-in (webhook), manual Run Now with review step, insufficient-funds skip, remainder, execution record + breakdown. (FR-18…20)
- Double-entry ledger, idempotent transfers, webhook reconciliation, duplicate prevention, retry/reconcile of uncertain transfers. (FR-27, FR-28)
- **Pay-in simulation**: a minimal admin-only (or dev-only protected) action that triggers a sandbox pay-in to a verified user's collection account so the whole flow is demoable. (FR-32 minimal)
- Dashboard, transaction history (filter/search/paginate), transaction detail, receipts (PDF), statements (CSV + PDF). (FR-21…23)
- In-app notifications + transactional emails: verification result, salary received, split executed (full/partial), transfer failed/retrying, receipt per disbursement. (FR-24)
- Audit log, structured logs, health check, OpenAPI docs, tests, README.

## P1 — do if P0 is solid
- Wallet → Salary account movement (FR-11) **only if HePaid supports it**; otherwise implement as a pure internal ledger movement (it *is* internal per PRD) and note the provider assumption.
- Pay-cycle scheduler with missed-run handling + upcoming-split notifications; monthly summary email.
- Admin area: users list/detail, salary transactions, pay-in with split breakdown, admin sign-in/reset/profile (FR-29…33).
- Reconciliation job surfacing mismatches (ledger vs provider) in an admin view.
- Tiered limits (verified vs unverified), new-login security email, data export (JSON).
- Sentry free tier, MFA (bonus).

## P2 — only if time remains / document as future work
International KYC adapter (keep port + router; document), push/SMS, account closure, advanced notification preferences UI.

## Explicitly out of scope (PRD §6.2)
Linking external bank accounts for funding, manual wallet funding, direct wallet withdrawals, sender/min-amount conditions, non-monthly schedules, auto-moving the remainder.

## Assumptions to confirm with the user (put answers in DECISIONS.md)
- Candidate region = **Nigeria** (HePaid + Dojah path). International adapter = interface + documented stub only.
- Salary identification: in sandbox, **any confirmed pay-in to the collection account = salary** (PRD Open Decision #3); document this.
- Currency: NGN only.
