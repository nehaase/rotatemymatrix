/* Alle Lektionen in Reihenfolge der Übersicht. Aufbau eines Schritts: siehe engine.js.
   Jeder Schritt mit Ziel hat eine solution; test/lessons.test.js prüft, dass sie das Ziel erfüllt
   und dass das Ziel beim Betreten des Schritts noch nicht erfüllt ist. */
import { mul, I3 } from "../math/matrix.js";
import { Rot, compose, DEG } from "../math/rotation.js";
import { eulerSolutions } from "../math/euler.js";
import { rotationAngle, vecAngle, pointsClose } from "../math/compare.js";
import { t } from "../i18n/index.js";
import { mat } from "../ui/format.js";
import { gimbalLesson } from "./gimbalLock.js";

const Rx = d => Rot("X", d * DEG), Ry = d => Rot("Y", d * DEG), Rz = d => Rot("Z", d * DEG);
const near = (A, B, tol) => rotationAngle(A, B) <= tol * DEG;
const nearAng = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < .5);
/* Alle Schlüssel werden ausgeschrieben (nicht zusammengesetzt), damit test/i18n.test.js prüfen kann, dass sie existieren. */

const oneAxis = {
  id: "oneAxis",
  title: () => t("lessons.oneAxis.title"), summary: () => t("lessons.oneAxis.summary"),
  setup: { last: 2 },
  steps: [
    { title: () => t("lessons.oneAxis.s1.title"), text: () => t("lessons.oneAxis.s1.text"), hint: () => t("lessons.oneAxis.s1.hint"),
      target: () => Rz(90), solution: { ang: [0, 0, 90] } },
    { title: () => t("lessons.oneAxis.s2.title"), text: () => t("lessons.oneAxis.s2.text"), hint: () => t("lessons.oneAxis.s2.hint"),
      setup: { ang: [0, 0, 0], last: 2 }, target: () => Rz(-60), solution: { ang: [0, 0, -60] } },
    { title: () => t("lessons.oneAxis.s3.title"), text: () => t("lessons.oneAxis.s3.text"), hint: () => t("lessons.oneAxis.s3.hint"),
      setup: { ang: [0, 0, 0], last: 0 }, target: () => Rx(90), solution: { ang: [90, 0, 0] } },
    { title: () => t("lessons.oneAxis.s4.title"), text: () => t("lessons.oneAxis.s4.text"), hint: () => t("lessons.oneAxis.s4.hint"),
      setup: { ang: [0, 0, 0], last: 0 },
      goal: (fr, s) => Math.abs(s.ang[0]) >= 30 && Math.abs(s.ang[1]) < .5 && Math.abs(s.ang[2]) < .5,
      solution: { ang: [45, 0, 0] } }
  ]
};

const READ_TARGET = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]; // x′ = y, y′ = z, z′ = x
const readMatrix = {
  id: "readMatrix",
  title: () => t("lessons.readMatrix.title"), summary: () => t("lessons.readMatrix.summary"),
  setup: { ang: [0, 0, 90], last: 2 },
  steps: [
    { title: () => t("lessons.readMatrix.s1.title"), text: () => t("lessons.readMatrix.s1.text") },
    { title: () => t("lessons.readMatrix.s2.title"), text: () => t("lessons.readMatrix.s2.text"), hint: () => t("lessons.readMatrix.s2.hint"),
      setup: { ang: [0, 0, 0], last: 1 },
      goal: (fr, s, tol) => vecAngle(fr.R.map(r => r[0]), [0, 0, 1]) <= tol * DEG,
      progress: fr => t("lessons.readMatrix.s2.progress", { deg: (vecAngle(fr.R.map(r => r[0]), [0, 0, 1]) / DEG).toFixed(1) }),
      solution: { ang: [0, -90, 0] } },
    { title: () => t("lessons.readMatrix.s3.title"), text: () => t("lessons.readMatrix.s3.text", { mat: mat(READ_TARGET, true) }), hint: () => t("lessons.readMatrix.s3.hint"),
      setup: { ang: [0, 0, 0] }, target: () => READ_TARGET, solution: { ang: [90, 0, 90] } },
    { title: () => t("lessons.readMatrix.s4.title"), text: () => t("lessons.readMatrix.s4.text") }
  ]
};

