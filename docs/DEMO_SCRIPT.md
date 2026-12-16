# Demo script (3–5 minutes, human records)

The video should show the product working against the real sandboxes. Do the setup once, then record.
Keep provider credentials out of frame.

## Before recording (10 minutes)

1. `.env` contains HePaid test key + webhook secret, Dojah sandbox keys, SMTP password, stable
   `FIELD_ENCRYPTION_KEY`/`SESSION_SECRET`, and the admin seed credentials.
2. `npm run db:start && npm run db:migrate && npm run seed:admin && npm run seed:demo`.
3. Fund the HePaid **test balance** (credit-wallet pay-ins and payouts debit it).
4. Start a tunnel (`cloudflared tunnel --url http://localhost:4000`) and register
   `https://<tunnel>/api/v1/webhooks/hepaid` in the HePaid console (Test mode). Send a test `ping`.
5. Start `npm run dev`. Open http://localhost:3000 in a clean browser.
6. Have a real selfie-ready webcam. Use the published Dojah sandbox BVN `22222222222` or NIN
   `70123456789` — never real identity data.
7. Browser tabs: the app, the admin console, the HePaid console (Deliveries), and a terminal.

## Recording (aim ~4:30)

**0:00–0:20 — Intro & architecture (20s).** On the landing page: PaySplit receives confirmed salary
into a dedicated collection account, runs prioritised rules into wallets/beneficiaries, leaves the
remainder, and records every movement in a double-entry ledger. Mention the ports/adapters core
(HePaid payments, Dojah KYC, ZeptoMail) never leaks into the split engine or ledger.

**0:20–0:50 — Signup + real email verification (30s).** Create a fresh account (or use the seeded demo
for speed). Show the verification email arriving from the real SMTP sender, click the link, and land
on onboarding. If using the demo account, mention it is already seeded.

**0:50–1:35 — KYC BVN/NIN + liveness (45s).** Onboarding → Identity. Choose BVN, enter
`22222222222`, capture a live selfie in the browser. Submit. Show the status move to **Approved** and
the salary account provisioning. Show the account's bank, number and account name and use **Copy
details**. Mention the raw identifier is wiped after provisioning.

**1:35–2:20 — Destinations and rules (45s).** Show the seeded wallets (Emergency fund, Savings) and
beneficiaries (Mother, Brother). Open **Split rules**: the brief's example — 10% emergency, ₦100,000
Mother, ₦50,000 Brother, ₦200,000 Savings — priorities 1–4. Open the rule builder, pick a destination,
show the **live allocation preview** using the same engine, and save a draft → review → activate.
Mention one rule per destination and KYC-gated activation.

**2:20–3:20 — Pay-in, webhook, split, transfers (60s).** Open the admin console (`admin@paysplit.test`),
select the demo user (verified, active account), review active rules, and initiate a **₦600,000**
sandbox salary pay-in. Show the result: split status, each rule's requested/allocated amount, and the
₦190,000 remainder. Open the user's split history and the execution breakdown. Show the corresponding
transactions reaching **Successful**, the in-app notification, and a receipt email. Optionally show a
real `wallet.credited` delivery in the HePaid console (bank-transfer path).

**3:20–3:50 — History, detail, receipt, statement (30s).** Transaction history: filter by type/status,
search, open a transfer detail, download the **PDF receipt**, then download a **CSV statement** and
show the opening/closing salary balance. Dashboard: salary balance, wallets, total allocated, next
expected salary date. Mention internal allocations are not counted as income.

**3:50–4:15 — Insufficient funds & failure handling (25s).** Run a second admin pay-in for a smaller
amount (e.g. ₦120,000) so the later rules cannot be fully funded. Show the skipped rule with requested
and available amounts and the overall **Partially completed** status. If the sandbox produces a
transfer failure/reversal, open it and show that funds returned safely and terminal states did not
regress. Otherwise show the automated failure-path test output (`npm test -- transfers`) as evidence.

**4:15–4:35 — Ledger, tests, CI (20s).** Terminal: `npm run ledger:verify` → every entry balanced,
global debits = credits, user funds reconcile. Show `npm test` (69 passing, including concurrent
execution and replayed webhook tests), and the green GitHub Actions run with gitleaks. Open
`/docs` briefly to show the OpenAPI documentation.

**4:35–4:45 — Close.** Wrap up: P0 complete, real sandboxes, known limitations documented in the
README/HUMAN_TODO. Point to the live URL and repository.

## Demo data

`npm run seed:demo` creates:

- user `demo@paysplit.test` (verified email, Nigeria, expected salary day 25)
- wallets **Emergency fund** (₦300,000 target) and **Savings** (₦500,000 target)
- beneficiaries **Mother** and **Brother** (demo bank details)
- rules: 10% → Emergency, ₦100,000 → Mother, ₦50,000 → Brother, ₦200,000 → Savings

KYC is deliberately not pre-approved so the video shows the real provider flow. After KYC, the salary
account is provisioned by HePaid.

## If a provider is slow or unavailable

- KYC pending/in_review: show the status honestly; do not claim approval. Retry after the provider
  recovers.
- HePaid wallet provisioning pending: use **Refresh status**; the scheduler also polls.
- Test balance empty: fund it in the HePaid console; the admin pay-in shows a clear error until then.
- Never fake a webhook or a salary payment in the running app. The automated tests use doubles, but the
  demo must remain the real integration path.
