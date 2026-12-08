import { mul, tr, det, sub, maxAbs, I3 } from "../src/math/matrix.js";

/** Deterministischer Zufallsgenerator (mulberry32), damit fehlschlagende Fälle reproduzierbar sind. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isRotation = (R, tol = 1e-12) =>
  maxAbs(sub(mul(tr(R), R), I3())) < tol && Math.abs(det(R) - 1) < tol;

export const matDist = (A, B) => maxAbs(sub(A, B));
