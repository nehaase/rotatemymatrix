import { describe, it, expect } from "vitest";
import { loadProgress, saveProgress, sanitize, recordStep, markDone, resetProgress, setTol, clampTol, DEFAULT_TOL } from "../src/lessons/progress.js";

const memory = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };

describe("Lernfortschritt", () => {
  it("leerer Speicher ergibt Standardwerte", () => {
    expect(loadProgress(memory())).toEqual({ tol: DEFAULT_TOL, lessons: {} });
  });
  it("speichern und laden", () => {
    const s = memory();
    let p = loadProgress(s);
    p = recordStep(p, "oneAxis", 2);
    p = recordStep(p, "oneAxis", 1); // weitester Schritt bleibt
    p = markDone(p, "chain", 4);
    p = setTol(p, 5);
    expect(saveProgress(p, s)).toBe(true);
    expect(loadProgress(s)).toEqual({ tol: 5, lessons: { oneAxis: { best: 2, done: false }, chain: { best: 4, done: true } } });
  });
  it("zurücksetzen behält die Toleranz", () => {
    const p = markDone(setTol(loadProgress(memory()), 7), "x", 3);
    expect(resetProgress(p)).toEqual({ tol: 7, lessons: {} });
  });
  it("gesperrter Speicher (try/catch): Standardwerte, Speichern meldet false", () => {
    expect(loadProgress(broken)).toEqual({ tol: DEFAULT_TOL, lessons: {} });
    expect(saveProgress({ tol: 3, lessons: {} }, broken)).toBe(false);
    expect(loadProgress(null)).toEqual({ tol: DEFAULT_TOL, lessons: {} });
  });
  it("kaputte oder fremde Daten werden bereinigt", () => {
    const s = memory(); s.setItem("rotatemymatrix.progress", "{kein json");
    expect(loadProgress(s)).toEqual({ tol: DEFAULT_TOL, lessons: {} });
    expect(sanitize({ tol: 999, lessons: { a: { best: -3, done: "ja" }, b: null, c: { best: 2.5, done: true } } }))
      .toEqual({ tol: 20, lessons: { a: { best: 0, done: false }, c: { best: 0, done: true } } });
  });
  it("Toleranz wird begrenzt", () => {
    expect(clampTol(0)).toBe(0.5);
    expect(clampTol(50)).toBe(20);
    expect(clampTol(NaN)).toBe(DEFAULT_TOL);
    expect(clampTol(2.5)).toBe(2.5);
  });
});
