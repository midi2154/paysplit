# Human-only tasks — current blockers and handoff

> Status (2026-12-20): **deployed and live** at https://paysplit-sigma-ebon.vercel.app.
> Repo: https://github.com/midi2154/paysplit (public, `main`, CI green). Stack: one Vercel project
> (Next.js web + Fastify API via `@paysplit/api/serverless`) + Neon Postgres `paysplit`
> (`eu-central-1`), HePaid/Dojah/ZeptoMail sandboxes configured. Verified live on 2026-12-20:
> registration + ZeptoMail verification email, email verification link, login/cookies/CSRF,
> Dojah BVN KYC approved, HePaid Wema collection account provisioned (`******3669`), admin pay-in
> ₦600,000 → split `successful` (₦60,000 + ₦200,000 wallets, ₦100,000 Mother, ₦50,000 Brother
> both HePaid `success`, ₦190,000 remainder), emails sent, PDF receipt + CSV statement, ledger
> reconciles on Neon (7 entries, debits = credits), admin cron tick 401/200, GitHub Actions
> scheduler tick succeeded, full git history scanned — no secret values committed.

## Remaining human steps

- [ ] **Register the production HePaid webhook** (`https://paysplit-sigma-ebon.vercel.app/api/v1/webhooks/hepaid`,
      Test mode) in the HePaid console, copy the `whsec_…` into `HEPAID_WEBHOOK_SECRET` on Vercel
      (`vercel env add HEPAID_WEBHOOK_SECRET production --force`), redeploy, and send a test ping.
      Until then real bank credits to a collection account won't be pushed; the admin pay-in path
      and the 15-minute reconciliation tick work without it.
- [ ] **Rotate all sandbox credentials after the assessment** — HePaid, Dojah and ZeptoMail keys were
      shared in chat / the brief. Update `.env` and the Vercel env vars when rotating.
- [ ] **Record the 3–5 minute demo video** using `docs/DEMO_SCRIPT.md`. The live demo user already has
      KYC + collection account + one completed split so the UI is populated; sign up a fresh user to
      show the live Dojah flow (BVN `22222222222`, any selfie).
- [ ] Confirm the GitHub Actions `Scheduler tick` workflow stays green on its 15-minute schedule
      (secrets `API_BASE_URL`, `CRON_SECRET` are already set on `midi2154/paysplit`).
- [ ] Optional: connect the Vercel project to GitHub for auto-deploys on push. The CLI could not
      connect because the Vercel account has no GitHub integration installed
      (`git-namespaces` is empty); until then deploys are `vercel deploy --prod` from the CLI.

## 1. Provider credentials — done locally, see remaining steps above

- [x] Local `.env` filled: `HEPAID_SECRET_KEY`, `DOJAH_APP_ID`/`DOJAH_SECRET_KEY`/`DOJAH_PUBLIC_KEY`,
      `SMTP_PASSWORD`, stable `SESSION_SECRET`, `FIELD_ENCRYPTION_KEY` (32-byte base64),
      `CRON_SECRET`, `ADMIN_SEED_EMAIL`/`ADMIN_SEED_PASSWORD`, `DEMO_PASSWORD`.
- [x] Dojah sandbox verified live: liveness + BVN verify for `22222222222` approved via the deployed
      KYC endpoint.
- [x] ZeptoMail verified live: `SMTP verify OK`, verification/split/receipt emails `sent`.
- [ ] `HEPAID_WEBHOOK_SECRET` is still the placeholder `whsec_REPLACE_ME` — see "Register the
      production HePaid webhook" above.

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
