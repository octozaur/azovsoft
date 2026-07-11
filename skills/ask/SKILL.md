---
name: ask
description: Run a Decision Deck gate — open the web deck for the human, answer clarifications live, return the submitted decision. Use for EVERY human decision in the AzovSoft pipeline (G1 questions, G2 approval, G3 review, harness diffs). Never ask gate questions in chat.
---

# azovsoft:ask — прогін гейта через Decision Deck

AZOV="${CLAUDE_PLUGIN_ROOT:-/Users/vladf/effortless_studio/azovsoft}"

## Вхід
- `deck.json` payload: { deck_id, mode: questions|approval|review|diff, title, context_md, items[] } — items за схемою azovsoft/question.
- Тека прогону в продукті: `runs/decks/<deck_id>/`.
- **Для рев'ю документів**: поклади ПОВНИЙ вміст кожного md-файлу в items[].md_documents [{id: імʼя-файлу, title, content}] — вміст вморожується в deck.json (аудит: рев'ю зафіксоване дослівно). Annotations з decision (цитата+коментар) обробляй як точкові request-changes: кожна аннотація мусить отримати відповідь (правку або пояснення) до закриття гейта.

## Процедура
1. Створи теку `runs/decks/<deck_id>/`, запиши `deck.json`.
2. Запусти deck У ФОНІ (run_in_background): `node "$AZOV/core/deck/deck.mjs" --deck <тека> --timeout-min 240`.
3. З його stdout-файла прочитай перший JSON-рядок → `{url, deck_dir, pid}`.
4. Запусти watcher У ФОНІ: `node "$AZOV/core/deck/watch-inbox.mjs" --deck <тека> --pid <pid>`.
5. Далі йди працювати над іншим АБО заверши хід — фонові процеси розбудять сесію самі.
6. Коли watcher завершився **0** (уточнення): СПОЧАТКУ переозброй новий watcher (щоб не втратити уточнення, які прилетять під час обробки) — крок 4 знову; ПОТІМ прочитай ВСІ необроблені рядки `inbox.jsonl` нижче твого збереженого офсету (веди облік к-сті оброблених рядків у пам'яті сесії), згенеруй відповідь на кожен ПО СУТІ (можна читати файли проєкту для точності), допиши рядки `{"item_id","text"}` в `outbox.jsonl`.
7. Коли watcher завершився **3**: deck закрився — перевір, чим саме (крок 8).
8. Коли deck-процес завершився: **0** → з його stdout візьми рядок `{"decision":"<шлях>"}`, прочитай файл рішення; **3** → таймаут: гейт = NOT_EARNED, запиши в run.json і ескалюй людині коротким повідомленням у чат (єдиний легальний випадок чату — «deck протух»); **2** → внутрішня помилка: полагодь deck.json і перезапусти.
9. Запиши в run.json продукту гейт-запис: {gate, result: PASS (сабмічено) | NOT_EARNED (таймаут), scope_n: кількість items, evidence: шлях decision}.
10. Нічого не видаляй: deck.json (з тредами), inbox/outbox, journal.jsonl, decision — це аудиторський слід.
11. Corrections (M-5): відкриті corrections продукту сервер показує банером автоматично; НАСТУПНИЙ deck після появи correction ЗОБОВʼЯЗАНИЙ містити item диспозиції для кожної відкритої (options: resolved / waived / invalid + пояснення в нотатці); диспозиція записується оновленням status у runs/corrections.jsonl (перепиши файл). Обмеження: у самому засабміченому deck-у corrections вже не подаються (сервер гасне за ~0.7с) — канал для пост-сабмітних зауважень = футер НАСТУПНОГО deck-а або correction-файл напряму.

## Правила
- Non-blocking питання НЕ зупиняють роботу: продовжуй з default і зафіксуй це припущення; коли рішення прийде — застосуй, якщо відрізняється.
- Blocking питання зупиняють фазу до сабміту.
- Відповіді на уточнення — конкретні й короткі; якщо відповідь вимагає дослідження — зроби його.
- Deck ЗАВЖДИ стартує через КЕРОВАНИЙ фон (run_in_background) — ніколи через shell `&`: осиротілий процес умирає без сабміту (L-005). Stdout читається з output-файла.
- Відхилення від кроків цього скілу заборонене без записаної причини в run.json (L-005).
