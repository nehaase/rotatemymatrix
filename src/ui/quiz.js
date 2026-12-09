/* Übungsmodus: zufällige Aufgaben mit Seed, Prüfen, gestufte Tipps, Statistik und Musterlösung.
   Erzeugung und Prüfung stehen rein in src/math/quiz.js; hier nur Darstellung und Ablauf. */
import { tr } from "../math/matrix.js";
import { compose } from "../math/rotation.js";
import { computeFrames } from "../math/frames.js";
import { generateTask, checkRotation, checkPoint, checkRecog, usedAxes, validTask, TYPES, LEVELS, POINT_TOL } from "../math/quiz.js";
import { rng, pick, newSeed } from "../math/random.js";
import { t } from "../i18n/index.js";
import { f, mat, vec, orderLabel } from "./format.js";
import { state, $ } from "./state.js";

const STORE = "rotatemymatrix.quiz";
const LETTERS = ["A", "B", "C", "D"];
const HINTS = 3;
const TYPE_NAME = { pose: () => t("quiz.type.pose"), matrix: () => t("quiz.type.matrix"), point: () => t("quiz.type.point"), recog: () => t("quiz.type.recog"), mix: () => t("quiz.type.mix") };
const LEVEL_NAME = { 1: () => t("quiz.level.l1"), 2: () => t("quiz.level.l2"), 3: () => t("quiz.level.l3") };
const KIND = {
  transpose: () => t("quiz.kind.transpose"), reading: () => t("quiz.kind.reading"), sign: () => t("quiz.kind.sign"),
  axis: () => t("quiz.kind.axis"), random: () => t("quiz.kind.random"), correct: () => t("quiz.kind.correct")
};

function loadStore() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE)) || {};
    return { type: [...TYPES, "mix"].includes(v.type) ? v.type : "mix", level: LEVELS.includes(v.level) ? v.level : 1, best: Number.isInteger(v.best) && v.best > 0 ? v.best : 0 };
  } catch (e) { return { type: "mix", level: 1, best: 0 }; }
}
function saveStore(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* ohne Speicher: nur für diese Sitzung */ } }

const mmss = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const modeName = extr => t(extr ? "settings.extrinsic" : "settings.intrinsic");
const angList = a => a.map(v => `${Math.round(v * 100) / 100}°`).join(", ");
const axesText = gen => usedAxes(gen).map(a => a.toLowerCase()).join(t("quiz.and"));
const num = s => parseFloat(String(s).trim().replace(",", ".").replace("−", "-"));

