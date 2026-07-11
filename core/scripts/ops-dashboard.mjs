#!/usr/bin/env node
/**
 * ops-dashboard.mjs — Ops dashboard generator
 * CLI: node core/scripts/ops-dashboard.mjs --product <dir> [--out <file>]
 * Exit: 0 = written, 2 = product dir missing/unreadable, 3 = nothing to render
 */
import {
  readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync
} from "node:fs";
import { join, basename } from "node:path";

// ---------------------------------------------------------------------------
// CLI args
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
const productIdx = args.indexOf("--product");
const outIdx = args.indexOf("--out");

if (productIdx === -1) {
  console.error("Usage: ops-dashboard.mjs --product <dir> [--out <file>]");
  process.exit(2);
}

const productDir = args[productIdx + 1];
const defaultOut = join(productDir, "runs", "ops.html");
const outFile = outIdx !== -1 ? args[outIdx + 1] : defaultOut;

// ---------------------------------------------------------------------------
// Validate product dir
// ---------------------------------------------------------------------------
if (!productDir || !existsSync(productDir) || !statSync(productDir).isDirectory()) {
  console.error(`ERROR: product dir missing or unreadable: ${productDir}`);
  process.exit(2);
}

// ---------------------------------------------------------------------------
// HTML escape helper
// ---------------------------------------------------------------------------
function esc(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------------------------------------------------------------------------
// Data loading helpers
// ---------------------------------------------------------------------------

// Load all run.json files from runs/<rundir>/run.json
function loadRuns(productDir) {
  const runsDir = join(productDir, "runs");
  if (!existsSync(runsDir)) return [];
  const runs = [];
  for (const entry of readdirSync(runsDir)) {
    const entryPath = join(runsDir, entry);
    if (!statSync(entryPath).isDirectory()) continue;
    const runJsonPath = join(entryPath, "run.json");
    if (!existsSync(runJsonPath)) continue;
    try {
      const data = JSON.parse(readFileSync(runJsonPath, "utf8"));
      runs.push(data);
    } catch (e) {
      console.error(`SKIP malformed run.json: ${runJsonPath}: ${e.message}`);
    }
  }
  return runs;
}

// Load all lessons from memory/lessons/*.md
function loadLessons(productDir) {
  const lessonsDir = join(productDir, "memory", "lessons");
  if (!existsSync(lessonsDir)) return [];
  const lessons = [];
  for (const file of readdirSync(lessonsDir)) {
    if (!file.endsWith(".md")) continue;
    const filePath = join(lessonsDir, file);
    try {
      const content = readFileSync(filePath, "utf8");
      lessons.push(parseLesson(file.replace(/\.md$/, ""), content));
    } catch (e) {
      console.error(`SKIP malformed lesson: ${filePath}: ${e.message}`);
    }
  }
  return lessons;
}

/** Parse a lesson markdown file */
function parseLesson(id, content) {
  const lines = content.split("\n");
  let title = id;
  const fields = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("# ") && title === id) {
      title = trimmed.slice(2).trim();
    } else {
      const m = trimmed.match(/^-\s+(\w+):\s*(.+)$/);
      if (m) fields[m[1]] = m[2].trim();
    }
  }

  return {
    id,
    title,
    class: fields.class || "",
    status: fields.status || "",
    prevention: fields.prevention || "",
  };
}

