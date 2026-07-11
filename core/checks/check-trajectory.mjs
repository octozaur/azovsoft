import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

try {
const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
let changeDir = arg("--change"), evidenceDir = arg("--evidence");
const dirMode = arg("--dir");
if (dirMode) { changeDir = join(dirMode, "change"); evidenceDir = join(dirMode, "evidence"); }
if (!changeDir || !evidenceDir) { console.error("FAIL: --change and --evidence (or --dir) required"); process.exit(2); }
const tasksPath = join(changeDir, "tasks.md");
if (!existsSync(tasksPath) || !existsSync(evidenceDir)) { console.error("NOT-EARNED: tasks.md or evidence dir absent"); process.exit(3); }
const tasksContent = readFileSync(tasksPath, "utf8");
const taskNums = [];
for (const line of tasksContent.split("\n")) {
  const m = line.match(/^- \[[ xX]\] \*\*T(\d+)/);
  if (m) { taskNums.push(Number(m[1])); }
}
const rawTaskCount = (tasksContent.match(/\*\*T\d+/g) || []).length;
if (rawTaskCount !== taskNums.length) { console.error(`FAIL: trajectory self-audit mismatch (parsed ${taskNums.length} of ${rawTaskCount})`); process.exit(2); }
if (taskNums.length === 0) { console.error("NOT-EARNED: no tasks in tasks.md"); process.exit(3); }
const files = readdirSync(evidenceDir);
const covers = (n, kind) => files.some((f) => {
  if (!f.includes(`-${kind}`)) { return false; }
  const m = f.match(/task-(\d+)(?:-(\d+))?/);
  if (!m) { return false; }
  const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
  return n >= a && n <= b;
});
let bad = 0;
for (const n of taskNums) {
  const hasNote = covers(n, "note");
  const hasRed = covers(n, "red");
  const hasGreen = covers(n, "green");
  if (hasNote) { console.log(`NOTE-EXEMPT: T${n} (${evidenceDir})`); continue; }
  if (!hasRed) { console.error(`FAIL T${n}: no red evidence and no exception note`); bad++; continue; }
  if (!hasGreen) { console.error(`FAIL T${n}: red without green`); bad++; }
}
console.log(`tasks: ${taskNums.length}, gaps: ${bad}`);
process.exit(bad ? 2 : 0);
} catch (e) { console.error("FAIL: unexpected error: " + e.message); process.exit(2); }
