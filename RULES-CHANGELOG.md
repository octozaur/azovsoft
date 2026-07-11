# Rules & Checks Changelog (M-10 promotion ledger)

| date | check/rule | change | tier | approved by | reason |
|------|-----------|--------|------|-------------|--------|
| 2026-07-10 | check-json-valid | added | hard | vladf | M0 bootstrap — parse-validity is unambiguous |
| 2026-07-10 | check-lock | added | hard | vladf | M-4 integrity lock — honesty checks have no off-switch |
| 2026-07-10 | run-fixtures M-3 orphan-check enforcement | added | hard | vladf | whole-branch review C1: fixture-less checks passed silently |
| 2026-07-10 | lock coverage: package.json | extended | hard | vladf | M0 review I3: npm test entry point was an unhashed off-switch |
| 2026-07-10 | deck e2e loop test | added | hard | vladf | M1a: clarification loop + submit + auto-close proven end-to-end |
| 2026-07-10 | lock coverage: core/deck runtime | extended | hard | vladf | M1a review: the human gate is honesty-critical surface |
| 2026-07-10 | check-loop-installed (G0) | added | hard | vladf | M1b: deterministic core of gate G0 |
| 2026-07-10 | check-tests-wired | added | hard | vladf | M1a review rec 6: silent-untested-file vector |
| 2026-07-11 | check-lessons-valid | added | hard | vladf | M3: lesson registries must satisfy schema (M-7) |
| 2026-07-11 | check-registry | added | hard | vladf | M3: every check must declare its M-10 tier |
| 2026-07-11 | lesson fixtures gate extended to upstreamed; registry under lock | tightened | hard | vladf | M3 whole-branch review I1, I5 |
| 2026-07-11 | check-run-valid | added | hard | vladf | M2: run.json audit trail must satisfy schema at runtime |
| 2026-07-11 | check-escrow-coverage | added | hard | vladf | M2: every escrow row must reach the G3 deck |
| 2026-07-11 | check-trajectory | added | hard | vladf | M2: red-before-green evidence per task (deterministic layer) |
| 2026-07-11 | escrow+trajectory self-audit, judge artifact rule | tightened | hard | vladf | M2 whole-branch review I1, I3 |
