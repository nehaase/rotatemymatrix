/* three.js-Szene. Sie zeichnet nur: Alle Matrizen kommen aus src/math und werden per setM direkt
   als Objektmatrix gesetzt. Rotationsfunktionen von three.js werden nicht für Berechnungen benutzt
   (nur zum einmaligen Ausrichten der Pfeil-/Ring-Geometrie entlang ihrer Achse). */
import * as THREE from "three";
import { mul, mv, cross, I3 } from "../math/matrix.js";
import { rotOf, transOf } from "../math/homogeneous.js";
import { IMAGE } from "../math/camera.js";
import { AX, DEG } from "../math/rotation.js";
import { ringAxes, ringFrames, missingAxis } from "../math/gimbal.js";
import { t } from "../i18n/index.js";

const COL = { X: 0xd62839, Y: 0x14893f, Z: 0x1f5eff }, COLN = [0xd62839, 0x14893f, 0x1f5eff];
let renderer, scene, world, cam, objG, ghostG, ghostF, planeUp, planeDown, phoneG, camG, camLines, rayL, robotG, robotParts, frameB, frameC, mid1, mid2, mid3, mid4, pm, lnA, lnB, arcL, axL, missL;
const rings = [], lessonL = [];
let az = .9, el = .45, dist = 9;

function arrow(ax, len, col, r, op) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - .25, 10), m); sh.position.y = (len - .25) / 2;
  const hd = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, .25, 14), m); hd.position.y = len - .125;
  g.add(sh, hd);
  if (ax === "X") g.rotation.z = -Math.PI / 2; if (ax === "Z") g.rotation.x = Math.PI / 2;
  return g;
}
function label(txt, col) {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  x.font = "bold 42px sans-serif"; x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(.42, .42, 1); return s;
}
function frame(len, r, op, names) {
  const g = new THREE.Group(); g.matrixAutoUpdate = false;
  ["X", "Y", "Z"].forEach((a, i) => {
    g.add(arrow(a, len, COL[a], r, op));
    if (names) { const l = label(names[i], ["#d62839", "#14893f", "#1f5eff"][i]); l.position.set(i === 0 ? len + .28 : 0, i === 1 ? len + .28 : 0, i === 2 ? len + .28 : 0); g.add(l); }
  });
  return g;
}
/** Beispielobjekt. ghost: halbtransparente Kopie für die Ziellage in Lektionen. */
function buildObject(ghost) {
  const g = new THREE.Group(); g.matrixAutoUpdate = false;
  const lm = new THREE.LineBasicMaterial({ color: 0x1b2430, transparent: true, opacity: ghost ? .35 : .55 });
  const part = (geo, col, pos, rot) => {
    const mat = ghost ? new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: .28, depthWrite: false }) : new THREE.MeshLambertMaterial({ color: col });
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos);
    if (rot) m.rotation.z = rot;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), lm)); g.add(m);
  };
  part(new THREE.BoxGeometry(1.6, .7, .5), 0x8da2b8, [0, 0, 0]);
  part(new THREE.ConeGeometry(.35, .6, 20), 0xf08a24, [1.1, 0, 0], -Math.PI / 2); // Nase zeigt nach +x
  part(new THREE.BoxGeometry(.5, 2, .06), 0x2fa58f, [.1, 0, 0]);               // Flügel entlang y
  part(new THREE.BoxGeometry(.4, .08, .55), 0x8a5cc2, [-.65, 0, .5]);          // Leitwerk nach +z
  return g;
}
function buildRings() { // drei ineinander gelagerte Ringe, außen -> innen
  [2.25, 1.95, 1.65].forEach(r => {
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.visible = false;
    const mat = new THREE.MeshLambertMaterial({ color: 0x888888 });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r, .035, 10, 96), mat);
    const pv = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), mat));
    g.add(torus, pv[0], pv[1]); world.add(g); rings.push({ g, torus, pv, r, mat });
  });
}
function setM(o, R, t = [0, 0, 0]) {
  o.matrix.set(R[0][0], R[0][1], R[0][2], t[0], R[1][0], R[1][1], R[1][2], t[1], R[2][0], R[2][1], R[2][2], t[2], 0, 0, 0, 1);
  o.matrixWorldNeedsUpdate = true;
}
const nrm = v => { const l = Math.hypot(...v); return l < 1e-12 ? null : v.map(x => x / l); };
/** Zylinder (Einheitsgeometrie entlang y) von a nach b legen. Die Lage wird aus eigenen Vektoren gebaut,
    ohne Rotationsfunktionen von three.js: Spalten = (x′·r, Richtung·Länge, z′·r), Verschiebung = Mitte. */
