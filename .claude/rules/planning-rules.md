# Planning Rules

> **Superseded.** The single source of truth for planning is now the monorepo-wide rules file:
> [`plans/rules/planning-rules.md`](../../../plans/rules/planning-rules.md)

Summary for this app:

- Plans → `OB-backend/plans/YYYY-MM-DD-<slug>-plan.md` (not `.claude/plans/`).
- Antigravity prompts → `OB-backend/prompts/YYYY-MM-DD-<slug>-prompt.md`.
- Antigravity reports → `OB-backend/reports/YYYY-MM-DD-<slug>-report.md`.
- Plans, prompts, and reports in English; chat with the user in Myanmar.
- Claude Code plans and writes prompts; Antigravity implements and reports. Never implement before the user approves.

The old `.claude/plans/YYYY-MM-DD/` folders are kept as history only — do not add new plans there.
