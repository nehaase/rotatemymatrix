import { describe, it, expect } from "vitest";
import { I3, mv, det } from "../src/math/matrix.js";
import { Rot, compose, DEG } from "../src/math/rotation.js";
import { I4, mul4, fromRt, rotOf, transOf, apply4, invRigid, transl } from "../src/math/homogeneous.js";
import { dhMatrix, forwardKinematics, DEFAULT_DH, validRow } from "../src/math/dh.js";
import { CAM_BASE, DEFAULT_CAM, worldToCamera, extrinsic, project, intrinsic, validCam, IMAGE } from "../src/math/camera.js";
import { orientationMatrix, toSliders, simAngles, IMU_ORDER } from "../src/math/imu.js";
import { rng, matDist, isRotation } from "./helpers.js";

const near3 = (a, b, tol = 1e-9) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));

describe("homogene 4×4-Matrizen", () => {
  it("fromRt, rotOf, transOf, apply4", () => {
    const R = Rot("Z", 90 * DEG), T = fromRt(R, [1, 2, 3]);
    expect(matDist(rotOf(T), R)).toBe(0);
    expect(transOf(T)).toEqual([1, 2, 3]);
    near3(apply4(T, [1, 0, 0]), [1, 3, 3]);
    expect(T[3]).toEqual([0, 0, 0, 1]);
  });
  it("Inverse einer starren Transformation", () => {
    const r = rng(11);
    for (let n = 0; n < 200; n++) {
      const T = fromRt(compose("ZYX", [r() * 360, r() * 180 - 90, r() * 360], true).R, [r() * 4 - 2, r() * 4 - 2, r() * 4 - 2]);
      expect(matDist(mul4(T, invRigid(T)), I4())).toBeLessThan(1e-12);
      expect(matDist(mul4(invRigid(T), T), I4())).toBeLessThan(1e-12);
    }
  });
  it("Verkettung: erst T2, dann T1 anwenden = T1·T2", () => {
    const T1 = fromRt(Rot("X", 0.3), [1, 0, 0]), T2 = fromRt(Rot("Y", -0.7), [0, 2, -1]), p = [0.5, -1, 2];
    near3(apply4(mul4(T1, T2), p), apply4(T1, apply4(T2, p)));
  });
});

describe("Denavit-Hartenberg (klassisch)", () => {
  it("geschlossene Form stimmt mit dem Produkt Rot_z·Trans_z·Trans_x·Rot_x überein", () => {
    const r = rng(5);
    for (let n = 0; n < 200; n++) {
      const th = r() * 360 - 180, d = r() * 3 - 1, a = r() * 3 - 1, al = r() * 360 - 180;
      const c = Math.cos(th * DEG), s = Math.sin(th * DEG), ca = Math.cos(al * DEG), sa = Math.sin(al * DEG);
      const closed = [[c, -s * ca, s * sa, a * c], [s, c * ca, -c * sa, a * s], [0, sa, ca, d], [0, 0, 0, 1]];
      expect(matDist(dhMatrix(th, d, a, al), closed)).toBeLessThan(1e-12);
    }
  });
  it("ebener Zweigelenkarm: bekannte Endeffektor-Position", () => {
    const fk = forwardKinematics([{ theta: 30, d: 0, a: 2, alpha: 0 }, { theta: 60, d: 0, a: 1, alpha: 0 }]);
    near3(fk.position, [2 * Math.cos(30 * DEG) + Math.cos(90 * DEG), 2 * Math.sin(30 * DEG) + Math.sin(90 * DEG), 0]);
    expect(matDist(fk.R, Rot("Z", 90 * DEG))).toBeLessThan(1e-12);
  });
  it("Standardarm: T_0i kumuliert, Basis = I, Orientierung ist eine Drehung", () => {
    const fk = forwardKinematics(DEFAULT_DH);
    expect(fk.T.length).toBe(4);
    expect(matDist(fk.T[0], I4())).toBe(0);
    expect(matDist(fk.T[3], mul4(mul4(fk.A[0], fk.A[1]), fk.A[2]))).toBeLessThan(1e-12);
    expect(isRotation(fk.R, 1e-12)).toBe(true);
    // erstes Gelenk: d = 1.2 entlang z0, α = 90°: z1 liegt waagerecht
    near3(transOf(fk.T[1]), [0, 0, 1.2]);
  });
  it("Gelenk 1 dreht den ganzen Arm um die senkrechte Achse", () => {
    const a = forwardKinematics(DEFAULT_DH), rows = DEFAULT_DH.map(r => ({ ...r }));
    rows[0].theta = 90;
    const b = forwardKinematics(rows);
    near3(b.position, mv(Rot("Z", 90 * DEG), a.position));
  });
  it("validRow", () => {
    expect(validRow({ theta: "10", d: 0, a: 1, alpha: 0 })).toEqual({ theta: 10, d: 0, a: 1, alpha: 0 });
    expect(validRow({ theta: "x", d: 0, a: 1, alpha: 0 })).toBeNull();
    expect(validRow(null)).toBeNull();
  });
});

