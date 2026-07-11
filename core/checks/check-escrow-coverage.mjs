import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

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
for (const line of esc.split("\n")) {
  const m = line.match(/^\|\s*((?:FR|NFR)-[A-Za-z0-9-]+)\s/);
  if (m) { ids.push(m[1]); }
  if (/^##\s/.test(line)) break;
}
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
