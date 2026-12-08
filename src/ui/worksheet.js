/* Druckbares Arbeitsblatt (A4, Print-CSS): aktuelle Einstellung oder Aufgabensatz aus dem Übungsgenerator,
   3D-Ansicht als Bild, Matrizen mit KaTeX, Lösungen getrennt auf eigenen Seiten am Ende.
   Speichern als PDF über den Druckdialog des Browsers. */
import { tr, mul, det } from "../math/matrix.js";
import { compose } from "../math/rotation.js";
import { computeFrames } from "../math/frames.js";
import { taskSet, checkRecog, TYPES, LEVELS } from "../math/quiz.js";
import { newSeed, validSeed } from "../math/random.js";
import { forwardKinematics } from "../math/dh.js";
import { worldToCamera, project, extrinsic, intrinsic } from "../math/camera.js";
import { transOf } from "../math/homogeneous.js";
import { t, getLang } from "../i18n/index.js";
import { orderLabel } from "./format.js";
import { tex, pmatrix, pvector, rotName, num, numSmart } from "./latex.js";
import { state, $ } from "./state.js";

const LETTERS = ["A", "B", "C", "D"];
const COUNTS = [4, 6, 8];
const TYPE_NAME = { pose: () => t("quiz.type.pose"), matrix: () => t("quiz.type.matrix"), point: () => t("quiz.type.point"), recog: () => t("quiz.type.recog"), mix: () => t("quiz.type.mix") };
const LEVEL_NAME = { 1: () => t("quiz.level.l1"), 2: () => t("quiz.level.l2"), 3: () => t("quiz.level.l3") };
const KIND = {
  transpose: () => t("quiz.kind.transpose"), reading: () => t("quiz.kind.reading"), sign: () => t("quiz.kind.sign"),
  axis: () => t("quiz.kind.axis"), random: () => t("quiz.kind.random"), correct: () => t("quiz.kind.correct")
};
const modeName = extr => t(extr ? "settings.extrinsic" : "settings.intrinsic");
const angList = a => a.map(v => `${numSmart(v, 2)}°`).join(", ");
const D = (latex) => `<div class="ws-math">${tex(latex, true)}</div>`;
const I = (latex) => tex(latex, false);

