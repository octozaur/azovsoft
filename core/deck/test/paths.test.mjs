import { test } from "node:test";
import assert from "node:assert";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const runFrom = (cwd, script, args = []) =>
  spawnSync("node", [`${ROOT}/${script}`, ...args], { cwd, encoding: "utf8" });

test("run-fixtures works from foreign CWD", () => {
  const r = runFrom("/tmp", "core/scripts/run-fixtures.mjs");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test("validate-schemas works from foreign CWD", () => {
  const r = runFrom("/tmp", "core/scripts/validate-schemas.mjs");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test("check-lock defaults to repo root from foreign CWD", () => {
  const r = runFrom("/tmp", "core/checks/check-lock.mjs");
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test("lock covers package.json", async () => {
  const { computeHashes } = await import(`${ROOT}/core/scripts/hashset.mjs`);
  assert.ok(Object.keys(computeHashes(ROOT)).includes("package.json"));
});

test("lock covers deck runtime files", async () => {
  const { computeHashes } = await import(`${ROOT}/core/scripts/hashset.mjs`);
  const keys = Object.keys(computeHashes(ROOT));
  for (const f of ["core/deck/deck.mjs", "core/deck/store.mjs", "core/deck/server.mjs", "core/deck/template.html"])
    assert.ok(keys.includes(f), `missing ${f}`);
  assert.ok(!keys.some((k) => k.includes("core/deck/test/")), "test files must not be locked");
});

test("lock covers registry.json", async () => {
  const { computeHashes } = await import(`${ROOT}/core/scripts/hashset.mjs`);
  const keys = Object.keys(computeHashes(ROOT));
  assert.ok(keys.includes("core/checks/registry.json"), "registry.json must be locked");
});