// Load all decks from runs/decks/<deckdir>/deck.json + newest decisions file
function loadDecks(productDir) {
  const decksDir = join(productDir, "runs", "decks");
  if (!existsSync(decksDir)) return [];
  const decks = [];
  for (const entry of readdirSync(decksDir)) {
    const entryPath = join(decksDir, entry);
    if (!statSync(entryPath).isDirectory()) continue;
    const deckJsonPath = join(entryPath, "deck.json");
    if (!existsSync(deckJsonPath)) continue;
    try {
      const deck = JSON.parse(readFileSync(deckJsonPath, "utf8"));
      // Load newest decisions file
      const decisionsDir = join(entryPath, "decisions");
      let decisions = null;
      if (existsSync(decisionsDir)) {
        const decisionFiles = readdirSync(decisionsDir)
          .filter((f) => f.endsWith(".json"))
          .sort()
          .reverse();
        if (decisionFiles.length > 0) {
          try {
            decisions = JSON.parse(readFileSync(join(decisionsDir, decisionFiles[0]), "utf8"));
          } catch (e) {
            console.error(`SKIP malformed decisions file: ${join(decisionsDir, decisionFiles[0])}: ${e.message}`);
          }
        }
      }
      // Count clarification threads
      let clarificationCount = 0;
      if (deck.items) {
        for (const item of deck.items) {
          if (item.clarification_thread && item.clarification_thread.length > 0) {
            clarificationCount += item.clarification_thread.length;
          }
        }
      }
      decks.push({ deck, decisions, clarificationCount });
    } catch (e) {
      console.error(`SKIP malformed deck.json: ${deckJsonPath}: ${e.message}`);
    }
  }
  return decks;
}

/** Load corrections from runs/corrections.jsonl */
function loadCorrections(productDir) {
  const correctionsPath = join(productDir, "runs", "corrections.jsonl");
  if (!existsSync(correctionsPath)) return [];
  const corrections = [];
  const lines = readFileSync(correctionsPath, "utf8").split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      corrections.push(JSON.parse(line));
    } catch (e) {
      console.error(`SKIP malformed corrections line: ${e.message}`);
    }
  }
  return corrections;
}

// ---------------------------------------------------------------------------
// Data collection
// ---------------------------------------------------------------------------
const runs = loadRuns(productDir);
const lessons = loadLessons(productDir);
const decks = loadDecks(productDir);
const corrections = loadCorrections(productDir);

if (runs.length === 0 && lessons.length === 0 && decks.length === 0 && corrections.length === 0) {
  console.error("NOT-EARNED: nothing to render");
  process.exit(3);
}

// ---------------------------------------------------------------------------
// Stats helpers
// ---------------------------------------------------------------------------
const productName = basename(productDir);

// Gate totals across all runs
let gateTotals = { PASS: 0, FAIL: 0, NOT_EARNED: 0 };
for (const run of runs) {
  if (!Array.isArray(run.gates)) continue;
  for (const gate of run.gates) {
    if (gate.result === "PASS") gateTotals.PASS++;
    else if (gate.result === "FAIL") gateTotals.FAIL++;
    else if (gate.result === "NOT_EARNED") gateTotals.NOT_EARNED++;
  }
}

// Lesson status counts
let lessonCounts = { draft: 0, proven: 0, upstreamed: 0, other: 0 };
for (const l of lessons) {
  if (l.status === "draft") lessonCounts.draft++;
  else if (l.status === "proven") lessonCounts.proven++;
  else if (l.status === "upstreamed") lessonCounts.upstreamed++;
  else lessonCounts.other++;
}

// Open corrections
const openCorrections = corrections.filter((c) => c.status === "open").length;

// ---------------------------------------------------------------------------
// HTML renderers
// ---------------------------------------------------------------------------
function gateResultBadge(result) {
  if (result === "PASS") return `<span class="badge green">PASS</span>`;
  if (result === "FAIL") return `<span class="badge red">FAIL</span>`;
  if (result === "NOT_EARNED") return `<span class="badge amber">NOT_EARNED</span>`;
  return `<span class="badge gray">${esc(result)}</span>`;
}

function statusBadge(status) {
  if (status === "draft") return `<span class="badge amber">draft</span>`;
  if (status === "proven") return `<span class="badge green">proven</span>`;
  if (status === "upstreamed") return `<span class="badge cyan">upstreamed</span>`;
  return `<span class="badge gray">${esc(status)}</span>`;
}

function correctionStatusBadge(status) {
  if (status === "open") return `<span class="badge red">open</span>`;
  if (status === "resolved") return `<span class="badge green">resolved</span>`;
  if (status === "waived") return `<span class="badge amber">waived</span>`;
  if (status === "invalid") return `<span class="badge gray">invalid</span>`;
  return `<span class="badge gray">${esc(status)}</span>`;
}