export function createWorksheet(app) {
  const opt = { src: "config", type: "mix", level: 1, count: 6, seed: newSeed(), sol: true };
  let returnFocus = null;

  /* ---------- Bausteine ---------- */
  /** Produkt der Einzelmatrizen (nur Faktoren mit Winkel ≠ 0, außer alle sind 0), auf mehrere Zeilen verteilt,
      damit es auf A4 passt: Namen, dann die Faktoren als Zahlen, dann das Ergebnis. */
  function product(order, ang, extr, name = "R") {
    const c = compose(order, ang, extr);
    let idx = [0, 1, 2].filter(i => ang[i] !== 0); if (!idx.length) idx = [0, 1, 2];
    const seq = extr ? idx.slice().reverse() : idx;
    const names = seq.map(i => rotName(order[i], ang[i])).join(" \\cdot ");
    if (seq.length === 1) return D(`${name} = ${names} = ${pmatrix(c.R)}`);
    return D(`${name} = ${names}`) + D(`\\phantom{${name}} = ${seq.map(i => pmatrix(c.Rs[i])).join(" \\cdot ")}`) + D(`\\phantom{${name}} = ${pmatrix(c.R)}`);
  }
  const img = (url, cls = "") => (url ? `<img class="ws-img ${cls}" src="${url}" alt="${t("ws.imgAlt")}">` : `<p class="ws-note">${t("ws.noImage")}</p>`);
  const space = (lines = 4) => `<div class="ws-space" style="height:${lines * 9}mm" aria-hidden="true"></div>`;
  /** 3D-Ansicht für eine bestimmte Lage aufnehmen (Standardansicht ohne Punkt, Bogen, Ringe). */
  function shotOf(gen) {
    const s = { ...state, order: gen.order, ang: gen.ang.slice(), extr: gen.extr, active: true, chain: false, p: [0, 0, 0], proj: false, arc: false, steps: false, rings: false, scn: "standard" };
    return app.captureState(s);
  }

  /* ---------- Blatt: aktuelle Einstellung ---------- */
  function configSheet() {
    const s = state;
    if (s.scn === "robot") return robotSheet();
    if (s.scn === "camera") return cameraSheet();
    const fr = computeFrames(s), shot = app.captureCurrent();
    const scnLine = s.scn !== "standard" ? `<p><b>${t("ws.scenario")}:</b> ${$("#scnSel").selectedOptions[0]?.textContent || s.scn}</p>` : "";
    const given = `${scnLine}<ul class="ws-given">
      <li>${t("ws.cfg.order", { order: orderLabel(s.order), mode: modeName(s.extr) })}</li>
      <li>${t("ws.cfg.angles", { ang: angList(s.ang) })}</li>
      ${s.chain ? `<li>${t("ws.cfg.angles2", { ang: angList(s.ang2) })}</li>` : ""}
      <li>${t(s.active ? "ws.cfg.pointActive" : "ws.cfg.pointPassive", { p: I(pvector(s.p)), sys: s.chain && s.active ? "C" : s.active ? "B" : "A" })}</li></ul>`;
    const tasks = `<ol class="ws-tasks">
      <li class="ws-task">${t("ws.cfg.t1")}${space(5)}</li>
      <li class="ws-task">${t("ws.cfg.t2")}${space(5)}</li>
      ${s.chain ? `<li class="ws-task">${t("ws.cfg.tChain")}${space(5)}</li>` : ""}
      <li class="ws-task">${t(s.active ? "ws.cfg.t3Active" : "ws.cfg.t3Passive")}${space(4)}</li>
      <li class="ws-task">${t("ws.cfg.t4")}${space(3)}</li></ol>`;
    const page = `${given}${img(shot, "wide")}${tasks}`;
    const R = fr.R;
    let sol = `<ol class="ws-tasks"><li>${product(s.order, s.ang, s.extr, s.chain ? "R_{AB}" : "R")}</li>`;
    sol += `<li>${t(s.extr ? "math.howExtr" : "math.howIntr")}${D(`\\det ${s.chain ? "R_{AB}" : "R"} = ${num(det(R), 6)}`)}</li>`;
    if (s.chain) sol += `<li>${product(s.order, s.ang2, s.extr, "R_{BC}")}${D(`R_{AC} = R_{AB} \\cdot R_{BC} = ${pmatrix(fr.Rt)}`)}</li>`;
    if (!s.chain) sol += `<li>${s.active ? D(`p_A = R \\cdot p_B = ${pmatrix(R)} ${pvector(fr.pB)} = ${pvector(fr.pA)}`) : D(`p_B = R^{\\mathsf T} \\cdot p_A = ${pmatrix(tr(R))} ${pvector(fr.pA)} = ${pvector(fr.pB)}`)}</li>`;
    else sol += `<li>${s.active ? D(`p_A = R_{AC} \\cdot p_C = ${pmatrix(fr.Rt)} ${pvector(fr.pC)} = ${pvector(fr.pA)}`) : D(`p_C = R_{AC}^{\\mathsf T} \\cdot p_A = ${pmatrix(tr(fr.Rt))} ${pvector(fr.pA)} = ${pvector(fr.pC)}`)}</li>`;
    sol += `<li>${D(`R^{\\mathsf T} R = ${pmatrix(mul(tr(fr.Rt), fr.Rt))} = I`)}</li></ol>`;
    return { title: t("ws.cfg.title"), sub: "", page, sol };
  }
  function robotSheet() {
    const fk = forwardKinematics(state.dh), shot = app.captureCurrent();
    const rows = state.dh.map((r, i) => `<tr><th>${i + 1}</th><td>${numSmart(r.theta, 2)}°</td><td>${numSmart(r.d, 3)}</td><td>${numSmart(r.a, 3)}</td><td>${numSmart(r.alpha, 2)}°</td></tr>`).join("");
    const page = `<p>${t("scn.robot.conv")}</p><table class="ws-table"><thead><tr><th>${t("scn.robot.joint")}</th><th>θ</th><th>d</th><th>a</th><th>α</th></tr></thead><tbody>${rows}</tbody></table>
      ${img(shot, "wide")}<ol class="ws-tasks"><li class="ws-task">${t("ws.robot.t1")}${space(7)}</li><li class="ws-task">${t("ws.robot.t2")}${space(6)}</li><li class="ws-task">${t("ws.robot.t3")}${space(3)}</li></ol>`;
    let sol = `<ol class="ws-tasks"><li>${fk.A.map((A, i) => D(`A_${i + 1} = ${pmatrix(A)}`)).join("")}</li>`;
    sol += `<li>${D(`T_{03} = A_1 A_2 A_3 = ${pmatrix(fk.end)}`)}</li>`;
    sol += `<li>${D(`p = ${pvector(transOf(fk.end))}, \\quad R = ${pmatrix(fk.R)}`)}</li></ol>`;
    return { title: t("ws.robot.title"), sub: "", page, sol };
  }
  function cameraSheet() {
    const c = state.cam, fr = computeFrames(state), R = fr.Rt, pW = fr.pA, pC = worldToCamera(R, c.t, pW), pr = project(pC, c), shot = app.captureCurrent();
    const page = `<p>${t("scn.camera.conv")}</p>
      ${D(`R_{WC} = ${pmatrix(R)}, \\quad t = ${pvector(c.t)}`)}${D(`f = ${numSmart(c.f)}, \\; c_x = ${numSmart(c.cx)}, \\; c_y = ${numSmart(c.cy)}, \\quad p_W = ${pvector(pW)}`)}
      ${img(shot, "wide")}<ol class="ws-tasks"><li class="ws-task">${t("ws.cam.t1")}${space(5)}</li><li class="ws-task">${t("ws.cam.t2")}${space(4)}</li><li class="ws-task">${t("ws.cam.t3")}${space(2)}</li></ol>`;
    let sol = `<ol class="ws-tasks"><li>${D(`p_C = R_{WC}^{\\mathsf T}(p_W - t) = ${pvector(pC)}`)}${D(`T_{CW} = ${pmatrix(extrinsic(R, c.t))}, \\quad K = ${pmatrix(intrinsic(c), 0)}`)}</li>`;
    sol += pr.front ? `<li>${D(`u = f\\,\\frac{x_C}{z_C} + c_x = ${num(pr.u, 1)}, \\quad v = f\\,\\frac{y_C}{z_C} + c_y = ${num(pr.v, 1)}`)}</li><li>${t(pr.inside ? "ws.cam.inside" : "ws.cam.outside")}</li>` : `<li>${t("ws.cam.behind")}</li>`;
    return { title: t("ws.cam.title"), sub: "", page, sol: sol + "</ol>" };
  }

  /* ---------- Blatt: Aufgabensatz ---------- */
  function taskSheet() {
    const tasks = taskSet(opt.seed, opt.count, opt.type, opt.level);
    let page = `<ol class="ws-tasks">`, sol = `<ol class="ws-tasks">`;
    tasks.forEach(q => {
      const g = q.gen;
      page += `<li class="ws-task"><p class="ws-kind">${TYPE_NAME[q.type]()}</p>`;
      if (q.type === "pose") page += `<p>${t("ws.task.pose")}</p>${img(shotOf(g))}${space(3)}`;
      if (q.type === "matrix") page += `<p>${t("ws.task.matrix")}</p>${D(`R = ${pmatrix(q.R)}`)}${space(4)}`;
      if (q.type === "point") page += `<p>${t("ws.task.point")}</p>${D(`R = ${pmatrix(q.R)}, \\quad p_A = ${pvector(q.pA)}`)}${space(4)}`;
      if (q.type === "recog") {
        page += `<p>${t("ws.task.recog")}</p>${img(shotOf(g))}<div class="ws-opts">${q.options.map((o, i) => `<div><b>${LETTERS[i]}</b> ${I(pmatrix(o.R))}</div>`).join("")}</div>`;
      }
      page += `</li>`;
      // Lösung
      sol += `<li class="ws-task"><p class="ws-kind">${TYPE_NAME[q.type]()}</p>`;
      if (q.type === "point") {
        sol += D(`p_B = R^{\\mathsf T} p_A = ${pmatrix(tr(q.R))} ${pvector(q.pA)} = ${pvector(q.pB)}`);
      } else {
        if (q.type === "recog") {
          const right = q.options.findIndex((o, i) => checkRecog(i, q));
          sol += `<p>${t("quiz.sol.recogRight", { letter: LETTERS[right] })}</p><ul>${q.options.map((o, i) => (i === right ? "" : `<li><b>${LETTERS[i]}</b>: ${KIND[o.kind]()}</li>`)).join("")}</ul><p>${t("quiz.sol.generated")}</p>`;
        } else sol += `<p>${t("quiz.sol.one", { order: orderLabel(g.order), mode: modeName(g.extr), ang: angList(g.ang) })}</p>`;
        sol += product(g.order, g.ang, g.extr);
        if (q.type !== "recog") sol += `<p class="ws-note">${t("quiz.sol.any")}</p>`;
      }
      sol += `</li>`;
    });
    const sub = t("ws.set.sub", { seed: opt.seed, type: TYPE_NAME[opt.type](), level: LEVEL_NAME[opt.level](), n: opt.count });
    return { title: t("ws.set.title"), sub, page: page + "</ol>", sol: sol + "</ol>" };
  }

  /* ---------- Aufbau und Anzeige ---------- */
  function build() {
    const ws = opt.src === "tasks" ? taskSheet() : configSheet();
    app.update(); // Szene nach den Aufnahmen wiederherstellen
    const date = new Date().toLocaleDateString(getLang() === "de" ? "de-DE" : "en-GB");
    const head = (title, sub) => `<header class="ws-head"><div><h1>${title}</h1>${sub ? `<p class="ws-sub">${sub}</p>` : ""}</div>
      <div class="ws-fields"><span>${t("ws.name")}: <i></i></span><span>${t("ws.date")}: <i></i></span></div></header>
      <p class="ws-conv">${t("ws.conv")}</p>`;
    return `<div class="ws-toolbar" role="toolbar" aria-label="${t("ws.toolbar")}">
        <h2 id="wsTitle" tabindex="-1">${t("ws.preview")}</h2>
        <button class="btn" data-ws="print">${t("ws.print")}</button>
        <button class="btn" data-ws="close">${t("ws.close")}</button>
        <p class="note">${t("ws.printHint")}</p></div>
      <article class="ws-page">${head(ws.title, ws.sub)}${ws.page}<footer class="ws-foot">${t("ws.footer", { date })}</footer></article>
      ${opt.sol ? `<article class="ws-page ws-solutions">${head(t("ws.solutions") + " · " + ws.title, ws.sub)}${ws.sol}<footer class="ws-foot">${t("ws.footer", { date })}</footer></article>` : ""}`;
  }
  function open() {
    readOptions();
    const el = $("#worksheet");
    returnFocus = document.activeElement;
    el.innerHTML = build();
    el.hidden = false;
    document.documentElement.classList.add("ws-open");
    $("#wsTitle").focus();
  }
  function close() {
    const el = $("#worksheet");
    el.hidden = true; el.innerHTML = "";
    document.documentElement.classList.remove("ws-open");
    // zurück zum auslösenden Element; wurde keines fokussiert (z. B. Safari), zum Button „Arbeitsblatt erstellen“
    (returnFocus && returnFocus !== document.body && returnFocus.focus ? returnFocus : $("#wsMake")).focus();
  }
  async function print() {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { /* drucken trotzdem */ }
    window.print();
  }

  /* ---------- Einstellungen ---------- */
  function readOptions() {
    const seed = parseInt($("#wsSeed").value, 10);
    if (validSeed(seed)) opt.seed = seed; else $("#wsSeed").value = opt.seed;
    opt.type = $("#wsType").value; opt.level = +$("#wsLevel").value; opt.count = +$("#wsCount").value; opt.sol = $("#wsSol").checked;
  }
  function render() {
    const o = (v, label, sel) => `<option value="${v}"${sel ? " selected" : ""}>${label}</option>`;
    $("#wsType").innerHTML = [...TYPES, "mix"].map(v => o(v, TYPE_NAME[v](), v === opt.type)).join("");
    $("#wsLevel").innerHTML = LEVELS.map(l => o(l, LEVEL_NAME[l](), l === opt.level)).join("");
    $("#wsCount").innerHTML = COUNTS.map(n => o(n, String(n), n === opt.count)).join("");
    $("#wsSeed").value = opt.seed;
    document.querySelectorAll("#wsSource button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.src === opt.src)));
    $("#wsTaskOpts").hidden = opt.src !== "tasks";
  }
  function onClick(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.src) { readOptions(); opt.src = b.dataset.src; render(); }
    if (b.id === "wsNewSeed") { opt.seed = newSeed(); $("#wsSeed").value = opt.seed; }
    if (b.id === "wsMake") open();
  }
  function onSheetClick(e) {
    const b = e.target.closest("button[data-ws]"); if (!b) return;
    if (b.dataset.ws === "print") print();
    if (b.dataset.ws === "close") close();
  }
  function onKey(e) { if (e.key === "Escape" && !$("#worksheet").hidden) close(); }

  return { render, onClick, onSheetClick, onKey, open, close };
}
