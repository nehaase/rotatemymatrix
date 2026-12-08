import { describe, it, expect } from "vitest";
import { compose } from "../src/math/rotation.js";
import { mul, dot } from "../src/math/matrix.js";
import { Rot, DEG } from "../src/math/rotation.js";
import {
  ALL_ORDERS, ORDERS, validOrder, eulerSolutions, pickNearest, gimbalSeq, isLock, lockAngle, wrapDeg, wrapPi
} from "../src/math/euler.js";
import { ringAxes, ringFrames, mobility, missingAxis } from "../src/math/gimbal.js";
import { rng, matDist } from "./helpers.js";

describe("Hilfsfunktionen", () => {
  it("validOrder", () => {
    expect(ALL_ORDERS.every(validOrder)).toBe(true);
    expect(ORDERS.every(validOrder)).toBe(true);
    for (const bad of ["XXY", "XYY", "ABC", "XY", "XYZX", "", null, "xyz"]) expect(validOrder(bad)).toBe(false);
  });
  it("wrapPi/wrapDeg liegen in [−π, π)", () => {
    expect(wrapDeg(190)).toBeCloseTo(-170);
    expect(wrapDeg(-190)).toBeCloseTo(170);
    expect(wrapPi(3 * Math.PI)).toBeCloseTo(-Math.PI);
  });
});

describe("Rückrechnung Matrix -> Winkel", () => {
  const N = 10000;
  it(`Zufallstest mit ${N} Fällen über alle 12 Folgen, extrinsisch und intrinsisch`, () => {
    const r = rng(20260601);
    let worst = 0, checked = 0;
    for (let n = 0; n < N; n++) {
      const o = ALL_ORDERS[n % 12], extr = Math.floor(n / 12) % 2 === 0;
      const ang = [r() * 360 - 180, r() * 360 - 180, r() * 360 - 180];
      const R = compose(o, ang, extr).R;
      const sols = eulerSolutions(R, o, extr);
      expect(sols.length).toBeGreaterThanOrEqual(1);
      for (const s of sols) {
        const d = matDist(compose(o, s.ang, extr).R, R);
        worst = Math.max(worst, d); checked++;
        s.ang.forEach(a => { expect(a).toBeGreaterThanOrEqual(-180 - 1e-9); expect(a).toBeLessThanOrEqual(180 + 1e-9); });
      }
      // Die Ausgangswinkel (oder eine äquivalente Lösung) gehören zu den Lösungen
      const best = pickNearest(sols, ang);
      if (!best.gimbal) expect(best.ang.reduce((t, a, i) => t + Math.abs(wrapDeg(a - ang[i])), 0)).toBeLessThan(1e-6);
    }
    expect(checked).toBeGreaterThanOrEqual(N);
    expect(worst).toBeLessThan(1e-9);
  });

  it("außerhalb des Locks gibt es genau zwei verschiedene Lösungen", () => {
    for (const o of ALL_ORDERS) for (const extr of [true, false]) {
      const sols = eulerSolutions(compose(o, [20, 40, 60], extr).R, o, extr);
      expect(sols.length).toBe(2);
      expect(sols.every(s => !s.gimbal)).toBe(true);
      expect(Math.abs(sols[0].ang[1] - sols[1].ang[1])).toBeGreaterThan(1);
    }
  });

  it("zweite Lösung: Tait-Bryan 180° − θ2, Proper Euler −θ2", () => {
    const tb = eulerSolutions(compose("XYZ", [20, 40, 60], false).R, "XYZ", false);
    expect(tb.map(s => s.ang[1]).sort((a, b) => a - b)).toEqual([expect.closeTo(40, 9), expect.closeTo(140, 9)]);
    const pe = eulerSolutions(compose("ZYZ", [20, 40, 60], false).R, "ZYZ", false);
    expect(pe.map(s => s.ang[1]).sort((a, b) => a - b)).toEqual([expect.closeTo(-40, 9), expect.closeTo(40, 9)]);
  });
});

