/* Geometrie der Kardanringe für die Gimbal-Lock-Lektion.
   Die Drehachse jedes Reglers in Weltkoordinaten: Ring m dreht um F_(m-1)·e, wobei F das Produkt
   der äußeren Ringe ist (intrinsische Folge; extrinsisch = umgekehrte Folge, Ring m ↔ Regler 2−m).
   Beweglichkeit = |det(w1, w2, w3)|: 1 bei senkrechten Achsen, 0 wenn sie in einer Ebene liegen. */
import { mul, mv, cross, dot, I3 } from "./matrix.js";
import { AX, Rot, DEG } from "./rotation.js";
import { gimbalSeq } from "./euler.js";

/** Drehachsen der drei Ringe (außen -> innen) in Weltkoordinaten. */
export function ringAxes(order, angDeg, extr) {
  const g = gimbalSeq(order, angDeg, extr);
  let F = I3();
  const w = [];
  for (let m = 0; m < 3; m++) {
    const e = [0, 0, 0]; e[AX[g.seq[m]]] = 1;
    w.push(mv(F, e));
    F = mul(F, Rot(g.seq[m], g.u[m] * DEG));
  }
  return { w, seq: g.seq };
}

/** Ringstellungen: kumulierte Matrizen F_1, F_2, F_3 (außen -> innen). */
export function ringFrames(order, angDeg, extr) {
  const g = gimbalSeq(order, angDeg, extr);
  const F = [];
  let M = I3();
  for (let m = 0; m < 3; m++) { M = mul(M, Rot(g.seq[m], g.u[m] * DEG)); F.push(M); }
  return { F, seq: g.seq, u: g.u };
}

export const mobility = w => Math.abs(dot(w[0], cross(w[1], w[2])));

/** Normale auf die Ebene der ersten beiden Achsen (im Lock: die fehlende Drehachse). */
export function missingAxis(w) {
  const n = cross(w[0], w[1]), l = Math.hypot(...n);
  return n.map(v => v / l);
}
