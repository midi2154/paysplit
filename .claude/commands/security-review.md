---
description: Security pass over the codebase against CLAUDE.md §2 and PRD FR-26
---
Review the whole codebase as an attacker would. Check and write tests for: IDOR on every resource route; KYC gate on every restricted endpoint via direct API call; admin route protection; auth flows (enumeration, reset token reuse/expiry, session fixation, brute force limits); webhook signature & replay; SQL injection/validation gaps; mass assignment; CORS/CSRF/headers; PII/secrets in logs, responses and client bundle; dependency audit (`pnpm audit`). Output a findings list ranked by severity, then fix all High/Medium and add regression tests. Record results in docs/SECURITY_REVIEW.md.
