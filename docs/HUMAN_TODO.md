# Human-only tasks — current blockers and handoff

> Status: the product is built, tested and running locally. These are the steps only you can do
> (accounts, credentials, deployment, recording). **Never paste secret values into chat or commit
> them.** Put them only in local `.env` / host environment settings. I have not read `.env` and cannot
> verify its contents.

## 1. Provider credentials — blocks live sandbox verification

- [ ] Create/confirm local `.env` from `.env.example` and fill:
  - `HEPAID_SECRET_KEY` (`hp_test_sk_…`, HePaid test console → Products → API keys)
  - `HEPAID_WEBHOOK_SECRET` (`whsec_…`, shown once when the webhook endpoint is created)
  - `DOJAH_APP_ID`, `DOJAH_SECRET_KEY` (Dojah sandbox app → Developers → Configuration)
  - `SMTP_PASSWORD` (ZeptoMail `emailapikey` password from the brief)
  - Stable secrets: `SESSION_SECRET` (`openssl rand -base64 48`), `CRON_SECRET`
    (`openssl rand -base64 32`), and `FIELD_ENCRYPTION_KEY` (`openssl rand -base64 32` — exactly 32 bytes).
  - `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` (strong, local only).
- [x] **Status 2026-12-16 (verified):** the Test/Secret key is now in `.env` and the API server was
  restarted with it. `npm run hepaid:check` passed (product `PaySpit`, mode Test, key kind Secret, org
  `TN Build`; NGN test balance funded; 374 banks). A live adapter smoke against the HePaid sandbox
  also passed: create wallet → fetch wallet → credit wallet (confirmed) → read balance → resolve
  account (`011 / 3046507407` → `SALIU MOSHOOD KOLAWOLE`) → transfer (first transfer Succeeded and
  debited the wallet by 10,000 kobo; a second identical transfer was correctly reported Failed) →
  fetch transfer status. The running app's `GET /api/v1/banks` also returns 374 banks.
- [ ] Replace the remaining placeholders in `.env` — these still equal the `.env.example` sample
      values:
      - `HEPAID_WEBHOOK_SECRET` (`whsec_REPLACE_ME` → copy the real `whsec_…` from the HePaid console
        after registering a Test-mode endpoint)
      - `DOJAH_APP_ID`, `DOJAH_SECRET_KEY`, `DOJAH_PUBLIC_KEY` (a sandbox probe currently returns
        `401 Enter Correct AppId`)
      - `SMTP_PASSWORD` and `MAIL_TRANSPORT=smtp` (currently `console`, so mail goes to `.dev-mail/`)
      - `SESSION_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET`, `DEMO_PASSWORD`,
        `ADMIN_SEED_PASSWORD` — must be fresh random values before any deployment.
- [ ] Confirm the Dojah and ZeptoMail values are real sandbox credentials (presence in `/ready` only
      proves they are set, not valid) by completing the KYC flow and receiving a verification email.
- [ ] **Rotate the HePaid/ZeptoMail credentials after the assessment** — they were shared in the brief.

### HePaid setup

- [ ] Create a **Test-mode webhook endpoint**:
  - Local: `cloudflared tunnel --url http://localhost:4000` (or ngrok), register
    `https://<tunnel>/api/v1/webhooks/hepaid`, choose **Test** mode, copy `whsec_…`.
  - Production: `https://<render-api-host>/api/v1/webhooks/hepaid`.
  - Send the console **test ping** and confirm a 200 delivery.
- [ ] **Fund the HePaid test balance.** Admin pay-ins use HePaid's real credit-wallet salary API;
      payouts also debit the organisation balance. If the console exposes only hosted-checkout top-up, run
      a test checkout once to fund the balance. Tell me the available balance; `GET /v1/balances` is
      surfaced by `npm run hepaid:check`.
- [ ] Confirm the sandbox supports **account-name lookup** (`GET /v1/banks/resolve`). Beneficiary
      creation intentionally requires it. If test-mode has no lookup gateway, tell me and I will add a
      documented manual-name fallback.

### Dojah setup

- [ ] Sandbox app created; confirm `https://sandbox.dojah.io` is enabled.
- [ ] Test with BVN `22222222222` or NIN `70123456789` and a real webcam selfie. Sandbox results are
      mock data; expect approval if the selfie/liveness check passes.
- [ ] If liveness fails on a still image, use a live camera capture (the UI supports getUserMedia and
      upload).

### Email