function placeCyl(mesh, a, b, r) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), y = nrm(d);
  mesh.visible = !!y; if (!y) return;
  const x = nrm(cross(y, Math.abs(y[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), z = cross(x, y);
  mesh.matrix.set(x[0] * r, y[0] * L, z[0] * r, (a[0] + b[0]) / 2, x[1] * r, y[1] * L, z[1] * r, (a[1] + b[1]) / 2, x[2] * r, y[2] * L, z[2] * r, (a[2] + b[2]) / 2, 0, 0, 0, 1);
  mesh.matrixWorldNeedsUpdate = true;
}
/** Flugzeug im Körpersystem: Nase +x, Flügel entlang y, Seitenleitwerk nach finSign·z (+1: z oben, −1: Luftfahrt, z unten). */
function buildPlane(finSign) {
  const g = new THREE.Group(); g.matrixAutoUpdate = false;
  const lm = new THREE.LineBasicMaterial({ color: 0x1b2430, transparent: true, opacity: .5 });
  const part = (geo, col, pos) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col })); m.position.set(...pos); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), lm)); g.add(m); };
  part(new THREE.BoxGeometry(2.2, .36, .36), 0xd7dde5, [0, 0, 0]);                 // Rumpf
  part(new THREE.BoxGeometry(.5, .26, .26), 0x3a6fd8, [1.3, 0, .02 * finSign]);   // Cockpit/Nase
  part(new THREE.BoxGeometry(.6, 2.8, .05), 0x8da2b8, [.1, 0, 0]);                // Flügel
  part(new THREE.BoxGeometry(.35, 1.1, .04), 0x8da2b8, [-.95, 0, 0]);             // Höhenleitwerk
  part(new THREE.BoxGeometry(.4, .05, .55), 0xd62839, [-.95, 0, .3 * finSign]);   // Seitenleitwerk
  return g;
}
/** Smartphone im Gerätesystem: x rechts, y zur Oberkante, z aus dem Bildschirm. */
function buildPhone() {
  const g = new THREE.Group(); g.matrixAutoUpdate = false;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, .12), new THREE.MeshLambertMaterial({ color: 0x2b3440 }));
  const screen = new THREE.Mesh(new THREE.BoxGeometry(.98, 1.95, .01), new THREE.MeshLambertMaterial({ color: 0x4f8cff }));
  screen.position.z = .065;
  const top = new THREE.Mesh(new THREE.BoxGeometry(.3, .05, .02), new THREE.MeshLambertMaterial({ color: 0xe8a100 }));
  top.position.set(0, .98, .075); // Lautsprecher: markiert die Oberkante (+y)
  g.add(body, screen, top);
  return g;
}
/** Kamera als Sichtpyramide (Linien, Geometrie wird pro Bild aus f, c_x, c_y berechnet). */
function buildCamera() {
  const g = new THREE.Group(); g.matrixAutoUpdate = false;
  camLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x8a5cc2 }));
  const box = new THREE.Mesh(new THREE.BoxGeometry(.4, .3, .3), new THREE.MeshLambertMaterial({ color: 0x5d6b7a }));
  box.position.z = -.15;
  g.add(camLines, box);
  return g;
}
function buildRobot() {
  const g = new THREE.Group();
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const cyl = (c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18), mat(c)); m.matrixAutoUpdate = false; g.add(m); return m; };
  const base = cyl(0x5d6b7a);
  const joints = [0, 1, 2].map(() => cyl(0xf08a24));
  const links = [0, 1, 2].flatMap(() => [cyl(0x8da2b8), cyl(0x8da2b8)]);
  const frames = [1, 2].map(() => { const f = frame(.7, .012, .7); g.add(f); return f; });
  const endF = frame(1.0, .03, 1, ["x₃", "y₃", "z₃"]); g.add(endF);
  robotParts = { base, joints, links, frames, endF };
  return g;
}
const V = a => new THREE.Vector3(a[0], a[1], a[2]);

