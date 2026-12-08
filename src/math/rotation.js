/* Drehungen: Elementardrehungen, Zusammensetzen, Quaternion, Achse-Winkel, Orthonormalisierung.
   Konventionen: Rechtssystem, Rechte-Hand-Regel, Spaltenvektoren p' = R·p. */
import { mul, cross, dot, I3 } from "./matrix.js";

export const AX = { X: 0, Y: 1, Z: 2 };
export const DEG = Math.PI / 180;

/** Elementardrehung um Achse a ("X" | "Y" | "Z") um t (Radiant). */
export function Rot(a, t) {
  const c = Math.cos(t), s = Math.sin(t);
  if (a === "X") return [[1, 0, 0], [0, c, -s], [0, s, c]];
  if (a === "Y") return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}

/** Zusammensetzen: extrinsisch R = R3·R2·R1, intrinsisch R = R1·R2·R3.
    Rs = Einzelmatrizen, P = Teilprodukte nach der 1., 2., 3. Drehung, R = Gesamtmatrix. */
export function compose(order, angDeg, extr) {
  const Rs = order.split("").map((a, i) => Rot(a, angDeg[i] * DEG));
  const P = [Rs[0]];
  P.push(extr ? mul(Rs[1], P[0]) : mul(P[0], Rs[1]));
  P.push(extr ? mul(Rs[2], P[1]) : mul(P[1], Rs[2]));
  return { Rs, P, R: P[2] };
}

/** Matrix -> Einheitsquaternion (w, x, y, z) mit w >= 0. */
export function quat(R) {
  const t = R[0][0] + R[1][1] + R[2][2];
  let w, x, y, z, s;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; w = s / 4; x = (R[2][1] - R[1][2]) / s; y = (R[0][2] - R[2][0]) / s; z = (R[1][0] - R[0][1]) / s; }
  else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { s = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; w = (R[2][1] - R[1][2]) / s; x = s / 4; y = (R[0][1] + R[1][0]) / s; z = (R[0][2] + R[2][0]) / s; }
  else if (R[1][1] > R[2][2]) { s = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; w = (R[0][2] - R[2][0]) / s; x = (R[0][1] + R[1][0]) / s; y = s / 4; z = (R[1][2] + R[2][1]) / s; }
  else { s = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; w = (R[1][0] - R[0][1]) / s; x = (R[0][2] + R[2][0]) / s; y = (R[1][2] + R[2][1]) / s; z = s / 4; }
  if (w < 0) { w = -w; x = -x; y = -y; z = -z; }
  return [w, x, y, z];
}

/** Quaternion (w >= 0) -> Achse und Winkel (Radiant, 0..π). Ohne Drehung: Achse z. */
export function axisAngle(q) {
  const sn = Math.sqrt(Math.max(0, 1 - q[0] * q[0]));
  const angle = 2 * Math.acos(Math.min(1, q[0]));
  const axis = sn < 1e-6 ? [0, 0, 1] : [q[1] / sn, q[2] / sn, q[3] / sn];
  return { axis, angle };
}

/** Drehung um die Einheitsachse n um den Winkel t (Rodrigues-Formel). */
export function rodrigues(n, t) {
  const K = [[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]], K2 = mul(K, K), s = Math.sin(t), c = 1 - Math.cos(t);
  return I3().map((r, i) => r.map((v, j) => v + s * K[i][j] + c * K2[i][j]));
}

/** Nächstliegende saubere Drehung: Gram-Schmidt auf Spalte 1 und 2, Spalte 3 = Kreuzprodukt.
    Liefert null, wenn die ersten beiden Spalten (fast) linear abhängig sind. */
export function orthonormalize(M) {
  const col = j => [M[0][j], M[1][j], M[2][j]];
  const nrm = v => { const n = Math.hypot(...v); return n < 1e-12 ? null : v.map(a => a / n); };
  const c0 = nrm(col(0)); if (!c0) return null;
  const b = col(1), d = dot(b, c0), c1 = nrm(b.map((a, i) => a - d * c0[i])); if (!c1) return null;
  const c2 = cross(c0, c1);
  return [0, 1, 2].map(i => [c0[i], c1[i], c2[i]]);
}
