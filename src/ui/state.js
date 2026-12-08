/* Gemeinsamer Zustand der Oberfläche. */
import { DEFAULT_DH } from "../math/dh.js";
import { DEFAULT_CAM } from "../math/camera.js";

export const DEFAULT_STATE = () => ({
  order: "XYZ", ang: [40, 25, 60], extr: true, active: true, unit: "deg", p: [1, .5, .8], last: 2, lastG: 0, prev: null,
  steps: false, arc: true, proj: true, rings: false, chain: false, ang2: [25, 35, 0], lang: "de", quiz: null,
  scn: "standard", av: false, dh: JSON.parse(JSON.stringify(DEFAULT_DH)), cam: JSON.parse(JSON.stringify(DEFAULT_CAM))
});

export const state = DEFAULT_STATE();

/** Laufzeitwerte: kA = Animationsfaktor 0..1, anim = Abspielen läuft, tiltRAF = Lektion-Animation. */
export const rt = { kA: 1, anim: null, tiltRAF: 0 };

/** Gemerkte Zustände der Aufklapp-Bereiche, die neu gezeichnet werden. */
export const OPEN = {};

/** Matrix-Editor: Entwurf weicht von R ab. */
export const md = { dirty: false };

export const $ = s => document.querySelector(s);
