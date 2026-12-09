/* Steuerung: Zustand -> Rechnung -> Anzeige. Verdrahtet Panel, Szene und Lektion. */
import { compose, orthonormalize } from "../math/rotation.js";
import { computeFrames } from "../math/frames.js";
import { ORDERS, eulerSolutions, pickNearest, gimbalSeq, isLock, reverseOrder } from "../math/euler.js";
import { initScene, drawScene, sceneReady, capture } from "../render/scene.js";
import { createLessonEngine } from "../lessons/engine.js";
import { LESSONS } from "../lessons/catalog.js";
import { state, rt, md, $ } from "./state.js";
import { angTxt, orderLabel } from "./format.js";
import { prefersReducedMotion } from "./motion.js";
import { drawMath, drawEuler } from "./mathView.js";
import { createQuiz } from "./quiz.js";
import { buildEditor, setEditorLock, relabelEditor, readDraft, writeDraft, validateDraft, syncEditor } from "./editor.js";
import { exportText, copyText } from "./export.js";
import { createScenarios } from "./scenarios.js";
import { createWorksheet } from "./worksheet.js";
import { createTabs } from "./tabs.js";
import { encodeState, decodeState } from "./permalink.js";
import { t, setLang, getLang, LANGS, resolveLang, loadStoredLang, storeLang, applyStatic } from "../i18n/index.js";

let lastSols = [];
let hashTimer = 0;

function ensureOrder(o) { if (![...$("#order").options].some(x => x.value === o)) $("#order").add(new Option(orderLabel(o), o)); }
function setOrderSelect(o) { ensureOrder(o); $("#order").value = o; }

function scheduleHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => { try { history.replaceState(null, "", "#" + encodeState(state)); } catch (e) { /* z. B. file:// in manchen Browsern */ } }, 250);
}
function drawExport(Rt) {
  const fmt = $("#expfmt").value;
  $("#exptxt").value = scenarios.exportOverride(fmt) ?? exportText(Rt, state, fmt);
  $("#linkbox").value = location.href.split("#")[0] + "#" + encodeState(state);
}

export function update() {
  const chain = state.chain, fr = computeFrames(state, rt.kA);
  const { c, c2, Rt, pA, pB, pC, pL } = fr;
  drawMath(c, c2, Rt, pA, pB, pC, { hidePoint: state.scn === "camera" }); lastSols = drawEuler(Rt); syncEditor(c.R); drawExport(Rt);
  if (sceneReady()) drawScene(c, c2, Rt, pA, pL, state, rt.kA, quiz.sceneOptions() || lessons.sceneOptions(), scenarios.sceneInfo());
  lessons.onUpdate(fr);
  tabs.placeLearn();
  scenarios.live(fr);
  const pl = scenarios.pointLabel(); if (pl) $("#plabel").innerHTML = pl;
  // Vom Szenario festgelegte Schalter sperren und benennen
  const L = scenarios.locks(), lockTitle = state.scn === "standard" ? "" : t("scn.locked");
  $("#order").disabled = $("#swap").disabled = "order" in L;
  document.querySelectorAll(".seg[data-key]").forEach(sg => {
    const locked = sg.dataset.key in L;
    sg.querySelectorAll("button").forEach(b => { b.disabled = locked; });
    sg.classList.toggle("locked", locked); if (locked) sg.title = lockTitle; else sg.title = sg.dataset.key === "active" ? t("settings.kindTitle") : sg.dataset.key === "extr" ? t("settings.axesTitle") : "";
  });
  for (const k of ["chain", "rings"]) { const box = document.querySelector(`[data-chk="${k}"]`); box.disabled = k in L; box.title = k in L ? lockTitle : ""; }
  $("#order").title = "order" in L ? lockTitle : "";
  // Im Gimbal Lock die beiden Regler markieren, die auf dieselbe Achse wirken
  const lockNow = isLock(state.order, state.ang);
  document.querySelectorAll("#angles .arow").forEach((r, i) => { r.classList.toggle("linked", lockNow && i !== 1); r.title = lockNow && i !== 1 ? t("angles.linkedTitle") : ""; });
  $("#chainBox").hidden = !chain;
  document.querySelectorAll("[data-chk]").forEach(el => { el.checked = !!state[el.dataset.chk]; });
  const gs = gimbalSeq(state.order, state.ang, state.extr), rn = $("#ringNote");
  rn.hidden = !state.rings;
  if (state.rings) {
    const list = [0, 1, 2].map(m => t("rings.item", { n: m + 1, a: gs.seq[m].toLowerCase(), ang: angTxt(gs.u[m], state.unit) })).join(", ");
    rn.innerHTML = t("rings.note", { list }) + (state.extr ? t("rings.extr") : "") + t("rings.body");
  }
  $("#modeNote").textContent = t(state.active ? "settings.modeActive" : "settings.modePassive");
  document.querySelectorAll("#langSeg button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === getLang())));
  document.querySelectorAll(".seg[data-key]").forEach(s => s.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(String(state[s.dataset.key]) === b.dataset.v))));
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
    const n = i + 1, custom = g === 0 ? scenarios.rowLabel(i) : null; // Szenario: z. B. ψ Gier, θ Nick, φ Roll
    const label = custom ? custom.html : t("angles.row", { sym, n, a: a.toLowerCase() });
    const aria = custom ? { sym: custom.aria, n: "" } : { sym, n };
    d.innerHTML = `<label>${label}</label><input type="range" data-i="${i}" data-g="${g}" aria-label="${t("angles.rowAria", aria)}"><input type="number" data-i="${i}" data-g="${g}" aria-label="${t("angles.rowAriaNum", aria)}">`;
    box.appendChild(d);
  });
  box.querySelectorAll("input").forEach(el => el.addEventListener("input", () => {
    let v = parseFloat(el.value); if (isNaN(v)) return; if (state.unit === "rad") v = v * 180 / Math.PI;
    const i = +el.dataset.i; state[key][i] = Math.max(-180, Math.min(180, v)); state.last = i; state.lastG = g; state.prev = null; md.dirty = false; stopAnim(); syncRows(el); update();
  }));
}
export function buildRows() { buildGroup($("#angles"), "ang", 0, "θ"); buildGroup($("#angles2"), "ang2", 1, "φ"); syncRows(); }
export function stopAnim() { rt.anim = null; rt.kA = 1; if (rt.tiltRAF) { cancelAnimationFrame(rt.tiltRAF); rt.tiltRAF = 0; } }
/** Drehung abspielen. Bei „reduzierte Bewegung“ in fünf Stufen statt fließend. */
function play() {
  const t0 = performance.now(), token = {}; rt.anim = token;
  if (prefersReducedMotion()) {
    const stages = [0, .25, .5, .75, 1];
    stages.forEach((k, i) => setTimeout(() => { if (rt.anim !== token) return; rt.kA = k; update(); if (k === 1) rt.anim = null; }, i * 600));
    return;
  }
  (function step(t) { if (rt.anim !== token) return; const k = Math.min(1, (t - t0) / 2500); rt.kA = k < 1 ? k * k * (3 - 2 * k) : 1; update(); if (k < 1) requestAnimationFrame(step); else rt.anim = null; })(t0);
}
function syncPoint() { document.querySelectorAll("[data-p]").forEach(el => (el.value = state.p[+el.dataset.p])); }
export function setAll(o) { Object.assign(state, o, scenarios.locks()); state.prev = null; md.dirty = false; stopAnim(); setOrderSelect(state.order); buildRows(); syncPoint(); update(); }
/** Reihenfolge umkehren, jede Achse behält ihren Winkel; die alte Matrix bleibt zum Vergleich sichtbar. */
export function swapOrder() {
  if ("order" in scenarios.locks()) return;
  state.prev = compose(state.order, state.ang, state.extr).R; stopAnim(); md.dirty = false;
  state.order = reverseOrder(state.order); state.ang.reverse(); state.ang2.reverse();
  setOrderSelect(state.order); buildRows(); update();
}

