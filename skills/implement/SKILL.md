---
name: implement
description: P2 of the AzovSoft pipeline — execute the approved tasks.md test-first with the stack verify loop; every mid-run problem becomes a lesson draft. Requires an approved G2 (azovsoft:plan).
---

# azovsoft:implement — P2: код за планом

AZOV="${CLAUDE_PLUGIN_ROOT:-/Users/vladf/effortless_studio/azovsoft}"

## Незмінний порядок на КОЖЕН таск із tasks.md
1. Напиши тести з eval-spec для цього таска. Запусти — **зафіксуй RED** (вивід у `runs/<change>/evidence/task-N-red.txt`).
2. Пиши мінімальну реалізацію до GREEN. Зафіксуй вивід (task-N-green.txt).
3. Прожени stack verify: `bash "$AZOV/stacks/<stack>/verify.sh" <продукт>` — мусить бути 0.
4. Коміт (conventional, зі згадкою таска і вимог: `feat: … [T3, FR-2]`).
5. Онови run.json: tasks[] += {task, red_evidence, green_evidence, verify_exit}.

## Правила
- Сабагенти для тасок — вітаються (worktree-ізоляція для паралельних); self-рев'ю не замінює P3.
- Кожен фейл/сюрприз по дорозі → чернетка lesson (`$AZOV/core/templates/lesson.md`) у `memory/lessons/` продукту зі status: draft. Не губи сигнал — класифікація в P4.
- Заборонено: слабшати тести, чіпати gate-скрипти, комітити з червоним verify.
- Blocking-неясність у вимозі? НЕ вгадуй — міні-deck через azovsoft:ask (mode questions, 1-2 items).
- КОЖЕН крок, що декларується виконаним, мусить мати видимий вивід або перевірений артефакт; `>/dev/null` на кроках-твердженнях заборонений (L-004: «app pushed» виявився неправдою).
- Таски без застосовного юніт-red (скаффолд, prep, документація) ЗОБОВʼЯЗАНІ мати evidence-файл `task-N-note.txt` з поясненням, чому red не застосовний — інакше check-trajectory валить P3 (L-006 ретро-пілота).

## Вихід
Всі таски закомічені; evidence-файли red/green на кожен; run.json заповнений; verify зелений.
