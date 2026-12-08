import { describe, it, expect } from "vitest";
import { encodeState, decodeState } from "../src/ui/permalink.js";
import { DEFAULT_STATE } from "../src/ui/state.js";

const KEYS = ["order", "ang", "extr", "active", "unit", "p", "chain", "ang2", "steps", "arc", "proj", "rings", "lang"];

describe("Permalink", () => {
  it("Standardzustand ergibt das bekannte Format", () => {
    expect(encodeState(DEFAULT_STATE())).toBe("o=XYZ&a=40,25,60&e=1&m=1&u=deg&p=1,0.5,0.8&c=0&b=25,35,0&s=0&w=1&j=1&g=0&l=de");
  });
  it("Kodieren und Dekodieren ergibt denselben Zustand", () => {
    const s = { ...DEFAULT_STATE(), order: "ZXZ", ang: [-12.5, 170, 3], extr: false, active: false, unit: "rad", p: [-1, 2, 0.25], chain: true, ang2: [1, 2, 3], steps: true, arc: false, proj: false, rings: true, lang: "en" };
    const d = decodeState("#" + encodeState(s));
    for (const k of KEYS) expect(d[k]).toEqual(s[k]);
  });
  it("rundet auf drei Nachkommastellen", () => {
    const d = decodeState(encodeState({ ...DEFAULT_STATE(), ang: [1.23456, 0, 0] }));
    expect(d.ang[0]).toBe(1.235);
  });
  it("bestehende Links aus der Einzeldatei-Version bleiben gültig", () => {
    const d = decodeState("#o=ZYX&a=60,0,0&e=1&m=1&u=deg&p=1,0,0&c=1&b=0,45,0&s=0&w=1&j=1&g=0");
    expect(d).toEqual({ order: "ZYX", ang: [60, 0, 0], ang2: [0, 45, 0], p: [1, 0, 0], extr: true, active: true, chain: true, steps: false, arc: true, proj: true, rings: false, unit: "deg" });
  });
  it("alte Links ohne Sprache setzen keine Sprache (dann gilt localStorage/Browser)", () => {
    expect(decodeState("#o=XYZ&a=1,2,3")).not.toHaveProperty("lang");
  });
  it("Sprache de/en wird übernommen, andere ignoriert", () => {
    expect(decodeState("#l=en").lang).toBe("en");
    expect(decodeState("#l=de").lang).toBe("de");
    expect(decodeState("#l=fr")).toEqual({});
  });
  it("Übungsaufgabe: q=Typ,Stufe,Seed wird kodiert und gelesen", () => {
    const s = { ...DEFAULT_STATE(), quiz: { type: "recog", level: 3, seed: 4294967295 } };
    const enc = encodeState(s);
    expect(enc).toContain("q=recog,3,4294967295");
    expect(decodeState(enc).quiz).toEqual({ type: "recog", level: 3, seed: 4294967295 });
    expect(encodeState(DEFAULT_STATE())).not.toContain("q=");
  });
  it("ungültige Aufgaben im Link werden ignoriert", () => {
    for (const bad of ["q=pose,4,1", "q=foo,1,1", "q=pose,1,-3", "q=pose,1,1.5", "q=pose,1", "q=pose,1,99999999999", "q=pose,,1"]) {
      expect(decodeState(bad), bad).not.toHaveProperty("quiz");
    }
  });
  it("Szenario mit Parametern: Roboterarm und Kamera", () => {
    const dh = [{ theta: 10, d: 1, a: 0, alpha: 90 }, { theta: -20, d: 0, a: 1.5, alpha: 0 }, { theta: 30, d: 0, a: 1, alpha: 0 }];
    let d = decodeState(encodeState({ ...DEFAULT_STATE(), scn: "robot", dh }));
    expect(d.scn).toBe("robot"); expect(d.dh).toEqual(dh); expect(d).not.toHaveProperty("cam");
    const cam = { f: 450, cx: 300, cy: 250, t: [-4, 1, 0.5] };
    d = decodeState(encodeState({ ...DEFAULT_STATE(), scn: "camera", cam }));
    expect(d.scn).toBe("camera"); expect(d.cam).toEqual(cam);
    d = decodeState(encodeState({ ...DEFAULT_STATE(), scn: "aircraft", av: true }));
    expect(d.scn).toBe("aircraft"); expect(d.av).toBe(true);
  });
  it("Standardansicht schreibt keine Szenario-Parameter; ungültige werden ignoriert", () => {
    const enc = encodeState(DEFAULT_STATE());
    for (const k of ["sc=", "dh=", "cam=", "av="]) expect(enc).not.toContain(k);
    expect(decodeState("#sc=mars")).toEqual({});
    expect(decodeState("#dh=1,2,3")).toEqual({});
    expect(decodeState("#cam=0,1,2,3,4,5")).toEqual({});   // f = 0 ist ungültig
    expect(decodeState("#cam=a,1,2,3,4,5")).toEqual({});
  });
  it("akzeptiert auch Folgen außerhalb des Menüs (z. B. XYX)", () => {
    expect(decodeState("o=XYX").order).toBe("XYX");
  });
  it("Teil-Links setzen nur die enthaltenen Felder", () => {
    expect(decodeState("#a=10,20,30")).toEqual({ ang: [10, 20, 30] });
  });
  it("ignoriert ungültige Werte und begrenzt Winkel auf ±180°", () => {
    const d = decodeState("#o=XXY&a=1,2&b=400,-999,5&p=a,b,c&u=grad&e=1");
    expect(d).toEqual({ ang2: [180, -180, 5], extr: true });
  });
  it("leerer oder fehlender Hash ergibt nichts", () => {
    expect(decodeState("")).toEqual({});
    expect(decodeState("#")).toEqual({});
    expect(decodeState(undefined)).toEqual({});
  });
});