export function createQuiz(app) {
  const pref = loadStore();
  const stats = { solved: 0, total: 0, streak: 0 };
  let task = null, ts = null, timer = 0;

  const finished = () => ts && (ts.solved || ts.revealed);
  const tol = () => app.tolerance();

  function stopTimer() { clearInterval(timer); timer = 0; }
  function tick() {
    const el = $("#qtime");
    if (el && ts) el.textContent = mmss((ts.end || performance.now()) - ts.start);
  }

  /** Startet eine Aufgabe. Ohne Angaben: neue Zufallsaufgabe nach den gewählten Einstellungen. */
  function start(type, level, seed) {
    if (task && !finished()) stats.streak = 0; // übersprungen
    seed = seed ?? newSeed(); level = level ?? pref.level;
    if (!type || type === "mix") type = pick(rng(seed ^ 0x9e3779b9), TYPES);
    task = generateTask(type, level, seed);
    ts = { attempts: 0, errors: 0, hints: 0, solved: false, revealed: false, start: performance.now(), end: 0, fb: null, fbClass: "", choice: -1, mine: null };
    stats.total++;
    state.quiz = { type, level, seed };
    app.leaveLesson();
    app.setEditorLock(type === "matrix");
    app.setAll(type === "point" ? { chain: false, ang: [0, 0, 0], last: 0, lastG: 0 } : { chain: false, active: true, ang: [0, 0, 0], last: 0, lastG: 0 });
    stopTimer(); timer = setInterval(tick, 1000);
    render(true);
  }
  /** Übungsmodus verlassen (z. B. beim Start einer Lektion). */
  function end() {
    if (!task) return;
    if (!finished()) stats.streak = 0;
    task = null; ts = null; state.quiz = null; stopTimer();
    app.setEditorLock(false);
    render(); app.update();
  }

  function solved(mine) {
    ts.solved = true; ts.end = performance.now(); ts.mine = mine; stopTimer();
    stats.solved++; stats.streak++;
    if (stats.streak > pref.best) { pref.best = stats.streak; saveStore(pref); }
    ts.fb = t("quiz.fb.correct"); ts.fbClass = "good";
  }
  function wrong(msg) { ts.errors++; ts.fb = msg; ts.fbClass = "bad"; }

  function check() {
    if (!task || finished()) return;
    if (task.type === "pose" || task.type === "matrix") {
      ts.attempts++;
      const fr = computeFrames(state), r = checkRotation(fr.Rt, task, tol());
      if (r.ok) solved({ order: state.order, extr: state.extr, ang: state.ang.slice(), dev: r.dev });
      else wrong(t(task.type === "pose" ? "quiz.fb.poseWrong" : "quiz.fb.matrixWrong", { dev: r.dev.toFixed(1), tol: tol() }));
    } else if (task.type === "point") {
      const input = [0, 1, 2].map(i => num($(`#qp${i}`).value));
      if (!input.every(Number.isFinite)) { ts.fb = t("quiz.fb.pointInvalid"); ts.fbClass = ""; return render(); }
      ts.attempts++;
      const r = checkPoint(input, task);
      if (r.ok) solved({ p: input });
      else {
        const transposed = checkPoint(input, { pB: task.R.map(row => row[0] * task.pA[0] + row[1] * task.pA[1] + row[2] * task.pA[2]) }).ok;
        wrong(transposed ? t("quiz.fb.pointTransposed") : t("quiz.fb.pointWrong", { err: f(r.err) }));
      }
    } else {
      const c = ts.choice;
      if (c < 0) { ts.fb = t("quiz.fb.recogNone"); ts.fbClass = ""; return render(); }
      ts.attempts++;
      if (checkRecog(c, task)) solved({ choice: c });
      else wrong(t("quiz.fb.recogWrong", { letter: LETTERS[c], kind: KIND[task.options[c].kind]() }));
    }
    render(); app.update();
  }
  function reveal() {
    if (!task || finished()) return;
    ts.revealed = true; ts.end = performance.now(); stopTimer();
    stats.streak = 0;
    ts.fb = t("quiz.fb.revealed"); ts.fbClass = "";
    render(); app.update();
  }

  /* ---------- Tipps ---------- */
  function hintText(k) {
    const g = task.gen, T = task.type;
    if (T === "pose" || T === "matrix") {
      if (k === 0) return t(T === "pose" ? "quiz.hint.pose1" : "quiz.hint.matrix1");
      if (k === 1) return task.level === 3 ? t("quiz.hint.order", { order: orderLabel(g.order), mode: modeName(g.extr) }) : t("quiz.hint.axes", { axes: axesText(g) });
      const i = g.ang.findIndex(v => v !== 0);
      return t("quiz.hint.first", { order: orderLabel(g.order), mode: modeName(g.extr), n: i + 1, axis: g.order[i].toLowerCase(), ang: g.ang[i] });
    }
    if (T === "point") {
      if (k === 0) return t("quiz.hint.point1");
      if (k === 1) return t("quiz.hint.point2", { mat: mat(tr(task.R)) });
      return t("quiz.hint.point3", { calc: terms(0), val: f(task.pB[0]) });
    }
    if (k === 0) return t("quiz.hint.recog1");
    if (k === 1) return t("quiz.hint.recog2", { col: [0, 1, 2].map(i => f(task.R[i][0])).join(", ") });
    const wrongIdx = task.options.map((o, i) => i).filter(i => !checkRecog(i, task)).slice(0, 2);
    return t("quiz.hint.recog3", { a: LETTERS[wrongIdx[0]], b: LETTERS[wrongIdx[1]] });
  }
  /** Rechenweg für die Koordinate i von p_B: Spalte i von R mal p_A. */
  const pv = v => (v < 0 ? `(−${-v})` : `${v}`);
  const terms = i => [0, 1, 2].map(k => `${f(task.R[k][i])}·${pv(task.pA[k])}`).join(" + ").replace(/\+ −/g, "− ");

  /* ---------- Musterlösung ---------- */
  function solutionHtml() {
    const g = task.gen, T = task.type;
    let h = `<h3 class="ltitle">${t("quiz.sol.title")}</h3>`;
    if (T === "pose" || T === "matrix" || T === "recog") {
      const c = compose(g.order, g.ang, g.extr), idx = [0, 1, 2].filter(i => g.ang[i] !== 0);
      const seq = g.extr ? idx.slice().reverse() : idx; // Faktoren von links nach rechts
      const name = i => `R<sub>${g.order[i].toLowerCase()}</sub>(${g.ang[i]}°)`;
      if (T === "recog") {
        const right = task.options.findIndex((o, i) => checkRecog(i, task));
        h += `<p>${t("quiz.sol.recogRight", { letter: LETTERS[right] })}</p>`;
        h += `<p>${t("quiz.sol.recogCols", { x: [0, 1, 2].map(i => f(task.R[i][0])).join(", "), y: [0, 1, 2].map(i => f(task.R[i][1])).join(", "), z: [0, 1, 2].map(i => f(task.R[i][2])).join(", ") })}</p><ul class="qlist">`;
        task.options.forEach((o, i) => { if (i !== right) h += `<li><b>${LETTERS[i]}</b>: ${KIND[o.kind]()}</li>`; });
        h += `</ul><p>${t("quiz.sol.generated")}</p>`;
      } else {
        h += `<p>${t("quiz.sol.one", { order: orderLabel(g.order), mode: modeName(g.extr), ang: angList(g.ang) })}</p>`;
      }
      h += `<div class="eq"><span>R = ${seq.map(name).join(" · ")}</span></div>`;
      h += `<div class="eq">${seq.map(i => mat(c.Rs[i])).join("·")}${seq.length > 1 ? `=${mat(c.R, true)}` : ""}</div>`;
      if (T !== "recog") {
        h += `<p class="note">${t("quiz.sol.any")}</p>`;
        if (ts.mine && ts.mine.ang) h += `<p class="note good">${t("quiz.sol.mine", { order: orderLabel(ts.mine.order), mode: modeName(ts.mine.extr), ang: angList(ts.mine.ang), dev: ts.mine.dev.toFixed(1) })}</p>`;
      }
      return h;
    }
    // Punkt
    h += `<p>${t("quiz.sol.point")}</p><div class="eq"><span>p<sub>B</sub> = Rᵀ · p<sub>A</sub></span></div><div class="eq">${mat(tr(task.R))}·${vec(task.pA)}=${vec(task.pB)}</div>`;
    h += `<p>${t("quiz.sol.pointRows")}</p><ul class="qlist mono">`;
    ["x", "y", "z"].forEach((c, i) => { h += `<li>${c}<sub>B</sub> = ${c}′ · p<sub>A</sub> = ${terms(i)} = ${f(task.pB[i])}</li>`; });
    return h + "</ul>";
  }

  /* ---------- Darstellung ---------- */
  function controls() {
    const opt = (v, label, sel) => `<option value="${v}"${sel ? " selected" : ""}>${label}</option>`;
    return `<div class="row"><label class="lbl" for="qtype">${t("quiz.typeLabel")}</label>
      <select id="qtype">${[...TYPES, "mix"].map(v => opt(v, TYPE_NAME[v](), pref.type === v)).join("")}</select></div>
      <div class="row"><label class="lbl" for="qlevel">${t("quiz.levelLabel")}</label>
      <select id="qlevel">${LEVELS.map(l => opt(l, LEVEL_NAME[l](), pref.level === l)).join("")}</select>
      <button class="btn" data-q="new">${t(task ? "quiz.nextTask" : "quiz.newTask")}</button>${task ? `<button class="btn" data-q="end">${t("quiz.end")}</button>` : ""}</div>`;
  }
  function statsHtml() {
    const time = mmss((ts.end || performance.now()) - ts.start);
    return `<div class="qstats">
      <span>${t("quiz.stats.attempts", { n: ts.attempts })}</span><span>${t("quiz.stats.errors", { n: ts.errors })}</span>
      <span>${t("quiz.stats.time")} <b id="qtime" class="mono">${time}</b></span>
      <span>${t("quiz.stats.streak", { n: stats.streak, best: pref.best })}</span></div>
      <p class="lcount">${t("quiz.stats.solved", { solved: stats.solved, total: stats.total })}</p>`;
  }
  function taskHtml() {
    const T = task.type, done = finished();
    let h = `<p class="lstep">${TYPE_NAME[T]()} · ${LEVEL_NAME[task.level]()} · ${t("quiz.taskNo", { seed: task.seed })}</p>`;
    if (T === "pose") h += `<h3 class="ltitle" tabindex="-1">${t("quiz.task.pose")}</h3><p>${t("quiz.task.poseText")}</p>`;
    if (T === "matrix") h += `<h3 class="ltitle" tabindex="-1">${t("quiz.task.matrix")}</h3><div class="eq">${mat(task.R, true)}</div><p>${t("quiz.task.matrixText")}</p>`;
    if (T === "point") {
      h += `<h3 class="ltitle" tabindex="-1">${t("quiz.task.point")}</h3><p>${t("quiz.task.pointText")}</p>
        <div class="eq"><span>R =</span>${mat(task.R, true)}<span>p<sub>A</sub> =</span>${vec(task.pA)}</div>
        <div class="row"><span class="lbl">p<sub>B</sub> =</span><span class="pt trip">${[0, 1, 2].map(i => `<input type="text" inputmode="decimal" id="qp${i}" aria-label="${t("quiz.pointAria", { c: ["x", "y", "z"][i] })}" value="${ts.input ? ts.input[i] : ""}" ${done ? "disabled" : ""}>`).join("")}</span></div>
        <p class="note">${t("quiz.task.pointTol", { tol: POINT_TOL })}</p>`;
    }
    if (T === "recog") {
      h += `<h3 class="ltitle" tabindex="-1">${t("quiz.task.recog")}</h3><p>${t("quiz.task.recogText")}</p>
        <div class="qopts" role="radiogroup" aria-label="${t("quiz.task.recog")}">${task.options.map((o, i) => `<label class="qopt${ts.choice === i ? " sel" : ""}"><input type="radio" name="qopt" value="${i}" ${ts.choice === i ? "checked" : ""} ${done ? "disabled" : ""}> <b>${LETTERS[i]}</b> ${mat(o.R, true)}</label>`).join("")}</div>`;
    }
    h += `<div class="lnav"><button class="btn" data-q="check" ${done ? "disabled" : ""}>${t("quiz.check")}</button>
      <button class="btn" data-q="hint" ${done || ts.hints >= HINTS ? "disabled" : ""}>${t("quiz.hint.button", { n: ts.hints, total: HINTS })}</button>
      <button class="btn" data-q="reveal" ${done ? "disabled" : ""}>${t("quiz.reveal")}</button></div>`;
    h += `<p id="qfb" class="lgoal ${ts.fbClass}" role="status">${ts.fb || ""}</p>`;
    if (ts.hints) h += `<ol class="qlist">${Array.from({ length: ts.hints }, (_, k) => `<li>${hintText(k)}</li>`).join("")}</ol>`;
    if (done) h += `<div class="qsol">${solutionHtml()}</div>`;
    return h;
  }
  function render(focus) {
    const el = $("#quiz"); if (!el) return;
    if (task && task.type === "point" && $("#qp0")) ts.input = [0, 1, 2].map(i => $(`#qp${i}`).value); // Eingaben behalten
    el.innerHTML = task ? controls() + statsHtml() + taskHtml() : `<p class="note" style="margin-top:0">${t("quiz.intro")}</p>` + controls();
    if (focus) { const ft = el.querySelector(".ltitle"); if (ft) ft.focus({ preventScroll: true }); }
    app.update();
  }

  function handle(e) {
    const b = e.target.closest("button[data-q]");
    if (b && !b.disabled) {
      const k = b.dataset.q;
      if (k === "new") return start(pref.type);
      if (k === "end") return end();
      if (k === "check") return check();
      if (k === "reveal") return reveal();
      if (k === "hint" && ts.hints < HINTS) { ts.hints++; return render(); }
    }
  }
  function onChange(e) {
    if (e.target.id === "qtype") { pref.type = e.target.value; saveStore(pref); }
    if (e.target.id === "qlevel") { pref.level = +e.target.value; saveStore(pref); }
    if (e.target.name === "qopt") {
      ts.choice = +e.target.value;
      document.querySelectorAll("#quiz .qopt").forEach((l, i) => l.classList.toggle("sel", i === ts.choice));
    }
  }
  function onKey(e) { if (e.key === "Enter" && /^qp\d$/.test(e.target.id)) { e.preventDefault(); check(); } }

  /** 3D: Ziellage halbtransparent (Lage erreichen, Erkennen) bzw. nur das System B (Punkt umrechnen). */
  function sceneOptions() {
    if (!task || task.type === "matrix") return null;
    return { target: task.R, targetFrameOnly: task.type === "point" };
  }
  const active = () => !!task;
  /** Aufgabe aus dem Link; „Nächste Aufgabe“ bleibt dann bei Typ und Stufe dieser Aufgabe (ohne die Vorliebe zu speichern). */
  const restore = q => { if (validTask(q)) { pref.type = q.type; pref.level = q.level; start(q.type, q.level, q.seed); } };

  return { render, start, end, handle, onChange, onKey, sceneOptions, active, restore };
}
