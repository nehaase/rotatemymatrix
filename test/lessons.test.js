/* Spielt jede Lektion Schritt für Schritt durch:
   - Ziel ist beim Betreten des Schritts noch nicht erfüllt,
   - die hinterlegte Lösung (bzw. die Aktion) erfüllt es,
   - alle Texte existieren in beiden Sprachen. */
import { describe, it, expect, beforeEach } from "vitest";
import { LESSONS } from "../src/lessons/catalog.js";
import { BASE, checkStep, hasGoal } from "../src/lessons/engine.js";
import { tradeAction, nudgeAction, reorderAction } from "../src/lessons/gimbalLock.js";
import { state, DEFAULT_STATE } from "../src/ui/state.js";
import { computeFrames } from "../src/math/frames.js";
import { compose, DEG } from "../src/math/rotation.js";
import { rotationAngle } from "../src/math/compare.js";
import { isLock, reverseOrder } from "../src/math/euler.js";
import { mobility, ringAxes } from "../src/math/gimbal.js";
import { setLang } from "../src/i18n/index.js";
import { isRotation } from "./helpers.js";

const clone = o => JSON.parse(JSON.stringify(o));
const patchOf = x => (typeof x === "function" ? x() : x);
const TOL = 3;
const app = {
  update() {}, syncRows() {}, buildRows() {}, stopAnim() {}, setOrderSelect() {},
  setAll(o) { Object.assign(state, o); state.prev = null; },
  swapOrder() { state.order = reverseOrder(state.order); state.ang.reverse(); state.ang2.reverse(); }
};
let said = null;
const api = { app, say: fn => { said = fn; } };
const check = (S, acted = false) => checkStep(S, computeFrames(state), state, TOL, acted);

describe("Lektionskatalog", () => {
  it("acht Lektionen mit eindeutigen IDs, darunter Gimbal Lock", () => {
    expect(LESSONS.length).toBe(8);
    expect(new Set(LESSONS.map(L => L.id)).size).toBe(8);
    expect(LESSONS.map(L => L.id)).toEqual(["oneAxis", "readMatrix", "noncomm", "activePassive", "intrExtr", "pointTransform", "gimbal", "chain"]);
  });
  it("jede Lektion hat mindestens drei Schritte und mindestens eine Aufgabe", () => {
    for (const L of LESSONS) {
      expect(L.steps.length, L.id).toBeGreaterThanOrEqual(3);
      expect(L.steps.some(hasGoal), L.id).toBe(true);
    }
  });
  it("es gibt Lageaufgaben mit Ziellage, und alle Ziellagen sind Drehungen", () => {
    const targets = LESSONS.flatMap(L => L.steps.filter(S => S.target).map(S => S.target()));
    expect(targets.length).toBeGreaterThanOrEqual(8);
    targets.forEach(T => expect(isRotation(T, 1e-12)).toBe(true));
  });
  for (const lang of ["de", "en"]) {
    it(`alle Texte vorhanden (${lang})`, () => {
      setLang(lang);
      for (const L of LESSONS) {
        const texts = [L.title(), L.summary()];
        for (const S of L.steps) {
          texts.push(S.title(), S.text());
          if (S.hint) texts.push(S.hint());
          (S.acts || []).forEach(a => texts.push(a.label()));
        }
        texts.forEach(x => { expect(x, L.id).not.toMatch(/^lessons\./); expect(x.length).toBeGreaterThan(2); });
      }
      setLang("de");
    });
  }
});

for (const L of LESSONS) {
  describe(`Lektion ${L.id}`, () => {
    beforeEach(() => {
      Object.assign(state, DEFAULT_STATE(), clone({ ...BASE, ...patchOf(L.setup) }));
    });
    it("jeder Schritt: Ziel anfangs offen, mit Lösung erreicht", () => {
      L.steps.forEach((S, i) => {
        const where = `${L.id} Schritt ${i + 1}`;
        const patch = patchOf(S.setup); if (patch) app.setAll(clone(patch));
        if (S.onEnter) S.onEnter(api);
        if (!hasGoal(S)) { expect(check(S).ok, where).toBe(true); return; }
        expect(check(S).ok, `${where}: Ziel darf beim Betreten nicht schon erfüllt sein`).toBe(false);
        if (S.goal === "action") {
          said = null;
          S.acts[0].run(api);
          expect(check(S, true).ok, where).toBe(true);
          expect(typeof said, `${where}: Aktion liefert eine Meldung`).toBe("function");
        } else {
          expect(S.solution, `${where}: Lösung fehlt`).toBeTruthy();
          app.setAll(clone(patchOf(S.solution)));
          const r = check(S);
          expect(r.ok, `${where}: Lösung erfüllt das Ziel nicht (Abweichung ${r.dev})`).toBe(true);
          if (r.dev !== null) expect(r.dev, where).toBeLessThan(1e-6);
        }
      });
    });
  });
}

describe("Gimbal-Lock-Aktionen", () => {
  beforeEach(() => Object.assign(state, DEFAULT_STATE(), clone({ ...BASE, order: "XYZ", extr: false, ang: [20, 90, 30] })));
  it("θ₁ ändern und θ₃ ausgleichen ändert die Lage nicht", () => {
    const R0 = compose(state.order, state.ang, state.extr).R;
    tradeAction();
    expect(state.ang[0]).toBeCloseTo(50, 9);
    expect(rotationAngle(R0, compose(state.order, state.ang, state.extr).R)).toBeLessThan(1e-9);
  });
  it("5° um die fehlende Achse: Lage dreht sich um 5°, Winkel springen", () => {
    const before = state.ang.slice(), R0 = compose(state.order, before, state.extr).R;
    nudgeAction();
    expect(rotationAngle(R0, compose(state.order, state.ang, state.extr).R) / DEG).toBeCloseTo(5, 4);
    const jump = Math.max(...state.ang.map((a, i) => Math.abs(a - before[i])));
    expect(jump).toBeGreaterThan(10);
  });
  it("andere Reihenfolge: gleiche Lage, aber weit weg vom Lock", () => {
    const R0 = compose(state.order, state.ang, state.extr).R;
    expect(isLock(state.order, state.ang)).toBe(true);
    reorderAction();
    expect(state.order).not.toBe("XYZ");
    expect(rotationAngle(R0, compose(state.order, state.ang, state.extr).R)).toBeLessThan(1e-5);
    expect(mobility(ringAxes(state.order, state.ang, state.extr).w)).toBeGreaterThan(.5);
  });
});
