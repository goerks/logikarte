// Markersuche: Kandidaten (dunkle Vierecke) mit js-aruco2, Lesen der Bits mit einem eigenen,
// robusteren Decoder (Stichproben in der Zellmitte, Schwelle aus Rand und Ruhezone).
//
// js-aruco2 ist ein altes Skript ohne Modul-Export: Es hängt CV und AR an `this`. Bundler machen daraus
// je nach Umgebung Verschiedenes (im Worker-Build ist `this` undefined). Darum laden wir den Quelltext
// roh und führen ihn mit einem eigenen `this` aus – gleich in Vite (App, Worker) und Vitest (Node).
// Die Bitmuster liest unser Decoder; das Wörterbuch von js-aruco2 wird nicht gebraucht.
import cvSource from 'js-aruco2/src/cv.js?raw';
import arucoSource from 'js-aruco2/src/aruco.js?raw';
import { APRILTAG_36H11 } from '../core/apriltag36h11';
import { markerMeaning } from '../core/codes';

export interface ArPoint { x: number; y: number }
/** Gefundener Marker; Ecken im Uhrzeigersinn ab der oberen linken Ecke des Markers (wie gedruckt). */
export interface ArMarker { id: number; corners: ArPoint[]; hammingDistance: number }

interface CvImage { width: number; height: number; data: ArrayLike<number> }
interface Cv {
  Image: new (w?: number, h?: number, data?: ArrayLike<number>) => CvImage;
  adaptiveThreshold(src: CvImage, dst: CvImage, kernel: number, threshold: number): CvImage;
  findContours(src: CvImage, binary: number[]): ArPoint[][];
}
interface Detector {
  findCandidates(contours: ArPoint[][], minSize: number, epsilon: number, minLength: number): ArPoint[][];
  clockwiseCorners(c: ArPoint[][]): ArPoint[][];
  notTooNear(c: ArPoint[][], minDist: number): ArPoint[][];
}

const lib: { CV?: Cv; AR?: { Detector: new (c: object) => Detector } } = {};
const noRequire = () => { throw new Error('js-aruco2: require nicht verfügbar'); };
new Function('require', cvSource).call(lib, noRequire);
new Function('require', arucoSource).call(lib, noRequire); // findet CV über this.CV
if (!lib.CV || !lib.AR) throw new Error('js-aruco2 konnte nicht geladen werden');
const CV = lib.CV, AR = lib.AR;

/** Graustufenbild (1 Byte pro Pixel). */
export interface Gray { width: number; height: number; data: Uint8ClampedArray }

/** Höchster akzeptierter Hamming-Abstand (entspricht js-aruco2 `maxHammingDistance: 3`, also «< 3»). */
export const MAX_HAMMING = 2;

// Nur Marker mit Bedeutung kommen in Frage: weniger Codes, weniger Verwechslungsgefahr.
const CODES: { id: number; hi: number; lo: number }[] = APRILTAG_36H11
  .map((code, id) => ({ id, hi: Math.floor(code / 2 ** 18), lo: code % 2 ** 18 }))
  .filter((c) => markerMeaning(c.id).kind !== 'unknown');

let detector: Detector | null = null;

/**
 * Sucht AprilTag-36h11-Marker in einem Graustufenbild.
 * Kandidaten wie `AR.Detector.detect` (adaptive Schwelle, Konturen, konvexe Vierecke), dann eigener Decoder.
 */
export function detectMarkers(
  img: Gray,
  opts: { kernel?: number; threshold?: number; minEdge?: number; rejected?: ArPoint[][] } = {}
): ArMarker[] {
  detector ??= new AR.Detector({}); // nur für die Kandidatensuche
  const { width: w, height: h } = img;
  const grey = new CV.Image(w, h, img.data);
  const thres = new CV.Image(w, h, new Uint8ClampedArray(w * h));
  CV.adaptiveThreshold(grey, thres, opts.kernel ?? 2, opts.threshold ?? 7);
  const contours = CV.findContours(thres, []);
  const minEdge = opts.minEdge ?? 10;
  let c = detector.findCandidates(contours, minEdge * 4, 0.05, minEdge);
  c = detector.clockwiseCorners(c);
  c = detector.notTooNear(c, 10);
  const out: ArMarker[] = [];
  for (const q of c) {
    const m = decode(img, q);
    if (m) out.push(m);
    else opts.rejected?.push(q); // Viereck ohne lesbaren Code (z.B. verdeckter Marker)
  }
  return out;
}

