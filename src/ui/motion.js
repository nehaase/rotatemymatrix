/** Wünscht die Person reduzierte Bewegung (Betriebssystem-Einstellung)? */
export function prefersReducedMotion() {
  try { return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
}
