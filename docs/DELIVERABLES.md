# Deliverables guide

## README.md (graded) must contain
1. What PaySplit is + live URL + demo credentials (a seeded demo user and admin; sandbox only)
2. Architecture diagram (mermaid) + folder layout + provider-agnostic ports/adapters
3. **How money is handled**: minor units, basis points, floor rounding, percent base, insufficient-funds rule, remainder
4. **Ledger design** and invariants; how balances are derived
5. **Idempotency/retry/reconciliation** story (webhooks, transfers, scheduler, uncertain outcomes)
6. Security model (authn/z, KYC gating, PII, secrets, rate limits, audit)
7. Setup & run locally (prereqs, `.env`, migrate, seed, dev, test, webhook tunnel), deploy steps
8. Testing approach + how to run; known limitations & what you'd do next
9. API docs location (`/docs`)

## docs/TOOL_CHOICES.md (required, graded)
A table: Concern → Tool/Sandbox/Platform → **Why chosen** → Alternatives considered/trade-off. Cover language, frameworks, DB/ORM, queue/scheduler, hosting, email, KYC & payments providers, PDF, testing, CI, observability. Build from `docs/DECISIONS.md`.

## docs/DEMO_SCRIPT.md (3–5 min video, human records)
0:00 intro & architecture (20s) → signup + real verification email (30s) → KYC BVN/NIN + liveness (45s) → collection account shown (15s) → create wallet, beneficiary w/ name lookup, rules (45s) → trigger sandbox pay-in, watch webhook→split→transfers, notifications & emails (60s) → history, tx detail, receipt, statement (30s) → insufficient-funds & failed-transfer/retry (20s) → ledger invariants & tests & CI (15s) → wrap-up.
Ship a `pnpm seed:demo` that prepares a verified demo user so the video isn't blocked on provider latency (still use real sandbox calls for the live moments).