- [ ] ZeptoMail sender domain `talentnation.ai` verified; `MAIL_FROM` matches it.
- [ ] Until then `MAIL_TRANSPORT=console` writes rendered emails to `.dev-mail/*.eml`; open the file to
      get the verification/reset link.

## 2. Design / Figma — resolved (duplicate file shared)

- [x] Figma MCP connected and the design is accessible via a **duplicate** of the original file:
      https://www.figma.com/design/SSkAXuZpJfvYI8PqcDI1CO/PaySplit--Copy-?node-id=0-1
      (original `lvhOGOmnrBQYJDRNdbIP9D` remains inaccessible to `mohammedikmohammed@gmail.com`;
      the duplicate has the same pages and is what the UI now follows).
- [x] Design system extracted: Inter/Arimo, primary blue `#33A7F5` (Blue 50–850 ramp), gray ramp
      `#F5F5F5→#323232`, accents `#FF383C` / `#34C759` / `#FF9538`, `#E4E4E4` borders,
      `#FBFDFF` canvas.
- [x] UI reskinned to the Figma: top-nav shell, Dashboard, and the remaining customer/admin screens.
- [ ] If the **original** file is meant to be the graded reference, share it with the connected
      Figma account (or re-run `/mcp` with the owning account) so I can diff it against the duplicate.
- [ ] The UI previously passed axe WCAG 2.2 AA on 12 pages; re-run `node scripts/a11y.mjs` after
      the reskin before recording.

## 3. Deploy the live URL

- [ ] Push this local repo to a **public** GitHub repository (`main` is deployable; CI is configured).
- [ ] **Neon** free Postgres → copy `DATABASE_URL` (pooled) into Render.
- [ ] **Render** → New Blueprint from `render.yaml` (API). Set all `sync:false` vars:
      `DATABASE_URL`, `API_BASE_URL` (Render URL), `APP_BASE_URL` (Vercel URL), `CORS_ORIGIN` (Vercel
      URL), `FIELD_ENCRYPTION_KEY` (32-byte base64), `HEPAID_SECRET_KEY`, `HEPAID_WEBHOOK_SECRET`,
      `DOJAH_APP_ID`, `DOJAH_SECRET_KEY`, `SMTP_PASSWORD`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`.
      Copy the generated `CRON_SECRET`.
  - Start command applies migrations then boots the API; `/health` must pass.
- [ ] **Vercel** → project rooted at `apps/web`; set `API_PROXY_TARGET=https://<render-api-host>`.
      Build command/install are in `apps/web/vercel.json`.
- [ ] Register the production HePaid webhook endpoint (above) and send a test ping.
- [ ] Run the seeds in a Render shell (with the same env):
  - `npm run seed:admin`
  - `npm run seed:demo`
- [ ] GitHub repo → Settings → Secrets: `API_BASE_URL` (Render URL) and `CRON_SECRET`. The
      `Scheduler tick` workflow calls `/internal/cron/tick` every 15 minutes.
- [ ] Final smoke from a clean browser: signup → verify email → KYC → salary account → wallet +
      beneficiary + rules → admin pay-in → split/history/receipt/statement.
- [ ] Tell me the final URLs; update the README live-URL placeholder and `docs/TOOL_CHOICES.md` if
      hosting differs.

## 4. Submit

- [ ] Record the 3–5 minute video using `docs/DEMO_SCRIPT.md` (seed data and timings are prepared).
- [ ] Submit the public repo URL, live URL, video link, README and `docs/TOOL_CHOICES.md`.
- [ ] Confirm the first CI run is green, including the gitleaks job (local full-history scan already passed).
- [ ] Run `npm run verify` once more against the deployed commit if you change anything.

## Local verification already performed (no action needed)

- `npm run lint`, `npm run typecheck`, `npm test` → 86 tests passing.
- `npm run ledger:verify` → balanced ledger.
- `node scripts/a11y.mjs` → 0 serious/critical WCAG 2.2 AA violations on 12 pages.
- Lighthouse 12 accessibility → **100** on landing, login and signup (2026-12-16).
- `node scripts/ui-smoke.mjs` → 23 page views, screenshots in `docs/screens/`, no console errors.
- `npm audit --omit=dev` → 0 vulnerabilities.
- Local browser flow with the seeded demo/admin accounts and CSRF-protected mutations.
- HePaid live sandbox adapter smoke passed with the supplied Test key (see section 1). Dojah and
  ZeptoMail live calls are still blocked on credentials, and the HePaid webhook delivery is pending
  endpoint registration — see section 1. HePaid has no WebSocket/SSE API; webhooks + reconciliation
  polling are the integration (see `docs/DECISIONS.md` 2026-12-16).
