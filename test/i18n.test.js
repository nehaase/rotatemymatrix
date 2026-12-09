import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import de from "../src/i18n/de.json";
import en from "../src/i18n/en.json";
import { t, setLang, lookup, format, detectLang, resolveLang, DEFAULT_LANG } from "../src/i18n/index.js";

const ROOT = join(import.meta.dirname, "..");
const flatten = (o, pre = "") => Object.entries(o).flatMap(([k, v]) =>
  v && typeof v === "object" ? flatten(v, pre + k + ".") : [[pre + k, v]]);
const DE = Object.fromEntries(flatten(de)), EN = Object.fromEntries(flatten(en));
const placeholders = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
const tags = s => [...s.matchAll(/<\/?([a-z0-9]+)/g)].map(m => m[1]).sort();

/** Alle .js-Dateien unter src/ (ohne src/math: dort gibt es keine UI-Texte). */
function sourceFiles(dir = join(ROOT, "src")) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return e.name === "math" ? [] : sourceFiles(p);
    return e.name.endsWith(".js") ? [p] : [];
  });
}

/** Statische Teile aller String- und Template-Literale (ohne Kommentare, ohne ${…}-Ausdrücke). */
function stringLiterals(src) {
  const out = [];
  let i = 0;
  const stack = []; // offene Template-Literale: Klammertiefe innerhalb von ${…}
  let depth = 0, buf = null;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (buf !== null) { // in einem Template-Literal
      if (c === "\\") { buf += src[i + 1]; i += 2; continue; }
      if (c === "`") { out.push(buf); buf = null; i++; continue; }
      if (c === "$" && n === "{") { out.push(buf); buf = null; stack.push(depth); depth = 0; i += 2; continue; }
      buf += c; i++; continue;
    }
    if (c === "/" && n === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") { i = src.indexOf("*/", i + 2) + 2; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== c) { if (src[j] === "\\") { s += src[j + 1]; j += 2; } else s += src[j++]; }
      out.push(s); i = j + 1; continue;
    }
    if (c === "`") { buf = ""; i++; continue; }
    if (c === "{") depth++;
    if (c === "}") { if (depth === 0 && stack.length) { depth = stack.pop(); buf = ""; i++; continue; } depth--; }
    i++;
  }
  return out;
}

