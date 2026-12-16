# Security review — PaySplit

Date: 2026-12-16. Scope: the whole repository (API, web, shared package, migrations, CI, docs).
Method: threat-oriented review against CLAUDE.md §2 and PRD FR-26, plus automated checks
(IDOR, KYC gates, admin protection, auth flows, webhook signature/replay, rate limits, dependency audit,
gitleaks configuration, log/secret greps). Findings were fixed and regression-tested where practical.

## Summary

- **High / Medium findings:** all fixed (see below) except the explicitly accepted residual risks.
- **Automated evidence:** 69 tests pass, including explicit IDOR, KYC-gate, admin-role, CSRF,
  rate-limit, webhook-replay, terminal-state, concurrency and uncertain-transfer tests.
- **Dependency audit:** `npm audit --omit=dev` reports **0 vulnerabilities** after upgrading
  Next.js to 16.5.2, Zod to 4.6.7 / fastify-type-provider-zod 7, nodemailer 10, and
  @fastify/swagger-ui 6.
- **Accessibility:** axe (WCAG 2.2 AA tags) reports no serious/critical violations on 12 key pages.
- **Secret scan:** gitleaks 8.30.1 scanned the full git history locally (`gitleaks git .`) with the
  committed config: **no leaks found**. Only test/CI placeholders were detected initially and are
  explicitly allowlisted; CI runs the same action.

## Checks performed

### Authentication

- Passwords: Argon2id with 19,456 KiB / 2 iterations / 1 lane; hashes verified not to contain the
  password and to start with `$argon2id$` (test).
- Login: generic invalid-credentials response, dummy Argon2 verification for unknown emails to reduce
  timing enumeration, failed-login audit without raw email (hashed prefix only).
- Sessions: 256-bit random opaque token, SHA-256 stored, expiry, revocation, rotation on login and old
  session invalidation (test), all sessions revoked on password reset/change.
- Email/reset tokens: 256-bit random, SHA-256 stored, single-use, expiring; reuse rejected (tests).
- Registration/forgot/resend responses are identical whether or not an email exists (tests).
- CSRF: unsafe authenticated requests require the `X-CSRF-Token` header matching both the readable
  cookie and the session's CSRF hash; missing header returns 403 (test).
- Rate limits: registration 5/min, login 10/min, resend 3/10min, forgot 5/10min, reset/change 10/min,
  KYC 6/10min, Run Now 10/min, wallet move 20/min, admin pay-in 20/min, cron 20/min; 11 login attempts
  from one IP returns 429 (test). Global 300/min.

### Authorization / IDOR

- Every repository query for user-owned resources includes `user_id = authenticated user`.
- Regression tests prove user B receives **404** for user A's wallets, beneficiaries, rules,
  transactions, receipt PDFs, split executions and salary payments.
- Notification mark-read is scoped by both id and user id.
- Admin routes require role `admin`; a normal user receives 403. Admin pay-in eligibility is enforced
  server-side (verified + active account), not just disabled in the UI.

### KYC gating

- Backend checks block rule activation, Run Now, wallet-to-salary movement, beneficiary transfers,
  salary account provisioning and admin pay-in until approval. Direct API calls as an unverified user
  return `403 kyc_required` (tests). Draft/configuration creation remains allowed.
- Rule updates that set status `active` re-check KYC.
- Provider technical failures become `pending_review`/`in_progress`; they never produce approval.
- BVN/NIN is never logged or returned; it is AES-256-GCM encrypted only until provisioning, then the
  ciphertext is cleared; only the masked last four remains (test).

### Webhooks

- Raw-body HMAC-SHA256 verification, timestamp tolerance, constant-time comparison.
- Invalid signature returns 401 and stores nothing (test).
- Event rows are unique on `(provider, event_id)`; duplicates and retries are idempotent.
- Three parallel deliveries of the same `wallet.credited` event produce one salary payment, one ledger
  entry and one execution (test). A different event id for the same provider transaction is also
  deduplicated by the unique provider reference (test).
- Terminal transfer states never regress; a later reversal posts a compensating entry (test).

### Money / ledger

- `bigint` minor units only; basis points; integer floor. No floating-point money operations in the
  API/shared money paths (grep and tests).
- PostgreSQL constraint triggers reject unbalanced/missing-line entries at commit; triggers reject
  UPDATE/DELETE on ledger tables; line amount/direction/currency validation (tests).
- `ledger:verify` checks per-entry balance, global debits = credits and per-user
  `provider_holding + fees = salary + wallets + in_flight`.
