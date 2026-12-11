/**
 * Ebene Geometrie für den Scanner: Homographie (projektive Abbildung) zwischen Bild und Blatt.
 * Matrix als Array mit 9 Einträgen, zeilenweise, h[8] = 1.
 */
export type Point = [number, number];
export type Homography = number[];

/** Löst A·x = b mit Gauss-Elimination und Spaltenpivotsuche. null, wenn (fast) singulär. */
export function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

/** Zwei Zeilen des DLT-Gleichungssystems für ein Punktpaar (x,y) → (u,v). */
function rows([x, y]: Point, [u, v]: Point): [number[], number, number[], number] {
  return [[x, y, 1, 0, 0, 0, -u * x, -u * y], u, [0, 0, 0, x, y, 1, -v * x, -v * y], v];
}

/**
 * Homographie aus Punktpaaren src[i] → dst[i] (DLT, h33 = 1).
 * Genau 4 Paare: 8×8-System direkt gelöst. Mehr Paare: kleinste Quadrate über die Normalgleichungen.
 * Die Punkte werden vorher normiert (Schwerpunkt 0, mittlerer Abstand √2), das hält das System stabil.
 */
export function homography(src: Point[], dst: Point[]): Homography | null {
  if (src.length !== dst.length || src.length < 4) return null;
  const ns = normalizer(src), nd = normalizer(dst);
  const s = src.map((p) => apply(ns, p)), d = dst.map((p) => apply(nd, p));
  let h: number[] | null;
  if (s.length === 4) {
    const A: number[][] = [], b: number[] = [];
    for (let i = 0; i < 4; i++) { const [r1, b1, r2, b2] = rows(s[i], d[i]); A.push(r1, r2); b.push(b1, b2); }
    h = solve(A, b);
  } else {
    const AtA = Array.from({ length: 8 }, () => new Array<number>(8).fill(0)), Atb = new Array<number>(8).fill(0);
    for (let i = 0; i < s.length; i++) {
      const [r1, b1, r2, b2] = rows(s[i], d[i]);
      for (const [r, bb] of [[r1, b1], [r2, b2]] as [number[], number][])
        for (let j = 0; j < 8; j++) { Atb[j] += r[j] * bb; for (let k = 0; k < 8; k++) AtA[j][k] += r[j] * r[k]; }
    }
    h = solve(AtA, Atb);
  }
  if (!h || h.some((v) => !Number.isFinite(v))) return null;
  // Normierung rückgängig machen: H = Nd⁻¹ · Hn · Ns
  const H = multiply(invert(nd)!, multiply([...h, 1], ns));
  return H[8] !== 0 ? H.map((v) => v / H[8]) : null;
}

/** Wendet H auf einen Punkt an. */
export function apply(H: Homography, [x, y]: Point): Point {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

/** Inverse 3×3-Matrix (adjunkte Matrix / Determinante); null, wenn singulär. */
export function invert(H: Homography): Homography | null {
  const [a, b, c, d, e, f, g, h, i] = H;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-15) return null;
  const inv = [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((v) => v / det);
  return inv.map((v) => v / inv[8]);
}

/** Produkt zweier 3×3-Matrizen. */
export function multiply(A: Homography, B: Homography): Homography {
  const r: number[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]);
  return r;
}

/** Ähnlichkeitstransformation, die die Punkte um 0 zentriert und auf mittleren Abstand √2 bringt. */
function normalizer(pts: Point[]): Homography {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const md = pts.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / pts.length || 1;
  const k = Math.SQRT2 / md;
  return [k, 0, -k * cx, 0, k, -k * cy, 0, 0, 1];
}

/** Schnittpunkt der Diagonalen eines Vierecks (Mittelpunkt auch unter Perspektive). */
export function quadCenter(q: Point[]): Point {
  const [p0, p1, p2, p3] = q;
  const d1x = p2[0] - p0[0], d1y = p2[1] - p0[1], d2x = p3[0] - p1[0], d2y = p3[1] - p1[1];
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-9) return [(p0[0] + p1[0] + p2[0] + p3[0]) / 4, (p0[1] + p1[1] + p2[1] + p3[1]) / 4];
  const t = ((p1[0] - p0[0]) * d2y - (p1[1] - p0[1]) * d2x) / den;
  return [p0[0] + t * d1x, p0[1] + t * d1y];
}