/**
 * Zweiter Versuch für ein Viereck, das sich nicht lesen liess (unscharf, Ecken ungenau): Das Viereck wird
 * leicht verschoben und skaliert (5 × 5 × 3 Varianten). Angenommen wird nur ein eindeutiges Ergebnis:
 * Liefern zwei Varianten mit gleich kleinem Abstand verschiedene Marker, gilt es als unlesbar.
 */
export function decodeRefined(img: Gray, q: ArPoint[], step = 0.75): ArMarker | null {
  const cx = q.reduce((a, p) => a + p.x, 0) / 4, cy = q.reduce((a, p) => a + p.y, 0) / 4;
  let best: ArMarker | null = null, tie = false;
  for (const k of [0.94, 1, 1.06]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const v = q.map((p) => ({ x: cx + (p.x - cx) * k + dx * step, y: cy + (p.y - cy) * k + dy * step }));
    const m = decode(img, v);
    if (!m) continue;
    if (!best || m.hammingDistance < best.hammingDistance) { best = m; tie = false; }
    else if (m.hammingDistance === best.hammingDistance && m.id !== best.id) tie = true;
  }
  return best && !tie ? best : null;
}

/** Bilinearer Grauwert an (x, y); ausserhalb = -1. */
function sample(img: Gray, x: number, y: number): number {
  const w = img.width;
  if (x < 0 || y < 0 || x >= w - 1 || y >= img.height - 1) return -1;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, p = y0 * w + x0, d = img.data;
  return (d[p] * (1 - fx) + d[p + 1] * fx) * (1 - fy) + (d[p + w] * (1 - fx) + d[p + w + 1] * fx) * fy;
}

/** Abbildung Einheitsquadrat (u, v ∈ [0,1]) → Viereck q (projektiv, wie CV.square2quad). */
function squareToQuad(q: ArPoint[]): (u: number, v: number) => [number, number] {
  const [p0, p1, p2, p3] = q;
  const px = p0.x - p1.x + p2.x - p3.x, py = p0.y - p1.y + p2.y - p3.y;
  let a: number, b: number, c: number, d: number, e: number, f: number, g = 0, h = 0;
  if (Math.abs(px) < 1e-9 && Math.abs(py) < 1e-9) {
    a = p1.x - p0.x; b = p3.x - p0.x; c = p0.x; d = p1.y - p0.y; e = p3.y - p0.y; f = p0.y;
  } else {
    const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, den = dx1 * dy2 - dx2 * dy1;
    g = (px * dy2 - dx2 * py) / den; h = (dx1 * py - px * dy1) / den;
    a = p1.x - p0.x + g * p1.x; b = p3.x - p0.x + h * p3.x; c = p0.x;
    d = p1.y - p0.y + g * p1.y; e = p3.y - p0.y + h * p3.y; f = p0.y;
  }
  return (u, v) => { const z = g * u + h * v + 1; return [(a * u + b * v + c) / z, (d * u + e * v + f) / z]; };
}

const popcount = (n: number) => { let c = 0; while (n) { n &= n - 1; c++; } return c; };

/**
 * Liest einen Kandidaten als 8×8-Marker (Rand schwarz, innen 6×6 Bits). Pro Zelle 3×3 Stichproben
 * im inneren Drittel; Schwelle in der Mitte zwischen schwarzem Rand und weisser Ruhezone.
 */
