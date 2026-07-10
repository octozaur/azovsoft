import { test } from "node:test";
import assert from "node:assert";
import { mkdtempSync, writeFileSync, appendFileSync, readFileSync, watch, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DeckStore } from "../store.mjs";
import { createDeckServer } from "../server.mjs";

test("full loop: clarify → fake session answers via outbox → SSE → submit → decision json", async () => {
  const dir = mkdtempSync(join(tmpdir(), "decke2e-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({
    deck_id: "deck-e2e", mode: "questions", title: "e2e",
    items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }, { label: "B" }] }]
  }));
  const store = new DeckStore(dir);
  const { server, close } = createDeckServer(store, { pollMs: 40 });
  await new Promise((r) => server.listen(0, r));
  const url = `http://127.0.0.1:${server.address().port}`;

  // fake session: on any inbox line, answer via outbox
  const watcher = watch(dir, (_evt, fname) => {
    if (fname === "inbox.jsonl") {
      const last = readFileSync(join(dir, "inbox.jsonl"), "utf8").trim().split("\n").pop();
      const q = JSON.parse(last);
      appendFileSync(join(dir, "outbox.jsonl"),
        JSON.stringify({ item_id: q.item_id, text: `відповідь на: ${q.text}` }) + "\n");
    }
  });

  const sse = await fetch(`${url}/api/events`);
  const reader = sse.body.getReader();
  await fetch(`${url}/api/clarify`, { method: "POST", body: JSON.stringify({ item_id: "Q-1", text: "чому не B?" }) });

  let buf = "";
  while (!buf.includes("відповідь на: чому не B?")) {
    const { value } = await reader.read();
    buf += new TextDecoder().decode(value);
  }
  watcher.close();

  const r = await fetch(`${url}/api/submit`, {
    method: "POST",
    body: JSON.stringify({ answers: [{ question_id: "Q-1", choice: "B", note: "після уточнення" }] })
  });
  assert.strictEqual(r.status, 200);
  const dec = JSON.parse(readFileSync(join(dir, "decisions", readdirSync(join(dir, "decisions"))[0]), "utf8"));
  assert.strictEqual(dec.answers[0].choice, "B");
  const finalDeck = JSON.parse(readFileSync(join(dir, "deck.json"), "utf8"));
  assert.strictEqual(finalDeck.items[0].clarification_thread.length, 2); // human + session
  assert.ok(finalDeck.submitted);
  close();
});
