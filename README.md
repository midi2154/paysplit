# PaySplit — Claude Code build kit

Everything Claude Code needs to build the PaySplit Full Stack assessment.

## Use
1. `unzip` → `cd paysplit-claude-kit` → `git init` (or copy these files into your new repo root).
2. Do the "Before starting" items in `docs/HUMAN_TODO.md` (copy `.env.example` → `.env`, fill keys, Dojah signup, Figma access).
3. Start Claude Code in this folder (`claude`) and paste the prompt from `PROMPT_START_HERE.md`.
4. Drive with `/phase 0` … `/phase 7`, `/verify`, `/security-review`, `/finalize`.

## Contents
| Path | Purpose |
|---|---|
| `CLAUDE.md` | Master instructions + non-negotiable rules (auto-loaded by Claude Code) |
| `docs/SCOPE_DECISIONS.md` | Reconciles brief / scope / PRD; P0–P2 priorities |
| `docs/ARCHITECTURE.md` | Stack, ports & adapters, data model, ledger postings, split algorithm |
| `docs/BUILD_PLAN.md` | 7 phases with exit criteria |
| `docs/PROVIDERS.md` | HePaid, Dojah, ZeptoMail notes (to be verified in Phase 0) |
| `docs/ACCEPTANCE_CHECKLIST.md` | Definition of done |
| `docs/DELIVERABLES.md` | README / tool-choice writeup / demo script requirements |
| `docs/HUMAN_TODO.md` | What only you can do |
| `docs/fixtures/allocation-test-vectors.json` | Unit-test cases for the split engine |
| `docs/source/` | Original brief, scope and PRD as Markdown (credentials redacted) |
| `.claude/commands/` | `/phase`, `/verify`, `/security-review`, `/finalize` |
| `.claude/settings.json` | Denies Claude reading `.env` files |
| `.env.example`, `.gitignore` | Placeholders only — no real secrets in this kit |

## Security note
The original brief contained a live-looking HePaid test key and a ZeptoMail SMTP password. They were **removed** from this kit. Put them only in your local `.env`, and rotate them after the assessment.
