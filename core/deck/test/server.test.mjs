import { test } from "node:test";
import assert from "node:assert";
import { mkdtempSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DeckStore } from "../store.mjs";
import { createDeckServer } from "../server.mjs";

const DECK = {
  deck_id: "deck-test", mode: "questions", title: "СрвТест",
  items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }], clarification_thread: [] }]
};
function boot(onSubmitted = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), "decksrv-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify(DECK));
  const store = new DeckStore(dir);
  const { server, close } = createDeckServer(store, { onSubmitted, pollMs: 50 });
  return new Promise((res) => server.listen(0, () => res({ dir, store, close, port: server.address().port })));
}

test("state + clarify roundtrip", async () => {
  const { close, port } = await boot();
  const st = await (await fetch(`http://127.0.0.1:${port}/api/state`)).json();
  assert.strictEqual(st.deck_id, "deck-test");
  const r = await fetch(`http://127.0.0.1:${port}/api/clarify`, {
    method: "POST", body: JSON.stringify({ item_id: "Q-1", text: "чому A?" })
  });
  assert.strictEqual(r.status, 200);
  close();
});

test("outbox answer arrives via SSE", async () => {
  const { dir, close, port } = await boot();
  const res = await fetch(`http://127.0.0.1:${port}/api/events`);
  const reader = res.body.getReader();
  appendFileSync(join(dir, "outbox.jsonl"), JSON.stringify({ item_id: "Q-1", text: "відповідь сесії" }) + "\n");
  let buf = "";
  while (!buf.includes("event: clarification")) {
    const { value } = await reader.read();
    buf += new TextDecoder().decode(value);
  }
  assert.ok(buf.includes("відповідь сесії"));
  close();
});

test("submit → 200, onSubmitted fires, later clarify → 409", async () => {
  let submittedPath = null;
  const { close, port } = await boot((p) => (submittedPath = p));
  const r = await fetch(`http://127.0.0.1:${port}/api/submit`, {
    method: "POST", body: JSON.stringify({ answers: [{ question_id: "Q-1", choice: "A" }] })
  });
  assert.strictEqual(r.status, 200);
  assert.ok(submittedPath);
  const r2 = await fetch(`http://127.0.0.1:${port}/api/clarify`, {
    method: "POST", body: JSON.stringify({ item_id: "Q-1", text: "x" })
  });
  assert.strictEqual(r2.status, 409);
  close();
});

test("submit with empty body → 400 and deck not submitted", async () => {
  const { close, store, port } = await boot();
  const r = await fetch(`http://127.0.0.1:${port}/api/submit`, {
    method: "POST", body: "{}"
  });
  assert.strictEqual(r.status, 400);
  // Deck must NOT be submitted after the rejected call
  const st = await (await fetch(`http://127.0.0.1:${port}/api/state`)).json();
  assert.ok(!st.submitted);
  close();
});
