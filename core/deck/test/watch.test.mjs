import { test } from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const WATCHER = fileURLToPath(new URL("../watch-inbox.mjs", import.meta.url));

test("exits 0 when inbox grows", async () => {
  const dir = mkdtempSync(join(tmpdir(), "w-"));
  writeFileSync(join(dir, "inbox.jsonl"), "");
  const p = spawn("node", [WATCHER, "--deck", dir, "--pid", String(process.pid), "--poll-ms", "50"]);
  setTimeout(() => appendFileSync(join(dir, "inbox.jsonl"), '{"item_id":"Q-1","text":"є питання"}\n'), 200);
  assert.strictEqual(await new Promise((r) => p.on("exit", r)), 0);
});
test("exits 3 when watched pid dies", async () => {
  const dir = mkdtempSync(join(tmpdir(), "w-"));
  writeFileSync(join(dir, "inbox.jsonl"), "");
  const ghost = spawn("sleep", ["0.2"]);
  const p = spawn("node", [WATCHER, "--deck", dir, "--pid", String(ghost.pid), "--poll-ms", "50"]);
  assert.strictEqual(await new Promise((r) => p.on("exit", r)), 3);
});
test("bad args → exit 2", async () => {
  const p = spawn("node", [WATCHER]);
  assert.strictEqual(await new Promise((r) => p.on("exit", r)), 2);
});
