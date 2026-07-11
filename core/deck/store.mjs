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
    const decision = {
      deck_id: this.deck.deck_id, mode: this.deck.mode,
      submitted_at: new Date().toISOString(), answers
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
