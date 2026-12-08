/* Allgemeines Lektionssystem.

   Eine Lektion: { id, title(), summary(), setup, steps, ringAxes?, live?(frames), extra? }
   Ein Schritt:  { title(), text(), hint?(), setup?, onEnter?(api), acts?, target?(), goal?, progress?(frames),
                   solution?, live?(frames), missingAxis? }
   - setup:   Zustands-Patch beim Betreten des Schritts (Lektion: zusätzlich zu BASE beim Start)
   - target:  Ziellage (Matrix in A). Geprüft wird der Drehwinkel zwischen Ist- und Ziellage, nicht die Winkel.
   - goal:    (frames, state, tol) => bool, zusätzlich zur Ziellage; oder "action" = eine Aktion des Schritts wurde ausgeführt
   - solution: Zustands-Patch, der das Ziel erfüllt („Lösung zeigen“ und Tests)
   - acts:    [{ label(), run(api) }] Buttons des Schritts; api = { app, say(fn) }
   Ohne target und goal ist ein Schritt reiner Text, „Weiter“ ist dann sofort möglich. */
import { t } from "../i18n/index.js";
import { rotationAngle } from "../math/compare.js";
import { DEG } from "../math/rotation.js";
import { state, $ } from "../ui/state.js";
import { loadProgress, saveProgress, recordStep, markDone, resetProgress, setTol } from "./progress.js";

/** Ausgangszustand jeder Lektion; die Lektion ergänzt ihn mit setup. */
export const BASE = {
  order: "XYZ", extr: true, active: true, chain: false, rings: false, steps: false, arc: true, proj: true, unit: "deg",
  ang: [0, 0, 0], ang2: [0, 0, 0], p: [1, .5, .8], last: 0, lastG: 0
};
const clone = o => JSON.parse(JSON.stringify(o));
const patchOf = x => (typeof x === "function" ? x() : x);

export const hasGoal = step => !!(step.target || step.goal);

/** Prüft einen Schritt. Rein, damit testbar. dev = Drehwinkel zur Ziellage in Grad (oder null). */
export function checkStep(step, frames, st, tol, acted) {
  let ok = true, dev = null;
  if (step.target) { dev = rotationAngle(frames.Rt, step.target()) / DEG; ok = dev <= tol; }
  if (step.goal === "action") ok = ok && !!acted;
  else if (step.goal) ok = ok && !!step.goal(frames, st, tol);
  const has = hasGoal(step);
  return { has, ok: has ? ok : true, dev };
}