// Lektion und Übungsaufgabe schließen sich gegenseitig aus (beide nutzen die Ziellage im 3D-Bild).
const lessons = createLessonEngine({ update, syncRows, buildRows, stopAnim, setAll, setOrderSelect, swapOrder, onLessonStart: () => { quiz.end(); scenarios.toStandard(); } }, LESSONS);
const quiz = createQuiz({ update, setAll, setEditorLock, leaveLesson: () => { lessons.leave(); scenarios.toStandard(); }, tolerance: () => lessons.tolerance() });
// Szenarien: Lektion und Übung laufen nur in der Standardansicht (s. Phase-5-Entscheidung)
const scenarios = createScenarios({ update, setAll, syncRows, buildRows, leaveLesson: () => lessons.leave(), endQuiz: () => quiz.end() });
/** Bilder für das Arbeitsblatt: aktuelle Ansicht bzw. eine vorgegebene Lage (danach stellt update() die Szene wieder her). */
function captureState(s) {
  if (!sceneReady()) return null;
  const fr = computeFrames(s);
  drawScene(fr.c, null, fr.Rt, fr.pA, fr.pL, s, 1, {}, { id: "standard" });
  return capture();
}
const tabs = createTabs({ lessonActive: () => lessons.active(), quizActive: () => quiz.active() });
const worksheet = createWorksheet({ update, captureState, captureCurrent: () => (sceneReady() ? capture() : null) });

const PRE = {
  z90: { order: "XYZ", ang: [0, 0, 90], p: [1, 0, 0], last: 2, lastG: 0, chain: false, extr: true },
  x90: { order: "XYZ", ang: [90, 0, 0], p: [0, 1, 0], last: 0, lastG: 0, chain: false, extr: true },
  gimbal: { order: "XYZ", ang: [30, 90, 40], p: [1, .5, .8], last: 1, lastG: 0, extr: false, chain: false, rings: true },
  nc: { order: "XYZ", ang: [90, 0, 90], p: [1, .5, .8], last: 2, lastG: 0, extr: true, chain: false },
  chain: { order: "ZYX", ang: [60, 0, 0], ang2: [0, 45, 0], p: [1, 0, 0], last: 1, lastG: 1, extr: true, chain: true, active: true }
};

