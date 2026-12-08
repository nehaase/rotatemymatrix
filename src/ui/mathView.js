/* Rechenpanel: Einzelmatrizen, Gesamtmatrix, Kette, Punktumrechnung, Eigenschaften, Rückrechnung. */
import { tr, det, inv, mul, sub, maxAbs, I3 } from "../math/matrix.js";
import { quat, axisAngle } from "../math/rotation.js";
import { eulerSolutions, isLock } from "../math/euler.js";
import { selfTest } from "../math/selftest.js";
import { t } from "../i18n/index.js";
import { f, sci, mat, vec, angTxt, angNum, orderLabel } from "./format.js";
import { state, rt, OPEN, $ } from "./state.js";

let TESTS = null;
const tests = () => TESTS || (TESTS = selfTest());

function angleBlock(c, angs, sym, order) {
  let h = "";
  order.split("").forEach((a, i) => {
    h += `<div class="eq"><span>${t("math.angleLine", { a: a.toLowerCase(), sym, n: i + 1, val: angTxt(angs[i], state.unit) })}</span>${mat(c.Rs[i])}</div>`;
  });
  return h;
}
function productText(order, sym) {
  const o = order.split(""), Rn = i => `R<sub>${o[i].toLowerCase()}</sub>(${sym}<sub>${i + 1}</sub>)`;
  return state.extr ? `${Rn(2)} · ${Rn(1)} · ${Rn(0)}` : `${Rn(0)} · ${Rn(1)} · ${Rn(2)}`;
}
export const modeName = extr => t(extr ? "settings.extrinsic" : "settings.intrinsic");

