---
name: learn
description: P4 of the AzovSoft pipeline — classify lesson drafts from a run, require executable prevention, upstream harness/process lessons to the azovsoft repo via a diff deck, and promote checks per M-10. Run after G3 SHIP (or on demand mid-run).
---

# azovsoft:learn — P4: flywheel

AZOV="${CLAUDE_PLUGIN_ROOT:-/Users/vladf/effortless_studio/azovsoft}"

## Процедура
1. Збери всі lesson-драфти прогону: memory/lessons/*.md зі status: draft.
2. Для кожного: перевір class (code|harness|process) і root_cause — «клас проблеми, не симптом».
3. **Prevention обовʼязковий і ВИКОНУВАНИЙ**: rule → конкретний файл правил (конституція/скіл/STACK.md) з доданим текстом; eval/hook → red+green фікстура або тест (шлях у fixtures:); checklist → конкретний рядок чеклиста. Урок без виконаного prevention лишається draft — і це блокер для закриття P4.
4. Статуси: draft → proven ТІЛЬКИ з фікстурами/тестом (схема це форсить); harness/process уроки після proven → upstream.
5. **Upstream (Q5)**: зміни $AZOV (правила, чеки, фікстури, deck) НЕ комітяться без людини — збери diff-deck (mode: diff, item на кожен файл зі змінами: body_md = повний diff/текст) → azovsoft:ask → Approve → коміт(и) в azovsoft з Refs: L-XXXX (lock у тому ж коміті за потреби, M-4).
6. Онови lessons/index.json обох репо (продукт: всі уроки прогону; azovsoft: upstream-нуті зі status upstreamed) — check-lessons-valid мусить бути зелений.
7. Промоушен чеків (M-10): нові чеки з уроків входять experimental; після ≥2 чесних прогонів без false positives — підвищення через RULES-CHANGELOG рядок (людина підписує в diff-deck-у).
8. Запиши P4-резюме в run.json (evidence: скільки уроків, скільки proven/upstreamed, посилання на diff-deck decision).

## Правила
- Урок без prevention — скарга, не урок (аксіома 5).
- Сесія не оцінює власні уроки поодинці: спірні класифікації — питанням у diff-deck.
