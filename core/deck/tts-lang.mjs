function detectLang(text) {
  const s = String(text || "");
  const cyr = (s.match(/[Ѐ-ӿ]/g) || []).length;
  const lat = (s.match(/[A-Za-z]/g) || []).length;
  if (cyr === 0 && lat === 0) return null;
  return cyr >= lat ? "uk" : "en";
}
export { detectLang };
