import { describe, it, expect } from "vitest";
import { generateTask, checkRotation, checkPoint, checkRecog, validTask, usedAxes, TYPES, LEVELS, POINT_TOL } from "../src/math/quiz.js";
import { rng, randInt, shuffle, newSeed, validSeed, MAX_SEED } from "../src/math/random.js";
import { compose, DEG } from "../src/math/rotation.js";
import { ALL_ORDERS, eulerSolutions } from "../src/math/euler.js";
import { rotationAngle } from "../src/math/compare.js";
import { mv, tr } from "../src/math/matrix.js";
import { isRotation } from "./helpers.js";

const SEEDS = Array.from({ length: 300 }, (_, i) => (i * 2654435761) >>> 0);

describe("Zufall mit Seed", () => {
  it("gleicher Seed, gleiche Folge; anderer Seed, andere Folge", () => {
    const a = rng(42), b = rng(42), c = rng(43);
    const xa = [a(), a(), a()], xb = [b(), b(), b()], xc = [c(), c(), c()];
    expect(xa).toEqual(xb);
    expect(xa).not.toEqual(xc);
    xa.forEach(v => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); });
  });
  it("randInt und shuffle", () => {
    const r = rng(1), seen = new Set();
    for (let i = 0; i < 500; i++) { const v = randInt(r, -3, 3); expect(v).toBeGreaterThanOrEqual(-3); expect(v).toBeLessThanOrEqual(3); seen.add(v); }
    expect(seen.size).toBe(7);
    expect(shuffle(rng(5), [1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
  });
  it("newSeed liefert gültige Seeds", () => {
    for (let i = 0; i < 20; i++) expect(validSeed(newSeed())).toBe(true);
    expect(validSeed(-1)).toBe(false);
    expect(validSeed(MAX_SEED + 1)).toBe(false);
    expect(validSeed(1.5)).toBe(false);
  });
});

describe("Aufgaben erzeugen", () => {
  it("reproduzierbar: gleicher Seed ergibt dieselbe Aufgabe", () => {
    for (const type of TYPES) for (const level of LEVELS) {
      expect(generateTask(type, level, 12345)).toEqual(generateTask(type, level, 12345));
    }
  });
  it("verschiedene Seeds ergeben verschiedene Aufgaben", () => {
    const Rs = SEEDS.slice(0, 40).map(s => generateTask("pose", 3, s).R);
    const distinct = Rs.filter((R, i) => Rs.findIndex(Q => rotationAngle(Q, R) < 1e-9) === i);
    expect(distinct.length).toBeGreaterThan(35);
  });
  it("Stufe 1: genau eine Achse, Vielfache von 15°, nicht null", () => {
    for (const s of SEEDS) {
      const { gen, R } = generateTask("pose", 1, s);
      expect(usedAxes(gen).length).toBe(1);
      const a = gen.ang.find(v => v !== 0);
      expect(Math.abs(a) % 15).toBe(0);
      expect(Math.abs(a)).toBeGreaterThanOrEqual(15);
      expect(rotationAngle(R, compose("XYZ", [0, 0, 0], true).R) / DEG).toBeCloseTo(Math.abs(a), 6);
    }
  });
  it("Stufe 2: zwei verschiedene Achsen, Winkel ±90° oder 180°", () => {
    for (const s of SEEDS) {
      const { gen } = generateTask("pose", 2, s);
      const ax = usedAxes(gen);
      expect(ax.length).toBe(2);
      expect(new Set(ax).size).toBe(2);
      gen.ang.filter(v => v !== 0).forEach(v => expect([90, -90, 180]).toContain(v));
    }
  });
  it("Stufe 3: drei Winkel, mittlerer Winkel mit Abstand zum Gimbal Lock", () => {
    for (const s of SEEDS) {
      const { gen } = generateTask("pose", 3, s);
      const proper = gen.order[0] === gen.order[2], m = Math.abs(gen.ang[1]);
      if (proper) { expect(m).toBeGreaterThanOrEqual(20); expect(m).toBeLessThanOrEqual(160); }
      else expect(m).toBeLessThanOrEqual(70);
      gen.ang.forEach(v => expect(Number.isInteger(v)).toBe(true));
    }
  });
  it("jede Zielmatrix ist eine Drehung", () => {
    for (const s of SEEDS) for (const level of LEVELS) expect(isRotation(generateTask("matrix", level, s).R, 1e-12)).toBe(true);
  });
  it("Punkt: ganzzahliges p_A, Lösung p_B = Rᵀ·p_A", () => {
    for (const s of SEEDS) for (const level of LEVELS) {
      const q = generateTask("point", level, s);
      expect(q.pA.every(Number.isInteger)).toBe(true);
      expect(q.pA.some(v => v !== 0)).toBe(true);
      const back = mv(q.R, q.pB);
      back.forEach((v, i) => expect(v).toBeCloseTo(q.pA[i], 12));
    }
  });
  it("Erkennen: vier verschiedene Matrizen, genau eine richtig", () => {
    for (const s of SEEDS) for (const level of LEVELS) {
      const q = generateTask("recog", level, s);
      expect(q.options.length).toBe(4);
      const right = q.options.map((o, i) => checkRecog(i, q)).filter(Boolean);
      expect(right.length).toBe(1);
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(rotationAngle(q.options[i].R, q.options[j].R) / DEG).toBeGreaterThan(10);
      q.options.forEach(o => expect(isRotation(o.R, 1e-12)).toBe(true));
    }
  });
  it("Erkennen: die richtige Antwort steht nicht immer an derselben Stelle", () => {
    const pos = new Set(SEEDS.slice(0, 60).map(s => generateTask("recog", 2, s).options.findIndex(o => o.kind === "correct")));
    expect(pos.size).toBe(4);
  });
  it("Erkennen: typische Fehler kommen als falsche Antworten vor", () => {
    const kinds = new Set(SEEDS.flatMap(s => LEVELS.flatMap(l => generateTask("recog", l, s).options.map(o => o.kind))));
    for (const k of ["correct", "transpose", "reading", "axis"]) expect(kinds.has(k)).toBe(true);
  });
});

describe("Prüfen: jede Lösung mit derselben Matrix zählt", () => {
  it("Lage/Matrix: alle Euler-Darstellungen in allen 12 Folgen werden akzeptiert", () => {
    for (const s of SEEDS.slice(0, 60)) for (const level of LEVELS) {
      const q = generateTask("matrix", level, s);
      for (const o of ALL_ORDERS) for (const extr of [true, false]) {
        for (const sol of eulerSolutions(q.R, o, extr)) {
          const R = compose(o, sol.ang, extr).R;
          expect(checkRotation(R, q, 0.001).ok).toBe(true);
        }
      }
    }
  });
  it("Lage/Matrix: Toleranz in Grad", () => {
    const q = generateTask("pose", 1, 7);
    const a = q.gen.ang[0], o = q.gen.order;
    expect(checkRotation(compose(o, [a + 2, 0, 0], true).R, q, 3).ok).toBe(true);
    const far = checkRotation(compose(o, [a + 5, 0, 0], true).R, q, 3);
    expect(far.ok).toBe(false);
    expect(far.dev).toBeCloseTo(5, 6);
  });
  it("Punkt: Toleranz je Koordinate, ungültige Eingaben sind falsch", () => {
    const q = generateTask("point", 3, 99);
    expect(checkPoint(q.pB, q).ok).toBe(true);
    expect(checkPoint(q.pB.map(v => +v.toFixed(2)), q).ok).toBe(true);
    expect(checkPoint(q.pB.map((v, i) => (i === 1 ? v + 2 * POINT_TOL : v)), q).ok).toBe(false);
    expect(checkPoint(q.pA, q).ok).toBe(q.pA.every((v, i) => Math.abs(v - q.pB[i]) <= POINT_TOL));
    expect(checkPoint([NaN, 0, 0], q).ok).toBe(false);
    expect(checkPoint([1, 2], q).ok).toBe(false);
  });
  it("Punkt: typischer Fehler R statt Rᵀ wird nicht akzeptiert (außer R ist symmetrisch)", () => {
    let caught = 0;
    for (const s of SEEDS.slice(0, 100)) {
      const q = generateTask("point", 3, s), wrong = mv(q.R, q.pA);
      if (!checkPoint(wrong, q).ok) caught++;
    }
    expect(caught).toBeGreaterThan(95);
  });
  it("Seed-Prüfung für Links", () => {
    expect(validTask({ type: "pose", level: 2, seed: 5 })).toBe(true);
    expect(validTask({ type: "quiz", level: 2, seed: 5 })).toBe(false);
    expect(validTask({ type: "pose", level: 4, seed: 5 })).toBe(false);
    expect(validTask({ type: "pose", level: 1, seed: -5 })).toBe(false);
    expect(validTask(null)).toBe(false);
  });
});
