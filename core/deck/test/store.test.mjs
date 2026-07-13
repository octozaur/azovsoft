import { test, beforeEach } from "node:test";
import assert from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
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

test("readNewOutbox skips bad lines and partial tails without crashing", () => {
  const s = new DeckStore(dir);
  // Write: valid line, malformed JSON, unknown item_id, and a partial line (no trailing newline)
  const partial = '{"item_id":"Q-1","text":"Неповний ряд — кириличний текст їжак';
  writeFileSync(
    join(dir, "outbox.jsonl"),
    JSON.stringify({ item_id: "Q-1", text: "перша" }) + "\n" +
    "NOT_VALID_JSON\n" +
    JSON.stringify({ item_id: "UNKNOWN-999", text: "no such item" }) + "\n" +
    partial  // no trailing newline — partial line
  );
  // Should apply exactly 1 (the first valid line); bad lines skipped; partial line held back
  const applied = s.readNewOutbox();
  assert.strictEqual(applied.length, 1);
  assert.strictEqual(applied[0].item_id, "Q-1");

  // Now complete the partial line and add a second valid line
  appendFileSync(join(dir, "outbox.jsonl"), '" }\n' + JSON.stringify({ item_id: "Q-1", text: "друга" }) + "\n");
  const applied2 = s.readNewOutbox();
  // Completed partial + new valid line = 2 entries
  assert.strictEqual(applied2.length, 2);
});

test("submit rejects invalid answers", () => {
  const s = new DeckStore(dir);
  // {} is not an array
  assert.throws(() => s.submit({}), /invalid answers/);
  // missing choice
  assert.throws(() => s.submit([{ question_id: "Q-1" }]), /invalid answers/);
  // deck must NOT be marked submitted after rejection
  assert.strictEqual(s.isSubmitted(), false);
});