describe("Lochkamera (OpenCV)", () => {
  it("Startlage: Blick entlang Welt-x, rechts = −y, unten = −z", () => {
    expect(isRotation(CAM_BASE, 1e-15)).toBe(true);
    expect(CAM_BASE.map(r => r[2])).toEqual([1, 0, 0]);   // z_C
    expect(CAM_BASE.map(r => r[0])).toEqual([0, -1, 0]);  // x_C
    expect(CAM_BASE.map(r => r[1])).toEqual([0, 0, -1]);  // y_C
  });
  it("Welt -> Kamera -> Bild für bekannte Punkte", () => {
    const t = [-5, 0, 1];
    near3(worldToCamera(CAM_BASE, t, [0, 0, 1]), [0, 0, 5]);           // geradeaus: Bildmitte
    let p = project([0, 0, 5], DEFAULT_CAM);
    expect([p.u, p.v]).toEqual([320, 240]);
    near3(worldToCamera(CAM_BASE, t, [0, -1, 1]), [1, 0, 5]);          // Welt −y = rechts im Bild
    p = project([1, 0, 5], DEFAULT_CAM);
    expect(p.u).toBeCloseTo(420, 9);
    near3(worldToCamera(CAM_BASE, t, [0, 0, 0]), [0, 1, 5]);           // tiefer = weiter unten im Bild (v größer)
    expect(project([0, 1, 5], DEFAULT_CAM).v).toBeCloseTo(340, 9);
  });
  it("Punkte hinter der Kamera werden nicht projiziert, außerhalb des Bildes erkannt", () => {
    expect(project([0, 0, -1], DEFAULT_CAM)).toMatchObject({ front: false, inside: false });
    expect(project([0, 0, 0], DEFAULT_CAM).front).toBe(false);
    expect(project([10, 0, 1], DEFAULT_CAM)).toMatchObject({ front: true, inside: false });
  });
  it("extrinsische Matrix: T_CW · (p_W, 1) = p_C, und K·p_C/z = (u, v, 1)", () => {
    const r = rng(8);
    for (let n = 0; n < 100; n++) {
      const R = compose("XYZ", [r() * 360, r() * 180 - 90, r() * 360], true).R, t = [r() * 4, r() * 4, r() * 4], pW = [r() * 4, r() * 4, r() * 4];
      const pC = worldToCamera(R, t, pW);
      near3(apply4(extrinsic(R, t), pW), pC);
      if (pC[2] > 0.1) {
        const k = mv(intrinsic(DEFAULT_CAM), pC), pr = project(pC, DEFAULT_CAM);
        expect(k[0] / k[2]).toBeCloseTo(pr.u, 9);
        expect(k[1] / k[2]).toBeCloseTo(pr.v, 9);
      }
    }
  });
  it("Bildgröße und validCam", () => {
    expect(IMAGE).toEqual({ w: 640, h: 480 });
    expect(validCam({ f: "400", cx: 300, cy: 200, t: [1, 2, 3] })).toEqual({ f: 400, cx: 300, cy: 200, t: [1, 2, 3] });
    expect(validCam({ f: 0, cx: 300, cy: 200, t: [1, 2, 3] })).toBeNull();
    expect(validCam({ f: 400, cx: 300, cy: 200, t: [1, 2] })).toBeNull();
  });
});

describe("IMU / DeviceOrientation", () => {
  it("R = R_z(α)·R_x(β)·R_y(γ), Folge z-x-y intrinsisch", () => {
    expect(IMU_ORDER).toBe("ZXY");
    const R = orientationMatrix(30, 40, -20);
    expect(matDist(R, [Rot("Z", 30 * DEG), Rot("X", 40 * DEG), Rot("Y", -20 * DEG)].reduce((A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]))))).toBeLessThan(1e-12);
  });
  it("Bedeutung der Winkel: flach liegend = Einheit; β = 90° stellt das Gerät auf", () => {
    expect(matDist(orientationMatrix(0, 0, 0), I3())).toBe(0);
    near3(orientationMatrix(0, 90, 0).map(r => r[1]), [0, 0, 1]);      // Oberkante (y) zeigt nach oben
    near3(orientationMatrix(90, 0, 0).map(r => r[0]), [0, 1, 0]);      // α = 90°: Gerät-x zeigt nach Norden
  });
  it("Reglerwerte liegen in ±180° und ergeben dieselbe Matrix", () => {
    const s = toSliders(350, -170, 80);
    s.forEach(v => { expect(v).toBeGreaterThanOrEqual(-180); expect(v).toBeLessThanOrEqual(180); });
    expect(matDist(compose("ZXY", s, false).R, orientationMatrix(350, -170, 80))).toBeLessThan(1e-12);
  });
  it("Simulation: Werte in den Sensorbereichen, stetig", () => {
    let prev = simAngles(0);
    for (let t = 0.05; t < 120; t += 0.05) {
      const a = simAngles(t);
      expect(a.alpha).toBeGreaterThanOrEqual(0); expect(a.alpha).toBeLessThan(360);
      expect(Math.abs(a.beta)).toBeLessThanOrEqual(180);
      expect(Math.abs(a.gamma)).toBeLessThanOrEqual(90);
      expect(Math.abs(a.beta - prev.beta)).toBeLessThan(2);
      expect(Math.abs(a.gamma - prev.gamma)).toBeLessThan(2);
      prev = a;
    }
    expect(det(orientationMatrix(prev.alpha, prev.beta, prev.gamma))).toBeCloseTo(1, 12);
  });
});
