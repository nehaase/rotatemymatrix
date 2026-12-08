/* Eingebauter Selbsttest (im Panel unter „Eigenschaften“ angezeigt). Die ausführlichen Tests liegen in test/. */
import { mul, mv, tr, det, I3, maxAbs, sub, near } from "./matrix.js";
import { Rot, compose, orthonormalize, DEG } from "./rotation.js";
import { ALL_ORDERS, eulerSolutions, gimbalSeq } from "./euler.js";

export function selfTest() {
  const h = Math.PI / 2, e = compose("XYZ", [30, 40, 50], true).R, i = compose("ZYX", [50, 40, 30], false).R;
  const sets = [[30, 40, 50], [-120, 10, 75], [170, -60, -100], [20, 90, 35], [20, 0, 35], [-45, -90, 10], [10, 180, 20]];
  let round = true, rings = true;
  ALL_ORDERS.forEach(o => [true, false].forEach(x => sets.forEach(a => {
    const R = compose(o, a, x).R;
    eulerSolutions(R, o, x).forEach(s => { if (maxAbs(sub(compose(o, s.ang, x).R, R)) > 1e-9) round = false; });
    const g = gimbalSeq(o, a, x), F = mul(mul(Rot(g.seq[0], g.u[0] * DEG), Rot(g.seq[1], g.u[1] * DEG)), Rot(g.seq[2], g.u[2] * DEG));
    if (maxAbs(sub(F, R)) > 1e-12) rings = false;
  })));
  const noisy = [[1.01, .02, -.01], [.01, .98, .03], [-.02, .01, 1.02]], O = orthonormalize(noisy);
  return [
    near(mv(Rot("Z", h), [1, 0, 0]), [0, 1, 0]),
    near(mv(Rot("X", h), [0, 1, 0]), [0, 0, 1]),
    near(mv(Rot("Y", h), [0, 0, 1]), [1, 0, 0]),
    maxAbs(sub(e, i)) < 1e-12 && Math.abs(det(e) - 1) < 1e-12 && maxAbs(sub(mul(tr(e), e), I3())) < 1e-12,
    round, rings,
    !!O && Math.abs(det(O) - 1) < 1e-12 && maxAbs(sub(mul(tr(O), O), I3())) < 1e-12
  ];
}
