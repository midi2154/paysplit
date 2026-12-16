# Acceptance checklist (tick only when verified by test or by running it)

## Money & ledger
- [ ] All money is integer minor units (bigint); no float anywhere (grep check in CI)
- [ ] Allocation engine passes every case in `fixtures/allocation-test-vectors.json` + property tests (Σ allocated ≤ salary; deterministic)
- [ ] Percent base = original salary; floor rounding; documented
- [ ] Insufficient funds → whole-rule skip with requested/available recorded; later rules still evaluated
- [ ] Ledger entries always balance (DB-enforced); immutable (UPDATE/DELETE rejected); balances derived
- [ ] `ledger:verify` invariant script passes after full e2e run
- [ ] Dashboard/wallet/history/statement totals reconcile to ledger; internal allocations never counted as income
## Idempotency & reliability
- [ ] Same pay-in webhook ×3 → one salary_payment, one ledger posting, one execution
- [ ] Concurrent Run Now + auto split on same funds → allocated once
- [ ] Transfer retry with same idempotency key never pays twice (test with provider timeout double)
- [ ] Uncertain provider result stays pending/unknown, is reconciled before retry; never shown as failed prematurely
- [ ] Terminal statuses never regress; out-of-order webhooks handled
- [ ] Scheduler tick is idempotent; missed run recovered; no duplicate run per pay-cycle
## Security
- [ ] KYC gate enforced on backend for every restricted action (direct API call test as unverified user)
- [ ] IDOR tests: user A cannot read/modify user B's wallets, beneficiaries, rules, transactions, receipts
- [ ] Admin routes forbidden to normal users; admin actions audited
- [ ] Passwords hashed (argon2id/bcrypt≥12); rate limits on auth/verify/reset; secure cookies/CSRF
- [ ] Webhook signatures verified; raw body used
- [ ] No secrets in repo (gitleaks clean, history too), none in client bundle, none in logs; PII masked
- [ ] Input validation on every endpoint; consistent error envelope
## Product (PRD refs)
- [ ] Signup + email verification via real SMTP (FR-01/02) · profile (FR-03)
- [ ] Dojah BVN/NIN + liveness; status mapping; gating (FR-04…06)
- [ ] Virtual account provisioned & displayed/copyable (FR-07) · expected salary date (FR-08)
- [ ] Wallets incl. optional target & progress (FR-09/10) · Beneficiaries w/ lookup & masking (FR-12/13)
- [ ] Rules: fixed/percent, priority, one per destination, review/activate, pause, delete keeps history (FR-14…17)
- [ ] Auto split on confirmed pay-in + Run Now with review; results show success/pending/failed/skipped (FR-18/19)
- [ ] Split history + breakdown (FR-20) · dashboard (FR-21) · history filters/search/pagination (FR-22)
- [ ] Transaction detail + PDF receipt (FR-23) · CSV + PDF statements reconcile with transactions
- [ ] In-app + email notifications for key events, deduped (FR-24) · profile/settings (FR-25)
- [ ] Audit log · structured logs · health checks · rate limiting · data export (P1)
- [ ] (P1) Wallet→salary move, scheduler, admin area, reconciliation view
## UX
- [ ] Matches Figma (web) · empty/loading/error/success states on every screen · responsive · WCAG 2.2 AA basics
## Deliverables
- [ ] Public repo + README · live URL · demo script/seed data · `docs/TOOL_CHOICES.md` · OpenAPI at `/docs`
