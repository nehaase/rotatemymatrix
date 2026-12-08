/* Lektion Gimbal Lock: fünf Schritte mit Kardanringen.
   Die App reicht ihre Funktionen (update, syncRows, …) über createGimbalLesson(app) herein. */
import { mul, sub, maxAbs, dot, clamp1 } from "../math/matrix.js";
import { compose, rodrigues, DEG } from "../math/rotation.js";
import { ORDERS, eulerSolutions, pickNearest, isLock, wrapDeg, lockAngle } from "../math/euler.js";
import { ringAxes, mobility, missingAxis } from "../math/gimbal.js";
import { f, fmtAng, orderLabel } from "../ui/format.js";
import { state, rt, $ } from "../ui/state.js";

export const lesson = { step: -1, msg: "" };

export function createGimbalLesson(app) {
  const lockVal = () => lockAngle(state.order);
  const curR = () => compose(state.order, state.ang, state.extr).R;
  const axes = ang => ringAxes(state.order, ang, state.extr);

  const LESSON = [
    { t: "Drei Ringe, drei Achsen", body: () => `<p>Ein Kardanrahmen hält den Körper in drei ineinander gelagerten Ringen. Jeder Regler dreht einen Ring: der äußere um eine feste Achse, die inneren um Achsen, die von den äußeren Ringen mitgenommen werden. Das ist genau die intrinsische Drehfolge.</p><p>Verstelle θ<sub>1</sub>, θ<sub>2</sub> und θ<sub>3</sub> nacheinander. Die drei farbigen Linien durch den Ursprung zeigen, um welche Achse der jeweilige Regler gerade dreht.</p>`, acts: [] },
    { t: "Mittleren Ring kippen", body: () => `<p>Ziehe θ<sub>2</sub> langsam auf ${lockVal()}° und beobachte die Beweglichkeit unten. Sie misst, wie unabhängig die drei Drehachsen sind: 100 % heißt, sie stehen senkrecht aufeinander, 0 % heißt, sie liegen in einer Ebene.</p>`, acts: [["tilt", () => `θ₂ auf ${lockVal()}° fahren`]] },
    { t: "Zwei Regler, eine Achse", body: () => `<p>θ<sub>2</sub> steht bei ${lockVal()}°. Die Drehachsen von θ<sub>1</sub> und θ<sub>3</sub> liegen jetzt aufeinander, beide Regler sind markiert. Sie drehen den Körper um dieselbe Achse, deshalb zählt nur ihre Summe oder Differenz: Einer der beiden hat keine eigene Wirkung mehr.</p>`, acts: [["trade", () => "θ₁ um 30° ändern, θ₃ ausgleichen"]] },
    { t: "Welche Drehung fehlt?", body: () => `<p>Alle drei Drehachsen liegen jetzt in einer Ebene. Um die Achse senkrecht dazu (violette Linie) kann aus dieser Stellung kein Regler drehen. Die Drehung selbst ist trotzdem möglich, nur müssen die Winkel dafür springen.</p>`, acts: [["nudge", () => "5° um die fehlende Achse drehen"]] },
    { t: "Auswege", body: () => `<p>Gimbal Lock ist eine Eigenschaft der Winkelbeschreibung, nicht der Drehung: Die Matrix bleibt eine ganz normale Rotation mit det = 1. Auswege sind eine andere Drehreihenfolge, deren Lock an anderer Stelle liegt, oder Darstellungen ohne solche Stellen wie Quaternionen und Achse-Winkel. Mechanische Kardanrahmen bekommen dafür manchmal einen vierten Ring.</p>`, acts: [["reorder", () => "Gleiche Lage in anderer Reihenfolge"]] }
  ];

  function render() {
    const el = $("#lesson"), s = lesson.step;
    if (s < 0) { el.innerHTML = `<p class="note" style="margin-top:0">Fünf kurze Schritte mit Kardanringen: warum bei einer bestimmten Stellung zwei Regler dasselbe tun und eine Drehrichtung verloren geht.</p><div class="lnav"><button class="btn" data-lact="start">Lektion starten</button></div>`; return; }
    const L = LESSON[s];
    el.innerHTML = `<p class="lstep">Schritt ${s + 1} von ${LESSON.length}</p><h2 style="margin:0 0 4px">${L.t}</h2>${L.body()}
      <div class="lnav">${L.acts.map(([k, lab]) => `<button class="btn" data-lact="${k}">${lab()}</button>`).join("")}</div>
      <div class="lnav"><button class="btn" data-lact="prev" ${s === 0 ? "disabled" : ""}>Zurück</button>${s < LESSON.length - 1 ? `<button class="btn" data-lact="next">Weiter</button>` : ""}<button class="btn" data-lact="end">Lektion beenden</button></div>`;
  }

  function drawLive() {
    const live = $("#lessonLive");
    if (lesson.step < 0) { live.innerHTML = ""; return; }
    const la = axes(state.ang.map(a => a * rt.kA)), mob = mobility(la.w), pct = Math.round(mob * 100);
    const a13 = Math.acos(clamp1(dot(la.w[0], la.w[2]))) * 180 / Math.PI, locked = isLock(state.order, state.ang);
    let h = `<div class="row" style="margin-top:14px"><span class="lbl">Beweglichkeit</span><span class="meter${mob < .15 ? " low" : ""}"><span style="width:${pct}%"></span></span><span class="mono">${pct} %</span></div>
      <p class="note">Die Achsen von θ<sub>1</sub> und θ<sub>3</sub> schließen ${a13.toFixed(1)}° ein.${locked ? " Sie liegen auf einer Geraden: Gimbal Lock." : ""}</p>`;
    if (lesson.step === 1) h += `<p class="note ${locked ? "good" : ""}">${locked ? "Geschafft: θ₂ steht im Lock. Weiter zum nächsten Schritt." : `Noch ${Math.abs(Math.abs(state.ang[1]) - lockVal()).toFixed(0)}° bis zum Lock.`}</p>`;
    if (lesson.step >= 2 && lesson.step <= 3 && !locked) h += `<div class="lnav"><button class="btn" data-lact="relock">θ₂ wieder auf ${lockVal()}° setzen</button></div>`;
    if (lesson.msg) h += `<p class="note">${lesson.msg}</p>`;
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
    if (k === "start") { lesson.step = 0; lesson.msg = ""; app.setAll({ order: "XYZ", extr: false, active: true, chain: false, rings: true, arc: true, ang: [0, 0, 0], last: 0, lastG: 0 }); render(); return; }
    if (k === "end") { lesson.step = -1; lesson.msg = ""; app.stopAnim(); render(); app.update(); return; }
    if (k === "next" || k === "prev") {
      app.stopAnim(); lesson.step = Math.max(0, Math.min(LESSON.length - 1, s + (k === "next" ? 1 : -1))); lesson.msg = "";
      if (lesson.step === 2 || lesson.step === 3) ensureLock(); render(); app.update(); return;
    }
    if (k === "tilt") { lesson.msg = ""; animateAngle(1, state.ang[1] < 0 && lockVal() ? -lockVal() : lockVal()); return; }
    if (k === "relock") { app.stopAnim(); lesson.msg = ""; ensureLock(); app.update(); return; }
    if (k === "trade") {
      app.stopAnim(); ensureLock();
      const la = axes(state.ang), par = dot(la.w[0], la.w[2]) > 0, R0 = curR(), d = 30;
      state.ang[0] = wrapDeg(state.ang[0] + d); state.ang[2] = wrapDeg(state.ang[2] + (par ? -d : d)); state.last = 0; state.lastG = 0;
      const dev = maxAbs(sub(curR(), R0)); app.syncRows();
      lesson.msg = `θ<sub>1</sub> wurde um 30° erhöht, θ<sub>3</sub> um 30° ${par ? "verringert" : "erhöht"}. Größte Abweichung der Matrix: ${f(dev)}. Die Lage ist identisch, obwohl sich zwei Regler bewegt haben, weil hier ${par ? "nur θ₁ + θ₃" : "nur θ₁ − θ₃"} zählt.`;
      app.update(); return;
    }
    if (k === "nudge") {
      app.stopAnim();
      const before = state.ang.slice(), la = axes(before), n = missingAxis(la.w);
      const Rn = mul(rodrigues(n, 5 * DEG), curR());
      const best = pickNearest(eulerSolutions(Rn, state.order, state.extr), before);
      const dlt = best.ang.map((a, i) => Math.abs(wrapDeg(a - before[i])));
      state.ang = best.ang.map(a => Math.round(a * 1e6) / 1e6); state.last = 1; state.lastG = 0; app.syncRows();
      lesson.msg = `Die Lage hat sich nur um 5° gedreht. Die Winkel springen dafür von (${fmtAng(before)}) auf (${fmtAng(state.ang)}): θ<sub>1</sub> um ${dlt[0].toFixed(1)}°, θ<sub>2</sub> um ${dlt[1].toFixed(1)}°, θ<sub>3</sub> um ${dlt[2].toFixed(1)}°. Nahe am Lock werden diese Sprünge beliebig groß, deshalb sind Euler-Winkel dort für Regelungen und Animationen ungeeignet.`;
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
      lesson.msg = `Dieselbe Lage in der Reihenfolge ${orderLabel(best.o)}: θ = (${fmtAng(state.ang)}). Die Matrix ist unverändert (Abweichung ${f(dev)}), aber die Beweglichkeit liegt jetzt bei ${Math.round(best.mob * 100)} %. Der Lock hängt also an der gewählten Beschreibung, nicht an der Lage.`;
      app.update(); return;
    }
  }

  return { render, drawLive, action };
}
