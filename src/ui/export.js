/* Export der Matrix als NumPy, MATLAB, LaTeX oder Text, und Kopieren in die Zwischenablage. */
import { orderLabel } from "./format.js";
import { t } from "../i18n/index.js";

const r2 = a => a.map(x => Math.round(x * 100) / 100).join(", ");

/** Export der Drehmatrix der Hauptansicht (R bzw. R_AC in der Kette). */
export function exportText(Rt, state, fmt) {
  const nm = state.chain ? "R_AC" : "R", rel = state.chain ? "p_A = R_AC @ p_C" : "p_A = R @ p_B";
  const info = t("export.info", { order: orderLabel(state.order), mode: t(state.extr ? "settings.extrinsic" : "settings.intrinsic"), ang: r2(state.ang) })
    + (state.chain ? t("export.infoChain", { ang: r2(state.ang2) }) : "");
  return exportMatrix(Rt, fmt, { nm, latex: state.chain ? "R_{AC}" : "R", rel, info, conv: t("export.conv", { rel }), convM: t("export.conv", { rel: rel.replace("@", "*") }) });
}

/** Beliebige Matrix (3×3 oder 4×4) exportieren. meta: nm, latex (Name in LaTeX), info, conv/convM (Kommentar für NumPy/MATLAB). */
export function exportMatrix(M, fmt, meta) {
  const v = x => (Math.abs(x) < 5e-7 ? 0 : x).toFixed(6), rows = M.map(r => r.map(v));
  const { nm, info } = meta;
  if (fmt === "numpy") return `import numpy as np\n\n# ${meta.conv}\n# ${info}\n${nm} = np.array([\n${rows.map(r => "    [" + r.join(", ") + "],").join("\n")}\n])`;
  if (fmt === "matlab") return `% ${meta.convM}\n% ${info}\n${nm} = [${rows.map(r => r.join(" ")).join(";\n     ")}];`;
  if (fmt === "latex") return `${meta.latex} = \\begin{pmatrix}\n${rows.map(r => "  " + r.join(" & ")).join(" \\\\\n")}\n\\end{pmatrix}`;
  const w = Math.max(...rows.flat().map(s => s.length));
  return `${nm} (${info})\n` + rows.map(r => "[ " + r.map(s => s.padStart(w)).join("  ") + " ]").join("\n");
}

/** In die Zwischenablage kopieren; der Button meldet kurz Erfolg oder Misserfolg (dann ist der Text markiert). */
export function copyText(text, btn, fallbackEl) {
  const old = btn.textContent;
  const flash = (key, ms) => { btn.textContent = t(key); setTimeout(() => (btn.textContent = old), ms); };
  const fb = () => {
    try { fallbackEl.focus(); fallbackEl.select(); if (document.execCommand("copy")) return flash("export.copied", 1500); } catch (e) { /* weiter unten */ }
    flash("export.copyFail", 3000);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => flash("export.copied", 1500), fb); else fb();
}
