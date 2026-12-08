/* Orientierung eines Smartphones nach W3C DeviceOrientation.
   Erdsystem: x nach Osten, y nach Norden, z nach oben. Gerätesystem: x nach rechts, y zur Oberkante, z aus dem Bildschirm.
   alpha um z, beta um x′, gamma um y″ (intrinsisch z-x-y): R = R_z(α) · R_x(β) · R_y(γ).
   Die Spalten von R sind die Geräteachsen in Erdkoordinaten. */
import { compose } from "./rotation.js";
import { wrapDeg } from "./euler.js";

export const IMU_ORDER = "ZXY";

/** Matrix aus den drei Sensorwinkeln (Grad). */
export const orientationMatrix = (alpha, beta, gamma) => compose(IMU_ORDER, [alpha, beta, gamma], false).R;

/** Sensorwinkel in Reglerwerte (−180°..180°) für die Folge z-x-y intrinsisch. */
export const toSliders = (alpha, beta, gamma) => [wrapDeg(alpha), wrapDeg(beta), wrapDeg(gamma)];

/** Simulierte Bewegung ohne Sensor: ruhiges Schwenken, Kippen und Neigen (t in Sekunden).
    Bereiche wie beim Sensor: alpha 0..360, beta −180..180 (hier ±50), gamma −90..90 (hier ±35). */
export function simAngles(t) {
  const alpha = (360 + 60 * Math.sin(0.23 * t) + 25 * Math.sin(0.61 * t + 1)) % 360;
  const beta = 35 + 50 * Math.sin(0.37 * t + 0.4) * 0.8;
  const gamma = 35 * Math.sin(0.53 * t + 2.1);
  return { alpha, beta, gamma };
}