export function createLessonEngine(app, lessons) {
  let progress = loadProgress();
  let ses = null;            // { lesson, step, met[], acted[], hint, msg }
  let confirmReset = false, flash = null, lastStatus = null;
  const api = { app, say: fn => { if (ses) ses.msg = fn; } };
  const cur = () => (ses ? ses.lesson.steps[ses.step] : null);
  const save = () => saveProgress(progress);

  function enterStep(i) {
    const L = ses.lesson, S = L.steps[i];
    app.stopAnim();
    ses.step = i; ses.hint = false; ses.msg = null; lastStatus = null;
    const patch = patchOf(S.setup);
    if (patch) app.setAll(clone(patch));
    if (S.onEnter) S.onEnter(api);
    progress = recordStep(progress, L.id, i + 1); save();
    render(true);
  }
  function start(id) {
    const L = lessons.find(l => l.id === id); if (!L) return;
    if (app.onLessonStart) app.onLessonStart();
    ses = { lesson: L, step: 0, met: [], acted: [], hint: false, msg: null };
    flash = null; confirmReset = false;
    app.setAll(clone({ ...BASE, ...patchOf(L.setup) }));
    enterStep(0);
  }
  function close(done) {
    app.stopAnim();
    if (done) { progress = markDone(progress, ses.lesson.id, ses.lesson.steps.length); save(); flash = ses.lesson.id; }
    ses = null; lastStatus = null;
    render(true);
  }

  /* ---------- Darstellung ---------- */
  function badge(L) {
    const e = progress.lessons[L.id];
    if (e && e.done) return `<span class="lbadge done">✓ ${t("lessons.ui.stateDone")}</span>`;
    if (e && e.best > 0) return `<span class="lbadge part">${t("lessons.ui.statePart", { best: e.best, total: L.steps.length })}</span>`;
    return `<span class="lbadge">${t("lessons.ui.stateNew")}</span>`;
  }
  function renderOverview() {
    const done = lessons.filter(L => progress.lessons[L.id] && progress.lessons[L.id].done).length;
    const fl = flash && lessons.find(L => L.id === flash);
    let h = `<p class="note" style="margin-top:0">${t("lessons.ui.intro")}</p>`;
    if (fl) h += `<p class="note good" role="status">${t("lessons.ui.finished", { title: fl.title() })}</p>`;
    h += `<p class="lcount" tabindex="-1">${t("lessons.ui.count", { done, total: lessons.length })}</p><ol class="llist">`;
    lessons.forEach(L => {
      const e = progress.lessons[L.id], again = e && (e.done || e.best > 0);
      h += `<li><div class="linfo"><b>${L.title()}</b> ${badge(L)}<br><span class="lsum">${L.summary()}</span></div>
        <button class="btn" data-lact="open" data-id="${L.id}">${t(again ? "lessons.ui.again" : "lessons.ui.start")}</button></li>`;
    });
    h += `</ol><div class="row" style="margin-top:12px"><label class="lbl" for="ltol">${t("lessons.ui.tolerance")}</label>
      <span class="pt"><input type="number" id="ltol" min="0.5" max="20" step="0.5" value="${progress.tol}"> °</span>
      <button class="btn" data-lact="reset">${t("lessons.ui.reset")}</button></div>`;
    if (confirmReset) h += `<div class="warn" role="alert">${t("lessons.ui.resetConfirm")}<div class="lnav"><button class="btn" data-lact="resetYes">${t("lessons.ui.resetYes")}</button><button class="btn" data-lact="resetNo">${t("lessons.ui.resetNo")}</button></div></div>`;
    return h;
  }
  function renderStep() {
    const L = ses.lesson, S = cur(), n = ses.step, last = n === L.steps.length - 1;
    let h = `<p class="lstep">${t("lessons.ui.stepOf", { lesson: L.title(), n: n + 1, total: L.steps.length })}</p>
      <h3 class="ltitle" tabindex="-1">${S.title()}</h3>${S.text()}`;
    if (S.target) h += `<p class="note">${t("lessons.ui.targetNote")}</p>`;
    if (S.acts && S.acts.length) h += `<div class="lnav">${S.acts.map((a, k) => `<button class="btn" data-lact="act" data-k="${k}">${a.label()}</button>`).join("")}</div>`;
    h += `<p class="lgoal" id="lgoal" role="status"></p>`;
    if (S.hint) {
      h += `<div class="lnav"><button class="btn" data-lact="hint" aria-expanded="${ses.hint}">${t("lessons.ui.hint")}</button>${ses.hint && S.solution ? `<button class="btn" data-lact="solve">${t("lessons.ui.solve")}</button>` : ""}</div>`;
      if (ses.hint) h += `<div class="note">${S.hint()}</div>`;
    }
    h += `<div class="lnav"><button class="btn" data-lact="prev" ${n === 0 ? "disabled" : ""}>${t("lessons.ui.prev")}</button>
      <button class="btn" id="lnext" data-lact="${last ? "finish" : "next"}" ${hasGoal(S) && !ses.met[n] ? "disabled" : ""}>${t(last ? "lessons.ui.finish" : "lessons.ui.next")}</button>
      <button class="btn" data-lact="overview">${t("lessons.ui.overview")}</button></div>`;
    return h;
  }
  function render(focus) {
    const el = $("#lesson"); if (!el) return;
    el.innerHTML = ses ? renderStep() : renderOverview();
    lastStatus = null;
    if (focus) { const f = el.querySelector(ses ? ".ltitle" : ".lcount"); if (f) f.focus({ preventScroll: true }); }
    app.update();
  }

  /** Nach jeder Neuberechnung: Ziel prüfen, Rückmeldung zeichnen. */
  function onUpdate(frames) {
    const live = $("#lessonLive");
    if (!ses) { if (live) live.innerHTML = ""; return; }
    const L = ses.lesson, S = cur(), n = ses.step;
    const r = checkStep(S, frames, state, progress.tol, ses.acted[n]);
    if (r.has && r.ok) ses.met[n] = true;
    const next = $("#lnext"); if (next) next.disabled = r.has && !ses.met[n];
    // Statuszeile nur bei Wechsel neu setzen, damit Screenreader nicht bei jeder Reglerbewegung ansagen
    const status = !r.has ? "" : r.ok ? "✓ " + t("lessons.ui.met") : ses.met[n] ? t("lessons.ui.metBefore") : t("lessons.ui.notMet");
    const g = $("#lgoal");
    if (g && status !== lastStatus) { g.textContent = status; g.className = "lgoal" + (r.ok && r.has ? " good" : ""); lastStatus = status; }
    let h = "";
    if (r.dev !== null) h += `<p class="note">${t("lessons.ui.deviation", { deg: r.dev.toFixed(1), tol: progress.tol })}</p>`;
    if (!r.ok && S.goal === "action") h += `<p class="note">${t("lessons.ui.actionGoal")}</p>`;
    else if (!r.ok && S.progress) h += `<p class="note">${S.progress(frames)}</p>`;
    if (L.live) h += L.live(frames, ses.step);
    if (S.live) h += S.live(frames);
    if (ses.msg) h += `<p class="note">${ses.msg()}</p>`;
    if (live) live.innerHTML = h;
  }

  /** Klick in den Lektionsbereich (Event-Delegation). */
  function handle(b) {
    const k = b.dataset.lact, S = cur();
    if (k === "open") return start(b.dataset.id);
    if (k === "reset") { confirmReset = true; flash = null; return render(); }
    if (k === "resetNo") { confirmReset = false; return render(); }
    if (k === "resetYes") { confirmReset = false; progress = resetProgress(progress); save(); return render(true); }
    if (!ses) return;
    const n = ses.step, L = ses.lesson;
    if (k === "prev" && n > 0) return enterStep(n - 1);
    if (k === "next" && n < L.steps.length - 1 && (!hasGoal(S) || ses.met[n])) return enterStep(n + 1);
    if (k === "finish") return close(true);
    if (k === "overview") return close(false);
    if (k === "hint") { ses.hint = !ses.hint; return render(); }
    if (k === "solve" && S.solution) { app.setAll(clone(patchOf(S.solution))); api.say(() => t("lessons.ui.solved")); return app.update(); }
    if (k === "act" && S.acts && S.acts[+b.dataset.k]) { ses.acted[n] = true; S.acts[+b.dataset.k].run(api); return app.update(); }
    if (k === "extra" && L.extra && L.extra[b.dataset.k]) { L.extra[b.dataset.k](api); return app.update(); }
  }
  function onTolerance(v) { progress = setTol(progress, parseFloat(v)); save(); app.update(); }

  /** Was die 3D-Szene für die aktuelle Lektion zeigen soll. */
  function sceneOptions() {
    const S = cur();
    return { target: S && S.target ? S.target() : null, ringAxes: !!(ses && ses.lesson.ringAxes), missingAxis: !!(S && S.missingAxis) };
  }

  /** Laufende Lektion verlassen (z. B. wenn eine Übungsaufgabe startet). */
  function leave() { if (ses) close(false); }

  return { render, onUpdate, handle, onTolerance, sceneOptions, leave, active: () => !!ses, tolerance: () => progress.tol };
}
