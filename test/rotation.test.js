import { describe, it, expect } from "vitest";
import { mul, mv, tr, det, inv, I3, near } from "../src/math/matrix.js";
import { Rot, compose, quat, axisAngle, rodrigues, orthonormalize, DEG } from "../src/math/rotation.js";
import { ALL_ORDERS } from "../src/math/euler.js";
import { selfTest } from "../src/math/selftest.js";
import { rng, isRotation, matDist } from "./helpers.js";

const h = Math.PI / 2;

describe("Elementardrehungen (Rechte-Hand-Regel, Spaltenvektoren)", () => {
  it("90° um z bringt x auf y", () => expect(near(mv(Rot("Z", h), [1, 0, 0]), [0, 1, 0])).toBe(true));
  it("90° um x bringt y auf z", () => expect(near(mv(Rot("X", h), [0, 1, 0]), [0, 0, 1])).toBe(true));
  it("90° um y bringt z auf x", () => expect(near(mv(Rot("Y", h), [0, 0, 1]), [1, 0, 0])).toBe(true));
  it("die Drehachse bleibt fest", () => {
    expect(near(mv(Rot("X", 0.7), [1, 0, 0]), [1, 0, 0])).toBe(true);
    expect(near(mv(Rot("Y", 0.7), [0, 1, 0]), [0, 1, 0])).toBe(true);
    expect(near(mv(Rot("Z", 0.7), [0, 0, 1]), [0, 0, 1])).toBe(true);
  });
  it("ist orthogonal mit det = +1, Inverse = Transponierte = Drehung um −t", () => {
    for (const a of ["X", "Y", "Z"]) {
      const R = Rot(a, 1.234);
      expect(isRotation(R)).toBe(true);
      expect(matDist(inv(R), tr(R))).toBeLessThan(1e-12);
      expect(matDist(Rot(a, -1.234), tr(R))).toBeLessThan(1e-12);
    }
  });
  it("stimmt mit der Rodrigues-Formel um die Koordinatenachse überein", () => {
    expect(matDist(rodrigues([1, 0, 0], 0.4), Rot("X", 0.4))).toBeLessThan(1e-12);
    expect(matDist(rodrigues([0, 1, 0], 0.4), Rot("Y", 0.4))).toBeLessThan(1e-12);
    expect(matDist(rodrigues([0, 0, 1], 0.4), Rot("Z", 0.4))).toBeLessThan(1e-12);
  });
});

describe("compose für alle 12 Reihenfolgen", () => {
  const ang = [37, -58, 121];
  for (const o of ALL_ORDERS) {
    const [R1, R2, R3] = o.split("").map((a, i) => Rot(a, ang[i] * DEG));
    it(`${o} extrinsisch: R = R3·R2·R1`, () => {
      const c = compose(o, ang, true);
      expect(matDist(c.R, mul(R3, mul(R2, R1)))).toBeLessThan(1e-12);
      expect(matDist(c.P[0], R1)).toBeLessThan(1e-12);
      expect(matDist(c.P[1], mul(R2, R1))).toBeLessThan(1e-12);
      expect(isRotation(c.R)).toBe(true);
    });
    it(`${o} intrinsisch: R = R1·R2·R3`, () => {
      const c = compose(o, ang, false);
      expect(matDist(c.R, mul(mul(R1, R2), R3))).toBeLessThan(1e-12);
      expect(matDist(c.P[1], mul(R1, R2))).toBeLessThan(1e-12);
      expect(isRotation(c.R)).toBe(true);
    });
    it(`${o}: intrinsisch (a,b,c) = extrinsisch umgekehrt (c,b,a)`, () => {
      const rev = o.split("").reverse().join("");
      expect(matDist(compose(o, ang, false).R, compose(rev, ang.slice().reverse(), true).R)).toBeLessThan(1e-12);
    });
  }
  it("Spalten von R sind die gedrehten Achsen", () => {
    const R = compose("ZYX", [30, 20, 10], false).R;
    for (let j = 0; j < 3; j++) {
      const e = [0, 0, 0]; e[j] = 1;
      expect(near(mv(R, e), [R[0][j], R[1][j], R[2][j]])).toBe(true);
    }
  });
  it("Nichtkommutativität: 90° um x, dann z ≠ z, dann x", () => {
    expect(matDist(compose("XYZ", [90, 0, 90], true).R, compose("ZYX", [90, 0, 90], true).R)).toBeGreaterThan(0.5);
  });
});