describe("Gimbal Lock", () => {
  it("Tait-Bryan bei θ2 = ±90°: eine Lösung mit θ3 = 0, Matrix stimmt", () => {
    for (const o of ALL_ORDERS.filter(o => o[0] !== o[2])) for (const extr of [true, false]) for (const m of [90, -90]) {
      const ang = [35, m, -50], R = compose(o, ang, extr).R;
      const sols = eulerSolutions(R, o, extr);
      expect(sols.length).toBe(1);
      expect(sols[0].gimbal).toBe(true);
      expect(sols[0].ang[1]).toBeCloseTo(m, 6);
      expect(sols[0].ang[extr ? 0 : 2]).toBe(0); // θ3 der intrinsischen Folge = 0
      expect(matDist(compose(o, sols[0].ang, extr).R, R)).toBeLessThan(1e-9);
    }
  });
  it("Proper Euler bei θ2 = 0° und 180°", () => {
    for (const o of ALL_ORDERS.filter(o => o[0] === o[2])) for (const extr of [true, false]) for (const m of [0, 180]) {
      const ang = [35, m, -50], R = compose(o, ang, extr).R;
      const sols = eulerSolutions(R, o, extr);
      expect(sols.length).toBe(1);
      expect(sols[0].gimbal).toBe(true);
      expect(matDist(compose(o, sols[0].ang, extr).R, R)).toBeLessThan(1e-9);
    }
  });
  it("im Lock zählt nur θ1 ± θ3", () => {
    const a = compose("XYZ", [30, 90, 40], false).R, b = compose("XYZ", [50, 90, 20], false).R;
    expect(matDist(a, b)).toBeLessThan(1e-12); // XYZ, θ2 = +90°: Summe θ1 + θ3 konstant
  });
  it("isLock und lockAngle", () => {
    expect(isLock("XYZ", [0, 89, 0])).toBe(true);
    expect(isLock("XYZ", [0, -91, 0])).toBe(true);
    expect(isLock("XYZ", [0, 80, 0])).toBe(false);
    expect(isLock("ZYZ", [0, 1, 0])).toBe(true);
    expect(isLock("ZYZ", [0, 179, 0])).toBe(true);
    expect(isLock("ZYZ", [0, 90, 0])).toBe(false);
    expect(lockAngle("XYZ")).toBe(90);
    expect(lockAngle("ZXZ")).toBe(0);
  });
  it("Kardanringe: Produkt der Ringe = Gesamtmatrix", () => {
    for (const o of ALL_ORDERS) for (const extr of [true, false]) {
      const ang = [-120, 10, 75], g = gimbalSeq(o, ang, extr);
      const F = mul(mul(Rot(g.seq[0], g.u[0] * DEG), Rot(g.seq[1], g.u[1] * DEG)), Rot(g.seq[2], g.u[2] * DEG));
      expect(matDist(F, compose(o, ang, extr).R)).toBeLessThan(1e-12);
      expect(matDist(ringFrames(o, ang, extr).F[2], compose(o, ang, extr).R)).toBeLessThan(1e-12);
    }
  });
  it("Beweglichkeit: 1 in Grundstellung, 0 im Lock; fehlende Achse steht senkrecht", () => {
    expect(mobility(ringAxes("XYZ", [0, 0, 0], false).w)).toBeCloseTo(1, 12);
    const la = ringAxes("XYZ", [30, 90, 40], false);
    expect(mobility(la.w)).toBeLessThan(1e-12);
    const n = missingAxis(la.w);
    expect(Math.abs(dot(n, la.w[0]))).toBeLessThan(1e-12);
    expect(Math.abs(dot(n, la.w[1]))).toBeLessThan(1e-12);
    expect(Math.abs(dot(n, la.w[2]))).toBeLessThan(1e-12);
  });
});
