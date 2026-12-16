# Kickoff prompt — paste into Claude Code (from the repo root)

```
Read CLAUDE.md and every doc it points to, in order. Then:
1. Summarise your understanding of the product, the P0/P1/P2 scope split, and the 5 riskiest parts (in <=15 lines).
2. List anything you need from me (accounts, keys, Figma, provider docs) as a checklist in docs/HUMAN_TODO.md — only blockers.
3. Run /phase 0 and stop for my review before /phase 1.
Work autonomously inside each phase; ask me only when blocked by a human-only task or a genuine product ambiguity.
```

Tips
- Use `/phase 1`, `/phase 2`… one at a time; review the exit-criteria report each time.
- Run `/verify` often, `/security-review` before deploy, `/finalize` at the end.
- Keep `.env` local. Claude Code is configured not to read it.
