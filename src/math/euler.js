/* Euler-Winkel: Drehfolgen, Rückrechnung Matrix -> Winkel (alle Folgen, beide Lösungen), Gimbal Lock. */
import { mul, tr, clamp1 } from "./matrix.js";
import { AX, Rot } from "./rotation.js";

/** Die acht Folgen im Auswahlmenü. */
export const ORDERS = ["XYZ", "ZYX", "XZY", "YXZ", "YZX", "ZXY", "ZYZ", "ZXZ"];
/** Alle zwölf gültigen Folgen (6 Tait-Bryan, 6 Proper Euler). */
export const ALL_ORDERS = ["XYZ", "XZY", "YXZ", "YZX", "ZXY", "ZYX", "XYX", "XZX", "YXY", "YZY", "ZXZ", "ZYZ"];

export const validOrder = o => /^[XYZ]{3}$/.test(o || "") && o[0] !== o[1] && o[1] !== o[2];
export const reverseOrder = o => o.split("").reverse().join("");

export const eps3 = (i, j, k) => ((j - i) * (k - j) * (k - i)) / 2;
export const wrapPi = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
export const wrapDeg = a => wrapPi(a * Math.PI / 180) * 180 / Math.PI;

/* Intrinsisch R = R_i(t1) R_j(t2) R_k(t3). Mit u = R e_k = R_i(t1) R_j(t2) e_k folgt:
   Tait-Bryan (i,j,k verschieden), s = eps(i,j,k):  u = ( s sin t2 | -s cos t2 sin t1 | cos t2 cos t1 ) in (i,j,k)
   Proper Euler (i = k), l = dritte Achse, s = eps(i,j,l):  R[i][i] = cos t2,  R[j][i] = sin t2 sin t1,  R[l][i] = -s sin t2 cos t1
   t3 ergibt sich danach aus M = R_j(t2)^T R_i(t1)^T R = R_k(t3).
   Winkel in Radiant. Beim Gimbal Lock eine Lösung mit t3 = 0 und gimbal: true. */
export function eulerIntrinsic(R, seq) {
  const i = AX[seq[0]], j = AX[seq[1]], k = AX[seq[2]], proper = i === k, TOL = 1e-6;
  const p = (k + 1) % 3, q = (k + 2) % 3;
  const third = (t1, t2) => { const M = mul(tr(Rot(seq[1], t2)), mul(tr(Rot(seq[0], t1)), R)); return Math.atan2(M[q][p], M[p][p]); };
  const gimbal = t2 => { // t3 := 0, dann ist R Rb(t2)^T = Ra(t1)
    const N = mul(R, tr(Rot(seq[1], t2))), pp = (i + 1) % 3, qq = (i + 2) % 3;
    return [{ ang: [Math.atan2(N[qq][pp], N[pp][pp]), t2, 0], gimbal: true }];
  };
  const out = [];
  if (!proper) {
    const s = eps3(i, j, k), t2a = Math.asin(clamp1(s * R[i][k]));
    if (Math.abs(Math.cos(t2a)) < TOL) return gimbal(t2a);
    [t2a, wrapPi(Math.PI - t2a)].forEach(t2 => {
      const sg = Math.sign(Math.cos(t2));
      const t1 = Math.atan2(-s * R[j][k] * sg, R[k][k] * sg);
      out.push({ ang: [t1, t2, third(t1, t2)], gimbal: false });
    });
  } else {
    const l = 3 - i - j, s = eps3(i, j, l), t2a = Math.acos(clamp1(R[i][i]));
    if (Math.sin(t2a) < TOL) return gimbal(t2a);
    [t2a, -t2a].forEach(t2 => {
      const sg = Math.sign(Math.sin(t2));
      const t1 = Math.atan2(R[j][i] * sg, -s * R[l][i] * sg);
      out.push({ ang: [t1, t2, third(t1, t2)], gimbal: false });
    });
  }
  return out;
}

/** Alle Lösungen in Grad. Extrinsisch (a,b,c; t1,t2,t3) ist dieselbe Drehung wie intrinsisch (c,b,a; t3,t2,t1). */
export function eulerSolutions(R, order, extr) {
  const seq = extr ? reverseOrder(order) : order;
  return eulerIntrinsic(R, seq).map(s => ({ gimbal: s.gimbal, ang: (extr ? s.ang.slice().reverse() : s.ang).map(a => a * 180 / Math.PI) }));
}

/** Lösung mit dem kleinsten Winkelabstand zu cur (Grad). */
export function pickNearest(sols, cur) {
  const d = s => s.ang.reduce((t, a, i) => t + Math.abs(wrapDeg(a - cur[i])), 0);
  return sols.reduce((b, s) => (d(s) < d(b) ? s : b), sols[0]);
}

/** Kardanringe: dieselbe Endlage als intrinsische Folge (außen -> innen) mit Winkeln u (Grad). */
export function gimbalSeq(order, angDeg, extr) {
  return extr ? { seq: reverseOrder(order), u: angDeg.slice().reverse() } : { seq: order, u: angDeg.slice() };
}

/** Steht der mittlere Winkel (Grad) innerhalb von 2° am Gimbal Lock? (±90° bzw. 0°/180°) */
export function isLock(order, angs) {
  const proper = order[0] === order[2], m = angs[1];
  return proper ? (Math.abs(m) < 2 || Math.abs(m) > 178) : Math.abs(Math.abs(m) - 90) < 2;
}

/** Winkel des mittleren Reglers, bei dem der Lock eintritt (Grad). */
export const lockAngle = order => (order[0] === order[2] ? 0 : 90);
