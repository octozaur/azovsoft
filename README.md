# AzovSoft

Universal spec-driven app-factory harness (Claude Code plugin).
Design: ../factory/docs/2026-07-10-harness-design-draft.md (v0.3).

- Exit-code contract for checks: 0=PASS, 2=FAIL, 3=NOT-EARNED.
- Every check ships red/green fixtures (`core/checks/fixtures/<check>/{red,green}`).
- `npm test` — validate schemas, run all fixtures, verify integrity lock.
- `npm run lock` — regenerate azovsoft.lock.json after changing core scripts.
- OpenSpec CLI verified: @fission-ai/openspec@1.6.0 (2026-07-10).

## Install into Claude Code (local)
In any Claude Code session:
1. `/plugin marketplace add /Users/vladf/effortless_studio/azovsoft`
2. `/plugin install azovsoft@azovsoft-marketplace`
3. Verify: `/plugin` shows azovsoft enabled. (Skills/commands arrive in M1.)
