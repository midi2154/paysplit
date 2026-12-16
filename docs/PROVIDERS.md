# Providers — verified integration notes

> **Status: VERIFIED** against the providers' live documentation on 2026-12-15. Source pages are saved in `docs/provider-docs/`.
> No secret values appear in this repo. All credentials come from environment variables (see `.env.example`).

## 1. HePaid (payments) — test mode

- Docs: https://hepaid-docs.tobee.dev/ (OpenAPI: `docs/provider-docs/hepaid-openapi.json`)
- **Test base URL:** `https://hepaid-be-dev-14573850302.europe-west1.run.app/v1`
  (Production/staging are not deployed; test keys `hp_test_…` select test mode.)
- **Auth:** `Authorization: Bearer <secret key>` (`hp_test_sk_…`). Secret keys are server-side only. Public keys read only.
- **Envelope:** `{ success, data, error }`; branch on `error.code` (stable snake_case), `error.message` is human text.
- **Amounts:** integers in minor units (kobo). NGN supported.
- **Writes require `Idempotency-Key`** (unique ≤255 chars). Same key+request → stored response + `Idempotent-Replayed: true`; same key different body → `422 idempotency_key_reused`; first still running → `409 idempotency_in_progress`; missing → `400 idempotency_key_required`. This is the provider-side half of our transfer idempotency.
- **Rate limit:** 300 requests/min per key (`429 rate_limited`).

### Salary collection account — HePaid wallet
- `POST /v1/wallets` (`docs/provider-docs/wallets-create-wallet.md`): opens a wallet for a customer and **reserves a funding account** (`fundingAccount.accounts[]` with `bankCode`, `bankName`, `accountNumber`, `accountName`). Requires `identity: { type: Bvn|Nin, number }` (or `identities`), exactly one field. Customer found/created by `externalId`; at most one open wallet per currency.
- Incoming bank transfer to the funding account → `wallet.credited` webhook `{ transaction, wallet }`. `wallet.balance` already includes the credit. Credited amount = `transaction.amountPaid − transaction.fee` when `feePaidBy = Recipient`, else `amountPaid`.
- Payout: `POST /v1/transfers` with `sourceWallet` = wallet reference; amount + fee leaves that wallet; failures/reversals return funds to it.
- **Admin test pay-in:** `POST /v1/wallets/{wallet}/credits` moves money from our organisation balance into the customer's wallet, settles in-request, **no webhook** (response is confirmation). Docs describe this as the salary/earnings primitive. Requires an organisation test balance.
- No provider API exists to simulate an incoming bank credit; real test bank credits use Monnify's Bank Simulator (manual, see webhooks doc). Our admin path uses credit-wallet instead (see DECISIONS).
- **Test balance:** credit-wallet salary pay-ins and transfers debit the organisation's test balance. Fund it in the console before demoing. Reconciliation compares `wallet.balance.available + inTransit` with the ledger's provider holding.

### Transfers / banks / balances
- `GET /v1/banks` — supported transfer banks + codes (cached a day).
- `GET /v1/banks/resolve?bankCode=&accountNumber=` — name enquiry; send the returned name as `recipient.accountName`.
- `POST /v1/transfers` — `{ reference, amount, currency, recipient { bankCode, bankName?, accountNumber, accountName }, narration?, sourceWallet? }`. States: `Pending` → `Processing` → `Succeeded` | `Failed` | `Reversed`. `fee` is charged on top of `amount`; recipient receives full `amount`.
- `GET /v1/transfers/{reference}` — current provider state.
- `GET /v1/balances` — organisation balance per currency (`available`, `inTransit`).
- **Status mapping:** `Succeeded → success`, `Failed → failed`, `Reversed → failed/reversed (compensating)`, `Pending|Processing → pending`, transport error/non-JSON/5xx → `unknown`.

### Webhooks
- **No WebSocket/SSE/streaming API.** Verified 2026-12-16 against `https://hepaid-docs.tobee.dev/webhooks`,
  the full page index (`hepaid-llms.txt`) and `hepaid-openapi.json`: zero WebSocket/SSE references.
  Signed HTTP webhooks are the only push channel; the polling fallback is `GET /v1/transfers/{reference}`
  (docs: "Prefer webhooks to polling"). No realtime socket is built or needed.
- Headers: `HePaid-Signature: t=<unix>,v1=<hex>`, `HePaid-Event-Id`, `HePaid-Event-Type`.
- **Signature:** `hex(HMAC-SHA256(secret, "{t}.{raw body}"))`, constant-time compare, reject stale `t` (we use 300s). Sign raw bytes — never re-serialise JSON.
- Body: `{ id, type, createdAt, mode, data }`. Duplicates/retries keep the same `id`; deliveries can be out of order. Answer 2xx within 10s; up to 8 attempts over ~10 minutes.
- Events used: `wallet.credited`, `transfer.succeeded`, `transfer.failed`, `transfer.reversed`, `ping`. Every event type is delivered to the endpoint; ignore unused ones with 200.
- Endpoint URL: `/api/v1/webhooks/hepaid` (local via cloudflared/ngrok).

## 2. Dojah (KYC, Nigeria) — sandbox

- Docs: https://docs.dojah.io/ (saved pages in `docs/provider-docs/dojah-*`)
- **Sandbox base URL:** `https://sandbox.dojah.io` (free, mock data). Production `https://api.dojah.io` (charged).
- **Auth:** `Authorization: <secret key>` (raw, **not** Bearer) + `AppId: <app id>` on every request.
- **Sandbox values:** BVN `22222222222`, NIN `70123456789`, phone `09011111111`, OTP `1234`, NUBAN account `3046507407` / bank `011`.
- **Combined identity + selfie:** `POST /api/v1/kyc/bvn/verify` `{ bvn, selfie_image (base64, no data: prefix), threshold? }` and `POST /api/v1/kyc/nin/verify` `{ nin, selfie_image, threshold? }`. Returns identity record + `selfie_verification { confidence_value, match }`. Default threshold 90 (range 50–100).
- **Standalone liveness:** `POST /api/v1/face-auth/liveness-check` (`docs/provider-docs/dojah-api-reference-face-auth-liveness-check.md`).
- **Status mapping:** `match=true` + HTTP 200 → `approved`; `match=false` → `rejected`; validation/identity-not-found → `action_required`; 429/5xx/timeout → keep `in_progress`/`pending_review`, never approve.
- Store only provider reference, masked identifier (last 4), status, timestamps; the raw BVN/NIN is encrypted at rest only until HePaid provisioning completes, then wiped. Never log the number or selfie.
- International: region router returns `unsupported_region`; adapter interface + documented stub only (P2).

## 3. ZeptoMail SMTP (transactional email)

- Host `smtp.zeptomail.com`; port 587 STARTTLS or 465 SSL; username `emailapikey`; password env `SMTP_PASSWORD`; sender must be on the verified `talentnation.ai` domain (`MAIL_FROM`).
- Implementation: `email_outbox` with dedupe keys + retry worker. `MAIL_TRANSPORT=console` logs rendered subjects (never PII) in development; `smtp` sends for real.
- Templates: verify email, welcome, KYC result, salary received, split summary, receipt per disbursement, failed transfer, security alert (new login / password changed). HTML + text; account numbers masked.

## 4. Hosting (human signups)

Neon (Postgres), Render (API web service + cron tick), Vercel (web), GitHub public repo + Actions cron. No secrets in the repo; set them in each host's dashboard.
