/* LaTeX-Bausteine für das Arbeitsblatt und Satz mit KaTeX. */
import katex from "katex";

/** Zahl mit d Nachkommastellen; −0 wird zu 0. */
export function num(x, d = 3) {
  const v = Math.abs(x) < 0.5 * 10 ** -d ? 0 : x;
  return v.toFixed(d);
}
/** Ganzzahlige Werte ohne Nachkommastellen (für Punkte und Winkel), sonst d Stellen. */
export const numSmart = (x, d = 3) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : num(x, d));

export const pmatrix = (M, d = 3) => `\\begin{pmatrix} ${M.map(r => r.map(v => num(v, d)).join(" & ")).join(" \\\\ ")} \\end{pmatrix}`;
export const pvector = (v, d = 3) => `\\begin{pmatrix} ${v.map(x => numSmart(x, d)).join(" \\\\ ")} \\end{pmatrix}`;
/** Elementardrehung R_x(30°). */
export const rotName = (axis, angDeg) => `R_{${axis.toLowerCase()}}(${numSmart(angDeg, 2)}^\\circ)`;

/** LaTeX setzen. displayMode: abgesetzte Formel. Fehler werden als roter Quelltext gezeigt, nicht geworfen. */
export function tex(latex, displayMode = false) {
  return katex.renderToString(latex, { displayMode, throwOnError: false, strict: "ignore" });
}