/** Baut die Szene in view auf. Liefert false, wenn WebGL nicht verfügbar ist. */
export function initScene(view) {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    const p = document.createElement("p"); p.style.padding = "24px"; p.dataset.i18n = "scene.noWebgl"; p.textContent = t("scene.noWebgl");
    view.prepend(p);
    return false;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0);
  view.prepend(renderer.domElement);
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, 1, .1, 100); cam.up.set(0, 0, 1);
  scene.add(new THREE.AmbientLight(0xffffff, .75)); const dl = new THREE.DirectionalLight(0xffffff, .7); dl.position.set(4, -3, 8); scene.add(dl);
  // Alle Inhalte hängen an world; dessen Matrix stellt die Welt bei Bedarf auf den Kopf (Luftfahrt: z nach unten).
  world = new THREE.Group(); world.matrixAutoUpdate = false; scene.add(world);
  const grid = new THREE.GridHelper(8, 16, 0x8896a5, 0x8896a5); grid.rotation.x = Math.PI / 2; grid.material.transparent = true; grid.material.opacity = .22; world.add(grid);
  const fA = frame(2.6, .014, .45, ["x", "y", "z"]); setM(fA, I3()); world.add(fA);
  objG = buildObject(false); world.add(objG);
  ghostG = buildObject(true); ghostG.visible = false; world.add(ghostG);
  ghostF = frame(2.1, .018, .35); ghostF.visible = false; world.add(ghostF);
  frameB = frame(2.1, .035, 1, ["x′", "y′", "z′"]); world.add(frameB);
  frameC = frame(1.6, .03, .8, ["x″", "y″", "z″"]); frameC.visible = false; world.add(frameC);
  mid1 = frame(1.5, .012, .4); mid2 = frame(1.5, .012, .4); mid3 = frame(1.2, .012, .4); mid4 = frame(1.2, .012, .4); world.add(mid1, mid2, mid3, mid4);
  buildRings();
  planeUp = buildPlane(1); planeDown = buildPlane(-1); phoneG = buildPhone(); camG = buildCamera(); robotG = buildRobot();
  planeUp.visible = planeDown.visible = phoneG.visible = camG.visible = robotG.visible = false;
  world.add(planeUp, planeDown, phoneG, camG, robotG);
  rayL = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe8a100 })); rayL.visible = false; world.add(rayL);
  pm = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8a100 })); world.add(pm);
  lnA = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7d8896 }));
  lnB = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe8a100 }));
  arcL = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe8a100 }));
  axL = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe8a100, transparent: true, opacity: .6 }));
  world.add(lnA, lnB, arcL, axL);
  // Lektion: aktuelle Drehachsen der drei Regler und die fehlende Achse
  for (let m = 0; m < 3; m++) { const l = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x888888 })); l.visible = false; world.add(l); lessonL.push(l); }
  missL = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xa020c8 })); missL.visible = false; world.add(missL);
  // Eigene Orbit-Steuerung
  const cv = renderer.domElement; let drag = null;
  cv.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; });
  cv.addEventListener("pointermove", e => { if (!drag) return; az -= (e.clientX - drag[0]) * .007; el = Math.max(-1.5, Math.min(1.5, el + (e.clientY - drag[1]) * .007)); drag = [e.clientX, e.clientY]; });
  cv.addEventListener("pointerup", () => { drag = null; cv.style.cursor = "grab"; });
  cv.addEventListener("wheel", e => { e.preventDefault(); dist = Math.max(4, Math.min(20, dist * Math.exp(e.deltaY * .001))); }, { passive: false });
  new ResizeObserver(() => { const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }).observe(view);
  (function loop() { placeCamera(); renderer.render(scene, cam); requestAnimationFrame(loop); })();
  return true;
}

export const sceneReady = () => !!renderer;

function placeCamera() {
  cam.position.set(dist * Math.cos(el) * Math.cos(az), dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el));
  cam.lookAt(0, 0, 0);
}
/** Aktuelle Szene als PNG (Data-URL) in fester Größe, z. B. für das Arbeitsblatt. Hintergrund transparent.
    Liefert null ohne WebGL. Die Größe des sichtbaren Canvas wird danach wiederhergestellt. */
