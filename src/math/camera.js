/* Lochkamera mit OpenCV-Konvention.
   Kamerasystem: x nach rechts, y nach unten, z in Blickrichtung. Bild: u nach rechts, v nach unten, Ursprung oben links.
   Lage der Kamera in der Welt: R_WC (Spalten = Kameraachsen in Weltkoordinaten) und t (Kamerazentrum in der Welt).
   Welt -> Kamera: p_C = R_WCᵀ · (p_W − t).  Kamera -> Bild: u = f·x/z + c_x, v = f·y/z + c_y (nur für z > 0). */
import { tr, mv } from "./matrix.js";
import { fromRt } from "./homogeneous.js";

export const IMAGE = { w: 640, h: 480 };
export const DEFAULT_CAM = { f: 500, cx: 320, cy: 240, t: [-3.5, 0, 1] };

/** Startlage der Kamera: Blick entlang Welt-x, Bild-rechts = Welt −y, Bild-unten = Welt −z.
    Spalten: x_C, y_C, z_C in Weltkoordinaten. Im Kameraszenario ist R_WC die Matrix der Regler (System B = Kamera);
    beim Betreten werden die Regler so gesetzt, dass R_WC = CAM_BASE gilt. */
export const CAM_BASE = [[0, 0, 1], [-1, 0, 0], [0, -1, 0]];

export function worldToCamera(R_WC, t, pW) {
  return mv(tr(R_WC), [pW[0] - t[0], pW[1] - t[1], pW[2] - t[2]]);
}
/** Extrinsische Matrix T_CW (Welt -> Kamera) als 4×4: [R_WCᵀ, −R_WCᵀ·t]. */
export function extrinsic(R_WC, t) {
  const RT = tr(R_WC), m = mv(RT, t);
  return fromRt(RT, [-m[0], -m[1], -m[2]]);
}
/** Projektion eines Punktes in Kamerakoordinaten. front: liegt vor der Kamera; inside: trifft das Bild. */
export function project(pC, cam, img = IMAGE) {
  const front = pC[2] > 1e-9;
  if (!front) return { front: false, inside: false, u: NaN, v: NaN };
  const u = cam.f * pC[0] / pC[2] + cam.cx, v = cam.f * pC[1] / pC[2] + cam.cy;
  return { front, inside: u >= 0 && u <= img.w && v >= 0 && v <= img.h, u, v };
}
/** Kameramatrix K (intrinsisch). */
export const intrinsic = cam => [[cam.f, 0, cam.cx], [0, cam.f, cam.cy], [0, 0, 1]];

export function validCam(c) {
  if (!c || !Array.isArray(c.t) || c.t.length !== 3) return null;
  const v = { f: +c.f, cx: +c.cx, cy: +c.cy, t: c.t.map(Number) };
  return [v.f, v.cx, v.cy, ...v.t].every(Number.isFinite) && v.f > 0 ? v : null;
}
