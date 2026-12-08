/* Rechenpanel: Einzelmatrizen, Gesamtmatrix, Kette, Punktumrechnung, Eigenschaften, Rückrechnung. */
import { tr, det, inv, mul, sub, maxAbs, I3 } from "../math/matrix.js";
import { quat, axisAngle } from "../math/rotation.js";
import { eulerSolutions, isLock } from "../math/euler.js";
import { selfTest } from "../math/selftest.js";
import { f, sci, mat, vec, angTxt, angNum, orderLabel } from "./format.js";
import { state, rt, OPEN, $ } from "./state.js";

let TESTS = null;
const tests = () => TESTS || (TESTS = selfTest());

function angleBlock(c, angs, sym, order) {
  let h = "";
  order.split("").forEach((a, i) => { h += `<div class="eq"><span>R<sub>${a.toLowerCase()}</sub>(${sym}<sub>${i + 1}</sub>) mit ${sym}<sub>${i + 1}</sub> = ${angTxt(angs[i], state.unit)}</span>${mat(c.Rs[i])}</div>`; });
  return h;
}
function productText(order, sym) {
  const o = order.split(""), Rn = i => `R<sub>${o[i].toLowerCase()}</sub>(${sym}<sub>${i + 1}</sub>)`;
  return state.extr ? `${Rn(2)} · ${Rn(1)} · ${Rn(0)}` : `${Rn(0)} · ${Rn(1)} · ${Rn(2)}`;
}

export function drawMath(c, c2, Rt, pA, pB, pC) {
  const chain = !!c2, active = state.active, ang = state.ang.map(a => a * rt.kA), ang2 = state.ang2.map(a => a * rt.kA);
  const how = state.extr ? "Extrinsisch: Die Drehung um θ₁ steht ganz rechts und wirkt zuerst, jeder weitere Faktor kommt links dazu und dreht um die festen Achsen von A."
    : "Intrinsisch: Die Faktoren stehen in Drehreihenfolge von links nach rechts, jede Drehung erfolgt um die bereits mitgedrehte Achse.";
  const R = c.R, RT = tr(R), mid = state.order[1], proper = state.order[0] === state.order[2];
  const Rk = Rt, d = det(Rk), e1 = maxAbs(sub(mul(tr(Rk), Rk), I3())), e2 = maxAbs(sub(inv(Rk), tr(Rk)));
  const q = quat(Rk), aa = axisAngle(q);
  const T = tests(), tOk = T.every(Boolean);
  const nm = chain ? "R<sub>AB</sub>" : "R";
  let h = `<h2>Einzelmatrizen${chain ? " von R<sub>AB</sub>" : ""}</h2>`;
  h += angleBlock(c, ang, "θ", state.order);
  h += `<h2 style="margin-top:16px">Gesamtmatrix ${nm}</h2><div class="eq"><span>${nm} = ${productText(state.order, "θ")}</span></div><div class="eq">${mat(R, true)}</div>
    <p class="note">${how}<br>Die Spalten sind die Achsen <b class="axx">x′</b>, <b class="axy">y′</b>, <b class="axz">z′</b> von B in Koordinaten von A, im 3D-Bild als kräftige Pfeile zu sehen.</p>`;
  if (state.prev && !chain) h += `<div class="eq"><span>Vorherige Matrix</span>${mat(state.prev)}<span class="chk">größte Abweichung: ${f(maxAbs(sub(R, state.prev)))}</span></div>`;
  if (isLock(state.order, state.ang)) h += `<div class="warn"><b>Gimbal Lock${chain ? " (A→B)" : ""}:</b> Der mittlere Winkel (${mid.toLowerCase()}) steht bei ${proper ? "0° bzw. 180°" : "±90°"}. Die erste und dritte Drehachse fallen zusammen, θ<sub>1</sub> und θ<sub>3</sub> bewirken dann (fast) dieselbe Drehung und ein Freiheitsgrad geht verloren.</div>`;
  if (chain) {
    h += `<h2 style="margin-top:16px">System C relativ zu B: R<sub>BC</sub></h2>`;
    h += angleBlock(c2, ang2, "φ", state.order);
    h += `<div class="eq"><span>R<sub>BC</sub> = ${productText(state.order, "φ")}</span></div><div class="eq">${mat(c2.R, true)}</div>
      <p class="note">Die Spalten von R<sub>BC</sub> sind die Achsen von C in Koordinaten von B.</p>`;
    h += `<h2 style="margin-top:16px">Kette: R<sub>AC</sub> = R<sub>AB</sub> · R<sub>BC</sub></h2>
      <div class="eq">${mat(R)}·${mat(c2.R)}=${mat(Rt, true)}</div>
      <p class="note">Die Spalten von R<sub>AC</sub> sind die Achsen <b class="axx">x″</b>, <b class="axy">y″</b>, <b class="axz">z″</b> von C in Koordinaten von A. Die Reihenfolge ist wichtig: R<sub>BC</sub> · R<sub>AB</sub> würde etwas anderes ergeben.</p>`;
    if (isLock(state.order, state.ang2)) h += `<div class="warn"><b>Gimbal Lock (B→C):</b> Der mittlere Winkel φ<sub>2</sub> steht bei ${proper ? "0° bzw. 180°" : "±90°"}.</div>`;
  }
  const row = (lab, M, vin, vout) => `<div class="eq"><span>${lab}</span>${mat(M)}·${vec(vin)}=${vec(vout)}</div>`;
  h += `<h2 style="margin-top:16px">Koordinatentransformation von p</h2>`;
  if (!chain) {
    h += `<p class="note">${active ? "Aktiv: p ist der Punkt am Körper (Koordinaten in B). Seine Lage in A ergibt sich mit R." : "Passiv: p ist ein fester Punkt im Raum (Koordinaten in A). Das System B dreht sich, die Koordinaten in B ergeben sich mit Rᵀ."}</p>`;
    h += row("p<sub>A</sub> = R · p<sub>B</sub>", R, pB, pA) + row("p<sub>B</sub> = Rᵀ · p<sub>A</sub>", RT, pA, pB);
  } else if (active) {
    h += `<p class="note">Aktiv: p ist der Punkt am Körper (Koordinaten in C). Er wird Schritt für Schritt nach B und nach A umgerechnet.</p>`;
    h += row("p<sub>B</sub> = R<sub>BC</sub> · p<sub>C</sub>", c2.R, pC, pB) + row("p<sub>A</sub> = R<sub>AB</sub> · p<sub>B</sub>", R, pB, pA) + row("p<sub>C</sub> = R<sub>AC</sub>ᵀ · p<sub>A</sub>", tr(Rt), pA, pC);
  } else {
    h += `<p class="note">Passiv: p ist ein fester Punkt im Raum (Koordinaten in A). Die Koordinaten in B und C ergeben sich mit den transponierten Matrizen.</p>`;
    h += row("p<sub>B</sub> = R<sub>AB</sub>ᵀ · p<sub>A</sub>", RT, pA, pB) + row("p<sub>C</sub> = R<sub>BC</sub>ᵀ · p<sub>B</sub>", tr(c2.R), pB, pC) + row("p<sub>A</sub> = R<sub>AC</sub> · p<sub>C</sub>", Rt, pC, pA);
  }
  h += `<h2 style="margin-top:16px">Eigenschaften${chain ? " von R<sub>AC</sub>" : ""}</h2>
    <div class="checks"><span class="chk ${e1 < 1e-9 ? "ok" : ""}">max |RᵀR − I| = ${sci(e1)}</span><span class="chk ${Math.abs(d - 1) < 1e-9 ? "ok" : ""}">det R = ${d.toFixed(6)}</span><span class="chk ${e2 < 1e-9 ? "ok" : ""}">max |R⁻¹ − Rᵀ| = ${sci(e2)}</span><span class="chk ${tOk ? "ok" : ""}">Selbsttest: ${T.filter(Boolean).length}/${T.length} bestanden</span></div>
    <details data-key="quat"><summary>Quaternion und Achse-Winkel${chain ? " (R<sub>AC</sub>)" : ""}</summary>
      <p class="mono">q = (w, x, y, z) = (${q.map(f).join(", ")})<br>Achse n = (${aa.axis.map(f).join(", ")})<br>Winkel = ${(aa.angle * 180 / Math.PI).toFixed(2)}° (${aa.angle.toFixed(3)} rad)</p></details>`;
  $("#math").innerHTML = h;
  $("#math").querySelectorAll("details[data-key]").forEach(el => { el.open = !!OPEN[el.dataset.key]; el.addEventListener("toggle", () => { OPEN[el.dataset.key] = el.open; }); });
  $("#plabel").innerHTML = chain ? (active ? "Punkt p<sub>C</sub>" : "Punkt p<sub>A</sub>") : (active ? "Punkt p<sub>B</sub>" : "Punkt p<sub>A</sub>");
}

