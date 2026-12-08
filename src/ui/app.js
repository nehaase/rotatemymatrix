/* Steuerung: Zustand -> Rechnung -> Anzeige. Verdrahtet Panel, Szene und Lektion. */
import { mul, mv, tr } from "../math/matrix.js";
import { compose, orthonormalize } from "../math/rotation.js";
import { ORDERS, eulerSolutions, pickNearest, gimbalSeq, isLock, reverseOrder } from "../math/euler.js";
import { initScene, drawScene, sceneReady } from "../render/scene.js";
import { lesson, createGimbalLesson } from "../lessons/gimbalLock.js";
import { state, rt, md, $ } from "./state.js";
import { angTxt, orderLabel } from "./format.js";
import { drawMath, drawEuler } from "./mathView.js";
import { buildEditor, readDraft, writeDraft, validateDraft, syncEditor } from "./editor.js";
import { exportText, copyText } from "./export.js";
import { encodeState, decodeState } from "./permalink.js";

let lastSols = [];
let hashTimer = 0;

function ensureOrder(o) { if (![...$("#order").options].some(x => x.value === o)) $("#order").add(new Option(orderLabel(o), o)); }
function setOrderSelect(o) { ensureOrder(o); $("#order").value = o; }

function scheduleHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => { try { history.replaceState(null, "", "#" + encodeState(state)); } catch (e) { /* z. B. file:// in manchen Browsern */ } }, 250);
}
function drawExport(Rt) {
  $("#exptxt").value = exportText(Rt, state, $("#expfmt").value);
  $("#linkbox").value = location.href.split("#")[0] + "#" + encodeState(state);
}

export function update() {
  const k = rt.kA, chain = state.chain;
  const c = compose(state.order, state.ang.map(a => a * k), state.extr);
  const c2 = chain ? compose(state.order, state.ang2.map(a => a * k), state.extr) : null;
  const Rt = chain ? mul(c.R, c2.R) : c.R, p = state.p;
  let pA, pB, pC = null;
  if (state.active) {
    if (chain) { pC = p.slice(); pB = mv(c2.R, pC); pA = mv(c.R, pB); } else { pB = p.slice(); pA = mv(c.R, pB); }
  } else {
    pA = p.slice(); pB = mv(tr(c.R), pA); if (chain) pC = mv(tr(c2.R), pB);
  }
  const pL = chain ? pC : pB;
  drawMath(c, c2, Rt, pA, pB, pC); lastSols = drawEuler(Rt); syncEditor(c.R); drawExport(Rt);
  if (sceneReady()) drawScene(c, c2, Rt, pA, pL, state, rt.kA, lesson.step);
  gimbal.drawLive();
  // Im Gimbal Lock die beiden Regler markieren, die auf dieselbe Achse wirken
  const lockNow = isLock(state.order, state.ang);
  document.querySelectorAll("#angles .arow").forEach((r, i) => { r.classList.toggle("linked", lockNow && i !== 1); r.title = lockNow && i !== 1 ? "Gimbal Lock: θ₁ und θ₃ drehen um dieselbe Achse" : ""; });
  $("#chainBox").hidden = !chain;
  document.querySelectorAll("[data-chk]").forEach(el => { el.checked = !!state[el.dataset.chk]; });
  const gs = gimbalSeq(state.order, state.ang, state.extr), rn = $("#ringNote");
  rn.hidden = !state.rings;
  if (state.rings) rn.innerHTML = "Von außen nach innen: " + [0, 1, 2].map(m => `Ring ${m + 1} um <b class="ax${gs.seq[m].toLowerCase()}">${gs.seq[m].toLowerCase()}</b> (${angTxt(gs.u[m], state.unit)})`).join(", ") + "." + (state.extr ? " Bei „extrinsisch“ zeigen die Ringe die gleichwertige intrinsische Folge in umgekehrter Reihenfolge." : "") + " Der Körper hängt im innersten Ring.";
  $("#modeNote").textContent = state.active ? "Aktiv: Der Körper wird gedreht, das System B ist am Körper befestigt." : "Passiv: Der Körper bleibt stehen, nur das Koordinatensystem B wird gedreht.";
  document.querySelectorAll(".seg").forEach(s => s.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(String(state[s.dataset.key]) === b.dataset.v))));
  scheduleHash();
}

export function syncRows(skip) {
  document.querySelectorAll("#angles input,#angles2 input").forEach(el => {
    if (el === skip) return;
    const i = +el.dataset.i, rad = state.unit === "rad", val = (el.dataset.g === "1" ? state.ang2 : state.ang)[i];
    if (el.type === "range") { el.min = rad ? -Math.PI : -180; el.max = rad ? Math.PI : 180; el.step = rad ? .001 : 1; } else el.step = rad ? .01 : 1;
    el.value = rad ? (val * Math.PI / 180).toFixed(3) : Math.round(val * 1000) / 1000;
  });
}
function buildGroup(box, key, g, sym) {
  box.innerHTML = "";
  state.order.split("").forEach((a, i) => {
    const d = document.createElement("div"); d.className = "arow";
    d.innerHTML = `<label>${sym}<sub>${i + 1}</sub> um <b class="ax${a.toLowerCase()}">${a.toLowerCase()}</b></label><input type="range" data-i="${i}" data-g="${g}" aria-label="Winkel ${sym}${i + 1}"><input type="number" data-i="${i}" data-g="${g}" aria-label="Winkel ${sym}${i + 1} Zahl">`;
    box.appendChild(d);
  });
  box.querySelectorAll("input").forEach(el => el.addEventListener("input", () => {
    let v = parseFloat(el.value); if (isNaN(v)) return; if (state.unit === "rad") v = v * 180 / Math.PI;
    const i = +el.dataset.i; state[key][i] = Math.max(-180, Math.min(180, v)); state.last = i; state.lastG = g; state.prev = null; md.dirty = false; stopAnim(); syncRows(el); update();
  }));
}
export function buildRows() { buildGroup($("#angles"), "ang", 0, "θ"); buildGroup($("#angles2"), "ang2", 1, "φ"); syncRows(); }
export function stopAnim() { rt.anim = null; rt.kA = 1; if (rt.tiltRAF) { cancelAnimationFrame(rt.tiltRAF); rt.tiltRAF = 0; } }
function play() {
  const t0 = performance.now(); rt.anim = true;
  (function step(t) { if (!rt.anim) return; const k = Math.min(1, (t - t0) / 2500); rt.kA = k < 1 ? k * k * (3 - 2 * k) : 1; update(); if (k < 1) requestAnimationFrame(step); else rt.anim = null; })(t0);
}
function syncPoint() { document.querySelectorAll("[data-p]").forEach(el => (el.value = state.p[+el.dataset.p])); }
export function setAll(o) { Object.assign(state, o); state.prev = null; md.dirty = false; stopAnim(); setOrderSelect(state.order); buildRows(); syncPoint(); update(); }