const NC_TARGET = mul(Rz(90), Rx(90)); // erst x, dann z (feste Achsen)
const NC_BACK = eulerSolutions(NC_TARGET, "ZYX", true)[0].ang.map(a => Math.round(a * 1e6) / 1e6);
const noncomm = {
  id: "noncomm",
  title: () => t("lessons.noncomm.title"), summary: () => t("lessons.noncomm.summary"),
  setup: {},
  steps: [
    { title: () => t("lessons.noncomm.s1.title"), text: () => t("lessons.noncomm.s1.text"), hint: () => t("lessons.noncomm.s1.hint"),
      target: () => NC_TARGET, solution: { ang: [90, 0, 90] } },
    { title: () => t("lessons.noncomm.s2.title"), text: () => t("lessons.noncomm.s2.text"), hint: () => t("lessons.noncomm.s2.hint"),
      setup: { order: "XYZ", extr: true, ang: [90, 0, 90], last: 2 },
      acts: [{ label: () => t("lessons.noncomm.s2.act"), run: api => api.app.swapOrder() }],
      goal: (fr, s) => s.order === "ZYX" && nearAng(s.ang, [90, 0, 90]),
      solution: { order: "ZYX", ang: [90, 0, 90] } },
    { title: () => t("lessons.noncomm.s3.title"), text: () => t("lessons.noncomm.s3.text"), hint: () => t("lessons.noncomm.s3.hint"),
      setup: { order: "ZYX", extr: true, ang: [90, 0, 90] },
      target: () => NC_TARGET, goal: (fr, s) => s.order === "ZYX",
      solution: { order: "ZYX", ang: NC_BACK } },
    { title: () => t("lessons.noncomm.s4.title"), text: () => t("lessons.noncomm.s4.text") }
  ]
};

const activePassive = {
  id: "activePassive",
  title: () => t("lessons.activePassive.title"), summary: () => t("lessons.activePassive.summary"),
  setup: { p: [1, 0, 0], last: 2 },
  steps: [
    { title: () => t("lessons.activePassive.s1.title"), text: () => t("lessons.activePassive.s1.text"), hint: () => t("lessons.activePassive.s1.hint"),
      goal: (fr, s, tol) => pointsClose(fr.pA, [0, 1, 0], tol), solution: { ang: [0, 0, 90] } },
    { title: () => t("lessons.activePassive.s2.title"), text: () => t("lessons.activePassive.s2.text"), hint: () => t("lessons.activePassive.s2.hint"),
      setup: { active: true, ang: [0, 0, 90], p: [1, 0, 0] },
      goal: (fr, s) => !s.active, solution: { active: false } },
    { title: () => t("lessons.activePassive.s3.title"), text: () => t("lessons.activePassive.s3.text"), hint: () => t("lessons.activePassive.s3.hint"),
      setup: { active: false, ang: [0, 0, 0], p: [1, 0, 0], last: 2 },
      goal: (fr, s, tol) => !s.active && pointsClose(fr.pB, [0, 1, 0], tol) && pointsClose(s.p, [1, 0, 0], tol),
      solution: { ang: [0, 0, -90] } },
    { title: () => t("lessons.activePassive.s4.title"), text: () => t("lessons.activePassive.s4.text") }
  ]
};

const IE_TARGET = compose("XYZ", [90, 90, 0], true).R;
const intrExtr = {
  id: "intrExtr",
  title: () => t("lessons.intrExtr.title"), summary: () => t("lessons.intrExtr.summary"),
  setup: {},
  steps: [
    { title: () => t("lessons.intrExtr.s1.title"), text: () => t("lessons.intrExtr.s1.text"), hint: () => t("lessons.intrExtr.s1.hint"),
      target: () => IE_TARGET, solution: { ang: [90, 90, 0] } },
    { title: () => t("lessons.intrExtr.s2.title"), text: () => t("lessons.intrExtr.s2.text"), hint: () => t("lessons.intrExtr.s2.hint"),
      setup: { order: "XYZ", extr: true, ang: [90, 90, 0], last: 1 },
      goal: (fr, s) => !s.extr && s.order === "XYZ" && nearAng(s.ang, [90, 90, 0]), solution: { extr: false } },
    { title: () => t("lessons.intrExtr.s3.title"), text: () => t("lessons.intrExtr.s3.text"), hint: () => t("lessons.intrExtr.s3.hint"),
      setup: { order: "XYZ", extr: false, ang: [90, 90, 0] },
      target: () => IE_TARGET, goal: (fr, s) => !s.extr, solution: { order: "ZYX", ang: [0, 90, 90] } },
    { title: () => t("lessons.intrExtr.s4.title"), text: () => t("lessons.intrExtr.s4.text") }
  ]
};