/** Zeichnet die Rückrechnung und liefert die Lösungen (für die Übernehmen-Buttons). */
export function drawEuler(Rt) {
  const sols = eulerSolutions(Rt, state.order, state.extr);
  const can = !state.chain, ex = state.extr ? "extrinsisch" : "intrinsisch";
  let h = `<p class="note" style="margin-top:0">${state.chain ? "Die Gesamtdrehung R<sub>AC</sub> als einzelne Winkelfolge" : "Winkel, die zur aktuellen Matrix R passen,"} in der Reihenfolge ${orderLabel(state.order)} (${ex}).</p>`;
  sols.forEach((s, n) => { h += `<div class="sol"><span class="mono">${sols.length > 1 ? `Lösung ${n + 1}: ` : ""}θ = (${s.ang.map(a => angNum(a, state.unit)).join(", ")})</span>${can ? `<button class="btn" data-sol="${n}">übernehmen</button>` : ""}</div>`; });
  if (sols[0].gimbal) h += `<div class="warn"><b>Gimbal Lock:</b> θ<sub>1</sub> und θ<sub>3</sub> sind nicht eindeutig, nur ihre Summe bzw. Differenz steht fest. Es wurde θ<sub>3</sub> = 0 gesetzt.</div>`;
  else h += `<p class="note">Beide Winkelfolgen erzeugen exakt dieselbe Matrix. Die zweite Lösung entsteht, indem θ<sub>1</sub> und θ<sub>3</sub> um 180° verschoben werden und θ<sub>2</sub> durch 180° − θ<sub>2</sub> ersetzt wird (bei Folgen mit gleicher erster und letzter Achse, etwa z-y-z, durch −θ<sub>2</sub>).</p>`;
  if (!can) h += `<p class="note">In der Kette lässt sich die Gesamtdrehung nicht in die Regler von A→B übernehmen. Schalte die Kette aus, um Winkel zu übernehmen.</p>`;
  $("#eulerOut").innerHTML = h;
  return sols;
}
