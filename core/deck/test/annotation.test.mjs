import { test, beforeEach } from "node:test";
import assert from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DeckStore } from "../store.mjs";

const DECK = {
  deck_id: "deck-ann-test", mode: "questions", title: "Annotation Test",
  items: [
    { id: "Q-1", title: "first?", options: [{ label: "A" }], clarification_thread: [],
      md_documents: [{ id: "doc-1" }, { id: "doc-2" }] },
    { id: "Q-2", title: "second?", options: [{ label: "B" }], clarification_thread: [],
      md_documents: [{ id: "doc-1" }, { id: "doc-2" }] }
  ]
};

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "deck-ann-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify(DECK));
});

test("addAnnotation persists to deck state and returns entry with A-1 id", () => {
  const s = new DeckStore(dir);
  const ann = { document_id: "doc-1", quote: "some text", text: "my note" };
  const entry = s.addAnnotation("Q-1", ann);
  assert.strictEqual(entry.id, "A-1");
  assert.strictEqual(entry.document_id, "doc-1");
  assert.strictEqual(entry.quote, "some text");
  assert.strictEqual(entry.text, "my note");
  assert.ok(entry.ts, "must have ts");
  const onDisk = JSON.parse(readFileSync(join(dir, "deck.json"), "utf8"));
  assert.strictEqual(onDisk.items[0].annotations.length, 1);
  assert.strictEqual(onDisk.items[0].annotations[0].id, "A-1");
});

test("addAnnotation assigns sequential ids A-1, A-2 across items", () => {
  const s = new DeckStore(dir);
  const ann1 = s.addAnnotation("Q-1", { document_id: "doc-1", quote: "quote1", text: "note1" });
  const ann2 = s.addAnnotation("Q-2", { document_id: "doc-2", quote: "quote2", text: "note2" });
  assert.strictEqual(ann1.id, "A-1");
  assert.strictEqual(ann2.id, "A-2");
  const onDisk = JSON.parse(readFileSync(join(dir, "deck.json"), "utf8"));
  assert.strictEqual(onDisk.items[0].annotations[0].id, "A-1");
  assert.strictEqual(onDisk.items[1].annotations[0].id, "A-2");
});

test("addAnnotation appends to journal", () => {
  const s = new DeckStore(dir);
  s.addAnnotation("Q-1", { document_id: "doc-1", quote: "q", text: "t" });
  const lines = readFileSync(join(dir, "journal.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
  assert.ok(lines.some((l) => l.state === "annotated"), "journal must contain 'annotated' state");
});

test("addAnnotation throws on unknown item id", () => {
  const s = new DeckStore(dir);
  assert.throws(
    () => s.addAnnotation("NOPE", { document_id: "doc-1", quote: "q", text: "t" }),
    /unknown item/
  );
});

test("addAnnotation throws on bad shape — missing document_id", () => {
  const s = new DeckStore(dir);
  assert.throws(
    () => s.addAnnotation("Q-1", { quote: "q", text: "t" }),
    /document_id/
  );
});

test("addAnnotation throws on bad shape — missing quote", () => {
  const s = new DeckStore(dir);
  assert.throws(
    () => s.addAnnotation("Q-1", { document_id: "doc-1", text: "t" }),
    /quote/
  );
});

test("addAnnotation throws on bad shape — missing text", () => {
  const s = new DeckStore(dir);
  assert.throws(
    () => s.addAnnotation("Q-1", { document_id: "doc-1", quote: "q" }),
    /text/
  );
});

test("addAnnotation includes optional prefix and suffix when provided", () => {
  const s = new DeckStore(dir);
  const entry = s.addAnnotation("Q-1", {
    document_id: "doc-1", quote: "q", text: "t", prefix: "before", suffix: "after"
  });
  assert.strictEqual(entry.prefix, "before");
  assert.strictEqual(entry.suffix, "after");
  const onDisk = JSON.parse(readFileSync(join(dir, "deck.json"), "utf8"));
  assert.strictEqual(onDisk.items[0].annotations[0].prefix, "before");
  assert.strictEqual(onDisk.items[0].annotations[0].suffix, "after");
});

test("submit carries annotations flat array with item_id merged", () => {
  const s = new DeckStore(dir);
  s.addAnnotation("Q-1", { document_id: "doc-1", quote: "q1", text: "note on q1" });
  s.addAnnotation("Q-2", { document_id: "doc-2", quote: "q2", text: "note on q2" });
  const decPath = s.submit([
    { question_id: "Q-1", choice: "A" },
    { question_id: "Q-2", choice: "B" }
  ]);
  const decision = JSON.parse(readFileSync(decPath, "utf8"));
  assert.ok(Array.isArray(decision.annotations), "decision must have annotations array");
  assert.strictEqual(decision.annotations.length, 2);
  // Both entries must have item_id
  assert.ok(decision.annotations.every((a) => typeof a.item_id === "string"), "all annotations must have item_id");
  // Check specific item_id values
  const q1ann = decision.annotations.find((a) => a.item_id === "Q-1");
  const q2ann = decision.annotations.find((a) => a.item_id === "Q-2");
  assert.ok(q1ann, "must have annotation for Q-1");
  assert.ok(q2ann, "must have annotation for Q-2");
  assert.strictEqual(q1ann.id, "A-1");
  assert.strictEqual(q2ann.id, "A-2");
});
