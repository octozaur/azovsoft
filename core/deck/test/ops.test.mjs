import { test } from "node:test";
import assert from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const GEN = fileURLToPath(new URL("../../scripts/ops-dashboard.mjs", import.meta.url));
function product() {
  const p = mkdtempSync(join(tmpdir(), "ops-"));
  mkdirSync(join(p, "runs/r1"), { recursive: true });
  writeFileSync(join(p, "runs/r1/run.json"), JSON.stringify({ run_id: "r1", change_id: "ch", gates: [{ gate: "G0", result: "PASS", scope_n: 3 }, { gate: "G3", result: "NOT_EARNED", scope_n: 0 }] }));
  mkdirSync(join(p, "memory/lessons"), { recursive: true });
  writeFileSync(join(p, "memory/lessons/L-1.md"), "# L-1 · тест\n- class: harness\n- status: proven\n- prevention: rule → done\n");
  mkdirSync(join(p, "runs/decks/d1/decisions"), { recursive: true });
  writeFileSync(join(p, "runs/decks/d1/deck.json"), JSON.stringify({ deck_id: "d1", mode: "questions", title: "Т", submitted: true, items: [{ id: "Q-1", title: "q", options: [{ label: "A" }] }] }));
  writeFileSync(join(p, "runs/decks/d1/decisions/x.json"), JSON.stringify({ deck_id: "d1", mode: "questions", answers: [{ question_id: "Q-1", choice: "A" }] }));
  writeFileSync(join(p, "runs/corrections.jsonl"), JSON.stringify({ id: "C-1", text: "не те", ts: "t", status: "open" }) + "\n");
  return p;
}
test("generates ops.html with gates, lesson, deck, correction", () => {
  const p = product();
  const r = spawnSync("node", [GEN, "--product", p], { encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const html = readFileSync(join(p, "runs/ops.html"), "utf8");
  for (const m of ["G0", "NOT_EARNED", "L-1", "d1", "C-1", "ops"]) assert.ok(html.includes(m), `missing ${m}`);
});
test("empty product → NOT-EARNED 3", () => {
  const p = mkdtempSync(join(tmpdir(), "ops-"));
  assert.strictEqual(spawnSync("node", [GEN, "--product", p], { encoding: "utf8" }).status, 3);
});
test("missing product → 2", () => {
  assert.strictEqual(spawnSync("node", [GEN, "--product", "/nonexistent-ops"], { encoding: "utf8" }).status, 2);
});
test("malformed run.json is skipped, rest renders", () => {
  const p = product();
  mkdirSync(join(p, "runs/bad"), { recursive: true });
  writeFileSync(join(p, "runs/bad/run.json"), "{oops");
  const r = spawnSync("node", [GEN, "--product", p], { encoding: "utf8" });
  assert.strictEqual(r.status, 0);
});
