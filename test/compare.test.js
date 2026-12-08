import { describe, it, expect } from "vitest";
import { mul, tr, I3 } from "../src/math/matrix.js";
import { Rot, compose, rodrigues, DEG } from "../src/math/rotation.js";
import { rotationAngle, withinTolerance, vecAngle, pointsClose } from "../src/math/compare.js";
import { computeFrames } from "../src/math/frames.js";
import { ALL_ORDERS } from "../src/math/euler.js";
import { rng, matDist } from "./helpers.js";

describe("Drehwinkel zwischen zwei Lagen", () => {
  it("gleiche Lage: 0", () => {
    expect(rotationAngle(I3(), I3())).toBe(0);
    const R = compose("ZYX", [10, 20, 30], true).R;
    expect(rotationAngle(R, R)).toBe(0);
  });
  it("Elementardrehung um θ hat Abstand θ zur Einheit", () => {
    for (const a of ["X", "Y", "Z"]) for (const d of [0.01, 1, 3, 45, 90, 179]) {
      expect(rotationAngle(I3(), Rot(a, d * DEG)) / DEG).toBeCloseTo(d, 9);
    }
  });
  it("180° und numerisch stabil bei sehr kleinen Winkeln", () => {
    expect(rotationAngle(I3(), Rot("Y", Math.PI)) / DEG).toBeCloseTo(180, 9);
    expect(rotationAngle(I3(), Rot("Z", 1e-7))).toBeCloseTo(1e-7, 15);
  });
  it("Zufallstest: Abstand = Winkel von Aᵀ·B, symmetrisch, linksinvariant", () => {
    const r = rng(3);
    for (let n = 0; n < 2000; n++) {
      const A = compose("XYZ", [r() * 360 - 180, r() * 180 - 90, r() * 360 - 180], true).R;
      const ax = [r() - .5, r() - .5, r() - .5], l = Math.hypot(...ax), th = r() * Math.PI;
      const B = mul(A, rodrigues(ax.map(v => v / l), th));
      expect(rotationAngle(A, B)).toBeCloseTo(th, 9);
      expect(rotationAngle(B, A)).toBeCloseTo(th, 9);
      const C = compose("ZXZ", [r() * 360, r() * 180, r() * 360], false).R;
      expect(rotationAngle(mul(C, A), mul(C, B))).toBeCloseTo(th, 9);
    }
  });
  it("prüft die Lage, nicht die Winkel: zwei Winkelsätze derselben Lage haben Abstand 0", () => {
    const A = compose("XYZ", [30, 90, 40], false).R, B = compose("XYZ", [50, 90, 20], false).R;
    expect(withinTolerance(A, B, 0.001)).toBe(true);
    for (const o of ALL_ORDERS) {
      const R = compose(o, [20, 40, 60], true).R;
      expect(rotationAngle(R, compose(o.split("").reverse().join(""), [60, 40, 20], false).R)).toBeLessThan(1e-7);
    }
  });
  it("Toleranzgrenze", () => {
    expect(withinTolerance(I3(), Rot("X", 2.9 * DEG), 3)).toBe(true);
    expect(withinTolerance(I3(), Rot("X", 3.1 * DEG), 3)).toBe(false);
  });
});

describe("Vektoren und Punkte", () => {
  it("vecAngle", () => {
    expect(vecAngle([1, 0, 0], [0, 1, 0]) / DEG).toBeCloseTo(90, 12);
    expect(vecAngle([1, 0, 0], [-2, 0, 0]) / DEG).toBeCloseTo(180, 12);
    expect(vecAngle([1, 1, 0], [2, 2, 0])).toBeCloseTo(0, 12);
    expect(vecAngle([0, 0, 0], [1, 0, 0])).toBeNaN();
  });
  it("pointsClose skaliert mit dem Abstand vom Ursprung", () => {
    expect(pointsClose([0, 1, 0], [0, 1, 0], 3)).toBe(true);
    expect(pointsClose([0.04, 1, 0], [0, 1, 0], 3)).toBe(true);   // 0.04 < 2·sin(1.5°) ≈ 0.052
    expect(pointsClose([0.06, 1, 0], [0, 1, 0], 3)).toBe(false);
    expect(pointsClose([0.08, 2, 0], [0, 2, 0], 3)).toBe(true);   // |b| = 2: doppelte Toleranz
  });
});

describe("computeFrames", () => {
  const base = { order: "XYZ", ang: [0, 0, 90], ang2: [0, 0, 0], extr: true, active: true, chain: false, p: [1, 0, 0] };
  it("aktiv: p_A = R · p_B", () => {
    const f = computeFrames(base);
    expect(f.pB).toEqual([1, 0, 0]);
    expect(f.pA.map(v => +v.toFixed(12))).toEqual([0, 1, 0]);
    expect(f.pL).toBe(f.pB);
  });
  it("passiv: p_B = Rᵀ · p_A", () => {
    const f = computeFrames({ ...base, active: false });
    expect(f.pA).toEqual([1, 0, 0]);
    expect(f.pB.map(v => +v.toFixed(12))).toEqual([0, -1, 0]);
  });
  it("Kette: Rt = R_AB · R_BC, Punkt aus C über B nach A", () => {
    const s = { ...base, chain: true, order: "ZYX", ang: [90, 0, 0], ang2: [0, 90, 0] };
    const f = computeFrames(s);
    expect(matDist(f.Rt, mul(Rot("Z", 90 * DEG), Rot("Y", 90 * DEG)))).toBeLessThan(1e-12);
    expect(matDist(mul(tr(f.R), f.Rt), f.c2.R)).toBeLessThan(1e-12);
    expect(f.pL).toBe(f.pC);
    const p = computeFrames({ ...s, active: false });
    expect(p.pA).toEqual([1, 0, 0]);
    expect(p.pC).not.toBeNull();
  });
  it("Animationsfaktor skaliert die Winkel", () => {
    expect(matDist(computeFrames(base, 0.5).R, Rot("Z", 45 * DEG))).toBeLessThan(1e-12);
    expect(matDist(computeFrames(base, 0).R, I3())).toBeLessThan(1e-12);
  });
});
