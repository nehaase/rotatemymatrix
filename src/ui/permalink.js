/* Permalink: Zustand <-> URL-Hash. Rein, ohne DOM, damit testbar.
   Format (unverändert gegenüber der Einzeldatei-Version, alte Links bleiben gültig):
   o=Reihenfolge a=θ1,θ2,θ3 e=extrinsisch m=aktiv u=deg|rad p=x,y,z c=Kette b=φ1,φ2,φ3
   s=Zwischenstellungen w=Achse/Bogen j=Projektionen g=Kardanringe
   l=de|en (Sprache, seit Phase 2; fehlt sie, gilt localStorage bzw. Browsersprache)
   q=Typ,Stufe,Seed (laufende Übungsaufgabe, seit Phase 4; z. B. q=pose,2,123456)
   Seit Phase 5, nur außerhalb der Standardansicht: sc=Szenario, av=1 (Luftfahrt-Achsen),
   dh=θ,d,a,α je Gelenk (12 Zahlen, Roboterarm), cam=f,cx,cy,tx,ty,tz (Kamera) */
import { validOrder } from "../math/euler.js";
import { LANGS } from "../i18n/index.js";
import { validTask } from "../math/quiz.js";
import { validRow } from "../math/dh.js";
import { validCam } from "../math/camera.js";

const SCN = ["standard", "aircraft", "robot", "camera", "imu"];

const BOOLS = [["e", "extr"], ["m", "active"], ["c", "chain"], ["s", "steps"], ["w", "arc"], ["j", "proj"], ["g", "rings"]];

export function encodeState(state) {
  const r3 = a => a.map(x => Math.round(x * 1000) / 1000).join(",");
  return new URLSearchParams({
    o: state.order, a: r3(state.ang), e: +state.extr, m: +state.active, u: state.unit, p: r3(state.p),
    c: +state.chain, b: r3(state.ang2), s: +state.steps, w: +state.arc, j: +state.proj, g: +state.rings,
    ...(LANGS.includes(state.lang) ? { l: state.lang } : {}),
    ...(validTask(state.quiz) ? { q: `${state.quiz.type},${state.quiz.level},${state.quiz.seed}` } : {}),
    ...scenarioParams(state, r3)
  }).toString().replace(/%2C/g, ",");
}

function scenarioParams(s, r3) {
  if (!SCN.includes(s.scn) || s.scn === "standard") return {};
  const o = { sc: s.scn };
  if (s.scn === "aircraft" && s.av) o.av = 1;
  if (s.scn === "robot") o.dh = r3(s.dh.flatMap(r => [r.theta, r.d, r.a, r.alpha]));
  if (s.scn === "camera") o.cam = r3([s.cam.f, s.cam.cx, s.cam.cy, ...s.cam.t]);
  return o;
}

/** Liest einen Hash ("#o=…" oder "o=…") und liefert nur die gültigen Felder als Teilzustand. */
export function decodeState(hash) {
  const out = {};
  try {
    const q = new URLSearchParams(String(hash || "").replace(/^#/, ""));
    if (![...q.keys()].length) return out;
    const n3 = s => { const a = (s || "").split(",").map(parseFloat); return a.length === 3 && a.every(Number.isFinite) ? a : null; };
    const clampAng = a => a.map(x => Math.max(-180, Math.min(180, x)));
    const o = q.get("o"); if (validOrder(o)) out.order = o;
    const a = n3(q.get("a")); if (a) out.ang = clampAng(a);
    const b = n3(q.get("b")); if (b) out.ang2 = clampAng(b);
    const p = n3(q.get("p")); if (p) out.p = p;
    BOOLS.forEach(([k, key]) => { if (q.has(k)) out[key] = q.get(k) === "1"; });
    const u = q.get("u"); if (u === "rad" || u === "deg") out.unit = u;
    const l = q.get("l"); if (LANGS.includes(l)) out.lang = l;
    const sc = q.get("sc"); if (SCN.includes(sc)) out.scn = sc;
    if (q.has("av")) out.av = q.get("av") === "1";
    const nums = k => (q.get(k) || "").split(",").map(parseFloat);
    const dh = nums("dh");
    if (dh.length === 12) {
      const rows = [0, 1, 2].map(i => validRow({ theta: dh[4 * i], d: dh[4 * i + 1], a: dh[4 * i + 2], alpha: dh[4 * i + 3] }));
      if (rows.every(Boolean)) out.dh = rows.map(r => ({ ...r, theta: Math.max(-180, Math.min(180, r.theta)) }));
    }
    const cm = nums("cam");
    if (cm.length === 6) { const c = validCam({ f: cm[0], cx: cm[1], cy: cm[2], t: cm.slice(3) }); if (c) out.cam = c; }
    const qz = (q.get("q") || "").split(",");
    if (qz.length === 3 && /^\d+$/.test(qz[1]) && /^\d+$/.test(qz[2])) {
      const task = { type: qz[0], level: +qz[1], seed: +qz[2] };
      if (validTask(task)) out.quiz = task;
    }
  } catch (e) { /* ungültiger Hash: Standardwerte behalten */ }
  return out;
}