describe("Orthonormalisierung", () => {
  it("macht aus einer verrauschten Matrix eine Drehung nahe am Original", () => {
    const noisy = [[1.01, .02, -.01], [.01, .98, .03], [-.02, .01, 1.02]], O = orthonormalize(noisy);
    expect(isRotation(O)).toBe(true);
    expect(matDist(O, I3())).toBeLessThan(0.05);
  });
  it("lässt eine Drehung unverändert", () => {
    const R = compose("ZXZ", [10, 70, -40], false).R;
    expect(matDist(orthonormalize(R), R)).toBeLessThan(1e-12);
  });
  it("macht aus einer Spiegelung ein Rechtssystem (det = +1)", () => {
    const M = [[1, 0, 0], [0, 1, 0], [0, 0, -1]];
    expect(det(M)).toBe(-1);
    const O = orthonormalize(M);
    expect(isRotation(O)).toBe(true);
    expect(matDist(O, I3())).toBeLessThan(1e-12);
  });
  it("liefert null bei abhängigen ersten Spalten", () => {
    expect(orthonormalize([[1, 2, 0], [1, 2, 0], [0, 0, 1]])).toBeNull();
    expect(orthonormalize([[0, 1, 0], [0, 0, 0], [0, 0, 1]])).toBeNull();
  });
  it("verrauschte Zufallsdrehungen bleiben nahe", () => {
    const r = rng(7);
    for (let n = 0; n < 500; n++) {
      const R = compose("XYZ", [r() * 360 - 180, r() * 180 - 90, r() * 360 - 180], true).R;
      const N = R.map(row => row.map(v => v + (r() - .5) * 1e-3));
      const O = orthonormalize(N);
      expect(isRotation(O, 1e-10)).toBe(true);
      expect(matDist(O, R)).toBeLessThan(5e-3);
    }
  });
});

describe("Quaternion und Achse-Winkel", () => {
  it("Einheit -> (1,0,0,0), Winkel 0", () => {
    expect(quat(I3())).toEqual([1, 0, 0, 0]);
    expect(axisAngle(quat(I3())).angle).toBe(0);
  });
  it("90° um z -> (cos45°, 0, 0, sin45°)", () => {
    expect(near(quat(Rot("Z", h)), [Math.SQRT1_2, 0, 0, Math.SQRT1_2])).toBe(true);
  });
  it("180°-Drehungen (alle Zweige der Berechnung)", () => {
    for (const [a, v] of [["X", [0, 1, 0, 0]], ["Y", [0, 0, 1, 0]], ["Z", [0, 0, 0, 1]]]) {
      const q = quat(Rot(a, Math.PI));
      expect(near(q.map(Math.abs), v, 1e-9)).toBe(true);
    }
  });
  it("Zufallstest: Rodrigues(Achse, Winkel) ergibt wieder R, |q| = 1, w ≥ 0", () => {
    const r = rng(42);
    for (let n = 0; n < 2000; n++) {
      const R = compose("ZYZ", [r() * 360 - 180, r() * 180, r() * 360 - 180], false).R;
      const q = quat(R);
      expect(Math.abs(Math.hypot(...q) - 1)).toBeLessThan(1e-9);
      expect(q[0]).toBeGreaterThanOrEqual(0);
      const { axis, angle } = axisAngle(q);
      expect(matDist(rodrigues(axis, angle), R)).toBeLessThan(1e-6);
    }
  });
});

describe("eingebauter Selbsttest", () => {
  it("alle Prüfungen bestehen", () => expect(selfTest().every(Boolean)).toBe(true));
});
