import { describe, it, expect, afterEach } from "vitest";
import { exportText, exportMatrix, copyText } from "../src/ui/export.js";
import { DEFAULT_STATE } from "../src/ui/state.js";
import { compose } from "../src/math/rotation.js";
import { forwardKinematics, DEFAULT_DH } from "../src/math/dh.js";
import { setLang } from "../src/i18n/index.js";

describe("Export", () => {
  const s = { ...DEFAULT_STATE(), order: "ZYX", ang: [10, 20, 30] };
  const R = compose(s.order, s.ang, s.extr).R;
  it("NumPy, MATLAB, LaTeX und Text für R", () => {
    setLang("de");
    expect(exportText(R, s, "numpy")).toMatch(/^import numpy as np\n\n# Rechtssystem.*\n# Euler z-y-x, extrinsisch, θ = \(10, 20, 30\)°\nR = np\.array\(\[/);
    expect(exportText(R, s, "matlab")).toMatch(/^% .*p_A = R \* p_B/);
    expect(exportText(R, s, "latex")).toMatch(/^R = \\begin\{pmatrix\}/);
    expect(exportText(R, s, "text").split("\n").length).toBe(4);
  });
  it("Kette heißt R_AC", () => {
    expect(exportText(R, { ...s, chain: true }, "latex")).toMatch(/^R_\{AC\} = /);
  });
  it("4×4-Matrix (Roboterarm) mit vier Zeilen", () => {
    const T = forwardKinematics(DEFAULT_DH).end;
    const txt = exportMatrix(T, "numpy", { nm: "T_03", latex: "T_{03}", info: "x", conv: "c", convM: "c" });
    expect(txt.match(/\[[^\[\]]*\],/g).length).toBe(4);
    expect(txt).toContain("0.000000, 0.000000, 0.000000, 1.000000");
  });
});

describe("Kopieren (Regressionstest: Rückmeldung „Kopiert“)", () => {
  const saved = globalThis.document;
  afterEach(() => { globalThis.document = saved; });
  it("ohne Clipboard-API: Fallback über execCommand, Button zeigt kurz „Kopiert“", () => {
    setLang("de");
    globalThis.document = { execCommand: () => true };
    const btn = { textContent: "Kopieren" }, field = { focus() {}, select() {} };
    copyText("abc", btn, field);
    expect(btn.textContent).toBe("Kopiert");
  });
  it("wenn Kopieren scheitert: sichtbare Meldung statt Stille", () => {
    globalThis.document = { execCommand: () => false };
    const btn = { textContent: "Kopieren" };
    copyText("abc", btn, { focus() {}, select() {} });
    expect(btn.textContent).toBe("Nicht kopiert – Text ist markiert");
  });
});
