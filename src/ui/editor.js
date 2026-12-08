/* Matrix selbst eingeben: Entwurf prüfen, orthonormalisieren, als Winkel übernehmen. */
import { mul, tr, det, sub, maxAbs, I3 } from "../math/matrix.js";
import { orthonormalize } from "../math/rotation.js";
import { f4, sci } from "./format.js";
import { md, $ } from "./state.js";
import { t } from "../i18n/index.js";

const editIn = [];
let locked = false; // während einer Übungsaufgabe „Matrix erzeugen“ gesperrt

/** Sperrt „Als Winkel übernehmen“ (sonst ließe sich die Zielmatrix einfach abtippen). */
export function setEditorLock(v) { locked = !!v; validateDraft(); }

export function buildEditor() {
  const g = $("#mgrid");
  for (let r = 0; r < 3; r++) {
    editIn.push([]);
    for (let c = 0; c < 3; c++) {
      const el = document.createElement("input"); el.type = "number"; el.step = "0.001";
      el.className = "c" + c; el.addEventListener("input", () => { md.dirty = true; validateDraft(); });
      g.appendChild(el); editIn[r].push(el);
    }
  }
  relabelEditor();
}
export function relabelEditor() {
  editIn.forEach((row, r) => row.forEach((el, c) => el.setAttribute("aria-label", t("editor.cellAria", { r: r + 1, c: c + 1 }))));
}
export const readDraft = () => editIn.map(row => row.map(el => (el.value === "" ? NaN : parseFloat(el.value))));
export function writeDraft(M) { editIn.forEach((row, r) => row.forEach((el, c) => { el.value = f4(M[r][c]); })); }

function setStat(msg, cls) { const s = $("#mstat"); s.textContent = msg; s.className = "note " + cls; }

export function validateDraft() {
  const D = readDraft();
  if (D.flat().some(x => !Number.isFinite(x))) { setStat(t("editor.missing"), ""); $("#mproj").disabled = $("#mapply").disabled = true; $("#mreset").disabled = !md.dirty; return; }
  const e = maxAbs(sub(mul(tr(D), D), I3())), d = det(D), ok = e < 2e-3 && Math.abs(d - 1) < 2e-3;
  if (ok) setStat(t("editor.valid", { e: sci(e), d: d.toFixed(4) }), "good");
  else if (e < 2e-3 && d < 0) setStat(t("editor.reflection", { d: d.toFixed(3) }), "bad");
  else setStat(t("editor.invalid", { e: e.toFixed(3), d: d.toFixed(3) }), "bad");
  const apply = $("#mapply");
  apply.disabled = !ok || locked; apply.title = locked ? t("quiz.editorLocked") : "";
  $("#mproj").disabled = ok || !orthonormalize(D); $("#mreset").disabled = !md.dirty;
}

export function syncEditor(R) {
  if (!md.dirty) editIn.forEach((row, r) => row.forEach((el, c) => { if (document.activeElement !== el) el.value = f4(R[r][c]); }));
  validateDraft();
}
