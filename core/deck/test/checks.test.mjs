import { test } from "node:test";
import assert from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const run = (script, dir) => spawnSync("node", [join(ROOT, script), "--dir", dir], { encoding: "utf8" });

test("check-loop-installed: empty dir → NOT-EARNED 3", () => {
  assert.strictEqual(run("core/checks/check-loop-installed.mjs", mkdtempSync(join(tmpdir(), "g0-"))).status, 3);
});
test("check-tests-wired: dir without tests → NOT-EARNED 3", () => {
  assert.strictEqual(run("core/checks/check-tests-wired.mjs", mkdtempSync(join(tmpdir(), "tw-"))).status, 3);
});
