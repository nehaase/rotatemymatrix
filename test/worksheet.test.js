import { describe, it, expect } from "vitest";
import katex from "katex";
import { taskSet, TYPES, LEVELS } from "../src/math/quiz.js";
import { num, numSmart, pmatrix, pvector, rotName, tex } from "../src/ui/latex.js";
import { compose } from "../src/math/rotation.js";
import { tr } from "../src/math/matrix.js";

const render = latex => katex.renderToString(latex, { throwOnError: true, displayMode: true });

describe("Aufgabensatz für das Arbeitsblatt", () => {
  it("reproduzierbar und mit der gewünschten Anzahl", () => {
    for (const n of [4, 6, 8]) {
      const a = taskSet(123, n, "mix", 2), b = taskSet(123, n, "mix", 2);
      expect(a.length).toBe(n);
      expect(a).toEqual(b);
    }
    expect(taskSet(124, 6, "mix", 2)).not.toEqual(taskSet(123, 6, "mix", 2));
  });
  it("gemischt: alle vier Typen kommen vor (ab 4 Aufgaben)", () => {
    for (let s = 0; s < 50; s++) expect(new Set(taskSet(s, 4, "mix", 1).map(q => q.type)).size).toBe(4);
  });
  it("fester Typ und Stufe werden eingehalten", () => {
    for (const type of TYPES) for (const level of LEVELS) {
      taskSet(7, 6, type, level).forEach(q => { expect(q.type).toBe(type); expect(q.level).toBe(level); });
    }
  });
});

describe("LaTeX-Bausteine", () => {
  it("Zahlen: −0 wird 0, ganze Zahlen ohne Nachkommastellen", () => {
    expect(num(-0.0001)).toBe("0.000");
    expect(num(0.5)).toBe("0.500");
    expect(numSmart(3)).toBe("3");
    expect(numSmart(-2)).toBe("-2");
    expect(numSmart(0.25)).toBe("0.250");
  });
  it("Matrix, Vektor und Elementardrehung", () => {
    expect(pmatrix([[1, 0], [0, -1]], 1)).toBe("\\begin{pmatrix} 1.0 & 0.0 \\\\ 0.0 & -1.0 \\end{pmatrix}");
    expect(pvector([1, -2, 0.5])).toBe("\\begin{pmatrix} 1 \\\\ -2 \\\\ 0.500 \\end{pmatrix}");
    expect(rotName("Z", 90)).toBe("R_{z}(90^\\circ)");
  });
  it("KaTeX setzt alle Formeln der Aufgabensätze ohne Fehler", () => {
    for (const level of LEVELS) for (const q of taskSet(99, 8, "mix", level)) {
      render(`R = ${pmatrix(q.R)}`);
      const c = compose(q.gen.order, q.gen.ang, q.gen.extr);
      render(`R = ${[0, 1, 2].map(i => rotName(q.gen.order[i], q.gen.ang[i])).join(" \\cdot ")} = ${c.Rs.map(M => pmatrix(M)).join(" \\cdot ")}`);
      if (q.pA) render(`p_B = R^{\\mathsf T} p_A = ${pmatrix(tr(q.R))} ${pvector(q.pA)} = ${pvector(q.pB)}`);
      if (q.options) q.options.forEach(o => render(pmatrix(o.R)));
    }
    render("u = f\\,\\frac{x_C}{z_C} + c_x");
  });
  it("tex() liefert KaTeX-HTML und wirft bei Fehlern nicht", () => {
    expect(tex("R = I")).toContain("katex");
    expect(() => tex("\\begin{pmatrix} 1 & 2")).not.toThrow();
  });
});
