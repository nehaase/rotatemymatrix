/* Export der Matrix als NumPy, MATLAB, LaTeX oder Text, und Kopieren in die Zwischenablage. */
import { orderLabel } from "./format.js";
import { t } from "../i18n/index.js";

export function exportText(Rt, state, fmt) {
  const v = x => (Math.abs(x) < 5e-7 ? 0 : x).toFixed(6), rows = Rt.map(r => r.map(v));
  const nm = state.chain ? "R_AC" : "R", rel = state.chain ? "p_A = R_AC @ p_C" : "p_A = R @ p_B";
  const r2 = a => a.map(x => Math.round(x * 100) / 100).join(", ");
  const info = t("export.info", { order: orderLabel(state.order), mode: t(state.extr ? "settings.extrinsic" : "settings.intrinsic"), ang: r2(state.ang) })
    + (state.chain ? t("export.infoChain", { ang: r2(state.ang2) }) : "");
  if (fmt === "numpy") return `import numpy as np\n\n# ${t("export.conv", { rel })}\n# ${info}\n${nm} = np.array([\n${rows.map(r => "    [" + r.join(", ") + "],").join("\n")}\n])`;
  if (fmt === "matlab") return `% ${t("export.conv", { rel: rel.replace("@", "*") })}\n% ${info}\n${nm} = [${rows.map(r => r.join(" ")).join(";\n     ")}];`;
  if (fmt === "latex") return `${state.chain ? "R_{AC}" : "R"} = \\begin{pmatrix}\n${rows.map(r => "  " + r.join(" & ")).join(" \\\\\n")}\n\\end{pmatrix}`;
  const w = Math.max(...rows.flat().map(s => s.length));
  return `${nm} (${info})\n` + rows.map(r => "[ " + r.map(s => s.padStart(w)).join("  ") + " ]").join("\n");
}

export function copyText(text, btn, fallbackEl) {
  const done = () => { const t = btn.textContent; btn.textContent = t("export.copied"); setTimeout(() => (btn.textContent = t), 1500); };
  const fb = () => { fallbackEl.focus(); fallbackEl.select(); try { if (document.execCommand("copy")) done(); } catch (e) { /* kein Fallback möglich */ } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fb); else fb();
}
