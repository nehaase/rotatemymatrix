/* Lektion Gimbal Lock: fünf Schritte mit Kardanringen (im Lektionssystem, siehe engine.js). */
import { mul, sub, maxAbs, dot, clamp1 } from "../math/matrix.js";
import { compose, rodrigues, DEG } from "../math/rotation.js";
import { ORDERS, eulerSolutions, pickNearest, isLock, wrapDeg, lockAngle } from "../math/euler.js";
import { ringAxes, mobility, missingAxis } from "../math/gimbal.js";
import { f, fmtAng, orderLabel } from "../ui/format.js";
import { prefersReducedMotion } from "../ui/motion.js";
import { state, rt } from "../ui/state.js";
import { t } from "../i18n/index.js";

const lockVal = () => lockAngle(state.order);
const curR = () => compose(state.order, state.ang, state.extr).R;
const axes = ang => ringAxes(state.order, ang, state.extr);

function animateAngle(app, i, target) {
  app.stopAnim();
  const from = state.ang[i], t0 = performance.now(), dur = prefersReducedMotion() ? 0 : 1800;
  (function st(now) {
    const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k * k * (3 - 2 * k);
    state.ang[i] = from + (target - from) * e; state.last = i; state.lastG = 0; app.syncRows(); app.update();
    if (k < 1) rt.tiltRAF = requestAnimationFrame(st); else rt.tiltRAF = 0;
  })(t0);
}
export function ensureLock(app) {
  if (!isLock(state.order, state.ang)) { state.ang[1] = lockVal(); state.last = 1; state.lastG = 0; app.syncRows(); }
}

/* Die drei Demonstrationen als reine Zustandsänderungen; sie liefern die Meldung (als Funktion, sprachunabhängig). */
export function tradeAction() {
  const la = axes(state.ang), par = dot(la.w[0], la.w[2]) > 0, R0 = curR(), d = 30;
  state.ang[0] = wrapDeg(state.ang[0] + d); state.ang[2] = wrapDeg(state.ang[2] + (par ? -d : d)); state.last = 0; state.lastG = 0;
  const dev = maxAbs(sub(curR(), R0));
  return () => t("lessons.gimbal.msgTrade", { dir: t(par ? "lessons.gimbal.dirDown" : "lessons.gimbal.dirUp"), dev: f(dev), what: t(par ? "lessons.gimbal.whatSum" : "lessons.gimbal.whatDiff") });
}
export function nudgeAction() {
  const before = state.ang.slice(), n = missingAxis(axes(before).w);
  const Rn = mul(rodrigues(n, 5 * DEG), curR());
  const best = pickNearest(eulerSolutions(Rn, state.order, state.extr), before);
  const dlt = best.ang.map((a, i) => Math.abs(wrapDeg(a - before[i])));
  state.ang = best.ang.map(a => Math.round(a * 1e6) / 1e6); state.last = 1; state.lastG = 0;
  const after = fmtAng(state.ang);
  return () => t("lessons.gimbal.msgNudge", { before: fmtAng(before), after, d1: dlt[0].toFixed(1), d2: dlt[1].toFixed(1), d3: dlt[2].toFixed(1) });
}
export function reorderAction() {
  const R = curR(), from = state.order; let best = null;
  ORDERS.filter(o => o !== from).forEach(o => {
    const sol = pickNearest(eulerSolutions(R, o, state.extr), [0, 0, 0]);
    const mid = sol.ang[1] * DEG, mob = o[0] === o[2] ? Math.abs(Math.sin(mid)) : Math.abs(Math.cos(mid));
    if (!best || mob > best.mob) best = { o, sol, mob };
  });
  state.order = best.o; state.ang = best.sol.ang.map(a => Math.round(a * 1e6) / 1e6); state.last = 0; state.lastG = 0; state.prev = null;
  const dev = maxAbs(sub(curR(), R)), ang = fmtAng(state.ang);
  return () => t("lessons.gimbal.msgReorder", { order: orderLabel(best.o), ang, dev: f(dev), mob: Math.round(best.mob * 100) });
}

const relockButton = () => (isLock(state.order, state.ang) ? "" :
  `<div class="lnav"><button class="btn" data-lact="extra" data-k="relock">${t("lessons.gimbal.relock", { deg: lockVal() })}</button></div>`);

export const gimbalLesson = {
  id: "gimbal",
  ringAxes: true,
  title: () => t("lessons.gimbal.title"),
  summary: () => t("lessons.gimbal.summary"),
  setup: { order: "XYZ", extr: false, rings: true },
  live: () => {
    const la = axes(state.ang.map(a => a * rt.kA)), mob = mobility(la.w), pct = Math.round(mob * 100);
    const a13 = Math.acos(clamp1(dot(la.w[0], la.w[2]))) / DEG, locked = isLock(state.order, state.ang);
    return `<div class="row" style="margin-top:14px"><span class="lbl">${t("lessons.gimbal.mobility")}</span><span class="meter${mob < .15 ? " low" : ""}"><span style="width:${pct}%"></span></span><span class="mono">${pct} %</span></div>
      <p class="note">${t("lessons.gimbal.angle13", { deg: a13.toFixed(1) })}${locked ? t("lessons.gimbal.angle13Lock") : ""}</p>`;
  },
  extra: { relock: api => { api.app.stopAnim(); ensureLock(api.app); } },
  steps: [
    { title: () => t("lessons.gimbal.s1.title"), text: () => t("lessons.gimbal.s1.text") },
    {
      title: () => t("lessons.gimbal.s2.title"), text: () => t("lessons.gimbal.s2.text", { deg: lockVal() }),
      hint: () => t("lessons.gimbal.s2.hint", { deg: lockVal() }),
      acts: [{ label: () => t("lessons.gimbal.s2.act", { deg: lockVal() }), run: api => animateAngle(api.app, 1, state.ang[1] < 0 && lockVal() ? -lockVal() : lockVal()) }],
      goal: (fr, s) => isLock(s.order, s.ang),
      progress: () => t("lessons.gimbal.s2.progress", { deg: Math.abs(Math.abs(state.ang[1]) - lockVal()).toFixed(0) }),
      solution: () => ({ ang: [state.ang[0], lockVal(), state.ang[2]] })
    },
    {
      title: () => t("lessons.gimbal.s3.title"), text: () => t("lessons.gimbal.s3.text", { deg: lockVal() }),
      onEnter: api => ensureLock(api.app),
      acts: [{ label: () => t("lessons.gimbal.s3.act"), run: api => { api.app.stopAnim(); ensureLock(api.app); api.say(tradeAction()); api.app.syncRows(); } }],
      goal: "action", live: relockButton
    },
    {
      title: () => t("lessons.gimbal.s4.title"), text: () => t("lessons.gimbal.s4.text"),
      onEnter: api => ensureLock(api.app), missingAxis: true,
      acts: [{ label: () => t("lessons.gimbal.s4.act"), run: api => { api.app.stopAnim(); api.say(nudgeAction()); api.app.syncRows(); } }],
      goal: "action", live: relockButton
    },
    {
      title: () => t("lessons.gimbal.s5.title"), text: () => t("lessons.gimbal.s5.text"),
      acts: [{ label: () => t("lessons.gimbal.s5.act"), run: api => { api.app.stopAnim(); api.say(reorderAction()); api.app.setOrderSelect(state.order); api.app.buildRows(); } }],
      goal: "action"
    }
  ]
};
