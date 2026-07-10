import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export class DeckStore {
  constructor(deckDir) {
    this.dir = deckDir;
    this.deckPath = join(deckDir, "deck.json");
    this.inboxPath = join(deckDir, "inbox.jsonl");
    this.outboxPath = join(deckDir, "outbox.jsonl");
    this.decisionsDir = join(deckDir, "decisions");
    this.outboxOffset = 0;
    this.deck = JSON.parse(readFileSync(this.deckPath, "utf8"));
  }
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
    return entry;
  }
  readNewOutbox() {
    if (!existsSync(this.outboxPath)) return [];
    const buf = readFileSync(this.outboxPath);          // Buffer, byte-accurate
    if (buf.length <= this.outboxOffset) return [];
    const raw = buf.subarray(this.outboxOffset).toString("utf8");
    this.outboxOffset = buf.length;
    const applied = [];
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      const { item_id, text } = JSON.parse(line);
      const entry = { author: "session", text, ts: new Date().toISOString() };
      this.#item(item_id).clarification_thread.push(entry);
      applied.push({ item_id, entry });
    }
    if (applied.length) this.#persist();
    return applied;
  }
  submit(answers) {
    if (this.isSubmitted()) throw new Error("already submitted");
    mkdirSync(this.decisionsDir, { recursive: true });
    const decision = {
      deck_id: this.deck.deck_id, mode: this.deck.mode,
      submitted_at: new Date().toISOString(), answers
    };
    const p = join(this.decisionsDir, `${decision.submitted_at.replaceAll(":", "-")}.json`);
    writeFileSync(p, JSON.stringify(decision, null, 2) + "\n");
    this.deck.submitted = true;
    this.#persist();
    return p;
  }
}
