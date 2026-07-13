import { test } from "node:test";
import assert from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DeckStore } from "../store.mjs";
import { createDeckServer } from "../server.mjs";

test("GET / serves template with title and required UI hooks", async () => {
  const dir = mkdtempSync(join(tmpdir(), "decktpl-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({
    deck_id: "d", mode: "questions", title: "ТестДек",
    items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }] }]
  }));
  const { server, close } = createDeckServer(new DeckStore(dir));
  await new Promise((r) => server.listen(0, r));
  const html = await (await fetch(`http://127.0.0.1:${server.address().port}/`)).text();
  assert.ok(html.includes("ТестДек"));                          // title injected
  for (const marker of ['id="items"', 'id="submit"', "EventSource", "/api/state", "/api/clarify", "/api/submit", "corrbar", "corrtext", "/api/correction", "function renderMd"])
    assert.ok(html.includes(marker), `missing: ${marker}`);
  close();
});

test("template renders body_md blocks (lesson L-0002 upstream: constitution texts must be visible)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "decktpl2-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({
    deck_id: "d2", mode: "diff", title: "BodyMd",
    items: [{ id: "Q-1", title: "q?", body_md: "ПОВНИЙ ТЕКСТ ДОКУМЕНТА", options: [{ label: "A" }] }]
  }));
  const { server, close } = createDeckServer(new DeckStore(dir));
  try {
    await new Promise((r) => server.listen(0, r));
    const html = await (await fetch(`http://127.0.0.1:${server.address().port}/`)).text();
    for (const marker of ["body_md", "bodymd"])
      assert.ok(html.includes(marker), `missing template support marker: ${marker}`);
  } finally {
    close();
  }
});

test("template contains md_document panel markup and annotation UI markers", async () => {
  const dir = mkdtempSync(join(tmpdir(), "decktpl3-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({
    deck_id: "d3", mode: "questions", title: "DocPanels",
    items: [{
      id: "Q-1", title: "q?", options: [{ label: "A" }],
      md_documents: [{ id: "doc-1", title: "My Doc", content: "# Hello\nWorld" }]
    }]
  }));
  const { server, close } = createDeckServer(new DeckStore(dir));
  try {
    await new Promise((r) => server.listen(0, r));
    const html = await (await fetch(`http://127.0.0.1:${server.address().port}/`)).text();
    for (const marker of ["mddoc", "annpop", "/api/annotate", "renderMd", "/api/annotate/delete", "anndel"])
      assert.ok(html.includes(marker), `missing marker: ${marker}`);
    // popup-guard regression pin: mouseup handler must early-return when inside #annpop
    assert.ok(html.includes('closest("#annpop")'), "missing annpop click-through guard");
  } finally {
    close();
  }
});

test("template pins per-annotation mark tagging: findAndMark accepts annId and tags each mark with data-ann-id", async () => {
  const dir = mkdtempSync(join(tmpdir(), "decktpl5-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({
    deck_id: "d5", mode: "questions", title: "MarkTag",
    items: [{
      id: "Q-1", title: "q?", options: [{ label: "A" }],
      md_documents: [{ id: "doc-1", title: "Doc", content: "# Hello\nWorld" }]
    }]
  }));
  const { server, close } = createDeckServer(new DeckStore(dir));
  try {
    await new Promise((r) => server.listen(0, r));
    const html = await (await fetch(`http://127.0.0.1:${server.address().port}/`)).text();
    // findAndMark must accept annId as 5th param and tag the created mark
    assert.ok(
      html.includes("findAndMark(mdbody") && html.includes("annId"),
      "findAndMark must accept an annId parameter"
    );
    // The function must set dataset.annId (=> data-ann-id attribute) on the created mark
    assert.ok(
      html.includes("mark.dataset.annId = annId") || html.includes("mark.dataset.annId=annId"),
      "findAndMark must tag created mark with dataset.annId"
    );
    // The apply path must pass ann.id to findAndMark
    assert.ok(
      html.includes("findAndMark(mdbody, ann.quote, ann.prefix, ann.suffix, ann.id"),
      "applyAnnotations must pass ann.id to findAndMark"
    );
    // The save path must pass entry.id to findAndMark
    assert.ok(
      html.includes("findAndMark(mdbody, entry.quote, entry.prefix, entry.suffix, entry.id"),
      "annsave handler must pass entry.id to findAndMark"
    );
    // The delete handler must only unwrap marks matching the annotation id (not all annmarks)
    assert.ok(
      html.includes("data-ann-id"),
      "delete handler must select marks by data-ann-id attribute"
    );
  } finally {
    close();
  }
});

test("template contains TTS voice playback markers", async () => {
  const dir = mkdtempSync(join(tmpdir(), "decktpl4-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({
    deck_id: "d4", mode: "questions", title: "TTS",
    items: [{
      id: "Q-1", title: "q?", options: [{ label: "A" }],
      md_documents: [{ id: "doc-1", title: "Doc", content: "# Hello\nWorld" }]
    }]
  }));
  const { server, close } = createDeckServer(new DeckStore(dir));
  try {
    await new Promise((r) => server.listen(0, r));
    const html = await (await fetch(`http://127.0.0.1:${server.address().port}/`)).text();
    for (const marker of ["ttsbtn", "speechSynthesis", "getVoices", "azov-tts", "_ttsGen"])
      assert.ok(html.includes(marker), `missing TTS marker: ${marker}`);
    // auto-lang markers
    assert.ok(html.includes("detectLang"), "missing detectLang injection");
    assert.ok(html.includes('value="auto"') || html.includes("Авто"), "missing Авто auto-voice option");
  } finally {
    close();
  }
});