test("journal records clarifying and submitted transitions", () => {
  const s = new DeckStore(dir);
  s.addClarification("Q-1", "?");
  s.submit([{ question_id: "Q-1", choice: "A" }]);
  const lines = readFileSync(join(dir, "journal.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
  const states = lines.map((l) => l.state);
  assert.ok(states.includes("clarifying"));
  assert.ok(states.includes("submitted"));
  assert.strictEqual(states.filter((x) => x === "clarifying").length, 1); // once, not per message
});

test("addCorrection writes product-level corrections.jsonl and returns open entry", () => {
  // Build tmp tree: <tmp>/runs/decks/x/deck.json
  const tmp = mkdtempSync(join(tmpdir(), "corr-"));
  const deckDir = join(tmp, "runs", "decks", "x");
  mkdirSync(deckDir, { recursive: true });
  writeFileSync(join(deckDir, "deck.json"), JSON.stringify(DECK));
  const s = new DeckStore(deckDir);
  const entry = s.addCorrection("some text");
  // corrections.jsonl lives at <tmp>/runs/corrections.jsonl
  const corrPath = join(tmp, "runs", "corrections.jsonl");
  assert.ok(existsSync(corrPath), "corrections.jsonl must exist");
  const lines = readFileSync(corrPath, "utf8").trim().split("\n");
  assert.strictEqual(lines.length, 1);
  const parsed = JSON.parse(lines[0]);
  assert.strictEqual(parsed.id, "C-1");
  assert.strictEqual(parsed.text, "some text");
  assert.strictEqual(parsed.status, "open");
  assert.ok(parsed.ts, "must have ts");
  assert.strictEqual(parsed.deck_id, DECK.deck_id, "entry must include deck_id provenance");
  // returned entry must match
  assert.deepStrictEqual(entry, parsed);
});

test("addCorrection id continues after gap — max suffix + 1, not count", () => {
  const tmp = mkdtempSync(join(tmpdir(), "corr-gap-"));
  const deckDir = join(tmp, "runs", "decks", "x");
  mkdirSync(deckDir, { recursive: true });
  writeFileSync(join(deckDir, "deck.json"), JSON.stringify(DECK));
  const corrPath = join(tmp, "runs", "corrections.jsonl");
  // Pre-seed: one valid C-1 entry + one garbage line
  appendFileSync(corrPath, JSON.stringify({ id: "C-1", text: "first", ts: "t", status: "open", deck_id: "d" }) + "\n");
  appendFileSync(corrPath, "NOT_VALID_JSON\n");
  const s = new DeckStore(deckDir);
  const entry = s.addCorrection("second");
  assert.strictEqual(entry.id, "C-2", "must continue after C-1 ignoring garbage line");
});

test("setDisposition marks resolved and openCorrections drops it", () => {
  const tmp = mkdtempSync(join(tmpdir(), "corr-disp-"));
  const deckDir = join(tmp, "runs", "decks", "x");
  mkdirSync(deckDir, { recursive: true });
  writeFileSync(join(deckDir, "deck.json"), JSON.stringify(DECK));
  const s = new DeckStore(deckDir);
  s.addCorrection("fix me");
  const before = s.openCorrections();
  assert.strictEqual(before.length, 1);
  s.setDisposition("C-1", "resolved");
  const after = s.openCorrections();
  assert.strictEqual(after.length, 0, "resolved correction must not appear in openCorrections");
  const corrPath = join(tmp, "runs", "corrections.jsonl");
  const stored = JSON.parse(readFileSync(corrPath, "utf8").trim().split("\n")[0]);
  assert.strictEqual(stored.status, "resolved");
  assert.ok(stored.disposed_at, "must have disposed_at timestamp");
});

test("setDisposition throws on invalid status", () => {
  const tmp = mkdtempSync(join(tmpdir(), "corr-inv-"));
  const deckDir = join(tmp, "runs", "decks", "x");
  mkdirSync(deckDir, { recursive: true });
  writeFileSync(join(deckDir, "deck.json"), JSON.stringify(DECK));
  const s = new DeckStore(deckDir);
  s.addCorrection("test");
  assert.throws(() => s.setDisposition("C-1", "closed"), /invalid disposition status/);
});

test("setDisposition throws on unknown id", () => {
  const tmp = mkdtempSync(join(tmpdir(), "corr-unk-"));
  const deckDir = join(tmp, "runs", "decks", "x");
  mkdirSync(deckDir, { recursive: true });
  writeFileSync(join(deckDir, "deck.json"), JSON.stringify(DECK));
  const s = new DeckStore(deckDir);
  s.addCorrection("test");
  assert.throws(() => s.setDisposition("C-999", "resolved"), /unknown correction/);
});

test("removeAnnotation deletes by id and returns it", () => {
  const deckWithDocs = {
    deck_id: "deck-test", mode: "questions", title: "t",
    items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }], clarification_thread: [],
              md_documents: [{ id: "doc-real" }] }]
  };
  const tmpDir = mkdtempSync(join(tmpdir(), "deck-remdoc-"));
  writeFileSync(join(tmpDir, "deck.json"), JSON.stringify(deckWithDocs));
  const s = new DeckStore(tmpDir);
  const added = s.addAnnotation("Q-1", { document_id: "doc-real", quote: "x", text: "c" });
  const removed = s.removeAnnotation("Q-1", added.id);
  assert.equal(removed.id, added.id);
  const item = s.state().items.find((i) => i.id === "Q-1");
  assert.equal((item.annotations || []).some((a) => a.id === added.id), false);
});

test("removeAnnotation throws on unknown annotation id", () => {
  const deckWithDocs = {
    deck_id: "deck-test", mode: "questions", title: "t",
    items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }], clarification_thread: [],
              md_documents: [{ id: "doc-real" }] }]
  };
  const tmpDir = mkdtempSync(join(tmpdir(), "deck-remunk-"));
  writeFileSync(join(tmpDir, "deck.json"), JSON.stringify(deckWithDocs));
  const s = new DeckStore(tmpDir);
  assert.throws(() => s.removeAnnotation("Q-1", "A-999"), /annotation/i);
});

