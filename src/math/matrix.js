/* Grundoperationen für 3×3-Matrizen (Arrays von Zeilen) und 3-Vektoren. Ohne Bibliothek, ohne DOM. */

export const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
export const tr = A => [0, 1, 2].map(i => [0, 1, 2].map(j => A[j][i]));
export const mv = (A, v) => A.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
export const I3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const det = A =>
  A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) -
  A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) +
  A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);

/** Inverse über Adjunkte / Determinante. */
export function inv(A) {
  const d = det(A);
  const cof = (i, j) => {
    const r = [0, 1, 2].filter(k => k !== i), s = [0, 1, 2].filter(k => k !== j);
    return (A[r[0]][s[0]] * A[r[1]][s[1]] - A[r[0]][s[1]] * A[r[1]][s[0]]) * ((i + j) % 2 ? -1 : 1);
  };
  return [0, 1, 2].map(i => [0, 1, 2].map(j => cof(j, i) / d));
}

export const maxAbs = A => Math.max(...A.flat().map(Math.abs));
export const sub = (A, B) => A.map((r, i) => r.map((v, j) => v - B[i][j]));
export const near = (a, b, tol = 1e-9) => a.every((v, i) => Math.abs(v - b[i]) < tol);
export const clamp1 = x => Math.max(-1, Math.min(1, x));