export function capture(w = 900, h = 675) {
  if (!renderer) return null;
  const size = renderer.getSize(new THREE.Vector2()), aspect = cam.aspect;
  renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  placeCamera(); renderer.render(scene, cam);
  let url = null;
  try { url = renderer.domElement.toDataURL("image/png"); } catch (e) { /* z. B. Kontext verloren */ }
  renderer.setSize(size.x, size.y, false); cam.aspect = aspect; cam.updateProjectionMatrix();
  placeCamera(); renderer.render(scene, cam);
  return url;
}

/** c: Teilmatrizen A->B, c2: B->C (oder null), Rt: Gesamtdrehung, pA: Punkt in A, pL: Punkt im letzten System.
    s: Zustand, kA: Animationsfaktor.
    opt (aus der Lektion): target = Ziellage (Matrix) oder null, ringAxes = Drehachsen der Ringe zeigen,
    missingAxis = fehlende Achse im Gimbal Lock zeigen, targetFrameOnly = von der Ziellage nur die Achsen zeigen.
    sc (Szenario): { id, aviation, cam: {f, cx, cy, t}, robot: {T: [T_00..T_03], rows} }. */
export function drawScene(c, c2, Rt, pA, pL, s, kA, opt = {}, sc = { id: "standard" }) {
  const chain = !!c2, angK = s.ang.map(a => a * kA);
  setM(objG, s.active ? Rt : I3());
  setM(frameB, c.R);
  frameC.visible = chain; if (chain) setM(frameC, Rt);
  setM(mid1, c.P[0]); setM(mid2, c.P[1]); mid1.visible = mid2.visible = s.steps;
  mid3.visible = mid4.visible = s.steps && chain;
  if (chain) { setM(mid3, mul(c.R, c2.P[0])); setM(mid4, mul(c.R, c2.P[1])); }
  ghostG.visible = !!opt.target && !opt.targetFrameOnly;
  ghostF.visible = !!opt.target;
  if (opt.target) { setM(ghostG, opt.target); setM(ghostF, opt.target); }
  pm.position.copy(V(pA));
  const col = j => [0, 1, 2].map(i => Rt[i][j]);
  const bx = col(0), by = col(1);
  const pa = [[0, 0, 0], [pA[0], 0, 0], [pA[0], pA[1], 0], pA];
  const s1 = bx.map(v => v * pL[0]), s2 = s1.map((v, i) => v + by[i] * pL[1]);
  const pb = [[0, 0, 0], s1, s2, pA];
  lnA.geometry.setFromPoints(pa.map(V)); lnB.geometry.setFromPoints(pb.map(V));
  lnA.visible = lnB.visible = pm.visible = s.proj;
  // Kardanringe: dieselbe Endlage als intrinsische Folge (extrinsisch -> umgekehrte Folge)
  const rf = ringFrames(s.order, angK, s.extr);
  rings.forEach((rg, m) => {
    rg.g.visible = s.rings; if (!s.rings) return;
    setM(rg.g, rf.F[m]);
    const pi = AX[rf.seq[m]], ni = m < 2 ? 3 - pi - AX[rf.seq[m + 1]] : AX[rf.seq[1]];
    rg.torus.rotation.set(ni === 1 ? Math.PI / 2 : 0, ni === 0 ? Math.PI / 2 : 0, 0);
    const ax = [0, 0, 0]; ax[pi] = rg.r; rg.pv[0].position.set(ax[0], ax[1], ax[2]); rg.pv[1].position.set(-ax[0], -ax[1], -ax[2]);
    rg.mat.color.setHex(COLN[pi]);
  });
  // Lektion: Drehachsen der Regler als Linien durch den Ursprung
  const la = opt.ringAxes ? ringAxes(s.order, angK, s.extr) : null;
  lessonL.forEach((l, m) => {
    l.visible = !!la; if (!la) return;
    l.geometry.setFromPoints([V(la.w[m].map(v => -v * 3)), V(la.w[m].map(v => v * 3))]); l.material.color.setHex(COLN[AX[la.seq[m]]]);
  });
  missL.visible = !!la && !!opt.missingAxis;
  if (missL.visible) { const n = missingAxis(la.w); missL.geometry.setFromPoints([V(n.map(v => -v * 3)), V(n.map(v => v * 3))]); }
  // Drehachse und Bogen der zuletzt verstellten Drehung
  const g = s.lastG && chain ? 1 : 0, i = s.last, cc = g ? c2 : c, angs = g ? s.ang2 : s.ang;
  const e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][AX[s.order[i]]];
  let ax = (s.extr || i === 0) ? e : mv(cc.P[i - 1], e);
  if (g) ax = mv(c.R, ax); // Achse aus B-Koordinaten nach A
  const h = Math.abs(ax[2]) < .9 ? [0, 0, 1] : [1, 0, 0];
  let u = cross(ax, h); const un = Math.hypot(...u); u = u.map(v => v / un * 1.5);
  const w = cross(ax, u), pts = [], th = angs[i] * kA * DEG;
  for (let k = 0; k <= 48; k++) { const t = th * k / 48; pts.push(V(u.map((v, j) => v * Math.cos(t) + w[j] * Math.sin(t)))); }
  arcL.geometry.setFromPoints(pts); axL.geometry.setFromPoints([V(ax.map(v => -v * 2.6)), V(ax.map(v => v * 2.6))]);
  arcL.visible = axL.visible = s.arc;
  drawScenario(sc, Rt, pA, s);
}