// ---------------------------------------------------------------------------
// Section: Прогони (runs)
// ---------------------------------------------------------------------------
function renderRuns(runs) {
  if (runs.length === 0) return "";
  let html = `<section id="progony"><h2>Прогони</h2>`;
  for (const run of runs) {
    html += `<div class="card">`;
    html += `<h3>Run: ${esc(run.run_id)} <small>${esc(run.change_id || "")}</small></h3>`;
    if (Array.isArray(run.gates) && run.gates.length > 0) {
      html += `<table class="gates-table"><thead><tr><th>Ворота</th><th>Результат</th><th>scope_n</th><th>Докази</th></tr></thead><tbody>`;
      for (const gate of run.gates) {
        html += `<tr>
          <td>${esc(gate.gate)}</td>
          <td>${gateResultBadge(gate.result)}</td>
          <td>${esc(gate.scope_n)}</td>
          <td class="evidence">${esc(gate.evidence || "")}</td>
        </tr>`;
      }
      html += `</tbody></table>`;
    }
    if (Array.isArray(run.decisions) && run.decisions.length > 0) {
      html += `<div class="decisions"><strong>Рішення:</strong><ul>`;
      for (const d of run.decisions) {
        html += `<li>${esc(JSON.stringify(d))}</li>`;
      }
      html += `</ul></div>`;
    }
    html += `</div>`;
  }
  html += `</section>`;
  return html;
}

// ---------------------------------------------------------------------------
// Section: Деки (decks)
// ---------------------------------------------------------------------------
function renderDecks(decks) {
  if (decks.length === 0) return "";
  let html = `<section id="deks"><h2>Деки</h2>`;
  for (const { deck, decisions, clarificationCount } of decks) {
    const itemCount = Array.isArray(deck.items) ? deck.items.length : 0;
    html += `<div class="card">`;
    html += `<h3>${esc(deck.deck_id)} <span class="mode-badge">${esc(deck.mode)}</span></h3>`;
    html += `<p class="deck-title">${esc(deck.title || "")}</p>`;
    html += `<div class="deck-meta">`;
    html += `<span>Submitted: ${deck.submitted ? '<span class="badge green">так</span>' : '<span class="badge gray">ні</span>'}</span>`;
    html += `<span>Items: ${esc(itemCount)}</span>`;
    html += `<span>Clarifications: ${esc(clarificationCount)}</span>`;
    html += `</div>`;

    if (decisions && Array.isArray(decisions.answers) && decisions.answers.length > 0) {
      html += `<div class="decisions"><strong>Рішення:</strong><ul>`;
      for (const ans of decisions.answers) {
        html += `<li>${esc(ans.question_id)}: <strong>${esc(ans.choice)}</strong>`;
        if (ans.note) html += ` — <em>${esc(ans.note)}</em>`;
        html += `</li>`;
      }
      html += `</ul></div>`;
    }
    html += `</div>`;
  }
  html += `</section>`;
  return html;
}

// ---------------------------------------------------------------------------
// Section: Уроки (lessons)
// ---------------------------------------------------------------------------
function renderLessons(lessons) {
  if (lessons.length === 0) return "";
  let html = `<section id="uroky"><h2>Уроки</h2>`;
  for (const lesson of lessons) {
    html += `<div class="card lesson-card">`;
    html += `<div class="lesson-header">`;
    html += `<span class="lesson-id">${esc(lesson.id)}</span> `;
    html += `<span class="lesson-title">${esc(lesson.title)}</span> `;
    html += statusBadge(lesson.status);
    html += `</div>`;
    if (lesson.class) html += `<p class="lesson-class">Class: ${esc(lesson.class)}</p>`;
    if (lesson.prevention) html += `<p class="lesson-prevention">Prevention: ${esc(lesson.prevention)}</p>`;
    html += `</div>`;
  }
  html += `</section>`;
  return html;
}