const pointTransform = {
  id: "pointTransform",
  title: () => t("lessons.pointTransform.title"), summary: () => t("lessons.pointTransform.summary"),
  setup: { ang: [0, 0, 90], p: [1, 0, 0], last: 2 },
  steps: [
    { title: () => t("lessons.pointTransform.s1.title"), text: () => t("lessons.pointTransform.s1.text"), hint: () => t("lessons.pointTransform.s1.hint"),
      goal: (fr, s, tol) => pointsClose(fr.pA, [0, 2, 0], tol) && near(fr.R, Rz(90), tol), solution: { p: [2, 0, 0] } },
    { title: () => t("lessons.pointTransform.s2.title"), text: () => t("lessons.pointTransform.s2.text"), hint: () => t("lessons.pointTransform.s2.hint"),
      setup: { ang: [0, 0, 90], p: [1, 0, 0] },
      goal: (fr, s, tol) => pointsClose(fr.pA, [-1, 0, 1], tol) && near(fr.R, Rz(90), tol), solution: { p: [0, 1, 1] } },
    { title: () => t("lessons.pointTransform.s3.title"), text: () => t("lessons.pointTransform.s3.text"), hint: () => t("lessons.pointTransform.s3.hint"),
      setup: { ang: [0, 0, 0], p: [0, 1, 0], last: 0 },
      goal: (fr, s, tol) => pointsClose(fr.pA, [0, 0, 1], tol) && pointsClose(s.p, [0, 1, 0], tol), solution: { ang: [90, 0, 0] } },
    { title: () => t("lessons.pointTransform.s4.title"), text: () => t("lessons.pointTransform.s4.text") }
  ]
};

const chain = {
  id: "chain",
  title: () => t("lessons.chain.title"), summary: () => t("lessons.chain.summary"),
  setup: { chain: true, order: "ZYX", p: [1, 0, 0] },
  steps: [
    { title: () => t("lessons.chain.s1.title"), text: () => t("lessons.chain.s1.text"), hint: () => t("lessons.chain.s1.hint"),
      target: () => Rz(90), goal: (fr, s, tol) => s.chain && near(fr.c2.R, I3(), tol), solution: { ang: [90, 0, 0], ang2: [0, 0, 0] } },
    { title: () => t("lessons.chain.s2.title"), text: () => t("lessons.chain.s2.text"), hint: () => t("lessons.chain.s2.hint"),
      setup: { chain: true, ang: [90, 0, 0], ang2: [0, 0, 0], last: 1, lastG: 1 },
      target: () => mul(Rz(90), Ry(90)), goal: (fr, s, tol) => s.chain && near(fr.R, Rz(90), tol), solution: { ang2: [0, 90, 0] } },
    { title: () => t("lessons.chain.s3.title"), text: () => t("lessons.chain.s3.text"), hint: () => t("lessons.chain.s3.hint"),
      setup: { chain: true, ang: [90, 0, 0], ang2: [0, 0, 0], last: 2, lastG: 1 },
      target: () => NC_TARGET, goal: (fr, s, tol) => s.chain && near(fr.R, Rz(90), tol), solution: { ang2: [0, 0, 90] } },
    { title: () => t("lessons.chain.s4.title"), text: () => t("lessons.chain.s4.text") }
  ]
};

export const LESSONS = [oneAxis, readMatrix, noncomm, activePassive, intrExtr, pointTransform, gimbalLesson, chain];
