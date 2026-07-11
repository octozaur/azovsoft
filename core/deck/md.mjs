function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function inline(s) {
  s = s.replace(/`([^`]+)`/g, (_, c) => "<code>" + c + "</code>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return s;
}
function renderMd(src) {
  const lines = String(src).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0, list = null, quote = false, table = null;
  const closeAll = () => {
    if (list) { out.push(list === "ul" ? "</ul>" : "</ol>"); list = null; }
    if (quote) { out.push("</blockquote>"); quote = false; }
    if (table) { out.push("</tbody></table>"); table = null; }
  };
  while (i < lines.length) {
    const raw = lines[i];
    if (/^```/.test(raw)) {
      closeAll();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      out.push('<pre class="mdcode">' + escapeHtml(buf.join("\n")) + "</pre>");
      continue;
    }
    const line = escapeHtml(raw);
    const h = raw.match(/^(#{1,4})\s+(.*)$/);
    if (h) { closeAll(); out.push(`<h${h[1].length}>` + inline(escapeHtml(h[2])) + `</h${h[1].length}>`); i++; continue; }
    if (/^\s*---+\s*$/.test(raw)) { closeAll(); out.push("<hr>"); i++; continue; }
    if (/^\|/.test(raw)) {
      const cells = raw.split("|").slice(1, -1).map((c) => c.trim());
      if (/^\|[\s:-]+\|/.test(raw) && cells.every((c) => /^:?-+:?$/.test(c) || c === "")) { i++; continue; }
      if (!table) {
        table = true;
        out.push("<table><thead><tr>" + cells.map((c) => "<th>" + inline(escapeHtml(c)) + "</th>").join("") + "</tr></thead><tbody>");
      } else {
        out.push("<tr>" + cells.map((c) => "<td>" + inline(escapeHtml(c)) + "</td>").join("") + "</tr>");
      }
      i++; continue;
    }
    if (table) { out.push("</tbody></table>"); table = null; }
    const ul = raw.match(/^\s*[-*]\s+(.*)$/);
    const ol = raw.match(/^\s*\d+\.\s+(.*)$/);
    if (ul || ol) {
      const kind = ul ? "ul" : "ol";
      if (list && list !== kind) { out.push(list === "ul" ? "</ul>" : "</ol>"); list = null; }
      if (!list) { out.push("<" + kind + ">"); list = kind; }
      out.push("<li>" + inline(escapeHtml((ul || ol)[1])) + "</li>");
      i++; continue;
    }
    if (list) { out.push(list === "ul" ? "</ul>" : "</ol>"); list = null; }
    const q = raw.match(/^>\s?(.*)$/);
    if (q) {
      if (!quote) { out.push("<blockquote>"); quote = true; }
      out.push("<p>" + inline(escapeHtml(q[1])) + "</p>");
      i++; continue;
    }
    if (quote) { out.push("</blockquote>"); quote = false; }
    if (raw.trim() === "") { i++; continue; }
    out.push("<p>" + inline(line) + "</p>");
    i++;
  }
  closeAll();
  return out.join("\n");
}
export { renderMd };
