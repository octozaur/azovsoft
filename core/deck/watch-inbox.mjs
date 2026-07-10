import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const deckDir = arg("--deck");
const pid = Number(arg("--pid", 0));
const pollMs = Number(arg("--poll-ms", 500));
if (!deckDir || !pid) { console.error("FAIL: --deck and --pid required"); process.exit(2); }
const inbox = join(deckDir, "inbox.jsonl");
const size = () => (existsSync(inbox) ? statSync(inbox).size : 0);
const base = size();
const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
const tick = () => {
  if (size() > base) process.exit(0);
  if (!alive(pid)) process.exit(3);
  setTimeout(tick, pollMs);
};
tick();
