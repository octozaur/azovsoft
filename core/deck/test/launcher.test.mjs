import { test } from "node:test";
import assert from "node:assert";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const LAUNCHER = fileURLToPath(new URL("../deck.mjs", import.meta.url));
const DECK = { deck_id: "d", mode: "questions", title: "t", items: [{ id: "Q-1", title: "q?", options: [{ label: "A" }] }] };

function launch(dir, extra = []) {
  const p = spawn("node", [LAUNCHER, "--deck", dir, "--no-open", ...extra], { stdio: ["ignore", "pipe", "pipe"] });
  return new Promise((res) => {
    let out = "";
    p.stdout.on("data", (c) => {
      out += c;
      const line = out.split("\n").find((l) => l.trim().startsWith("{"));
      if (line) res({ p, info: JSON.parse(line) });
    });
  });
}

test("launch → submit → exit 0", async () => {
  const dir = mkdtempSync(join(tmpdir(), "launch-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify(DECK));
  const { p, info } = await launch(dir);
  const r = await fetch(`${info.url}/api/submit`, {
    method: "POST", body: JSON.stringify({ answers: [{ question_id: "Q-1", choice: "A" }] })
  });
  assert.strictEqual(r.status, 200);
  const code = await new Promise((res) => p.on("exit", res));
  assert.strictEqual(code, 0);
});

test("missing deck.json → exit 2", async () => {
  const dir = mkdtempSync(join(tmpdir(), "launch-"));
  const p = spawn("node", [LAUNCHER, "--deck", dir, "--no-open"]);
  const code = await new Promise((res) => p.on("exit", res));
  assert.strictEqual(code, 2);
});

test("already-submitted deck → exit 2", async () => {
  const dir = mkdtempSync(join(tmpdir(), "launch-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({ ...DECK, submitted: true }));
  const p = spawn("node", [LAUNCHER, "--deck", dir, "--no-open"]);
  const code = await new Promise((res) => p.on("exit", res));
  assert.strictEqual(code, 2);
});

test("structurally invalid deck.json → exit 2", async () => {
  const dir = mkdtempSync(join(tmpdir(), "launch-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify({ deck_id: "x" }));
  const p = spawn("node", [LAUNCHER, "--deck", dir, "--no-open"]);
  const code = await new Promise((res) => p.on("exit", res));
  assert.strictEqual(code, 2);
});

test("launcher journals open/closed and prints decision path on exit", async () => {
  const dir = mkdtempSync(join(tmpdir(), "launch-"));
  writeFileSync(join(dir, "deck.json"), JSON.stringify(DECK));
  const p = spawn("node", [LAUNCHER, "--deck", dir, "--no-open"], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  p.stdout.on("data", (c) => (out += c));
  await new Promise((res) => {
    const t = setInterval(() => { if (out.includes("url")) { clearInterval(t); res(); } }, 50);
  });
  const info = JSON.parse(out.split("\n").find((l) => l.trim().startsWith("{")));
  await fetch(`${info.url}/api/submit`, { method: "POST", body: JSON.stringify({ answers: [{ question_id: "Q-1", choice: "A" }] }) });
  const code = await new Promise((res) => p.on("exit", res));
  assert.strictEqual(code, 0);
  const dec = out.trim().split("\n").map((l) => { try { return JSON.parse(l); } catch { return {}; } }).find((o) => o.decision);
  assert.ok(dec && dec.decision.includes("decisions/"));
  const states = readFileSync(join(dir, "journal.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).state);
  assert.ok(states.includes("open") && states.includes("closed"));
});
