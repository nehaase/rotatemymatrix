/* Lektion Gimbal Lock: fünf Schritte mit Kardanringen.
   Die App reicht ihre Funktionen (update, syncRows, …) über createGimbalLesson(app) herein. */
import { mul, sub, maxAbs, dot, clamp1 } from "../math/matrix.js";
import { compose, rodrigues, DEG } from "../math/rotation.js";
import { ORDERS, eulerSolutions, pickNearest, isLock, wrapDeg, lockAngle } from "../math/euler.js";
import { ringAxes, mobility, missingAxis } from "../math/gimbal.js";
import { f, fmtAng, orderLabel } from "../ui/format.js";
import { state, rt, $ } from "../ui/state.js";
import { t } from "../i18n/index.js";

/* msg ist eine Funktion, damit die Meldung nach einem Sprachwechsel in der neuen Sprache erscheint. */
export const lesson = { step: -1, msg: null };

export function createGimbalLesson(app) {
  const lockVal = () => lockAngle(state.order);
  const curR = () => compose(state.order, state.ang, state.extr).R;
  const axes = ang => ringAxes(state.order, ang, state.extr);

  const LESSON = [
    { t: () => t("lesson.s1.title"), body: () => t("lesson.s1.body"), acts: [] },
    { t: () => t("lesson.s2.title"), body: () => t("lesson.s2.body", { deg: lockVal() }), acts: [["tilt", () => t("lesson.s2.act", { deg: lockVal() })]] },
    { t: () => t("lesson.s3.title"), body: () => t("lesson.s3.body", { deg: lockVal() }), acts: [["trade", () => t("lesson.s3.act")]] },
    { t: () => t("lesson.s4.title"), body: () => t("lesson.s4.body"), acts: [["nudge", () => t("lesson.s4.act")]] },
    { t: () => t("lesson.s5.title"), body: () => t("lesson.s5.body"), acts: [["reorder", () => t("lesson.s5.act")]] }
  ];

  function render() {
    const el = $("#lesson"), s = lesson.step;
    if (s < 0) { el.innerHTML = `<p class="note" style="margin-top:0">${t("lesson.intro")}</p><div class="lnav"><button class="btn" data-lact="start">${t("lesson.start")}</button></div>`; return; }
    const L = LESSON[s];
    el.innerHTML = `<p class="lstep">${t("lesson.stepOf", { n: s + 1, total: LESSON.length })}</p><h2 style="margin:0 0 4px">${L.t()}</h2>${L.body()}
      <div class="lnav">${L.acts.map(([k, lab]) => `<button class="btn" data-lact="${k}">${lab()}</button>`).join("")}</div>
      <div class="lnav"><button class="btn" data-lact="prev" ${s === 0 ? "disabled" : ""}>${t("lesson.prev")}</button>${s < LESSON.length - 1 ? `<button class="btn" data-lact="next">${t("lesson.next")}</button>` : ""}<button class="btn" data-lact="end">${t("lesson.end")}</button></div>`;
  }

  function drawLive() {
    const live = $("#lessonLive");
    if (lesson.step < 0) { live.innerHTML = ""; return; }
    const la = axes(state.ang.map(a => a * rt.kA)), mob = mobility(la.w), pct = Math.round(mob * 100);
    const a13 = Math.acos(clamp1(dot(la.w[0], la.w[2]))) * 180 / Math.PI, locked = isLock(state.order, state.ang);
    let h = `<div class="row" style="margin-top:14px"><span class="lbl">${t("lesson.mobility")}</span><span class="meter${mob < .15 ? " low" : ""}"><span style="width:${pct}%"></span></span><span class="mono">${pct} %</span></div>
      <p class="note">${t("lesson.angle13", { deg: a13.toFixed(1) })}${locked ? t("lesson.angle13Lock") : ""}</p>`;
    if (lesson.step === 1) h += `<p class="note ${locked ? "good" : ""}">${locked ? t("lesson.done") : t("lesson.toGo", { deg: Math.abs(Math.abs(state.ang[1]) - lockVal()).toFixed(0) })}</p>`;
    if (lesson.step >= 2 && lesson.step <= 3 && !locked) h += `<div class="lnav"><button class="btn" data-lact="relock">${t("lesson.relock", { deg: lockVal() })}</button></div>`;
    if (lesson.msg) h += `<p class="note">${lesson.msg()}</p>`;
    live.innerHTML = h;
  }

  function animateAngle(i, target) {
    app.stopAnim(); const from = state.ang[i], t0 = performance.now();
    (function st(t) {
      const k = Math.min(1, (t - t0) / 1800), e = k * k * (3 - 2 * k);
      state.ang[i] = from + (target - from) * e; state.last = i; state.lastG = 0; app.syncRows(); app.update();
      if (k < 1) rt.tiltRAF = requestAnimationFrame(st); else rt.tiltRAF = 0;
    })(t0);
  }
  function ensureLock() { if (!isLock(state.order, state.ang)) { state.ang[1] = lockVal(); state.last = 1; state.lastG = 0; app.syncRows(); } }

  function action(k) {
    const s = lesson.step;
    if (k === "start") { lesson.step = 0; lesson.msg = null; app.setAll({ order: "XYZ", extr: false, active: true, chain: false, rings: true, arc: true, ang: [0, 0, 0], last: 0, lastG: 0 }); render(); return; }
    if (k === "end") { lesson.step = -1; lesson.msg = null; app.stopAnim(); render(); app.update(); return; }
    if (k === "next" || k === "prev") {
      app.stopAnim(); lesson.step = Math.max(0, Math.min(LESSON.length - 1, s + (k === "next" ? 1 : -1))); lesson.msg = null;
      if (lesson.step === 2 || lesson.step === 3) ensureLock(); render(); app.update(); return;
    }
    if (k === "tilt") { lesson.msg = null; animateAngle(1, state.ang[1] < 0 && lockVal() ? -lockVal() : lockVal()); return; }
    if (k === "relock") { app.stopAnim(); lesson.msg = null; ensureLock(); app.update(); return; }
    if (k === "trade") {
      app.stopAnim(); ensureLock();
      const la = axes(state.ang), par = dot(la.w[0], la.w[2]) > 0, R0 = curR(), d = 30;
      state.ang[0] = wrapDeg(state.ang[0] + d); state.ang[2] = wrapDeg(state.ang[2] + (par ? -d : d)); state.last = 0; state.lastG = 0;
      const dev = maxAbs(sub(curR(), R0)); app.syncRows();
      lesson.msg = () => t("lesson.msgTrade", { dir: t(par ? "lesson.dirDown" : "lesson.dirUp"), dev: f(dev), what: t(par ? "lesson.whatSum" : "lesson.whatDiff") });
      app.update(); return;
    }
    if (k === "nudge") {
      app.stopAnim();
      const before = state.ang.slice(), la = axes(before), n = missingAxis(la.w);
      const Rn = mul(rodrigues(n, 5 * DEG), curR());
      const best = pickNearest(eulerSolutions(Rn, state.order, state.extr), before);
      const dlt = best.ang.map((a, i) => Math.abs(wrapDeg(a - before[i])));
      state.ang = best.ang.map(a => Math.round(a * 1e6) / 1e6); state.last = 1; state.lastG = 0; app.syncRows();
      const after = fmtAng(state.ang);
      lesson.msg = () => t("lesson.msgNudge", { before: fmtAng(before), after, d1: dlt[0].toFixed(1), d2: dlt[1].toFixed(1), d3: dlt[2].toFixed(1) });
      app.update(); return;
    }
    if (k === "reorder") {
      app.stopAnim();
      const R = curR(), from = state.order; let best = null;
      ORDERS.filter(o => o !== from).forEach(o => {
        const sol = pickNearest(eulerSolutions(R, o, state.extr), [0, 0, 0]);
        const mid = sol.ang[1] * DEG, mob = o[0] === o[2] ? Math.abs(Math.sin(mid)) : Math.abs(Math.cos(mid));
        if (!best || mob > best.mob) best = { o, sol, mob };
      });
      state.order = best.o; state.ang = best.sol.ang.map(a => Math.round(a * 1e6) / 1e6); state.last = 0; state.lastG = 0; state.prev = null;
      app.setOrderSelect(state.order); app.buildRows();
      const dev = maxAbs(sub(curR(), R));
      const ang = fmtAng(state.ang);
      lesson.msg = () => t("lesson.msgReorder", { order: orderLabel(best.o), ang, dev: f(dev), mob: Math.round(best.mob * 100) });
      app.update(); return;
    }
  }

  return { render, drawLive, action };
}
