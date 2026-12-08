/* Matrix selbst eingeben: Entwurf prüfen, orthonormalisieren, als Winkel übernehmen. */
import { mul, tr, det, sub, maxAbs, I3 } from "../math/matrix.js";
import { orthonormalize } from "../math/rotation.js";
import { f4, sci } from "./format.js";
import { md, $ } from "./state.js";

const editIn = [];

export function buildEditor() {
  const g = $("#mgrid");
  for (let r = 0; r < 3; r++) {
    editIn.push([]);
    for (let c = 0; c < 3; c++) {
      const el = document.createElement("input"); el.type = "number"; el.step = "0.001"; el.setAttribute("aria-label", `Matrixelement Zeile ${r + 1}, Spalte ${c + 1}`);
      el.className = "c" + c; el.addEventListener("input", () => { md.dirty = true; validateDraft(); });
      g.appendChild(el); editIn[r].push(el);
    }
  }
}
export const readDraft = () => editIn.map(row => row.map(el => (el.value === "" ? NaN : parseFloat(el.value))));
export function writeDraft(M) { editIn.forEach((row, r) => row.forEach((el, c) => { el.value = f4(M[r][c]); })); }

function setStat(msg, cls) { const s = $("#mstat"); s.textContent = msg; s.className = "note " + cls; }

export function validateDraft() {
  const D = readDraft();
  if (D.flat().some(x => !Number.isFinite(x))) { setStat("Bitte alle neun Werte eingeben.", ""); $("#mproj").disabled = $("#mapply").disabled = true; $("#mreset").disabled = !md.dirty; return; }
  const e = maxAbs(sub(mul(tr(D), D), I3())), d = det(D), ok = e < 2e-3 && Math.abs(d - 1) < 2e-3;
  if (ok) setStat(`Gültige Rotationsmatrix: max |DᵀD − I| = ${sci(e)}, det = ${d.toFixed(4)}. Beim Übernehmen wird sie exakt orthonormalisiert.`, "good");
  else if (e < 2e-3 && d < 0) setStat(`Die Spalten sind orthonormal, aber det = ${d.toFixed(3)}: Das ist eine Spiegelung, keine Drehung. „Orthonormalisieren“ erzeugt ein rechtshändiges System.`, "bad");
  else setStat(`Keine Rotationsmatrix: max |DᵀD − I| = ${e.toFixed(3)}, det = ${d.toFixed(3)}. „Orthonormalisieren“ macht daraus eine gültige Rotation (Gram-Schmidt auf den ersten beiden Spalten, dritte Spalte als Kreuzprodukt).`, "bad");
  $("#mapply").disabled = !ok; $("#mproj").disabled = ok || !orthonormalize(D); $("#mreset").disabled = !md.dirty;
}

export function syncEditor(R) {
  if (!md.dirty) editIn.forEach((row, r) => row.forEach((el, c) => { if (document.activeElement !== el) el.value = f4(R[r][c]); }));
  validateDraft();
}
