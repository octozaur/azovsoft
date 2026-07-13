// Builder for the Deck v2.1 hands-on verification deck. Uses BOTH new features
// as the demo: pre-seeded annotations to delete, Ukrainian+English text for
// auto-language TTS. Run: node build-deck.mjs
import { writeFileSync } from "node:fs";

const deleteDemo = `# Демо видалення коментарів

Виділи будь-який фрагмент цього тексту — випливе вікно коментаря. Кожен збережений коментар отримує кнопку × ліворуч у списку.

Нижче вже є два попередньо додані коментарі. Видали один із них кнопкою × і переконайся, що підсвітка другого лишилась на місці.

Це і був твій запит із рев'ю: можливість видаляти коментар до markdown.`;

const voiceDemo = `# Демо автомови озвучки

Раніше озвучка дефолтилась в англійський голос навіть для українського тексту. Тепер стоїть режим «Авто»: для кожного абзацу мова визначається за самим текстом — кирилиця означає українську, латиниця — англійську.

Натисни ▶ на цьому документі. Оскільки текст український, автовибір має підхопити українську систему голос, а не англійську.

Швидкість можна міняти від 0.5 до 2.0 просто під час читання. Якщо хочеш конкретний голос — обери його у списку, і він застосується до всіх абзаців як ручне перевизначення.

This paragraph is deliberately in English. Auto mode should switch to an English voice right here, then hand back to Ukrainian on the next paragraph.

А цей абзац знову українською — перевір, що голос повернувся на українську автоматично.`;

const deck = {
  deck_id: "deck-deck21-verify",
  mode: "review",
  title: "Перевірка Deck v2.1 · видалення коментарів + автомова озвучки",
  context_md:
    "Обидва твої зауваження з рев'ю Deck v2 зроблені й зашиплені (тег **v0.7.0-deck21**). Це живий тест — сам дек користується новими фічами. Item 1: видали один із двох готових коментарів і переконайся, що другий лишився підсвіченим. Item 2: натисни ▶ і послухай, як мова голосу сама перемикається українська→англійська→українська за абзацами. Твоя тестова анотація «ававава» (A-1) з минулого деку більше не висить — тепер її можна прибрати кнопкою ×.",
  items: [
    {
      id: "Q-DEL-001",
      title: "Видалення коментаря працює (і сусідні лишаються підсвіченими)?",
      blocking: true,
      impact: "підтвердження фічі delete-annotation",
      options: [
        { label: "Працює", recommended: true },
        { label: "Не працює (опишу в коментарі)" },
      ],
      clarification_thread: [],
      md_documents: [
        { id: "delete-demo", title: "Спробуй: видали один із двох коментарів", content: deleteDemo },
      ],
      annotations: [
        {
          id: "A-seed-1",
          document_id: "delete-demo",
          quote: "два попередньо додані коментарі",
          prefix: "Нижче вже є ",
          suffix: ". Видали один",
          text: "Коментар №1 — спробуй видалити саме мене кнопкою ×.",
          ts: "2026-07-13T00:00:00Z",
        },
        {
          id: "A-seed-2",
          document_id: "delete-demo",
          quote: "підсвітка другого лишилась",
          prefix: "що ",
          suffix: " на місці",
          text: "Коментар №2 — я маю лишитись підсвіченим після видалення №1.",
          ts: "2026-07-13T00:00:01Z",
        },
      ],
    },
    {
      id: "Q-VOICE-001",
      title: "Автовибір мови озвучки працює (українська за замовчуванням, не англійська)?",
      blocking: true,
      impact: "підтвердження фічі auto-TTS-language",
      options: [
        { label: "Працює", recommended: true },
        { label: "Не працює (опишу в коментарі)" },
      ],
      clarification_thread: [],
      md_documents: [
        { id: "voice-demo", title: "Натисни ▶ — слухай перемикання мови по абзацах", content: voiceDemo },
      ],
      annotations: [],
    },
  ],
};

writeFileSync(new URL("./deck.json", import.meta.url), JSON.stringify(deck, null, 2));
console.log("wrote deck.json:", deck.items.length, "items,",
  deck.items.reduce((n, it) => n + it.md_documents.length, 0), "md_documents,",
  deck.items.reduce((n, it) => n + (it.annotations || []).length, 0), "seeded annotations");
