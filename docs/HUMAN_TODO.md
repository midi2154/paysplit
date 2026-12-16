# Human-only tasks (Claude Code cannot do these) — keep this file updated

> Status key: **[BLOCKER]** stops real-provider verification; **[DEPLOY]** needed for the live URL; **[SUBMISSION]** needed to submit.
> Never paste secret values into chat or commit them. Put them only in local `.env` / host env settings.

## Now — provider credentials & accounts

- [ ] **[BLOCKER] Create local `.env`** from `.env.example` and fill:
  - `HEPAID_SECRET_KEY` (HePaid test secret key, `hp_test_sk_…`)
  - `HEPAID_WEBHOOK_SECRET` (the `whsec_…` shown once when you create the webhook endpoint)
  - `DOJAH_APP_ID`, `DOJAH_PUBLIC_KEY`, `DOJAH_SECRET_KEY` (Dojah sandbox app → Developers → Configuration)
  - `SMTP_PASSWORD` (ZeptoMail `emailapikey` password from the brief)
  - Generate `SESSION_SECRET`, `JWT_SECRET`, `FIELD_ENCRYPTION_KEY`, `CRON_SECRET` with `openssl rand -base64 48` (32 bytes for `FIELD_ENCRYPTION_KEY`).
  - Tell me when the file exists and which providers are configured; I will verify with real calls without reading the values.
- [ ] **[BLOCKER] HePaid webhook endpoint** in the HePaid console → Products → Webhooks → Add endpoint, mode **Test**:
  - Local: run `cloudflared tunnel --url http://localhost:4000` (or ngrok) and register `https://<tunnel>/api/v1/webhooks/hepaid`.
  - Production: register `https://<render-api-host>/api/v1/webhooks/hepaid`.
  - Copy the one-time `whsec_…` into `HEPAID_WEBHOOK_SECRET`.
- [ ] **[BLOCKER] HePaid test balance.** The admin pay-in path uses HePaid's real "Credit a wallet" salary API, which debits your organization's test balance. Fund it via the HePaid test console (or tell me the mechanism if the console only exposes a hosted-checkout top-up). Tell me the available test balance shown.
- [ ] **[BLOCKER] Dojah sandbox app** created; confirm sandbox is enabled and the test identifiers work (`BVN 22222222222`, `NIN 70123456789`).
- [ ] **[BLOCKER] ZeptoMail sender domain** `@talentnation.ai` verified; confirm the SMTP password is current.
- [ ] **Rotate the HePaid/ZeptoMail credentials after the assessment** — they were shared in the brief document.

## Design & Figma

- [ ] **[BLOCKER for pixel fidelity]** Figma file access. Either add the Figma MCP server to Claude Code and open
  https://www.figma.com/design/lvhOGOmnrBQYJDRNdbIP9D/PaySplit?node-id=1-8 , or export PNGs of the key screens into
  `docs/design/` (dashboard, onboarding/KYC, rule builder, split history, wallets, beneficiaries, transactions, settings).
  Until then I am building to the PRD's layout/content requirements and the described visual hierarchy.

## Deploy (live URL)

- [ ] **[DEPLOY]** Push the repo to a **public** GitHub repository.
- [ ] **[DEPLOY]** Neon free Postgres → copy the pooled connection string into Render env `DATABASE_URL`.
- [ ] **[DEPLOY]** Render free web service (API) from `render.yaml`; set all env vars there (never in the repo); note the URL.
- [ ] **[DEPLOY]** Vercel project for `apps/web`; set `NEXT_PUBLIC_API_BASE_URL` (or use the provided rewrite to the Render URL).
- [ ] **[DEPLOY]** Register the production HePaid webhook URL (above) and verify a `ping` delivery.
- [ ] **[DEPLOY]** GitHub Actions secrets `CRON_SECRET` and `API_BASE_URL` so the 15-minute scheduler workflow can call `/internal/cron/tick`.
- [ ] **[DEPLOY]** Run the seed script against production (`seed:demo` + `seed:admin`) and give me the demo/admin emails you want.

## Submission

- [ ] **[SUBMISSION]** Record the 3–5 minute demo using `docs/DEMO_SCRIPT.md` (I will write the script and seed data).
- [ ] **[SUBMISSION]** Submit repo URL, live URL, video link and `docs/TOOL_CHOICES.md`.

## Notes / answers needed

- [ ] Confirm any product ambiguity I raise in `docs/DECISIONS.md` marked **OPEN**.
