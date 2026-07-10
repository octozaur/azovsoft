# Eval Spec — <change-id>

> Contract written BEFORE code. Every requirement declares its verification
> method from the stack's closed vocabulary (M-2). A method with no existing
> mechanism blocks entry into P2 (checked at G2).

## Acceptance escrow
| Req | Verification method (closed vocab) | Mechanism exists? | Fresh artifact |
|-----|------------------------------------|-------------------|----------------|
| FR-1 | e.g. unit-test / e2e / vision-verify / sim-screenshot / eval | path to script/workflow | produced at P3 |

## Deterministic tests (per requirement)
- FR-1 → `tests/<file>` :: <test name> — <what it asserts>

## LM-judge rubrics (non-deterministic requirements)
- FR-2 → rubric: <dimensions, 1-5 scale, CRITICAL items, pass threshold>

## Trajectory expectations (checked on every task, Q3)
- tests were written and observed red before implementation
- stack verify ran green before commit
- no gate script modified without lock update

## Design fidelity (if designs exist)
- reference: <path to Figma export / HTML mockup / image>
- method: screenshot vs reference, vision rubric: <layout / colors / typography / states>
