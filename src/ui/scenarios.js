/* Anwendungsszenarien. Ein Szenario ändert Objekt, Achsenbenennung und Erklärtexte; die Drehmathematik bleibt dieselbe.
   Translation und 4×4-Matrizen gibt es nur in den Szenarien, die sie brauchen (Roboterarm, Kamera).

   standard – die reine Rotationsansicht (unverändert)
   aircraft – Flugzeug, Gier/Nick/Roll = z-y-x intrinsisch (fest), umschaltbar auf Luftfahrt-Achsen (x vorn, y rechts, z unten)
   robot    – 3-gelenkiger Arm, klassische DH-Tabelle, homogene 4×4-Matrizen, Endeffektor
   camera   – Lochkamera (OpenCV): Welt-, Kamera- und Bildkoordinaten; System B = Kamera
   imu      – Smartphone-Orientierung (W3C DeviceOrientation) live oder simuliert; Folge z-x-y intrinsisch (fest) */
import { tr } from "../math/matrix.js";
import { eulerSolutions, pickNearest } from "../math/euler.js";
import { forwardKinematics, DEFAULT_DH, validRow } from "../math/dh.js";
import { CAM_BASE, DEFAULT_CAM, IMAGE, worldToCamera, extrinsic, project, intrinsic, validCam } from "../math/camera.js";
import { orientationMatrix, toSliders, simAngles, IMU_ORDER } from "../math/imu.js";
import { t } from "../i18n/index.js";
import { f, mat, vec } from "./format.js";
import { exportMatrix } from "./export.js";
import { prefersReducedMotion } from "./motion.js";
import { state, $ } from "./state.js";

export const SCENARIOS = ["standard", "aircraft", "robot", "camera", "imu"];
const NAME = {
  standard: () => t("scn.standard.name"), aircraft: () => t("scn.aircraft.name"), robot: () => t("scn.robot.name"),
  camera: () => t("scn.camera.name"), imu: () => t("scn.imu.name")
};
const DESC = {
  standard: () => t("scn.standard.desc"), aircraft: () => t("scn.aircraft.desc"), robot: () => t("scn.robot.desc"),
  camera: () => t("scn.camera.desc"), imu: () => t("scn.imu.desc")
};
const LEGEND = {
  standard: () => t("legend"), aircraft: () => t("scn.aircraft.legend"), robot: () => t("scn.robot.legend"),
  camera: () => t("scn.camera.legend"), imu: () => t("scn.imu.legend")
};
/** Weitere Absätze im Info-Kasten (Konventionen des Szenarios), nach der Beschreibung. */
const INFO = {
  aircraft: () => [t("scn.aircraft.noteStd"), t("scn.aircraft.map")],
  robot: () => [t("scn.robot.conv")],
  camera: () => [t("scn.camera.conv")],
  imu: () => [t("scn.imu.conv")]
};
const COL = { theta: () => t("scn.robot.col.theta"), d: () => t("scn.robot.col.d"), a: () => t("scn.robot.col.a"), alpha: () => t("scn.robot.col.alpha") };
const clone = o => JSON.parse(JSON.stringify(o));
const fx = (x, n = 3) => (Math.abs(x) < 0.5 * 10 ** -n ? 0 : x).toFixed(n);
const deg = a => `${fx(a, 1)}°`;

/** mat() für 4×4 mit farbigen Drehspalten. */
const mat4 = M => `<span class="mat m4">${M.map((r, i) => r.map((v, j) => `<i${j < 3 && i < 3 ? ` class="c${j}"` : ""}>${f(v)}</i>`).join("")).join("")}</span>`;