const stripComments = src => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
// Literale, die Code oder Formelzeichen sind und keine Übersetzung brauchen
const ALLOW = ["import numpy as np", "bold 42px sans-serif"];
/** Sieht ein Literal nach Fließtext aus? CSS-Selektoren (#…, .…) und HTML-Tags zählen nicht. */
function isProse(lit) {
  if (/^\s*[#.]/.test(lit)) return false;
  const text = lit.replace(/<[^>]*>/g, " ").replace(/^[^<]*>/, " ").replace(/<[^>]*$/, " ");
  if (ALLOW.some(a => text.includes(a))) return false;
  return /[äöüÄÖÜß]/.test(text) || /\p{L}{2,} \p{L}{2,}/u.test(text);
}

describe("Sprachdateien", () => {
  it("de.json und en.json haben dieselben Schlüssel", () => {
    expect(Object.keys(EN).sort()).toEqual(Object.keys(DE).sort());
  });
  it("alle Werte sind nicht leere Texte", () => {
    for (const [k, v] of [...Object.entries(DE), ...Object.entries(EN)]) {
      expect(typeof v, k).toBe("string");
      expect(v.trim().length, k).toBeGreaterThan(0);
    }
  });
  it("Platzhalter und HTML-Tags stimmen pro Schlüssel überein", () => {
    for (const k of Object.keys(DE)) {
      expect(placeholders(EN[k]), k).toEqual(placeholders(DE[k]));
      expect(tags(EN[k]), k).toEqual(tags(DE[k]));
    }
  });
  it("Fachbegriffe sind korrekt übersetzt", () => {
    expect(EN["settings.intrinsic"]).toBe("intrinsic");
    expect(EN["settings.extrinsic"]).toBe("extrinsic");
    expect(EN["angles.rings"]).toBe("Gimbal rings");
    expect(EN["angles.preGimbal"]).toBe("Gimbal Lock");
    expect(EN["lessons.gimbal.title"]).toBe("Gimbal Lock");
  });
});

describe("Übersetzungsfunktion", () => {
  beforeEach(() => setLang("de"));
  it("liest verschachtelte Schlüssel und ersetzt Platzhalter", () => {
    expect(lookup(de, "settings.active")).toBe("aktiv");
    expect(format("a {x} b {y}", { x: 1 })).toBe("a 1 b {y}");
    expect(t("lessons.ui.count", { done: 2, total: 8 })).toBe("2 von 8 Lektionen erledigt");
    setLang("en");
    expect(t("lessons.ui.count", { done: 2, total: 8 })).toBe("2 of 8 lessons completed");
  });
  it("unbekannte Sprache wird ignoriert, unbekannter Schlüssel liefert den Schlüssel", () => {
    expect(setLang("fr")).toBe("de");
    expect(t("gibt.es.nicht")).toBe("gibt.es.nicht");
  });
  it("Browsersprache: erste unterstützte Sprache, sonst Standard", () => {
    expect(detectLang(["de-AT", "en-US"])).toBe("de");
    expect(detectLang(["en-GB", "de"])).toBe("en");
    expect(detectLang(["fr-FR", "de-CH"])).toBe("de");
    expect(detectLang(["fr-FR"])).toBe(DEFAULT_LANG);
    expect(detectLang(undefined)).toBe(DEFAULT_LANG);
  });
  it("Vorrang: Link vor localStorage vor Browser", () => {
    expect(resolveLang("en", "de", ["de"])).toBe("en");
    expect(resolveLang(undefined, "en", ["de"])).toBe("en");
    expect(resolveLang(undefined, null, ["de-DE"])).toBe("de");
    expect(resolveLang("xx", "yy", ["en"])).toBe("en");
  });
});

describe("kein fest verdrahteter Text", () => {
  const files = sourceFiles();
  it("jeder im Code benutzte Schlüssel existiert", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    const used = new Set();
    for (const f of files) for (const m of stripComments(readFileSync(f, "utf8")).matchAll(/\bt\("([\w.]+)"/g)) used.add(m[1]);
    for (const m of html.matchAll(/data-i18n(?:-html|-title|-aria)?="([\w.]+)"/g)) used.add(m[1]);
    expect(used.size).toBeGreaterThan(100);
    for (const k of used) expect(DE[k], k).toBeTypeOf("string");
  });
  it("index.html enthält im <body> keinen sichtbaren Text (außer dem zweisprachigen file://-Hinweis)", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    // #noApp erscheint nur, wenn das Modul nicht lädt; dann gibt es keine Sprachdateien, daher fester DE/EN-Text.
    const noApp = /<div id="noApp"[\s\S]*?<\/div>/;
    expect(html).toMatch(noApp);
    const body = html.slice(html.indexOf("<body>"), html.indexOf("</body>")).replace(noApp, "")
      .replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, "");
    expect(body.trim()).toBe("");
  });
  it("die Heuristik erkennt Fließtext (Selbstprüfung)", () => {
    const sample = 'const a = "Lektion starten"; const b = `<p>${x} Größte Abweichung</p>`; const c = `<b class="ax${a}">x</b>`; q("#angles input");';
    expect(stringLiterals(sample).filter(isProse)).toEqual(["Lektion starten", " Größte Abweichung</p>"]);
  });
  it("UI-Code enthält keine Fließtexte (Heuristik über String-Literale)", () => {
    const offenders = [];
    for (const f of files) {
      for (const lit of stringLiterals(readFileSync(f, "utf8"))) {
        if (isProse(lit)) offenders.push(`${f.slice(ROOT.length)}: ${lit.trim().slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
