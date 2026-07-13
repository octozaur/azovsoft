// Builder for the learn-pass diff deck. Freezes pilot lesson files verbatim into
// md_documents (audit: review recorded literally). Run: node build-deck.mjs
import { writeFileSync } from "node:fs";

const lesson006 = `# L-draft-006 · Таски без юніт-red проходили P3 без сліду (T1, T7)
- date: 2026-07-11
- change_id: tetris-mvp
- phase: P4
- class: process
- symptom: ретро-прогін check-trajectory по заshipленому пілоту дав exit 2: T1 (скаффолд) має green без red, T7 (P3-prep) не має evidence взагалі — на момент пілота ніщо цього не вимагало
- root_cause: скіл implement приписував «незмінний порядок red→green» КОЖНОМУ таску, але не давав легального шляху для тасок, де юніт-red не застосовний (скаффолд, prep, документація) — тому вони проходили взагалі без сліду; клас проблеми: обовʼязок без механізму виконання = обовʼязок, який мовчки ігнорується
- fix: (механізм, M2) check-trajectory вимагає red+green АБО note-файл на кожен таск; (правило, цей learn-пас) скіл implement зобовʼязує таски без юніт-red мати evidence-файл task-N-note.txt з поясненням
- prevention: eval → azovsoft check-trajectory (fixtures red/green існують і ганяються в npm test) + rule у skills/implement
- fixtures: red=azovsoft/core/checks/fixtures/check-trajectory/red green=azovsoft/core/checks/fixtures/check-trajectory/green
- status: proven`;

const lesson007 = `# L-draft-007 · Рядок escrow не дійшов до людини в G3 (NFR-1)
- date: 2026-07-11
- change_id: tetris-mvp
- phase: P4
- class: process
- symptom: ретро-прогін check-escrow-coverage: NFR-1 (строгий білд) не згадувався в жодному item-і G3-деку пілота — людина прийняла реліз, не побачивши одну з 12 вимог явно (вона була покрита фактично, але невидимо)
- root_cause: скіл verify просив «item на кожну вимогу» прозою, а deck будувала та сама сесія, що робила зміну — maker=checker на етапі збірки деку; без детермінованого чека прогалина невидима
- fix: (механізм, M2) check-escrow-coverage: кожен рядок escrow-таблиці мусить зʼявитись у G3-деку, прогін після збірки деку і перед запуском, з self-audit парсера
- prevention: eval → azovsoft check-escrow-coverage (fixtures green/red/red-prefix/red-tightpipe у npm test) + оновлений skills/verify (2a)
- fixtures: red=azovsoft/core/checks/fixtures/check-escrow-coverage/red green=azovsoft/core/checks/fixtures/check-escrow-coverage/green
- status: proven`;

const lessonsIndex = `## Що додається в lessons/index.json (3 записи)

| ID | Symptom | Fix | Status |
|----|---------|-----|--------|
| L-0002 | таски без юніт-red проходили P3 без сліду | check-trajectory: red+green АБО note-файл | upstreamed |
| L-0003 | escrow-рядок NFR-1 не дійшов до людини в G3 | check-escrow-coverage: кожен рядок мусить бути в деку | upstreamed |
| L-0004 | deck UI не рендерив body_md | template рендерить .bodymd + marker-тест | upstreamed |

Усі три — status \`upstreamed\`: фікс уже вшитий у механізм (M2/M3 чеки, template-тест) і покритий fixtures у \`npm test\`. Цей learn-пас лише фіксує їх у реєстрі уроків і додає правило-компаньйон у skills/implement.

L-0002 ↔ драфт L-006 (таски без red), L-0003 ↔ драфт L-007 (escrow). L-0004 (body_md) — суто harness-баг, фікс уже в template.html і закритий marker-тестом.`;

const implementRule = `## Правка \`skills/implement/SKILL.md\` — правило note-файлу

Один рядок у секцію інструкцій фази P2:

> Таски без застосовного юніт-red (скаффолд, prep, документація) **ЗОБОВʼЯЗАНІ** мати evidence-файл \`task-N-note.txt\` з поясненням, чому red не застосовний — інакше check-trajectory валить P3 (L-006 ретро-пілота).

**Навіщо.** Пілот показав: обовʼязок «red→green на кожен таск» без легального винятку для не-TDD тасок = обовʼязок, який мовчки ігнорується. Тепер механізм (\`check-trajectory\`) і правило (цей рядок) закривають дірку разом — чек вимагає red+green **або** note-файл, а скіл каже виконавцю, коли писати note.`;