test("removeAnnotation throws on unknown item", () => {
  const s = new DeckStore(dir);
  assert.throws(() => s.removeAnnotation("NOPE", "A-1"), /item/i);
});

test("addAnnotation throws when document_id is not in item md_documents", () => {
  const deckWithDocs = {
    deck_id: "deck-test", mode: "questions", title: "t",
    items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }], clarification_thread: [],
              md_documents: [{ id: "doc-real" }] }]
  };
  const tmpDir = mkdtempSync(join(tmpdir(), "deck-docval-"));
  writeFileSync(join(tmpDir, "deck.json"), JSON.stringify(deckWithDocs));
  const s = new DeckStore(tmpDir);
  assert.throws(
    () => s.addAnnotation("Q-1", { document_id: "doc-fabricated", quote: "q", text: "t" }),
    /unknown document_id/
  );
});

test("removeAnnotation with two annotations only removes the targeted one (assign-back guard)", () => {
  const deckWithDocs = {
    deck_id: "deck-test", mode: "questions", title: "t",
    items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }], clarification_thread: [],
              md_documents: [{ id: "doc-real" }] }]
  };
  const tmpDir = mkdtempSync(join(tmpdir(), "deck-rem2-"));
  writeFileSync(join(tmpDir, "deck.json"), JSON.stringify(deckWithDocs));
  const s = new DeckStore(tmpDir);
  const a1 = s.addAnnotation("Q-1", { document_id: "doc-real", quote: "first quote", text: "note1" });
  const a2 = s.addAnnotation("Q-1", { document_id: "doc-real", quote: "second quote", text: "note2" });
  s.removeAnnotation("Q-1", a1.id);
  const item = s.state().items.find((i) => i.id === "Q-1");
  assert.strictEqual((item.annotations || []).some((a) => a.id === a1.id), false, "removed annotation must be gone");
  assert.strictEqual((item.annotations || []).some((a) => a.id === a2.id), true, "other annotation must still be present");
  // Also verify persistence: reload from disk
  const s2 = new DeckStore(tmpDir);
  const item2 = s2.state().items.find((i) => i.id === "Q-1");
  assert.strictEqual((item2.annotations || []).some((a) => a.id === a2.id), true, "surviving annotation must be persisted");
});

test("addAnnotation throws when item has no md_documents (old-style deck)", () => {
  // DECK from beforeEach has items with no md_documents field at all
  const s = new DeckStore(dir);
  assert.throws(
    () => s.addAnnotation("Q-1", { document_id: "doc-1", quote: "q", text: "t" }),
    /unknown document_id/
  );
});

test("openCorrections returns only open entries and skips bad lines", () => {
  const tmp = mkdtempSync(join(tmpdir(), "corr2-"));
  const deckDir = join(tmp, "runs", "decks", "y");
  mkdirSync(deckDir, { recursive: true });
  writeFileSync(join(deckDir, "deck.json"), JSON.stringify(DECK));
  const corrPath = join(tmp, "runs", "corrections.jsonl");
  // one open, one resolved, one garbage line
  appendFileSync(corrPath, JSON.stringify({ id: "C-1", text: "open one", ts: "2026-01-01T00:00:00.000Z", status: "open" }) + "\n");
  appendFileSync(corrPath, JSON.stringify({ id: "C-2", text: "resolved one", ts: "2026-01-01T00:00:00.000Z", status: "resolved" }) + "\n");
  appendFileSync(corrPath, "NOT_VALID_JSON\n");
  const s = new DeckStore(deckDir);
  const open = s.openCorrections();
  assert.strictEqual(open.length, 1);
  assert.strictEqual(open[0].id, "C-1");
});