const FLIP = [[1, 0, 0], [0, -1, 0], [0, 0, -1]]; // 180° um x: Luftfahrt-Ansicht mit z nach unten

/** Szenario: Objekt tauschen, Welt drehen, Kamera bzw. Roboterarm zeichnen. Die Mathematik bleibt dieselbe. */
function drawScenario(sc, Rt, pA, s) {
  const id = sc.id;
  setM(world, id === "aircraft" && sc.aviation ? FLIP : I3());
  objG.visible = id === "standard" || id === "camera";
  planeUp.visible = id === "aircraft" && !sc.aviation;
  planeDown.visible = id === "aircraft" && !!sc.aviation;
  if (id === "aircraft") setM(sc.aviation ? planeDown : planeUp, Rt);
  phoneG.visible = id === "imu"; if (id === "imu") setM(phoneG, Rt);
  // Kamera: System B sitzt im Kamerazentrum t, nicht im Ursprung
  camG.visible = rayL.visible = id === "camera";
  if (id === "camera") {
    const t = sc.cam.t, z = 1.1, k = sc.cam;
    const corner = (u, v) => [(u - k.cx) / k.f * z, (v - k.cy) / k.f * z, z];
    const C = [corner(0, 0), corner(IMAGE.w, 0), corner(IMAGE.w, IMAGE.h), corner(0, IMAGE.h)];
    const seg = [];
    C.forEach((p, i) => { seg.push([0, 0, 0], p, p, C[(i + 1) % 4]); });
    seg.push(C[0].map((v, i) => (v + C[1][i]) / 2), [(C[0][0] + C[1][0]) / 2, C[0][1] - .18, z]); // Markierung: Bildoberkante (v = 0)
    camLines.geometry.setFromPoints(seg.map(V));
    setM(camG, Rt, t); setM(frameB, Rt, t);
    rayL.geometry.setFromPoints([V(t), V(pA)]);
    lnB.visible = false; arcL.visible = axL.visible = false;
    mid1.visible = mid2.visible = false;
  }
  // Roboterarm: eigene Glieder statt Objekt und System B
  robotG.visible = id === "robot";
  if (id === "robot") {
    const T = sc.robot.T, rows = sc.robot.rows, P = robotParts, o = i => transOf(T[i]), z = i => rotOf(T[i]).map(r => r[2]);
    placeCyl(P.base, [0, 0, -.12], [0, 0, 0], .38);
    for (let i = 0; i < 3; i++) {
      const p0 = o(i), zi = z(i), p1 = p0.map((v, k) => v + rows[i].d * zi[k]);
      placeCyl(P.joints[i], p0.map((v, k) => v - .22 * zi[k]), p0.map((v, k) => v + .22 * zi[k]), .13);
      placeCyl(P.links[2 * i], p0, p1, .06);
      placeCyl(P.links[2 * i + 1], p1, o(i + 1), .06);
    }
    P.frames.forEach((f, i) => setM(f, rotOf(T[i + 1]), o(i + 1)));
    setM(P.endF, rotOf(T[3]), o(3));
    [objG, frameB, frameC, mid1, mid2, mid3, mid4, pm, lnA, lnB, arcL, axL, ...rings.map(r => r.g)].forEach(x => (x.visible = false));
  }
}
