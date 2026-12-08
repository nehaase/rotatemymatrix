/* Lernfortschritt und Toleranz in localStorage. Alle Zugriffe mit try/catch:
   Ohne Speicher (privater Modus, gesperrte Website-Daten) funktioniert alles, nur ohne Merken. */

const KEY = "rotatemymatrix.progress";
export const DEFAULT_TOL = 3;
export const clampTol = v => (Number.isFinite(v) ? Math.min(20, Math.max(0.5, v)) : DEFAULT_TOL);

const empty = () => ({ tol: DEFAULT_TOL, lessons: {} });

/** Bringt beliebige gespeicherte Daten in die erwartete Form. */
export function sanitize(v) {
  const out = empty();
  if (!v || typeof v !== "object") return out;
  if (typeof v.tol === "number") out.tol = clampTol(v.tol);
  if (v.lessons && typeof v.lessons === "object") {
    for (const [id, e] of Object.entries(v.lessons)) {
      if (!e || typeof e !== "object") continue;
      out.lessons[id] = { best: Number.isInteger(e.best) && e.best > 0 ? e.best : 0, done: e.done === true };
    }
  }
  return out;
}

const store = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };

export function loadProgress(storage = store()) {
  try { return sanitize(JSON.parse(storage.getItem(KEY))); } catch (e) { return empty(); }
}
export function saveProgress(p, storage = store()) {
  try { storage.setItem(KEY, JSON.stringify(p)); return true; } catch (e) { return false; }
}

const entry = (p, id) => p.lessons[id] || { best: 0, done: false };

/** Merkt sich den weitesten erreichten Schritt (1-basiert). */
export function recordStep(p, id, n) {
  const e = entry(p, id);
  return { ...p, lessons: { ...p.lessons, [id]: { ...e, best: Math.max(e.best, n) } } };
}
export function markDone(p, id, total) {
  const e = entry(p, id);
  return { ...p, lessons: { ...p.lessons, [id]: { best: Math.max(e.best, total), done: true } } };
}
export const resetProgress = p => ({ tol: p.tol, lessons: {} });
export const setTol = (p, v) => ({ ...p, tol: clampTol(v) });