// ---------------------------------------------------------------------------
// Section: Corrections
// ---------------------------------------------------------------------------
function renderCorrections(corrections) {
  if (corrections.length === 0) return "";
  let html = `<section id="corrections"><h2>Corrections</h2>`;
  for (const c of corrections) {
    html += `<div class="card correction-card">`;
    html += `<div class="correction-header">`;
    html += `<span class="correction-id">${esc(c.id)}</span> `;
    html += correctionStatusBadge(c.status);
    html += ` <span class="correction-ts">${esc(c.ts || "")}</span>`;
    html += `</div>`;
    if (c.text) html += `<p class="correction-text">${esc(c.text)}</p>`;
    html += `</div>`;
  }
  html += `</section>`;
  return html;
}

// ---------------------------------------------------------------------------
// Assemble full HTML
// ---------------------------------------------------------------------------
const html = `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>ops — ${esc(productName)}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');

:root {
  --bg: #0b1220;
  --grid-line: rgba(41, 64, 112, 0.13);
  --cyan: #69d2ff;
  --amber: #ffb454;
  --green: #7fd88f;
  --red: #e07a7a;
  --paper: #dfe9f7;
  --card-bg: rgba(255, 255, 255, 0.04);
  --border: rgba(105, 210, 255, 0.15);
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  background-color: var(--bg);
  color: var(--paper);
  font-family: 'Archivo', sans-serif;
  font-size: 14px;
  line-height: 1.6;
  background-image:
    repeating-linear-gradient(
      0deg,
      var(--grid-line) 0px,
      var(--grid-line) 1px,
      transparent 1px,
      transparent 44px
    ),
    repeating-linear-gradient(
      90deg,
      var(--grid-line) 0px,
      var(--grid-line) 1px,
      transparent 1px,
      transparent 44px
    );
}

.container { max-width: 1100px; margin: 0 auto; padding: 32px 24px; }

/* Hero */
.hero { margin-bottom: 40px; border-bottom: 1px solid var(--border); padding-bottom: 24px; }
.hero h1 { font-size: 2rem; font-weight: 700; color: var(--cyan); margin-bottom: 8px; }
.hero .subtitle { color: rgba(223, 233, 247, 0.6); font-size: 0.875rem; font-family: 'IBM Plex Mono', monospace; }
.stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 16px; margin-top: 24px; }
.stat-card {
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 12px 16px;
  text-align: center;
}
.stat-card .stat-value { font-size: 1.75rem; font-weight: 700; font-family: 'IBM Plex Mono', monospace; }
.stat-card .stat-label { font-size: 0.75rem; color: rgba(223, 233, 247, 0.6); margin-top: 2px; }
.stat-card.cyan .stat-value { color: var(--cyan); }
.stat-card.green .stat-value { color: var(--green); }
.stat-card.red .stat-value { color: var(--red); }
.stat-card.amber .stat-value { color: var(--amber); }

/* Sections */
section { margin-bottom: 40px; }
h2 {
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--cyan);
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}
h3 { font-size: 1rem; font-weight: 600; color: var(--paper); margin-bottom: 8px; }
h3 small { font-weight: 400; color: rgba(223, 233, 247, 0.5); font-family: 'IBM Plex Mono', monospace; font-size: 0.8em; }

/* Cards */
.card {
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 16px;
  margin-bottom: 12px;
}

/* Badges */
.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 0.75rem;
  font-weight: 600;
  font-family: 'IBM Plex Mono', monospace;
  letter-spacing: 0.03em;
}
.badge.green { background: rgba(127, 216, 143, 0.15); color: var(--green); border: 1px solid rgba(127, 216, 143, 0.3); }
.badge.red { background: rgba(224, 122, 122, 0.15); color: var(--red); border: 1px solid rgba(224, 122, 122, 0.3); }
.badge.amber { background: rgba(255, 180, 84, 0.15); color: var(--amber); border: 1px solid rgba(255, 180, 84, 0.3); }
.badge.cyan { background: rgba(105, 210, 255, 0.1); color: var(--cyan); border: 1px solid rgba(105, 210, 255, 0.25); }
.badge.gray { background: rgba(255, 255, 255, 0.05); color: rgba(223, 233, 247, 0.5); border: 1px solid rgba(255, 255, 255, 0.1); }

/* Gates table */
.gates-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.875rem; }
.gates-table th {
  text-align: left;
  padding: 6px 10px;
  color: rgba(223, 233, 247, 0.5);
  font-weight: 600;
  font-size: 0.75rem;
  letter-spacing: 0.05em;
  border-bottom: 1px solid var(--border);
}
.gates-table td { padding: 6px 10px; border-bottom: 1px solid rgba(41, 64, 112, 0.2); }
.gates-table td.evidence { font-family: 'IBM Plex Mono', monospace; font-size: 0.8rem; color: rgba(223, 233, 247, 0.6); }

/* Mode badge */
.mode-badge {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.75rem;
  color: rgba(223, 233, 247, 0.5);
  background: rgba(255,255,255,0.05);
  padding: 2px 6px;
  border-radius: 3px;
}

/* Deck meta */
.deck-title { color: rgba(223, 233, 247, 0.7); margin-bottom: 8px; }
.deck-meta { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; font-size: 0.875rem; color: rgba(223, 233, 247, 0.6); }
.deck-meta span { display: flex; align-items: center; gap: 6px; }

/* Decisions */
.decisions { margin-top: 8px; font-size: 0.875rem; }
.decisions ul { list-style: none; padding-left: 8px; margin-top: 4px; }
.decisions li { padding: 2px 0; color: rgba(223, 233, 247, 0.8); }

/* Lesson */
.lesson-header { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
.lesson-id { font-family: 'IBM Plex Mono', monospace; font-size: 0.85rem; color: var(--cyan); }
.lesson-title { font-weight: 600; }
.lesson-class { font-size: 0.8rem; color: rgba(223, 233, 247, 0.55); margin-bottom: 4px; }
.lesson-prevention { font-size: 0.875rem; color: rgba(223, 233, 247, 0.75); font-style: italic; }

/* Corrections */
.correction-header { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.correction-id { font-family: 'IBM Plex Mono', monospace; font-size: 0.85rem; color: var(--amber); }
.correction-ts { font-size: 0.75rem; color: rgba(223, 233, 247, 0.4); font-family: 'IBM Plex Mono', monospace; }
.correction-text { font-size: 0.875rem; }
</style>
</head>
<body>
<div class="container">

<!-- HERO -->
<header class="hero">
  <h1>${esc(productName)}</h1>
  <p class="subtitle">ops dashboard</p>
  <div class="stats-grid">
    <div class="stat-card cyan">
      <div class="stat-value">${esc(runs.length)}</div>
      <div class="stat-label">Прогони</div>
    </div>
    <div class="stat-card green">
      <div class="stat-value">${esc(gateTotals.PASS)}</div>
      <div class="stat-label">Gates PASS</div>
    </div>
    <div class="stat-card red">
      <div class="stat-value">${esc(gateTotals.FAIL)}</div>
      <div class="stat-label">Gates FAIL</div>
    </div>
    <div class="stat-card amber">
      <div class="stat-value">${esc(gateTotals.NOT_EARNED)}</div>
      <div class="stat-label">NOT_EARNED</div>
    </div>
    <div class="stat-card cyan">
      <div class="stat-value">${esc(lessons.length)}</div>
      <div class="stat-label">Уроки</div>
    </div>
    <div class="stat-card amber">
      <div class="stat-value">${esc(openCorrections)}</div>
      <div class="stat-label">Open Corrections</div>
    </div>
  </div>
</header>

${renderRuns(runs)}

${renderDecks(decks)}

${renderLessons(lessons)}

${renderCorrections(corrections)}

</div>
</body>
</html>
`;

// ---------------------------------------------------------------------------
// Write output
// ---------------------------------------------------------------------------
const outDir = outFile.substring(0, outFile.lastIndexOf("/"));
if (outDir && !existsSync(outDir)) {
  mkdirSync(outDir, { recursive: true });
}
writeFileSync(outFile, html, "utf8");
console.log(outFile);
process.exit(0);
