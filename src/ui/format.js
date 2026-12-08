/* Zahlen- und Matrixformatierung für die Anzeige. */

export const f = x => (Math.abs(x) < 5e-4 ? 0 : x).toFixed(3).replace("-", "−");
export const f4 = x => (Math.abs(x) < 5e-5 ? 0 : x).toFixed(4);
export const sci = x => (x < 1e-15 ? "0" : x.toExponential(1));
export const mat = (M, cols) => `<span class="mat">${M.map(r => r.map((v, j) => `<i${cols ? ` class="c${j}"` : ""}>${f(v)}</i>`).join("")).join("")}</span>`;
export const vec = v => `<span class="mat v">${v.map(a => `<i>${f(a)}</i>`).join("")}</span>`;
export const angTxt = (a, unit) => (unit === "deg" ? `${Math.round(a * 100) / 100}°` : `${(a * Math.PI / 180).toFixed(3)} rad`);
export const angNum = (a, unit) => (unit === "deg" ? `${(Math.abs(a) < 5e-3 ? 0 : a).toFixed(2)}°` : `${(Math.abs(a) < 5e-5 ? 0 : a * Math.PI / 180).toFixed(3)} rad`);
export const fmtAng = a => a.map(x => `${(Math.abs(x) < .005 ? 0 : x).toFixed(1)}°`).join(", ");
export const orderLabel = o => o.toLowerCase().split("").join("-");