/** Sprache setzen und alle Texte neu zeichnen. persist: Wahl in localStorage merken (nur bei Klick). */
function applyLang(l, persist) {
  state.lang = setLang(l);
  if (persist) storeLang(state.lang);
  document.documentElement.lang = state.lang;
  document.title = t("meta.title");
  applyStatic(document);
  document.querySelectorAll("#langSeg button").forEach(b => { b.textContent = b.dataset.lang.toUpperCase(); b.title = b.dataset.lang === "de" ? t("lang.de") : t("lang.en"); });
  relabelEditor();
  buildRows();
  lessons.render();
  quiz.render();
  scenarios.render();
  worksheet.render();
}

export function init() {
  ORDERS.forEach(o => $("#order").add(new Option(orderLabel(o), o)));
  const fromLink = decodeState(location.hash);
  Object.assign(state, fromLink);
  state.lang = resolveLang(fromLink.lang, loadStoredLang(), typeof navigator !== "undefined" ? navigator.languages || [navigator.language] : []);
  setOrderSelect(state.order);
  $("#langSeg").addEventListener("click", e => {
    const b = e.target.closest("button[data-lang]"); if (!b || !LANGS.includes(b.dataset.lang)) return;
    applyLang(b.dataset.lang, true); update();
  });
  $("#order").addEventListener("change", e => { state.order = e.target.value; state.prev = null; md.dirty = false; stopAnim(); buildRows(); update(); });
  document.querySelectorAll(".seg[data-key]").forEach(s => s.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const v = b.dataset.v, k = s.dataset.key;
    state[k] = v === "true" ? true : v === "false" ? false : v; state.prev = null; md.dirty = false; if (k === "unit") syncRows(); update();
  }));
  document.querySelectorAll("[data-chk]").forEach(el => { el.addEventListener("change", () => { state[el.dataset.chk] = el.checked; update(); }); });
  document.querySelectorAll("[data-p]").forEach(el => el.addEventListener("input", () => { const v = parseFloat(el.value); if (!isNaN(v)) { state.p[+el.dataset.p] = v; update(); } }));
  document.querySelectorAll("[data-pre]").forEach(b => b.addEventListener("click", () => setAll(JSON.parse(JSON.stringify(PRE[b.dataset.pre])))));
  $("#reset").addEventListener("click", () => setAll({ order: "XYZ", ang: [0, 0, 0], ang2: [25, 35, 0], p: [1, .5, .8], last: 0, lastG: 0, extr: true, active: true, chain: false, rings: false }));
  $("#play").addEventListener("click", () => { stopAnim(); play(); });
  $("#swap").addEventListener("click", swapOrder);
  // Rückrechnung: Lösung übernehmen (Event-Delegation, da der Bereich neu gezeichnet wird)
  $("#eulerOut").addEventListener("click", e => {
    const b = e.target.closest("button[data-sol]"); if (!b || !lastSols[+b.dataset.sol]) return;
    state.ang = lastSols[+b.dataset.sol].ang.map(a => Math.round(a * 1e6) / 1e6); state.prev = null; md.dirty = false; stopAnim(); syncRows(); update();
  });
  // Matrix-Editor
  buildEditor();
  applyLang(state.lang, false);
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
  $("#lessonSec").addEventListener("click", e => { const b = e.target.closest("button[data-lact]"); if (b && !b.disabled) { lessons.handle(b); tabs.placeLearn(); } });
  $("#lessonSec").addEventListener("change", e => { if (e.target.id === "ltol") lessons.onTolerance(e.target.value); });
  // Szenarien
  $("#scnSec").addEventListener("click", e => scenarios.onClick(e));
  // "input" kommt auch beim <select>; ein zusätzlicher "change"-Handler würde jeden Szenariowechsel doppelt ausführen.
  $("#scnSec").addEventListener("input", e => scenarios.onInput(e));
  // Arbeitsblatt
  $("#wsSec").addEventListener("click", e => worksheet.onClick(e));
  $("#worksheet").addEventListener("click", e => worksheet.onSheetClick(e));
  document.addEventListener("keydown", e => worksheet.onKey(e));
  // Übungsmodus
  $("#quizSec").addEventListener("click", e => { quiz.handle(e); tabs.placeLearn(); });
  $("#quizSec").addEventListener("change", e => quiz.onChange(e));
  $("#quizSec").addEventListener("keydown", e => quiz.onKey(e));
  syncPoint();
  initScene($("#view"));
  if (state.scn !== "standard") scenarios.enter(state.scn, true); // Szenario aus dem Link (Winkel aus dem Link bleiben)
  if (state.quiz) quiz.restore(state.quiz); // Aufgabe aus dem Link
  tabs.init(); // Reiter; eine laufende Aufgabe aus dem Link landet dabei im Reiter „Drehen“
  // Wird ein anderer Link im selben Tab geöffnet (nur der #-Teil ändert sich), neu laden.
  // replaceState beim eigenen Aktualisieren des Links löst kein hashchange aus.
  window.addEventListener("hashchange", () => location.reload());
  update();
}
