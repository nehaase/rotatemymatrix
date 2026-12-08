/* Homogene 4×4-Transformationen T = [R t; 0 1] (Drehung plus Verschiebung).
   Nur für Szenarien, die Translation brauchen (Roboterarm, Kamera). */
import { tr, mv } from "./matrix.js";

export const I4 = () => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];

export function mul4(A, B) {
  return A.map(r => [0, 1, 2, 3].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j] + r[3] * B[3][j]));
}
/** T aus Drehung R (3×3) und Verschiebung t. */
export const fromRt = (R, t) => [[...R[0], t[0]], [...R[1], t[1]], [...R[2], t[2]], [0, 0, 0, 1]];
export const rotOf = T => [T[0].slice(0, 3), T[1].slice(0, 3), T[2].slice(0, 3)];
export const transOf = T => [T[0][3], T[1][3], T[2][3]];
/** Punkt p (3D) mit T abbilden: R·p + t. */
export const apply4 = (T, p) => { const R = rotOf(T), t = transOf(T), q = mv(R, p); return [q[0] + t[0], q[1] + t[1], q[2] + t[2]]; };
/** Inverse einer starren Transformation: [Rᵀ, −Rᵀ·t]. */
export function invRigid(T) {
  const RT = tr(rotOf(T)), t = mv(RT, transOf(T));
  return fromRt(RT, [-t[0], -t[1], -t[2]]);
}
export const transl = (x, y, z) => fromRt([[1, 0, 0], [0, 1, 0], [0, 0, 1]], [x, y, z]);
export const rot4 = R => fromRt(R, [0, 0, 0]);