const gimbal = createGimbalLesson({ update, syncRows, buildRows, stopAnim, setAll, setOrderSelect });

const PRE = {
  z90: { order: "XYZ", ang: [0, 0, 90], p: [1, 0, 0], last: 2, lastG: 0, chain: false, extr: true },
  x90: { order: "XYZ", ang: [90, 0, 0], p: [0, 1, 0], last: 0, lastG: 0, chain: false, extr: true },
  gimbal: { order: "XYZ", ang: [30, 90, 40], p: [1, .5, .8], last: 1, lastG: 0, extr: false, chain: false, rings: true },
  nc: { order: "XYZ", ang: [90, 0, 90], p: [1, .5, .8], last: 2, lastG: 0, extr: true, chain: false },
  chain: { order: "ZYX", ang: [60, 0, 0], ang2: [0, 45, 0], p: [1, 0, 0], last: 1, lastG: 1, extr: true, chain: true, active: true }
};

export function init() {
  ORDERS.forEach(o => $("#order").add(new Option(orderLabel(o), o)));
  Object.assign(state, decodeState(location.hash));
  setOrderSelect(state.order);
  $("#order").addEventListener("change", e => { state.order = e.target.value; state.prev = null; md.dirty = false; stopAnim(); buildRows(); update(); });
  document.querySelectorAll(".seg").forEach(s => s.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const v = b.dataset.v, k = s.dataset.key;
    state[k] = v === "true" ? true : v === "false" ? false : v; state.prev = null; md.dirty = false; if (k === "unit") syncRows(); update();
  }));
  document.querySelectorAll("[data-chk]").forEach(el => { el.addEventListener("change", () => { state[el.dataset.chk] = el.checked; update(); }); });
  document.querySelectorAll("[data-p]").forEach(el => el.addEventListener("input", () => { const v = parseFloat(el.value); if (!isNaN(v)) { state.p[+el.dataset.p] = v; update(); } }));
  document.querySelectorAll("[data-pre]").forEach(b => b.addEventListener("click", () => setAll(JSON.parse(JSON.stringify(PRE[b.dataset.pre])))));
  $("#reset").addEventListener("click", () => setAll({ order: "XYZ", ang: [0, 0, 0], ang2: [25, 35, 0], p: [1, .5, .8], last: 0, lastG: 0, extr: true, active: true, chain: false, rings: false }));
  $("#play").addEventListener("click", () => { stopAnim(); play(); });
  $("#swap").addEventListener("click", () => {
    state.prev = compose(state.order, state.ang, state.extr).R; stopAnim(); md.dirty = false;
    state.order = reverseOrder(state.order); state.ang.reverse(); state.ang2.reverse();
    setOrderSelect(state.order); buildRows(); update();
  });
  // Rückrechnung: Lösung übernehmen (Event-Delegation, da der Bereich neu gezeichnet wird)
  $("#eulerOut").addEventListener("click", e => {
    const b = e.target.closest("button[data-sol]"); if (!b || !lastSols[+b.dataset.sol]) return;
    state.ang = lastSols[+b.dataset.sol].ang.map(a => Math.round(a * 1e6) / 1e6); state.prev = null; md.dirty = false; stopAnim(); syncRows(); update();
  });
  // Matrix-Editor
  buildEditor();
  $("#mproj").addEventListener("click", () => { const Q = orthonormalize(readDraft()); if (!Q) return; writeDraft(Q); md.dirty = true; validateDraft(); });
  $("#mapply").addEventListener("click", () => {
    const Q = orthonormalize(readDraft()); if (!Q) return;
    const best = pickNearest(eulerSolutions(Q, state.order, state.extr), state.ang);
    state.ang = best.ang.map(a => Math.round(a * 1e6) / 1e6); state.prev = null; md.dirty = false; stopAnim(); syncRows(); update();
  });
  $("#mreset").addEventListener("click", () => { md.dirty = false; update(); });
  // Export und Link
  $("#expfmt").addEventListener("change", update);
  $("#expcopy").addEventListener("click", () => copyText($("#exptxt").value, $("#expcopy"), $("#exptxt")));
  $("#linkcopy").addEventListener("click", () => copyText($("#linkbox").value, $("#linkcopy"), $("#linkbox")));
  // Lektion (Event-Delegation, da die Inhalte neu gezeichnet werden)
  $("#lessonSec").addEventListener("click", e => { const b = e.target.closest("button[data-lact]"); if (b && !b.disabled) gimbal.action(b.dataset.lact); });
  gimbal.render();
  buildRows(); syncPoint();
  initScene($("#view"));
  update();
}
