/* Aus den Einstellungen (Reihenfolge, Winkel, Schalter, Punkt) alle Matrizen und Punktkoordinaten berechnen. */
import { mul, mv, tr } from "./matrix.js";
import { compose } from "./rotation.js";

/** s: { order, ang, ang2, extr, active, chain, p } (Winkel in Grad), kA: Animationsfaktor 0..1.
    Liefert c (A→B), c2 (B→C oder null), R = R_AB, Rt = Gesamtdrehung (R_AC in der Kette),
    pA, pB, pC (oder null) und pL = Punkt im letzten System.
    Aktiv: p sind Koordinaten am Körper (in B bzw. C). Passiv: p sind Koordinaten in A. */
export function computeFrames(s, kA = 1) {
  const chain = !!s.chain;
  const c = compose(s.order, s.ang.map(a => a * kA), s.extr);
  const c2 = chain ? compose(s.order, s.ang2.map(a => a * kA), s.extr) : null;
  const Rt = chain ? mul(c.R, c2.R) : c.R, p = s.p;
  let pA, pB, pC = null;
  if (s.active) {
    if (chain) { pC = p.slice(); pB = mv(c2.R, pC); pA = mv(c.R, pB); } else { pB = p.slice(); pA = mv(c.R, pB); }
  } else {
    pA = p.slice(); pB = mv(tr(c.R), pA); if (chain) pC = mv(tr(c2.R), pB);
  }
  return { c, c2, R: c.R, Rt, pA, pB, pC, pL: chain ? pC : pB };
}