function decode(img: Gray, q: ArPoint[]): ArMarker | null {
  const map = squareToQuad(q);
  const cell = (cx: number, cy: number) => {
    let s = 0, n = 0;
    for (const oy of [0.35, 0.5, 0.65]) for (const ox of [0.35, 0.5, 0.65]) {
      const [x, y] = map((cx + ox) / 8, (cy + oy) / 8);
      const v = sample(img, x, y);
      if (v >= 0) { s += v; n++; }
    }
    return n ? s / n : -1;
  };
  const g: number[][] = [];
  for (let y = 0; y < 8; y++) { g.push([]); for (let x = 0; x < 8; x++) { const v = cell(x, y); if (v < 0) return null; g[y].push(v); } }
  // Weiss: Ruhezone rund um den Marker (Mitte der Ruhezone, eine halbe Zelle ausserhalb), robust als Median
  const quiet: number[] = [];
  for (let i = 0; i < 8; i++) for (const [x, y] of [[i, -1], [i, 8], [-1, i], [8, i]]) {
    const [px, py] = map((x + 0.5) / 8, (y + 0.5) / 8);
    const v = sample(img, px, py);
    if (v >= 0) quiet.push(v);
  }
  if (quiet.length < 16) return null;
  quiet.sort((a, b) => a - b);
  const white = quiet[quiet.length >> 1];
  const border: number[] = [];
  for (let i = 0; i < 8; i++) border.push(g[0][i], g[7][i], g[i][0], g[i][7]);
  border.sort((a, b) => a - b);
  const black = border[border.length >> 1];
  if (white - black < 25) return null;
  const thr = (white + black) / 2;
  let badBorder = 0;
  for (const v of border) if (v > thr) badBorder++;
  if (badBorder > 3) return null;

  // Bits lesen (1 = weiss, wie markerGrid) und in allen vier Drehungen vergleichen
  let best: { id: number; dist: number; rot: number } | null = null;
  for (let rot = 0; rot < 4; rot++) {
    let hi = 0, lo = 0;
    for (let k = 0; k < 36; k++) {
      const r = 1 + Math.floor(k / 6), c = 1 + (k % 6);
      // Zelle (r, c) im gedrehten Raster = Zelle im gemessenen Raster
      const [sy, sx] = rot === 0 ? [r, c] : rot === 1 ? [7 - c, r] : rot === 2 ? [7 - r, 7 - c] : [c, 7 - r];
      const bit = g[sy][sx] > thr ? 1 : 0;
      if (k < 18) hi = hi * 2 + bit; else lo = lo * 2 + bit;
    }
    for (const code of CODES) {
      const dist = popcount(code.hi ^ hi) + popcount(code.lo ^ lo);
      if (dist <= MAX_HAMMING && (!best || dist < best.dist)) best = { id: code.id, dist, rot };
    }
    if (best?.dist === 0) break;
  }
  if (!best) return null;
  // Ecken so drehen, dass corners[0] die obere linke Ecke des gedruckten Markers ist
  const corners = [0, 1, 2, 3].map((i) => q[(i + 4 - best!.rot) % 4]);
  return { id: best.id, corners, hammingDistance: best.dist + (badBorder > 0 ? 1 : 0) };
}

/** Erwartetes 10×10-Muster (Ruhezone weiss = 1, Rand schwarz = 0, innen die Bits) eines Markers, gedreht. */
function pattern(id: number, rot: number): number[] {
  const code = APRILTAG_36H11[id];
  const bit = (r: number, c: number) => Math.floor(code / 2 ** (35 - ((r - 1) * 6 + (c - 1)))) % 2; // 1 = weiss
  const out: number[] = [];
  for (let y = -1; y <= 8; y++) for (let x = -1; x <= 8; x++) {
    // Zelle (y, x) im Bild ← Zelle (r, c) des gedruckten Markers; gleiche Drehungen wie in decode()
    const [r, c] = rot === 0 ? [y, x] : rot === 1 ? [x, 7 - y] : rot === 2 ? [7 - y, 7 - x] : [7 - x, y];
    if (r < 0 || r > 7 || c < 0 || c > 7) out.push(1);
    else if (r === 0 || r === 7 || c === 0 || c === 7) out.push(0);
    else out.push(bit(r, c));
  }
  return out;
}

