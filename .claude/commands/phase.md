---
description: Execute a build phase from docs/BUILD_PLAN.md (usage: /phase 2)
argument-hint: <phase number 0-7>
---
Execute **Phase $ARGUMENTS** of `docs/BUILD_PLAN.md`.

1. Re-read CLAUDE.md rules and the relevant parts of docs/ARCHITECTURE.md, docs/PROVIDERS.md, and PRD FRs for this phase.
2. Plan briefly (list the tasks), then implement test-first for money/ledger/idempotency code.
3. Run `/verify` logic (lint, typecheck, tests). Fix failures; do not skip or weaken tests.
4. Append decisions to docs/DECISIONS.md; add blockers to docs/HUMAN_TODO.md; tick verified items in docs/ACCEPTANCE_CHECKLIST.md.
5. Commit with conventional commits. Report: what's done, exit criteria status (pass/fail each), what's next. Do not begin the next phase unless all exit criteria pass.
