import { test } from "node:test";
import assert from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DeckStore } from "../store.mjs";
import { createDeckServer } from "../server.mjs";

const DECK = {
  deck_id: "deck-test", mode: "questions", title: "СрвТест",
  items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }], clarification_thread: [],
            md_documents: [{ id: "doc-1" }] }]
};
function boot(onSubmitted = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), "decksrv-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify(DECK));
  const store = new DeckStore(dir);
  const { server, close } = createDeckServer(store, { onSubmitted, pollMs: 50 });
  return new Promise((res) => server.listen(0, () => res({ dir, store, close, port: server.address().port })));
}

// Boot server with product-level dir layout (runs/decks/<id>)
function bootProduct(onSubmitted = () => {}) {
  const tmp = mkdtempSync(join(tmpdir(), "decksrvprod-"));
  const deckDir = join(tmp, "runs", "decks", "d1");
  mkdirSync(deckDir, { recursive: true });
  writeFileSync(join(deckDir, "deck.json"), JSON.stringify(DECK));
  const store = new DeckStore(deckDir);
  const { server, close } = createDeckServer(store, { onSubmitted, pollMs: 50 });
  return new Promise((res) => server.listen(0, () => res({ tmp, deckDir, store, close, port: server.address().port })));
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

test("POST /api/annotate roundtrip → 200 {entry}", async () => {
  const { close, port } = await boot();
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/annotate`, {
      method: "POST",
      body: JSON.stringify({ item_id: "Q-1", annotation: { document_id: "doc-1", quote: "some text", text: "my note" } })
    });
    assert.strictEqual(r.status, 200);
    const body = await r.json();
    assert.ok(body.entry, "response must have entry");
    assert.strictEqual(body.entry.id, "A-1");
    assert.strictEqual(body.entry.document_id, "doc-1");
    assert.strictEqual(body.entry.quote, "some text");
    assert.strictEqual(body.entry.text, "my note");
  } finally {
    close();
  }
});

test("POST /api/annotate bad shape → 400", async () => {
  const { close, port } = await boot();
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/annotate`, {
      method: "POST",
      body: JSON.stringify({ item_id: "Q-1", annotation: { document_id: "doc-1" } })
    });
    assert.strictEqual(r.status, 400);
  } finally {
    close();
  }
});

test("POST /api/annotate after submit → 409", async () => {
  const { close, port } = await boot();
  try {
    await fetch(`http://127.0.0.1:${port}/api/submit`, {
      method: "POST",
      body: JSON.stringify({ answers: [{ question_id: "Q-1", choice: "A" }] })
    });
    const r = await fetch(`http://127.0.0.1:${port}/api/annotate`, {
      method: "POST",
      body: JSON.stringify({ item_id: "Q-1", annotation: { document_id: "doc-1", quote: "q", text: "t" } })
    });
    assert.strictEqual(r.status, 409);
  } finally {
    close();
  }
});

test("POST /api/annotate/delete removes an annotation", async () => {
  const { close, port } = await boot();
  try {
    const add = await fetch(`http://127.0.0.1:${port}/api/annotate`, {
      method: "POST",
      body: JSON.stringify({ item_id: "Q-1", annotation: { document_id: "doc-1", quote: "x", text: "c" } })
    });
    const addBody = await add.json();
    const del = await fetch(`http://127.0.0.1:${port}/api/annotate/delete`, {
      method: "POST",
      body: JSON.stringify({ item_id: "Q-1", annotation_id: addBody.entry.id })
    });
    assert.strictEqual(del.status, 200);
    const delBody = await del.json();
    assert.strictEqual(delBody.ok, true);
  } finally {
    close();
  }
});

test("POST /api/annotate/delete unknown id → 400", async () => {
  const { close, port } = await boot();
  try {
    const del = await fetch(`http://127.0.0.1:${port}/api/annotate/delete`, {
      method: "POST",
      body: JSON.stringify({ item_id: "Q-1", annotation_id: "A-999" })
    });
    assert.strictEqual(del.status, 400);
  } finally {
    close();
  }
});

test("POST /api/annotate/delete after submit → 409", async () => {
  const { close, port } = await boot();
  try {
    await fetch(`http://127.0.0.1:${port}/api/submit`, {
      method: "POST",
      body: JSON.stringify({ answers: [{ question_id: "Q-1", choice: "A" }] })
    });
    const del = await fetch(`http://127.0.0.1:${port}/api/annotate/delete`, {
      method: "POST",
      body: JSON.stringify({ item_id: "Q-1", annotation_id: "A-1" })
    });
    assert.strictEqual(del.status, 409);
  } finally {
    close();
  }
});

test("POST /api/correction → 200 and state exposes open_corrections", async () => {
  const { close, port } = await bootProduct();
  // Empty text → 400
  const bad = await fetch(`http://127.0.0.1:${port}/api/correction`, {
    method: "POST", body: JSON.stringify({ text: "" })
  });
  assert.strictEqual(bad.status, 400);
  // Valid text → 200
  const r = await fetch(`http://127.0.0.1:${port}/api/correction`, {
    method: "POST", body: JSON.stringify({ text: "something wrong" })
  });
  assert.strictEqual(r.status, 200);
  const body = await r.json();
  assert.ok(body.entry);
  assert.strictEqual(body.entry.status, "open");
  // GET /api/state must include open_corrections
  const st = await (await fetch(`http://127.0.0.1:${port}/api/state`)).json();
  assert.ok(Array.isArray(st.open_corrections), "open_corrections must be array");
  assert.strictEqual(st.open_corrections.length, 1);
  close();
});
