import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

try {
const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
let changeDir = arg("--change"), deckPath = arg("--deck");
const dirMode = arg("--dir");
if (dirMode) { changeDir = join(dirMode, "change"); deckPath = join(dirMode, "deck.json"); }
if (!changeDir || !deckPath) { console.error("FAIL: --change and --deck (or --dir) required"); process.exit(2); }
const evalPath = join(changeDir, "eval-spec.md");
if (!existsSync(evalPath) || !existsSync(deckPath)) { console.error("NOT-EARNED: eval-spec.md or deck absent"); process.exit(3); }
const md = readFileSync(evalPath, "utf8");
const esc = md.split(/##\s*Acceptance escrow/i)[1];
if (!esc) { console.error("NOT-EARNED: no escrow table"); process.exit(3); }
const ids = [];
const rawPattern = /(?:FR|NFR)-[A-Za-z0-9-]+/g;
let rawCount = 0;
for (const line of esc.split("\n")) {
  if (/^##\s/.test(line)) break;
  if (line.startsWith("|")) {
    const raws = line.match(rawPattern) || [];
    rawCount += raws.length;
    const m = line.match(/^\|\s*((?:FR|NFR)-[A-Za-z0-9-]+)\s*(?=\||\s)/);
    if (m) { ids.push(m[1]); }
  }
}
const rawDistinct = [...new Set(esc.split("\n").filter(l => !(/^##\s/.test(l)) && l.startsWith("|")).flatMap(l => l.match(rawPattern) || []))];
if (rawDistinct.length !== ids.length) { console.error(`FAIL: escrow self-audit mismatch (parsed ${ids.length} of ${rawDistinct.length})`); process.exit(2); }
if (ids.length === 0) { console.error("NOT-EARNED: escrow table has no requirement rows"); process.exit(3); }
let deck;
try { deck = JSON.parse(readFileSync(deckPath, "utf8")); } catch { console.error("FAIL: deck malformed"); process.exit(2); }
const hay = (deck.items || []).map((i) => `${i.id} ${i.title} ${i.context || ""} ${i.impact || ""}`).join("\n");
const covered = (id) => new RegExp("\\b" + id.replace(/[-]/g, "\\-") + "\\b").test(hay);
let bad = 0;
for (const id of ids) {
  if (!covered(id)) { console.error(`FAIL uncovered in deck: ${id}`); bad++; }
}
console.log(`escrow rows: ${ids.length}, uncovered: ${bad}`);
process.exit(bad ? 2 : 0);
} catch (e) { console.error("FAIL: unexpected error: " + e.message); process.exit(2); }