export function createScenarios(app) {
  const imu = { mode: "off", last: null, raf: 0, t0: 0, listener: null, timer: 0, perm: null };
  const id = () => state.scn;
  // Beschreibung und Konventionen des Szenarios: zugeklappt hinter dem Info-Button (#scnInfoBtn).
  let infoOpen = false;

  /* ---------- Festlegungen je Szenario ---------- */
  /** Welche Hauptschalter das Szenario festlegt (werden gesperrt und beim Betreten gesetzt). */
  function locks() {
    if (id() === "aircraft") return { order: "ZYX", extr: false, active: true, chain: false };
    if (id() === "imu") return { order: IMU_ORDER, extr: false, active: true, chain: false };
    if (id() === "camera") return { active: false, chain: false, rings: false };
    if (id() === "robot") return { chain: false, rings: false };
    return {};
  }
  /** Beschriftung der Winkelregler (oder null für die Standardbeschriftung). */
  function rowLabel(i) {
    const k = id() === "aircraft" ? ["scn.aircraft.yaw", "scn.aircraft.pitch", "scn.aircraft.roll"][i]
      : id() === "imu" ? ["scn.imu.alpha", "scn.imu.beta", "scn.imu.gamma"][i] : null;
    if (!k) return null;
    const sym = id() === "aircraft" ? ["ψ", "θ", "φ"][i] : ["α", "β", "γ"][i];
    return { html: t(k), aria: sym };
  }

  /* ---------- Szenario wechseln ---------- */
  function enter(next, fromLink) {
    if (!SCENARIOS.includes(next)) next = "standard";
    stopImu();
    if (next !== "standard") { app.leaveLesson(); app.endQuiz(); }
    state.scn = next;
    infoOpen = false;
    const patch = { ...locks() };
    if (!fromLink) {
      if (next === "aircraft" || next === "imu") Object.assign(patch, { ang: [0, 0, 0], last: 0, lastG: 0 });
      if (next === "camera") {
        // Regler so setzen, dass R = Startlage der Kamera (Blick entlang Welt-x)
        const sol = pickNearest(eulerSolutions(CAM_BASE, state.order, state.extr), [0, 0, 0]);
        Object.assign(patch, { ang: sol.ang.map(a => Math.round(a * 1e6) / 1e6), last: 0, lastG: 0 });
      }
    }
    app.setAll(patch);
    render();
    if (next === "imu") startImu();
  }
  /** Lektion oder Übung beginnt: zurück zur Standardansicht. */
  function toStandard() { if (id() !== "standard") enter("standard"); }

  /* ---------- IMU: Sensor oder Simulation ---------- */
  function applyAngles(a) {
    imu.last = a;
    if (imu.raf) return;
    imu.raf = requestAnimationFrame(() => {
      imu.raf = 0;
      if (id() !== "imu" || !imu.last) return;
      state.ang = toSliders(imu.last.alpha, imu.last.beta, imu.last.gamma); state.last = 0; state.lastG = 0;
      app.syncRows(); app.update();
    });
  }
  function startSensor() {
    stopImu();
    imu.mode = "waiting";
    imu.listener = e => {
      if (e.alpha === null && e.beta === null) return;
      if (imu.mode !== "sensor") { imu.mode = "sensor"; clearTimeout(imu.timer); renderStatic(); }
      applyAngles({ alpha: e.alpha || 0, beta: e.beta || 0, gamma: e.gamma || 0 });
    };
    window.addEventListener("deviceorientation", imu.listener);
    // Kommt nach kurzer Zeit nichts, gibt es keinen Sensor: Simulation
    imu.timer = setTimeout(() => { if (imu.mode === "waiting") { imu.perm = imu.perm || "none"; startSim(); } }, 1500);
    renderStatic();
  }
  function startSim() {
    stopImu();
    imu.mode = "sim"; imu.t0 = performance.now();
    const step = now => { if (imu.mode !== "sim") return; applyAngles(simAngles((now - imu.t0) / 1000)); requestAnimationFrame(step); };
    requestAnimationFrame(step);
    renderStatic();
  }
  function stopImu() {
    if (imu.listener) window.removeEventListener("deviceorientation", imu.listener);
    imu.listener = null; clearTimeout(imu.timer);
    if (imu.mode !== "off") { imu.mode = "off"; if (id() === "imu") renderStatic(); }
  }
  const secure = () => typeof isSecureContext === "undefined" || isSecureContext;
  const hasApi = () => typeof window !== "undefined" && "DeviceOrientationEvent" in window;
  const needsPermission = () => hasApi() && typeof DeviceOrientationEvent.requestPermission === "function";
  function startImu() {
    // iOS: Erlaubnis nur nach einer Nutzeraktion (Button); bis dahin Simulation. Ohne HTTPS gibt es keine Sensordaten.
    if (!secure()) { imu.perm = "insecure"; return prefersReducedMotion() ? renderStatic() : startSim(); }
    if (!hasApi()) { imu.perm = "none"; return prefersReducedMotion() ? renderStatic() : startSim(); }
    if (needsPermission() && imu.perm !== "granted") { imu.perm = "ask"; return prefersReducedMotion() ? renderStatic() : startSim(); }
    startSensor();
  }
  async function requestSensor() {
    try {
      const r = await DeviceOrientationEvent.requestPermission();
      imu.perm = r === "granted" ? "granted" : "denied";
    } catch (e) { imu.perm = "denied"; }
    if (imu.perm === "granted") startSensor(); else renderStatic();
  }

  /* ---------- Darstellung ---------- */
  function renderStatic() {
    const el = $("#scnStatic"); if (!el) return;
    const s = id();
    const info = [DESC[s](), ...(INFO[s] ? INFO[s]() : [])].map(x => `<p>${x}</p>`).join("");
    let h = `<div id="scnInfo" class="scninfo"${infoOpen ? "" : " hidden"}>${info}</div>`;
    const btn = $("#scnInfoBtn");
    if (btn) btn.setAttribute("aria-expanded", String(infoOpen));
    if (s === "aircraft") {
      h += `<div class="row"><span class="lbl">${t("scn.aircraft.axes")}</span><div class="seg" id="scnAv" role="group" aria-label="${t("scn.aircraft.axes")}">
        <button data-av="0" aria-pressed="${!state.av}">${t("scn.aircraft.axStd")}</button><button data-av="1" aria-pressed="${!!state.av}">${t("scn.aircraft.axAv")}</button></div></div>
        ${state.av ? `<p class="note">${t("scn.aircraft.noteAv")}</p>` : ""}`;
    }
    if (s === "robot") {
      const cell = (i, k, step) => `<input type="number" step="${step}" data-dh="${i}" data-k="${k}" value="${state.dh[i][k]}" aria-label="${t("scn.robot.cellAria", { n: i + 1, k: COL[k]() })}">`;
      h += `<div class="scroll"><table class="dh"><thead><tr><th>${t("scn.robot.joint")}</th><th>θ (°)</th><th>d</th><th>a</th><th>α (°)</th></tr></thead><tbody>
        ${state.dh.map((r, i) => `<tr><th>${i + 1}</th><td>${cell(i, "theta", 1)}</td><td>${cell(i, "d", 0.1)}</td><td>${cell(i, "a", 0.1)}</td><td>${cell(i, "alpha", 1)}</td></tr>`).join("")}</tbody></table></div>
        ${state.dh.map((r, i) => `<div class="arow"><label for="dhs${i}">θ<sub>${i + 1}</sub></label><input type="range" id="dhs${i}" min="-180" max="180" step="1" data-dhs="${i}" value="${r.theta}"><span class="mono">${deg(r.theta)}</span></div>`).join("")}
        <div class="row"><button class="btn" data-scn="dhReset">${t("scn.robot.reset")}</button></div>`;
    }
    if (s === "camera") {
      const c = state.cam, inp = (k, v, step, lab) => `<label><span>${lab}</span><input type="number" step="${step}" data-cam="${k}" value="${v}"></label>`;
      h += `<div class="row"><span class="lbl">${t("scn.camera.intr")}</span><span class="trip">${inp("f", c.f, 10, "f")}${inp("cx", c.cx, 10, "c<sub>x</sub>")}${inp("cy", c.cy, 10, "c<sub>y</sub>")}</span></div>
        <div class="row"><span class="lbl">${t("scn.camera.pos")}</span><span class="trip">${inp("t0", c.t[0], .1, "x")}${inp("t1", c.t[1], .1, "y")}${inp("t2", c.t[2], .1, "z")}</span></div>
        <div class="row"><button class="btn" data-scn="camReset">${t("scn.camera.reset")}</button></div>`;
    }
    if (s === "imu") {
      const status = imu.mode === "sensor" ? t("scn.imu.stSensor") : imu.mode === "sim" ? t("scn.imu.stSim") : imu.mode === "waiting" ? t("scn.imu.stWaiting") : t("scn.imu.stOff");
      const why = imu.perm === "insecure" ? t("scn.imu.whyInsecure") : imu.perm === "none" ? t("scn.imu.whyNone") : imu.perm === "denied" ? t("scn.imu.whyDenied") : imu.perm === "ask" ? t("scn.imu.whyAsk") : "";
      // Feste Umschaltung Sensor | Simulation | Pause: die Buttons bleiben immer an ihrem Platz, der aktive ist markiert.
      // „Sensor“ fragt auf iOS bei Bedarf erst nach der Erlaubnis; ohne Sensor oder ohne HTTPS ist er gesperrt.
      const cur = imu.mode === "waiting" ? "sensor" : imu.mode;
      const seg = (v, label, dis = false) => `<button data-imu="${v}" aria-pressed="${cur === v}"${dis ? " disabled" : ""}>${label}</button>`;
      h += `<div class="row"><span class="lbl">${t("scn.imu.source")}</span><div class="seg" role="group" aria-label="${t("scn.imu.source")}">
          ${seg("sensor", t("scn.imu.modeSensor"), !hasApi() || !secure())}${seg("sim", t("scn.imu.modeSim"))}${seg("off", t("scn.imu.modeOff"))}</div></div>
        <p class="lgoal" role="status" style="margin-top:0">${status}</p>${why ? `<p class="note">${why}</p>` : ""}`;
    }
    // Neu zeichnen ohne Fokusverlust (Tastaturbedienung der Umschalter)
    const f = document.activeElement, keep = f && el.contains(f) ? (f.dataset.imu ? `[data-imu="${f.dataset.imu}"]` : f.dataset.av ? `[data-av="${f.dataset.av}"]` : null) : null;
    el.innerHTML = h;
    if (keep) el.querySelector(keep)?.focus();
  }
  function render() {
    const sel = $("#scnSel");
    if (sel) { sel.innerHTML = SCENARIOS.map(s => `<option value="${s}"${s === id() ? " selected" : ""}>${NAME[s]()}</option>`).join(""); }
    $("#panel").dataset.scn = id();
    $("#legend").innerHTML = LEGEND[id()]();
    renderStatic();
    app.buildRows(); app.update();
  }

  /** Nach jeder Neuberechnung: Ausgaben des Szenarios. fr = computeFrames(state). */
  function live(fr) {
    const el = $("#scnLive"); if (!el) return;
    const s = id();
    let h = "";
    if (s === "robot") {
      const fk = robot();
      h += `<h3 class="ltitle">${t("scn.robot.single")}</h3>`;
      fk.A.forEach((A, i) => { const r = state.dh[i]; h += `<div class="eq"><span>A<sub>${i + 1}</sub> = Rot<sub>z</sub>(${deg(r.theta)})·<wbr>Trans<sub>z</sub>(${fx(r.d, 2)})·<wbr>Trans<sub>x</sub>(${fx(r.a, 2)})·<wbr>Rot<sub>x</sub>(${deg(r.alpha)}) =</span>${mat4(A)}</div>`; });
      h += `<h3 class="ltitle">${t("scn.robot.total")}</h3><div class="eq"><span>T<sub>03</sub> = A<sub>1</sub>·A<sub>2</sub>·A<sub>3</sub> =</span>${mat4(fk.end)}</div>
        <p class="note">${t("scn.robot.totalNote")}</p>
        <h3 class="ltitle">${t("scn.robot.end")}</h3>
        <div class="eq"><span>${t("scn.robot.pos")} p =</span>${vec(fk.position)}<span>${t("scn.robot.orient")} R =</span>${mat(fk.R, true)}</div>`;
      const sol = pickNearest(eulerSolutions(fk.R, "ZYX", false), [0, 0, 0]);
      h += `<p class="note">${t(sol.gimbal ? "scn.robot.rpyLock" : "scn.robot.rpy", { yaw: deg(sol.ang[0]), pitch: deg(sol.ang[1]), roll: deg(sol.ang[2]) })}</p>`;
    }
    if (s === "camera") {
      const c = state.cam, R = fr.Rt, pW = fr.pA, pC = worldToCamera(R, c.t, pW), pr = project(pC, c), T = extrinsic(R, c.t);
      h += `<div class="eq"><span>R<sub>WC</sub> =</span>${mat(R, true)}<span>t =</span>${vec(c.t)}</div>
        <p class="note">${t("scn.camera.rNote")}</p>
        <h3 class="ltitle">${t("scn.camera.w2c")}</h3>
        <div class="eq"><span>p<sub>C</sub> = R<sub>WC</sub>ᵀ · (p<sub>W</sub> − t) =</span>${mat(tr(R))}·${vec([0, 1, 2].map(i => pW[i] - c.t[i]))}=${vec(pC)}</div>
        <div class="eq"><span>T<sub>CW</sub> =</span>${mat4(T)}<span>${t("scn.camera.tNote")}</span></div>
        <h3 class="ltitle">${t("scn.camera.c2i")}</h3>
        <div class="eq"><span>K =</span>${mat(intrinsic(c))}</div>`;
      if (pr.front) h += `<p class="mono">u = f·x/z + c<sub>x</sub> = ${fx(c.f, 0)}·${f(pC[0])}/${f(pC[2])} + ${fx(c.cx, 0)} = ${fx(pr.u, 1)}<br>v = f·y/z + c<sub>y</sub> = ${fx(c.f, 0)}·${f(pC[1])}/${f(pC[2])} + ${fx(c.cy, 0)} = ${fx(pr.v, 1)}</p>
        <p class="note ${pr.inside ? "good" : "bad"}">${t(pr.inside ? "scn.camera.inside" : "scn.camera.outside", { u: fx(pr.u, 1), v: fx(pr.v, 1) })}</p>`;
      else h += `<p class="note bad">${t("scn.camera.behind")}</p>`;
      h += imageSvg(R, c, pr);
    }
    if (s === "imu" && imu.last) {
      const a = imu.last;
      h += `<p class="mono">α = ${deg(a.alpha)} · β = ${deg(a.beta)} · γ = ${deg(a.gamma)}</p>
        <div class="eq"><span>R = R<sub>z</sub>(α)·R<sub>x</sub>(β)·R<sub>y</sub>(γ) =</span>${mat(orientationMatrix(a.alpha, a.beta, a.gamma), true)}</div>`;
    }
    el.innerHTML = h;
  }
  /** Kamerabild: Bildrahmen, Bildmitte, projizierter Punkt, projizierte Weltachsen. */
  function imageSvg(R, c, pr) {
    const P = p => project(worldToCamera(R, c.t, p), c);
    const o = P([0, 0, 0]), ax = [[1.5, 0, 0], [0, 1.5, 0], [0, 0, 1.5]].map(P), col = ["var(--x)", "var(--y)", "var(--z)"];
    const line = (a, b, cl) => (a.front && b.front ? `<line x1="${a.u}" y1="${a.v}" x2="${b.u}" y2="${b.v}" stroke="${cl}" stroke-width="4"/>` : "");
    return `<figure class="camimg"><svg viewBox="0 0 ${IMAGE.w} ${IMAGE.h}" role="img" aria-label="${t("scn.camera.imgAria")}">
      <rect x="0" y="0" width="${IMAGE.w}" height="${IMAGE.h}" fill="var(--bg)" stroke="var(--line)" stroke-width="2"/>
      <line x1="${c.cx - 12}" y1="${c.cy}" x2="${c.cx + 12}" y2="${c.cy}" stroke="var(--mute)" stroke-width="2"/><line x1="${c.cx}" y1="${c.cy - 12}" x2="${c.cx}" y2="${c.cy + 12}" stroke="var(--mute)" stroke-width="2"/>
      ${ax.map((a, i) => line(o, a, col[i])).join("")}
      ${pr.front ? `<circle cx="${pr.u}" cy="${pr.v}" r="9" fill="#e8a100"/>` : ""}
      <text x="8" y="22" fill="var(--mute)" font-size="18">(0, 0)</text><text x="${IMAGE.w - 8}" y="${IMAGE.h - 10}" fill="var(--mute)" font-size="18" text-anchor="end">u →  v ↓</text>
    </svg><figcaption class="note">${t("scn.camera.imgCap")}</figcaption></figure>`;
  }

  const robot = () => forwardKinematics(state.dh);

  /** Optionen für die 3D-Szene. */
  function sceneInfo() {
    const s = id();
    if (s === "robot") { const fk = robot(); return { id: s, robot: { T: fk.T, rows: state.dh } }; }
    if (s === "camera") return { id: s, cam: state.cam };
    return { id: s, aviation: !!state.av };
  }
  /** Export im Roboterszenario: T_03 statt R. */
  function exportOverride(fmt) {
    if (id() !== "robot") return null;
    const fk = robot(), th = state.dh.map(r => r.theta).join(", ");
    return exportMatrix(fk.end, fmt, { nm: "T_03", latex: "T_{03}", info: t("scn.robot.expInfo", { th }), conv: t("scn.robot.expConv"), convM: t("scn.robot.expConv").replace("@", "*") });
  }
  const pointLabel = () => (id() === "camera" ? t("scn.camera.point") : null);

  /* ---------- Eingaben ---------- */
  function onClick(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "scnInfoBtn") { infoOpen = !infoOpen; renderStatic(); return; }
    if (b.dataset.av !== undefined) { state.av = b.dataset.av === "1"; renderStatic(); app.update(); return; }
    const k = b.dataset.scn;
    if (k === "dhReset") { state.dh = clone(DEFAULT_DH); renderStatic(); app.update(); }
    if (k === "camReset") { state.cam = clone(DEFAULT_CAM); renderStatic(); app.update(); }
    const m = b.dataset.imu;
    if (m === "sensor" && imu.mode !== "sensor" && imu.mode !== "waiting") { if (needsPermission() && imu.perm !== "granted") requestSensor(); else startSensor(); }
    if (m === "sim" && imu.mode !== "sim") startSim();
    if (m === "off") stopImu();
  }
  function onInput(e) {
    const el = e.target;
    if (el.id === "scnSel") return enter(el.value);
    if (el.dataset.dh !== undefined || el.dataset.dhs !== undefined) {
      const i = +(el.dataset.dh ?? el.dataset.dhs), k = el.dataset.k || "theta";
      const row = validRow({ ...state.dh[i], [k]: el.value });
      if (!row) return;
      if (k === "theta") row.theta = Math.max(-180, Math.min(180, row.theta));
      state.dh[i] = row;
      // Tabelle und Regler gegenseitig nachziehen, ohne das gerade bediente Feld zu überschreiben
      const s = $(`#dhs${i}`), c = document.querySelector(`[data-dh="${i}"][data-k="theta"]`);
      if (s && s !== el) s.value = row.theta;
      if (c && c !== el) c.value = row.theta;
      if (s) s.nextElementSibling.textContent = deg(row.theta);
      return app.update();
    }
    if (el.dataset.cam !== undefined) {
      const k = el.dataset.cam, c = clone(state.cam);
      if (k[0] === "t") c.t[+k[1]] = el.value; else c[k] = el.value;
      const v = validCam(c); if (!v) return;
      state.cam = v; app.update();
    }
  }

  return { enter, toStandard, render, live, locks, rowLabel, sceneInfo, exportOverride, pointLabel, onClick, onInput, id };
}

export { DEFAULT_DH, DEFAULT_CAM };
