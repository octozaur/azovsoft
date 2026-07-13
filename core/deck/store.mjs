import { readFileSync, writeFileSync, appendFileSync, renameSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export class DeckStore {
  #clarifyJournaled = false;
  constructor(deckDir) {
    this.dir = deckDir;
    this.deckPath = join(deckDir, "deck.json");
    this.inboxPath = join(deckDir, "inbox.jsonl");
    this.outboxPath = join(deckDir, "outbox.jsonl");
    this.decisionsDir = join(deckDir, "decisions");
    this.journalPath = join(deckDir, "journal.jsonl");
    this.correctionsPath = join(deckDir, "..", "..", "corrections.jsonl");
    this.outboxOffset = 0;
    this.deck = JSON.parse(readFileSync(this.deckPath, "utf8"));
  }
  journal(state) { appendFileSync(this.journalPath, JSON.stringify({ state, ts: new Date().toISOString() }) + "\n"); }
  state() { return this.deck; }
  isSubmitted() { return this.deck.submitted === true; }
  #persist() { writeFileSync(this.deckPath, JSON.stringify(this.deck, null, 2) + "\n"); }
  #item(id) {
    const it = this.deck.items.find((i) => i.id === id);
    if (!it) throw new Error(`unknown item: ${id}`);
    it.clarification_thread ||= [];
    return it;
  }
  addAnnotation(itemId, ann) {
    if (!ann || typeof ann.document_id !== "string" || !ann.document_id)
      throw new Error("annotation must have document_id string");
    if (typeof ann.quote !== "string" || !ann.quote)
      throw new Error("annotation must have quote string");
    if (typeof ann.text !== "string" || !ann.text)
      throw new Error("annotation must have text string");
    const item = this.#item(itemId);
    const docs = item.md_documents || [];
    if (!docs.some((d) => d.id === ann.document_id))
      throw new Error(`unknown document_id on item ${itemId}: ${ann.document_id}`);
    item.annotations ||= [];
    // max+1 scan across all items (same as addCorrection does for C-<n>)
    let maxN = 0;
    for (const it of this.deck.items) {
      for (const a of (it.annotations || [])) {
        const m = String(a.id || "").match(/^A-(\d+)$/);
        if (m) { const n = parseInt(m[1], 10); if (n > maxN) maxN = n; }
      }
    }
    const entry = {
      id: `A-${maxN + 1}`,
      document_id: ann.document_id,
      quote: ann.quote,
      text: ann.text,
      ts: new Date().toISOString()
    };
    if (ann.prefix !== undefined) entry.prefix = ann.prefix;
    if (ann.suffix !== undefined) entry.suffix = ann.suffix;
    item.annotations.push(entry);
    this.#persist();
    this.journal("annotated");
    return entry;
  }
  removeAnnotation(itemId, annotationId) {
    const item = this.#item(itemId);
    item.annotations ||= [];
    const idx = item.annotations.findIndex((a) => a.id === annotationId);
    if (idx === -1) throw new Error(`unknown annotation on item ${itemId}: ${annotationId}`);
    const [removed] = item.annotations.splice(idx, 1);
    this.#persist();
    this.journal("annotation-removed");
    return removed;
  }
  addClarification(itemId, text) {
    const entry = { author: "human", text, ts: new Date().toISOString() };
    this.#item(itemId).clarification_thread.push(entry);
    this.#persist();
    appendFileSync(this.inboxPath, JSON.stringify({ item_id: itemId, text, ts: entry.ts }) + "\n");
    if (!this.#clarifyJournaled) { this.journal("clarifying"); this.#clarifyJournaled = true; }
    return entry;
  }
  readNewOutbox() {
    if (!existsSync(this.outboxPath)) return [];
    const buf = readFileSync(this.outboxPath);          // Buffer, byte-accurate
    if (buf.length <= this.outboxOffset) return [];
    const raw = buf.subarray(this.outboxOffset).toString("utf8");
    // Only consume complete lines: find the last "\n" in the unread slice.
    // If none, the entire slice is a partial line — wait for next poll.
    const lastNl = raw.lastIndexOf("\n");
    if (lastNl === -1) return [];
    // Advance offset only past that last newline (byte-accurate via Buffer).
    this.outboxOffset += Buffer.byteLength(raw.slice(0, lastNl + 1), "utf8");
    const complete = raw.slice(0, lastNl);
    const applied = [];
    for (const line of complete.split("\n")) {
      if (!line.trim()) continue;
      try {
        const { item_id, text } = JSON.parse(line);
        const entry = { author: "session", text, ts: new Date().toISOString() };
        this.#item(item_id).clarification_thread.push(entry);
        applied.push({ item_id, entry });
      } catch (e) {
        console.error(`deck: skipping bad outbox line: ${line.slice(0, 120)}`);
      }
    }
    if (applied.length) this.#persist();
    return applied;
  }
  submit(answers) {
    if (this.isSubmitted()) throw new Error("already submitted");
    if (!Array.isArray(answers) || answers.some(a => !a || typeof a.question_id !== "string" || typeof a.choice !== "string"))
      throw new Error("invalid answers");
    mkdirSync(this.decisionsDir, { recursive: true });
    const annotations = [];
    for (const it of this.deck.items) {
      for (const a of (it.annotations || [])) {
        annotations.push({ ...a, item_id: it.id });
      }
    }
    const decision = {
      deck_id: this.deck.deck_id, mode: this.deck.mode,
      submitted_at: new Date().toISOString(), answers,
      annotations
    };
    const p = join(this.decisionsDir, `${decision.submitted_at.replaceAll(":", "-")}.json`);
    writeFileSync(p, JSON.stringify(decision, null, 2) + "\n");
    this.deck.submitted = true;
    this.#persist();
    this.journal("submitted");
    return p;
  }
  addCorrection(text) {
    let maxN = 0;
    if (existsSync(this.correctionsPath)) {
      for (const line of readFileSync(this.correctionsPath, "utf8").split("\n")) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed && parsed.id) {
            const m = String(parsed.id).match(/^C-(\d+)$/);
            if (m) { const n = parseInt(m[1], 10); if (n > maxN) maxN = n; }
          }
        } catch { /* skip unparseable lines */ }
      }
    }
    const entry = { id: `C-${maxN + 1}`, text, ts: new Date().toISOString(), status: "open", deck_id: this.deck.deck_id };
    appendFileSync(this.correctionsPath, JSON.stringify(entry) + "\n");
    return entry;
  }
  setDisposition(id, status) {
    const allowed = ["resolved", "waived", "invalid"];
    if (!allowed.includes(status)) throw new Error(`invalid disposition status: ${status}`);
    if (!existsSync(this.correctionsPath)) throw new Error(`unknown correction: ${id}`);
    const lines = readFileSync(this.correctionsPath, "utf8").split("\n");
    let found = false;
    const updated = lines.map((line) => {
      if (!line.trim()) return line;
      try {
        const parsed = JSON.parse(line);
        if (parsed && parsed.id === id) {
          found = true;
          return JSON.stringify({ ...parsed, status, disposed_at: new Date().toISOString() });
        }
      } catch { /* preserve unparseable lines as-is */ }
      return line;
    });
    if (!found) throw new Error(`unknown correction: ${id}`);
    const tmp = this.correctionsPath + ".tmp";
    writeFileSync(tmp, updated.join("\n"), "utf8");
    renameSync(tmp, this.correctionsPath);
  }
  openCorrections() {
    if (!existsSync(this.correctionsPath)) return [];
    const result = [];
    for (const line of readFileSync(this.correctionsPath, "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line);
        if (parsed.status === "open") result.push(parsed);
      } catch (e) {
        console.error(`corrections: skipping bad line: ${line.slice(0, 120)}`);
      }
    }
    return result;
  }
}
