import { test } from "node:test";
import assert from "node:assert";
import { renderMd } from "../md.mjs";

test("heading: renderMd('# Привіт') includes '<h1>Привіт</h1>'", () => {
  assert.ok(renderMd("# Привіт").includes("<h1>Привіт</h1>"));
});

test("escape-first: renderMd('<script>alert(1)</script>') does NOT include '<script>'", () => {
  const out = renderMd("<script>alert(1)</script>");
  assert.ok(!out.includes("<script>"), `output must not include <script>: ${out}`);
  assert.ok(out.includes("&lt;script&gt;"), `output must include &lt;script&gt;: ${out}`);
});

test("bold+code: renderMd('**ж** і `x<y`') includes '<strong>ж</strong>' and '<code>x&lt;y</code>'", () => {
  const out = renderMd("**ж** і `x<y`");
  assert.ok(out.includes("<strong>ж</strong>"), `missing <strong>ж</strong>: ${out}`);
  assert.ok(out.includes("<code>x&lt;y</code>"), `missing <code>x&lt;y</code>: ${out}`);
});

test("fence: renderMd('```\\na<b\\n```') includes '<pre class=\"mdcode\">' and 'a&lt;b', NOT '<a'", () => {
  const out = renderMd("```\na<b\n```");
  assert.ok(out.includes('<pre class="mdcode">'), `missing <pre class="mdcode">: ${out}`);
  assert.ok(out.includes("a&lt;b"), `missing a&lt;b: ${out}`);
  assert.ok(!out.includes("<a"), `must NOT include <a: ${out}`);
});

test("list: renderMd('- один\\n- два') includes '<ul>' and '<li>один</li>'", () => {
  const out = renderMd("- один\n- два");
  assert.ok(out.includes("<ul>"), `missing <ul>: ${out}`);
  assert.ok(out.includes("<li>один</li>"), `missing <li>один</li>: ${out}`);
});

test("ordered: renderMd('1. a\\n2. b') includes '<ol>'", () => {
  const out = renderMd("1. a\n2. b");
  assert.ok(out.includes("<ol>"), `missing <ol>: ${out}`);
});

test("table: renderMd('| a | b |\\n|---|---|\\n| 1 | 2 |') includes '<table>', '<th>a</th>', '<td>1</td>'", () => {
  const out = renderMd("| a | b |\n|---|---|\n| 1 | 2 |");
  assert.ok(out.includes("<table>"), `missing <table>: ${out}`);
  assert.ok(out.includes("<th>a</th>"), `missing <th>a</th>: ${out}`);
  assert.ok(out.includes("<td>1</td>"), `missing <td>1</td>: ${out}`);
});

test("blockquote: renderMd('> цитата') includes '<blockquote>'", () => {
  const out = renderMd("> цитата");
  assert.ok(out.includes("<blockquote>"), `missing <blockquote>: ${out}`);
});

test("link http ok: renderMd('[x](https://e.com)') includes '<a href=\"https://e.com\"'", () => {
  const out = renderMd("[x](https://e.com)");
  assert.ok(out.includes('<a href="https://e.com"'), `missing <a href="https://e.com": ${out}`);
});

test("link js blocked: renderMd('[x](javascript:alert(1))') does NOT include '<a href'", () => {
  const out = renderMd("[x](javascript:alert(1))");
  assert.ok(!out.includes("<a href"), `must NOT include <a href: ${out}`);
});

test("hr + paragraphs: renderMd('a\\n\\n---\\n\\nb') includes '<hr>' and '<p>b</p>'", () => {
  const out = renderMd("a\n\n---\n\nb");
  assert.ok(out.includes("<hr>"), `missing <hr>: ${out}`);
  assert.ok(out.includes("<p>b</p>"), `missing <p>b</p>: ${out}`);
});
