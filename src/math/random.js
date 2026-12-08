/* Reproduzierbarer Zufall: derselbe Seed liefert dieselbe Folge (mulberry32). */

export const MAX_SEED = 0xffffffff;
export const validSeed = s => Number.isInteger(s) && s >= 0 && s <= MAX_SEED;

/** Zufallsgenerator mit Werten in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Ganzzahl in [a, b]. */
export const randInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export function shuffle(r, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Neuer Seed für eine neue Aufgabe (nicht reproduzierbar, nur der Startwert). */
export function newSeed() {
  try {
    if (globalThis.crypto && crypto.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
  } catch (e) { /* Fallback unten */ }
  return Math.floor(Math.random() * MAX_SEED);
}