const deck2Summary = `# Deck v2 — MD-рев'ю в Decision Deck

Це те, що ти зараз бачиш: дек рендерить markdown-документи у стилізованому вигляді, дає виділяти текст і лишати коментарі, і вміє озвучувати вміст голосом. Побудовано субагентами за 6 тасок, кожна з рев'ю та фікс-хвилями.

## Що зʼявилось

- **Стилізований рендер.** Чистий escape-first рендерер (\`core/deck/md.mjs\`), єдине джерело — той самий код працює в node-тестах і в браузері. Підтримує заголовки, списки, таблиці, цитати, код, http-посилання. Ніякого raw-HTML з контенту.
- **Коментарі до виділень.** Виділи будь-який фрагмент у панелі — випливе вікно коментаря. Коментар прилипає до точної цитати (зберігається quote + до 30 символів контексту з обох боків). Збережені анотації підсвічуються прямо в тексті.
- **Голос.** Кнопка відтворення на кожному документі: швидкість 0.5–2.0, вибір голосу (українські — першими), читання по абзацах із підсвіткою поточного. Через Web Speech API браузера.

## Чесні обмеження

- Якщо однаковий фрагмент трапляється кілька разів — підсвітиться перший (prefix/suffix збережені для майбутньої точності по під-фрагментах).
- Якість голосу = системні голоси ОС.
- Safari може вимагати клік перед озвучкою (кнопка Play це задовольняє).
- Ключі/зовнішні сервіси не потрібні — усе локально.

## Як це стосується learn-пасу

Твої коментарі на уроках вище (item 1) — це і є нова фіча в дії: кожна анотація трактується як точковий request-changes і мусить отримати відповідь до закриття гейта.`;

const deck = {
  deck_id: "deck-learn-retro",
  mode: "diff",
  title: "Learn-пас · 3 ретро-знахідки пілота + Deck v2",
  context_md:
    "Цей дек працює на **Deck v2** — саме тій фічі, яку ти просив додати. Спробуй її просто тут: виділи текст в уроці й лиши коментар, або натисни ▶ щоб послухати. Нижче — learn-пас по трьох реальних прогалинах пілота, які ретро-прогін M2-чеків зловив на вже заshipленому Quadra. Item 1 — блокуючий (коміт у harness). Item 2 — підтвердження фічі.",
  items: [
    {
      id: "Q-LEARN-001",
      title: "Затвердити learn-пас: +3 уроки в реєстр і +1 правило в implement?",
      blocking: true,
      impact: "один коміт у harness: skills/implement/SKILL.md (+1 правило) і lessons/index.json (+3 записи L-0002/0003/0004)",
      options: [
        { label: "Затвердити і закомітити", recommended: true },
        { label: "Потрібні правки (лишу коментарі на тексті)" },
      ],
      clarification_thread: [],
      md_documents: [
        { id: "lessons-index", title: "Зведення: 3 записи в lessons/index.json", content: lessonsIndex },
        { id: "lesson-006", title: "Урок L-006 (→L-0002): таски без юніт-red", content: lesson006 },
        { id: "lesson-007", title: "Урок L-007 (→L-0003): escrow не дійшов до людини", content: lesson007 },
        { id: "implement-rule", title: "Правка skills/implement — правило note-файлу", content: implementRule },
      ],
      annotations: [],
    },
    {
      id: "Q-DECK2-001",
      title: "Deck v2 (MD-рев'ю) — фіча приймається?",
      blocking: false,
      impact: "тег v0.6.0-deck2 уже стоїть; це підтвердження напрямку, не блокер",
      options: [
        { label: "Прийнято", recommended: true },
        { label: "Є зауваження (лишу коментарі / озвуч і послухаю)" },
      ],
      clarification_thread: [],
      md_documents: [
        { id: "deck2-summary", title: "Deck v2 — що зʼявилось + чесні обмеження", content: deck2Summary },
      ],
      annotations: [],
    },
  ],
};

writeFileSync(new URL("./deck.json", import.meta.url), JSON.stringify(deck, null, 2));
console.log("wrote deck.json:", deck.items.length, "items,",
  deck.items.reduce((n, it) => n + it.md_documents.length, 0), "md_documents");