/** Muster unscharf machen: jede Zelle mischt mit ihren Nachbarn (Gewicht w je Kante, w/2 je Ecke). */
function blurPattern(p: number[], w: number): number[] {
  if (!w) return p;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x > 9 || y > 9 ? 1 : p[y * 10 + x]);
  const c0 = 1 - 4 * w - 2 * w;
  const out: number[] = [];
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
    out.push(c0 * at(x, y) + w * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1))
      + (w / 2) * (at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)));
  }
  return out;
}

const SOFT_CACHE = new Map<string, number[]>();

/**
 * Weiches Lesen für stark unscharfe Marker: Statt jede Zelle hart schwarz/weiss zu entscheiden, wird das
 * gemessene 10×10-Raster (mit Ruhezone) mit dem erwarteten, gleich unscharf gemachten Muster jedes in Frage
 * kommenden Markers verglichen (lineare Anpassung Helligkeit/Kontrast, Bestimmtheitsmass R²).
 * Nur für eine kleine Auswahl von Markern (z.B. die Kartenmarker) und nur mit deutlichem Vorsprung vor dem
 * zweitbesten anderen Marker; sonst null. Das Viereck wird wie bei `decodeRefined` leicht variiert.
 */
export function decodeSoft(img: Gray, q: ArPoint[], ids: number[], opts = { minR2: 0.8, margin: 0.2, step: 0.75 }): (ArMarker & { r2: number; second: number }) | null {
  const cx = q.reduce((a, p) => a + p.x, 0) / 4, cy = q.reduce((a, p) => a + p.y, 0) / 4;
  const bestPer = new Map<number, { r2: number; corners: ArPoint[] }>();
  for (const k of [0.94, 1, 1.06]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const v = q.map((p) => ({ x: cx + (p.x - cx) * k + dx * opts.step, y: cy + (p.y - cy) * k + dy * opts.step }));
    const map = squareToQuad(v);
    const g: number[] = [];
    for (let y = -1; y <= 8; y++) for (let x = -1; x <= 8; x++) {
      let s = 0, n = 0;
      for (const oy of [0.35, 0.5, 0.65]) for (const ox of [0.35, 0.5, 0.65]) {
        const [px, py] = map((x + ox) / 8, (y + oy) / 8);
        const val = sample(img, px, py);
        if (val >= 0) { s += val; n++; }
      }
      if (!n) return null;
      g.push(s / n);
    }
    const mean = g.reduce((a, b) => a + b, 0) / 100;
    const tss = g.reduce((a, b) => a + (b - mean) ** 2, 0);
    if (tss < 100 * 15 * 15) continue; // zu wenig Kontrast
    for (const id of ids) for (let rot = 0; rot < 4; rot++) for (const w of [0, 0.08, 0.16]) {
      const key = `${id}/${rot}/${w}`;
      let e = SOFT_CACHE.get(key);
      if (!e) { e = blurPattern(pattern(id, rot), w); SOFT_CACHE.set(key, e); }
      // Kleinste Quadrate g ≈ a + b·e
      let se = 0, see = 0, seg = 0;
      for (let i = 0; i < 100; i++) { se += e[i]; see += e[i] * e[i]; seg += e[i] * g[i]; }
      const sg = mean * 100, den = 100 * see - se * se;
      if (den <= 0) continue;
      const b = (100 * seg - se * sg) / den;
      if (b < 25) continue; // Weiss muss heller sein als Schwarz, mit Abstand
      const a = (sg - b * se) / 100;
      let rss = 0;
      for (let i = 0; i < 100; i++) rss += (g[i] - a - b * e[i]) ** 2;
      const r2 = 1 - rss / tss;
      const prev = bestPer.get(id);
      if (!prev || r2 > prev.r2) bestPer.set(id, { r2, corners: [0, 1, 2, 3].map((i) => v[(i + 4 - rot) % 4]) });
    }
  }
  const ranked = [...bestPer.entries()].sort((a, b) => b[1].r2 - a[1].r2);
  if (!ranked.length) return null;
  const [id, best] = ranked[0], second = ranked[1]?.[1].r2 ?? 0;
  if (best.r2 < opts.minR2 || best.r2 - second < opts.margin) return null;
  return { id, corners: best.corners, hammingDistance: MAX_HAMMING, r2: best.r2, second };
}
