---
description: Run all quality gates and money/ledger invariant checks
---
Run, and report concisely: install check, lint, typecheck, unit tests, integration tests (needs Postgres), and `ledger:verify` if it exists.
Then grep the codebase and report any violations of:
- `parseFloat|Number\(.*(amount|balance)|toFixed` on money paths; `number`/`float`/`decimal` money columns
- UPDATE/DELETE statements against ledger tables
- imports of provider adapters/SDKs from `domain/` or `application/` (must go through ports)
- secrets/keys in tracked files (`gitleaks detect` if available, else regex for `hp_test_sk_`, `emailapikey` passwords, `Bearer `)
- logging of BVN/NIN/passwords/tokens
Fix what you find, or list it as a blocker.