export function drawMath(c, c2, Rt, pA, pB, pC, opts = {}) {
  const chain = !!c2, active = state.active, ang = state.ang.map(a => a * rt.kA), ang2 = state.ang2.map(a => a * rt.kA);
  const R = c.R, RT = tr(R), mid = state.order[1], proper = state.order[0] === state.order[2];
  const where = t(proper ? "math.lockProper" : "math.lockTB");
  const Rk = Rt, d = det(Rk), e1 = maxAbs(sub(mul(tr(Rk), Rk), I3())), e2 = maxAbs(sub(inv(Rk), tr(Rk)));
  const q = quat(Rk), aa = axisAngle(q);
  const T = tests(), tOk = T.every(Boolean);
  const nm = chain ? "R<sub>AB</sub>" : "R";
  let h = `<h2>${t(chain ? "math.singleAB" : "math.single")}</h2>`;
  h += angleBlock(c, ang, "θ", state.order);
  h += `<h2 style="margin-top:16px">${t("math.total", { nm })}</h2><div class="eq"><span>${nm} = ${productText(state.order, "θ")}</span></div><div class="eq">${mat(R, true)}</div>
    <p class="note">${t(state.extr ? "math.howExtr" : "math.howIntr")}<br>${t("math.columns")}</p>`;
  if (state.prev && !chain) h += `<div class="eq"><span>${t("math.prev")}</span>${mat(state.prev)}<span class="chk">${t("math.prevDev", { v: f(maxAbs(sub(R, state.prev))) })}</span></div>`;
  if (isLock(state.order, state.ang)) h += `<div class="warn">${t("math.lock", { tag: chain ? " (A→B)" : "", mid: mid.toLowerCase(), where })}</div>`;
  if (chain) {
    h += `<h2 style="margin-top:16px">${t("math.chainTitle")}</h2>`;
    h += angleBlock(c2, ang2, "φ", state.order);
    h += `<div class="eq"><span>R<sub>BC</sub> = ${productText(state.order, "φ")}</span></div><div class="eq">${mat(c2.R, true)}</div>
      <p class="note">${t("math.chainCols")}</p>`;
    h += `<h2 style="margin-top:16px">${t("math.chainHead")}</h2>
      <div class="eq">${mat(R)}·${mat(c2.R)}=${mat(Rt, true)}</div>
      <p class="note">${t("math.chainNote")}</p>`;
    if (isLock(state.order, state.ang2)) h += `<div class="warn">${t("math.lockBC", { where })}</div>`;
  }
  const row = (lab, M, vin, vout) => `<div class="eq"><span>${lab}</span>${mat(M)}·${vec(vin)}=${vec(vout)}</div>`;
  // Im Kameraszenario steht die Punktumrechnung (mit Translation) im Szenariobereich
  if (!opts.hidePoint) h += `<h2 style="margin-top:16px">${t("math.pointTitle")}</h2>`;
  if (opts.hidePoint) { /* nichts */ } else if (!chain) {
    h += `<p class="note">${t(active ? "math.pActive" : "math.pPassive")}</p>`;
    h += row("p<sub>A</sub> = R · p<sub>B</sub>", R, pB, pA) + row("p<sub>B</sub> = Rᵀ · p<sub>A</sub>", RT, pA, pB);
  } else if (active) {
    h += `<p class="note">${t("math.pChainActive")}</p>`;
    h += row("p<sub>B</sub> = R<sub>BC</sub> · p<sub>C</sub>", c2.R, pC, pB) + row("p<sub>A</sub> = R<sub>AB</sub> · p<sub>B</sub>", R, pB, pA) + row("p<sub>C</sub> = R<sub>AC</sub>ᵀ · p<sub>A</sub>", tr(Rt), pA, pC);
  } else {
    h += `<p class="note">${t("math.pChainPassive")}</p>`;
    h += row("p<sub>B</sub> = R<sub>AB</sub>ᵀ · p<sub>A</sub>", RT, pA, pB) + row("p<sub>C</sub> = R<sub>BC</sub>ᵀ · p<sub>B</sub>", tr(c2.R), pB, pC) + row("p<sub>A</sub> = R<sub>AC</sub> · p<sub>C</sub>", Rt, pC, pA);
  }
  h += `<h2 style="margin-top:16px">${t(chain ? "math.propsAC" : "math.props")}</h2>
    <div class="checks"><span class="chk ${e1 < 1e-9 ? "ok" : ""}">max |RᵀR − I| = ${sci(e1)}</span><span class="chk ${Math.abs(d - 1) < 1e-9 ? "ok" : ""}">det R = ${d.toFixed(6)}</span><span class="chk ${e2 < 1e-9 ? "ok" : ""}">max |R⁻¹ − Rᵀ| = ${sci(e2)}</span><span class="chk ${tOk ? "ok" : ""}">${t("math.selftest", { ok: T.filter(Boolean).length, n: T.length })}</span></div>
    <details data-key="quat"><summary>${t("math.quat")}${chain ? " (R<sub>AC</sub>)" : ""}</summary>
      <p class="mono">${t("math.quatBody", { q: q.map(f).join(", "), n: aa.axis.map(f).join(", "), deg: (aa.angle * 180 / Math.PI).toFixed(2), rad: aa.angle.toFixed(3) })}</p></details>`;
  $("#math").innerHTML = h;
  $("#math").querySelectorAll("details[data-key]").forEach(el => { el.open = !!OPEN[el.dataset.key]; el.addEventListener("toggle", () => { OPEN[el.dataset.key] = el.open; }); });
  $("#plabel").innerHTML = t(chain ? (active ? "angles.pointC" : "angles.pointA") : (active ? "angles.pointB" : "angles.pointA"));
}

/** Zeichnet die Rückrechnung und liefert die Lösungen (für die Übernehmen-Buttons). */
export function drawEuler(Rt) {
  const sols = eulerSolutions(Rt, state.order, state.extr);
  const can = !state.chain;
  let h = `<p class="note" style="margin-top:0">${t(state.chain ? "euler.introChain" : "euler.introSingle", { order: orderLabel(state.order), mode: modeName(state.extr) })}</p>`;
  sols.forEach((s, n) => { h += `<div class="sol"><span class="mono">${sols.length > 1 ? t("euler.solution", { n: n + 1 }) : ""}θ = (${s.ang.map(a => angNum(a, state.unit)).join(", ")})</span>${can ? `<button class="btn" data-sol="${n}">${t("euler.apply")}</button>` : ""}</div>`; });
  if (sols[0].gimbal) h += `<div class="warn">${t("euler.gimbal")}</div>`;
  else h += `<p class="note">${t("euler.two")}</p>`;
  if (!can) h += `<p class="note">${t("euler.chainNote")}</p>`;
  $("#eulerOut").innerHTML = h;
  return sols;
}
