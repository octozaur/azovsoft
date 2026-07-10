import { test, beforeEach } from "node:test";
import assert from "node:assert";
import { mkdtempSync, writeFileSync, appendFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DeckStore } from "../store.mjs";

const DECK = {
  deck_id: "deck-test", mode: "questions", title: "t",
  items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }, { label: "B" }], clarification_thread: [] }]
};
let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "deck-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify(DECK));
});

test("addClarification appends to thread, deck.json and inbox.jsonl", () => {
  const s = new DeckStore(dir);
  s.addClarification("Q-1", "а чому не C?");
  const onDisk = JSON.parse(readFileSync(join(dir, "deck.json"), "utf8"));
  assert.strictEqual(onDisk.items[0].clarification_thread[0].author, "human");
  const inbox = readFileSync(join(dir, "inbox.jsonl"), "utf8").trim().split("\n");
  assert.strictEqual(JSON.parse(inbox[0]).item_id, "Q-1");
});

test("readNewOutbox applies session answers incrementally", () => {
  const s = new DeckStore(dir);
  writeFileSync(join(dir, "outbox.jsonl"), JSON.stringify({ item_id: "Q-1", text: "бо C дорожче" }) + "\n");
  assert.strictEqual(s.readNewOutbox().length, 1);
  assert.strictEqual(s.readNewOutbox().length, 0); // offset advanced
  const onDisk = JSON.parse(readFileSync(join(dir, "deck.json"), "utf8"));
  assert.strictEqual(onDisk.items[0].clarification_thread[0].author, "session");
});

test("submit writes decision file, marks submitted, rejects double submit", () => {
  const s = new DeckStore(dir);
  const p = s.submit([{ question_id: "Q-1", choice: "A" }]);
  assert.ok(existsSync(p));
  const d = JSON.parse(readFileSync(p, "utf8"));
  assert.strictEqual(d.deck_id, "deck-test");
  assert.strictEqual(d.answers[0].choice, "A");
  assert.ok(s.isSubmitted());
  assert.throws(() => s.submit([]), /already submitted/);
  assert.strictEqual(readdirSync(join(dir, "decisions")).length, 1);
});

test("readNewOutbox handles multi-byte UTF-8 appended after first read", () => {
  const s = new DeckStore(dir);
  writeFileSync(join(dir, "outbox.jsonl"), JSON.stringify({ item_id: "Q-1", text: "перша відповідь" }) + "\n");
  assert.strictEqual(s.readNewOutbox().length, 1);
  appendFileSync(join(dir, "outbox.jsonl"), JSON.stringify({ item_id: "Q-1", text: "друга — після зсуву байтів їжак ґанок" }) + "\n");
  const second = s.readNewOutbox();
  assert.strictEqual(second.length, 1);
  assert.strictEqual(second[0].entry.text, "друга — після зсуву байтів їжак ґанок");
});

test("addClarification with unknown item id throws", () => {
  const s = new DeckStore(dir);
  assert.throws(() => s.addClarification("NOPE", "x"), /unknown item/);
});
