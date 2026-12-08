/* Übungsaufgaben: Erzeugung aus (Typ, Stufe, Seed) und Prüfung. Rein, ohne DOM und ohne Texte.

   Typen:  pose   – Lage erreichen (Ziellage als 3D-Bild)
           matrix – Matrix erzeugen (Zielmatrix als Zahlen, Reihenfolge und Winkel selbst wählen)
           point  – Punkt umrechnen (p_A gegeben, p_B = Rᵀ·p_A eingeben)
           recog  – Matrix erkennen (welche von vier Matrizen gehört zur gezeigten Lage)
   Stufen: 1 – eine Achse; 2 – zwei Achsen mit 90°-Vielfachen; 3 – beliebige Winkel, drei Achsen.

   Geprüft wird immer über die Matrix, nie über die Winkel: Jede Winkelfolge, die dieselbe Matrix ergibt, zählt. */
import { tr, mv } from "./matrix.js";
import { compose, DEG } from "./rotation.js";
import { ORDERS } from "./euler.js";
import { rotationAngle } from "./compare.js";
import { rng, randInt, pick, shuffle, validSeed } from "./random.js";

export const TYPES = ["pose", "matrix", "point", "recog"];
export const LEVELS = [1, 2, 3];
export const POINT_TOL = 0.02;            // erlaubte Abweichung je Koordinate beim Punkt umrechnen
const DISTINCT = 10 * DEG;                // Mindestabstand der Auswahlmatrizen untereinander

export const validTask = q => !!q && TYPES.includes(q.type) && LEVELS.includes(q.level) && validSeed(q.seed);

/** Erzeugende Drehung {order, ang (Grad), extr} je nach Stufe. */
function generator(r, level) {
  const axes = shuffle(r, ["X", "Y", "Z"]);
  if (level === 1) {
    // eine Achse, Vielfache von 15°, mindestens 15°
    const a = randInt(r, 1, 12) * 15 * (r() < .5 ? -1 : 1);
    return { order: axes.join(""), ang: [a === -180 ? 180 : a, 0, 0], extr: true };
  }
  if (level === 2) {
    // zwei verschiedene Achsen, Winkel aus ±90°, 180°; extrinsisch: erst axes[0], dann axes[1]
    const v = () => pick(r, [90, -90, 180]);
    return { order: axes.join(""), ang: [v(), v(), 0], extr: true };
  }
  // Stufe 3: Folge aus dem Menü, ganze Grad, mittlerer Winkel mit Abstand zum Gimbal Lock
  const order = pick(r, ORDERS), proper = order[0] === order[2];
  const mid = proper ? randInt(r, 20, 160) * (r() < .5 ? -1 : 1) : randInt(r, -70, 70);
  return { order, ang: [randInt(r, -179, 180), mid, randInt(r, -179, 180)], extr: r() < .5 };
}

/** Ein Punkt mit ganzzahligen Koordinaten in [−3, 3], nicht null; ab Stufe 2 mindestens zwei von null verschieden. */
function point(r, level) {
  for (;;) {
    const p = [randInt(r, -3, 3), randInt(r, -3, 3), randInt(r, -3, 3)];
    const nz = p.filter(v => v !== 0).length;
    if (nz >= (level === 1 ? 1 : 2)) return p;
  }
}

/** Kandidaten für falsche Antworten, nach Lehrwert geordnet; kind benennt den typischen Fehler. */
function distractors(r, gen, R) {
  const c = [];
  c.push({ kind: "transpose", R: tr(R) });
  // andere Lesart = Faktoren in umgekehrter Reihenfolge (R₁·R₂ statt R₂·R₁)
  c.push({ kind: "reading", R: compose(gen.order, gen.ang, !gen.extr).R });
  gen.ang.forEach((a, i) => { if (a !== 0 && Math.abs(a) !== 180) { const s = gen.ang.slice(); s[i] = -a; c.push({ kind: "sign", R: compose(gen.order, s, gen.extr).R }); } });
  // andere Achse: die Winkel auf die Achsen in anderer Reihenfolge legen
  for (const o of shuffle(r, ["XYZ", "YZX", "ZXY", "XZY", "YXZ", "ZYX"])) if (o !== gen.order) c.push({ kind: "axis", R: compose(o, gen.ang, gen.extr).R });
  for (let k = 0; k < 6; k++) c.push({ kind: "random", R: compose("ZYZ", [randInt(r, -180, 180), randInt(r, 20, 160), randInt(r, -180, 180)], false).R });
  return c;
}

/** Aufgabe aus Typ, Stufe und Seed. Gleiche Eingabe -> gleiche Aufgabe. */
export function generateTask(type, level, seed) {
  const r = rng(seed);
  const gen = generator(r, level);
  const R = compose(gen.order, gen.ang, gen.extr).R;
  const task = { type, level, seed, gen, R };
  if (type === "point") {
    task.pA = point(r, level);
    task.pB = mv(tr(R), task.pA);
  }
  if (type === "recog") {
    const chosen = [{ kind: "correct", R }];
    for (const d of distractors(r, gen, R)) {
      if (chosen.length === 4) break;
      if (chosen.every(o => rotationAngle(o.R, d.R) > DISTINCT)) chosen.push(d);
    }
    task.options = shuffle(r, chosen);
  }
  return task;
}

/** Aufgabensatz für ein Arbeitsblatt: n Aufgaben aus einem Seed. Bei type "mix" kommen die Typen reihum dran
    (Startpunkt aus dem Seed), damit jeder Typ vorkommt. Gleicher Seed -> gleicher Satz. */
export function taskSet(seed, n, type, level) {
  const r = rng(seed), offset = Math.floor(r() * TYPES.length);
  return Array.from({ length: n }, (_, i) => {
    const s = Math.floor(r() * 0xffffffff);
    return generateTask(type === "mix" ? TYPES[(offset + i) % TYPES.length] : type, level, s);
  });
}

/** Lage/Matrix: Abweichung in Grad, ok bei ≤ tol. */
export function checkRotation(Rcur, task, tolDeg) {
  const dev = rotationAngle(Rcur, task.R) / DEG;
  return { ok: dev <= tolDeg, dev };
}
/** Punkt: größte Abweichung je Koordinate. Leere oder ungültige Eingaben sind falsch. */
export function checkPoint(input, task, tol = POINT_TOL) {
  if (!Array.isArray(input) || input.length !== 3 || !input.every(Number.isFinite)) return { ok: false, err: NaN };
  const err = Math.max(...input.map((v, i) => Math.abs(v - task.pB[i])));
  return { ok: err <= tol, err };
}
/** Erkennen: richtig ist jede Option, deren Matrix der Ziellage entspricht. */
export function checkRecog(index, task) {
  const o = task.options && task.options[index];
  return !!o && rotationAngle(o.R, task.R) < 1e-9;
}

/** Achsen mit von null verschiedenem Winkel, in Drehreihenfolge (für Tipps und Musterlösung). */
export const usedAxes = gen => gen.order.split("").filter((a, i) => gen.ang[i] !== 0);
