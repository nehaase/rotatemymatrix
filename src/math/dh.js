/* Roboterarm mit klassischer Denavit-Hartenberg-Konvention (z. B. Spong):
   A_i = Rot_z(θ_i) · Trans_z(d_i) · Trans_x(a_i) · Rot_x(α_i), Gesamttransformation T_03 = A_1 · A_2 · A_3.
   Alle Gelenke sind Drehgelenke um die Achse z_(i−1). Winkel in Grad, Längen in Einheiten des 3D-Bildes. */
import { Rot, DEG } from "./rotation.js";
import { I4, mul4, rot4, transl, rotOf, transOf } from "./homogeneous.js";

/** Standardarm: Drehung um die senkrechte Achse, dann zwei Glieder in einer Ebene. */
export const DEFAULT_DH = [
  { theta: 0, d: 1.2, a: 0, alpha: 90 },
  { theta: 40, d: 0, a: 1.6, alpha: 0 },
  { theta: -60, d: 0, a: 1.2, alpha: 0 }
];

/** A_i als Produkt der vier Elementartransformationen (aus der eigenen Rot-Funktion). */
export function dhMatrix(theta, d, a, alpha) {
  return mul4(mul4(mul4(rot4(Rot("Z", theta * DEG)), transl(0, 0, d)), transl(a, 0, 0)), rot4(Rot("X", alpha * DEG)));
}

/** Vorwärtskinematik: A_i je Gelenk, T_0i kumuliert (T[0] = Basis = I), Endeffektor-Lage. */
export function forwardKinematics(rows) {
  const A = rows.map(r => dhMatrix(r.theta, r.d, r.a, r.alpha));
  const T = [I4()];
  A.forEach(Ai => T.push(mul4(T[T.length - 1], Ai)));
  const end = T[T.length - 1];
  return { A, T, end, position: transOf(end), R: rotOf(end) };
}

/** Prüft eine DH-Zeile auf endliche Zahlen; liefert sie mit Zahlen oder null. */
export function validRow(r) {
  if (!r) return null;
  const v = { theta: +r.theta, d: +r.d, a: +r.a, alpha: +r.alpha };
  return Object.values(v).every(Number.isFinite) ? v : null;
}
