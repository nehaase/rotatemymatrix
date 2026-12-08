/* Permalink: Zustand <-> URL-Hash. Rein, ohne DOM, damit testbar.
   Format (unverändert gegenüber der Einzeldatei-Version, alte Links bleiben gültig):
   o=Reihenfolge a=θ1,θ2,θ3 e=extrinsisch m=aktiv u=deg|rad p=x,y,z c=Kette b=φ1,φ2,φ3
   s=Zwischenstellungen w=Achse/Bogen j=Projektionen g=Kardanringe
   l=de|en (Sprache, seit Phase 2; fehlt sie, gilt localStorage bzw. Browsersprache) */
import { validOrder } from "../math/euler.js";
import { LANGS } from "../i18n/index.js";

const BOOLS = [["e", "extr"], ["m", "active"], ["c", "chain"], ["s", "steps"], ["w", "arc"], ["j", "proj"], ["g", "rings"]];

export function encodeState(state) {
  const r3 = a => a.map(x => Math.round(x * 1000) / 1000).join(",");
  return new URLSearchParams({
    o: state.order, a: r3(state.ang), e: +state.extr, m: +state.active, u: state.unit, p: r3(state.p),
    c: +state.chain, b: r3(state.ang2), s: +state.steps, w: +state.arc, j: +state.proj, g: +state.rings,
    ...(LANGS.includes(state.lang) ? { l: state.lang } : {})
  }).toString().replace(/%2C/g, ",");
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
  } catch (e) { /* ungültiger Hash: Standardwerte behalten */ }
  return out;
}