- Concurrency: 8 parallel executions of one payment produce one execution (test); auto + manual
  concurrent runs cannot allocate more than the payment (test).
- Transfers use deterministic idempotency keys; timeout → `unknown` → reconcile before retry (test);
  terminal states protected; failures release holds.

### Input validation & errors

- zod validation on every endpoint; unknown keys are stripped (no mass assignment).
- Consistent `{error:{code,message,details,requestId}}` envelope; stack traces/messages are hidden in
  production.
- SQL is parameterised through Drizzle/postgres.js; no string interpolation of user input.
- Selfie upload is size-limited and base64-validated; global body limit 12 MB.
- Error handler maps framework/rate-limit errors to the envelope (fixed: rate-limit errors had fallen
  through to 500 in the first test run).
- **Open redirect:** the post-login `next` parameter is accepted only when it is a single-slash
  internal path (`//host` and absolute URLs are ignored).
- **CSV formula injection:** statement cells beginning with `= + - @` are prefixed with `'` so a
  user-controlled destination name cannot execute in a spreadsheet.
- **CORS:** the allowlist is explicit; production refuses wildcard `CORS_ORIGIN` and requires the base
  URLs to be set explicitly. CORS reflection tests cover allowed/denied origins.

### Secrets / PII / logging

- `.env` is gitignored; only `.env.example` placeholders are committed. `.claude/settings.json` denies
  Claude reading `.env*`.
- gitleaks runs in CI with an allowlist only for provider documentation examples and test placeholders.
- pino redacts authorization/cookies/passwords/tokens/identifiers/account numbers; request logs omit
  query strings (search terms can contain personal data). Provider error messages are redacted for
  10+ digit account numbers and emails before storage/return.
- Beneficiary account numbers encrypted at rest; API returns last-4 masks only. Salary account is
  revealed only to its owner (admin views are masked).
- Audit log records security-relevant actions; meta values avoid raw identifiers (masked only).
- Webhook raw payloads are retained for reconciliation (required); they can contain sender PII. Access
  is restricted to the DB/API; no admin endpoint exposes raw payloads. Retention policy is outstanding.

### Headers / transport / CORS

- Helmet on the API; HSTS in production; CORS allowlist with credentials, restricted methods/headers.
- Web sends `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY` and a camera-only
  permissions policy. Cookies: httpOnly session, Secure in production, SameSite=Lax; the web uses a
  same-origin Next rewrite so cookies remain first-party.
- No provider secret is referenced by any client component or bundled into the web app.

### Dependencies

```
npm audit --omit=dev
found 0 vulnerabilities
```

Upgrades performed specifically for audit findings: Next 15→16.5.2 (PostCSS), Zod 3→4.6.7
(memory-exhaustion advisory), fastify-type-provider-zod 4→7, nodemailer 9→10, @fastify/swagger-ui 5→6
(@fastify/static traversal). CI also runs gitleaks.

### Accessibility

`node scripts/a11y.mjs` (axe-core, WCAG 2.0/2.1/2.2 A/AA tags) on landing, login, signup, dashboard,
wallets, beneficiaries, rules, transactions, settings, KYC, admin overview and admin users:
**0 violations, 0 serious/critical**. Fixed contrast issues in sidebar section labels and dark-card
secondary text.

## Residual risks accepted / future work

1. **No MFA or account lockout.** Rate limiting is per IP; a distributed attacker is not stopped by
   lockout. Adding TOTP/WebAuthn and per-account backoff is the next security increment.
2. **Rate limits are in-process.** Render free runs one instance; a multi-instance deployment should
   move limits to Postgres/Redis.
3. **No CSP on the web app.** Next.js inline bootstrap scripts/styles make a strict CSP non-trivial;
   the app sets other hardening headers. A nonce-based CSP is future work.
4. **Raw webhook payload retention.** Needed for reconciliation; add a retention/anonymisation job.
5. **Key rotation.** `FIELD_ENCRYPTION_KEY` rotation/re-encryption is not implemented; document and
   rotate with a migration if needed.
6. **Admin console lacks MFA.** It is role-gated and audited, but administrator accounts are
   high-value; MFA is recommended before production.
7. **Direct cross-site API cookies** may be blocked by third-party cookie policies; the supported
   deployment uses the same-origin Next proxy.
8. **Provider message sanitisation is pattern-based.** It masks 10+ digit sequences and emails; a
   provider that echoes other PII in free-text could still surface it in a failure reason.
9. **No penetration test against live providers.** Live HePaid/Dojah calls require credentials not
   available in the build environment; adapter behaviour is contract-tested with doubles and verified
   against current provider docs.
