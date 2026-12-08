/* Vergleich von Lagen und Punkten, z. B. für Lageaufgaben („Bringe das Objekt in diese Lage“). */
import { cross, dot } from "./matrix.js";
import { DEG } from "./rotation.js";

/** Drehwinkel (Radiant, 0..π) zwischen zwei Rotationsmatrizen A und B, d. h. der Winkel der Drehung Aᵀ·B.
    Über die Frobenius-Norm: ‖A − B‖² = 8·sin²(θ/2). Das ist auch nahe 0 numerisch stabil
    (anders als acos((Spur(AᵀB) − 1)/2)). Setzt voraus, dass A und B Drehungen sind. */
export function rotationAngle(A, B) {
  let s = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const d = A[i][j] - B[i][j]; s += d * d; }
  return 2 * Math.asin(Math.min(1, Math.sqrt(s) / (2 * Math.SQRT2)));
}

/** Liegt die Lage A innerhalb von tolDeg Grad an der Ziellage B? */
export const withinTolerance = (A, B, tolDeg) => rotationAngle(A, B) <= tolDeg * DEG;

/** Winkel (Radiant) zwischen zwei Vektoren; NaN, wenn einer (fast) null ist. */
export function vecAngle(a, b) {
  if (Math.hypot(...a) < 1e-12 || Math.hypot(...b) < 1e-12) return NaN;
  return Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
}

/** Liegt Punkt a nahe an b? Toleranz als Bogenlänge: |a − b| ≤ max(|b|, 1) · 2·sin(tol/2). */
export function pointsClose(a, b, tolDeg) {
  const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return d <= Math.max(Math.hypot(...b), 1) * 2 * Math.sin(tolDeg * DEG / 2);
}
