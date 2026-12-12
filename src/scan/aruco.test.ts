import { describe, expect, it } from 'vitest';
import { CARD_MARKER, markerGrid } from '../core/codes';
import { decodeSoft, detectMarkers } from './aruco';

const CARDS = Object.values(CARD_MARKER); // alle Kartenmarker, wie SOFT_IDS im Scanner (M3d: mit 12 = hüpfen)
const rot = (g: boolean[][]) => g[0].map((_, i) => g.map((r) => r[i]).reverse()); // 90° im Uhrzeigersinn

/** Marker mit px Pixeln pro Zelle auf weissem Grund, 3 Zellen Rand. */
function image(g: boolean[][], px = 10) {
  const W = 14 * px, data = new Uint8ClampedArray(W * W).fill(255);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (g[y][x])
    for (let yy = 0; yy < px; yy++) for (let xx = 0; xx < px; xx++) data[((y + 3) * px + yy) * W + (x + 3) * px + xx] = 0;
  return { width: W, height: W, data };
}

describe('Markersuche', () => {
  it('liest alle Marker mit Bedeutung in allen Drehungen; Ecke 0 ist die gedruckte obere linke Ecke', () => {
    const tl: [number, number][] = [[30, 30], [110, 30], [110, 110], [30, 110]];
    for (const m of [0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 32, 36, 51, 52, 56]) {
      let g = markerGrid(m);
      for (let r = 0; r < 4; r++) {
        const found = detectMarkers(image(g));
        expect(found.map((f) => [f.id, f.hammingDistance]), `Marker ${m}, Drehung ${r}`).toEqual([[m, 0]]);
        const c = found[0].corners[0];
        expect(Math.hypot(c.x - tl[r][0], c.y - tl[r][1]), `Ecke 0 bei Marker ${m}, Drehung ${r}`).toBeLessThan(3);
        g = rot(g);
      }
    }
  });

  it('ignoriert Marker ohne Bedeutung (z.B. 13) und leere Bilder', () => {
    expect(detectMarkers(image(markerGrid(13)))).toEqual([]); // M3d: 12 ist jetzt die Hüpf-Karte
    expect(detectMarkers({ width: 50, height: 50, data: new Uint8ClampedArray(2500).fill(200) })).toEqual([]);
  });

  it('verträgt zwei falsche Bits', () => {
    const g = markerGrid(9).map((r) => [...r]);
    g[2][3] = !g[2][3]; g[5][5] = !g[5][5];
    expect(detectMarkers(image(g)).map((f) => [f.id, f.hammingDistance])).toEqual([[9, 2]]);
  });

  it('weiches Lesen: richtige Karte und Ecke 0 in allen Drehungen, auch stark unscharf', () => {
    const tl: [number, number][] = [[30, 30], [110, 30], [110, 110], [30, 110]];
    const quad = [{ x: 30, y: 30 }, { x: 110, y: 30 }, { x: 110, y: 110 }, { x: 30, y: 110 }];
    expect(CARDS).toEqual([8, 9, 10, 11, 12]);
    for (const m of CARDS) {
      let g = markerGrid(m);
      for (let r = 0; r < 4; r++) {
        for (const blur of [0, 6]) {
          const img = boxBlur(image(g), blur);
          const found = decodeSoft(img, quad, CARDS);
          expect(found?.id, `Marker ${m}, Drehung ${r}, Unschärfe ${blur}`).toBe(m);
          // Abstand der weichen Muster (M3d, fünf Kartenmarker): Vorsprung vor dem zweitbesten deutlich über der
          // Schwelle 0.15 (gemessen mindestens 0.28 bei idealem, unscharfem Muster; engstes Paar 9/12)
          expect(found!.r2 - found!.second, `Vorsprung ${m}/${r}/${blur}`).toBeGreaterThan(0.25);
          const c = found!.corners[0];
          expect(Math.hypot(c.x - tl[r][0], c.y - tl[r][1]), `Ecke 0 bei ${m}/${r}`).toBeLessThan(6);
        }
        g = rot(g);
      }
    }
  });

  it('weiches Lesen: leere Fläche oder fremder Marker ergeben nichts', () => {
    const quad = [{ x: 30, y: 30 }, { x: 110, y: 30 }, { x: 110, y: 110 }, { x: 30, y: 110 }];
    expect(decodeSoft({ width: 140, height: 140, data: new Uint8ClampedArray(140 * 140).fill(240) }, quad, CARDS)).toBeNull();
    for (const other of [0, 1, 2, 3, 13, 32, 36, 52]) expect(decodeSoft(image(markerGrid(other)), quad, CARDS), `Marker ${other}`).toBeNull();
  });
});

/** Kastenunschärfe mit Radius r (zweimal, ungefähr gaussförmig). */
function boxBlur(img: { width: number; height: number; data: Uint8ClampedArray }, r: number) {
  if (!r) return img;
  let d = img.data;
  const W = img.width, H = img.height;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Uint8ClampedArray(d.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let yy = Math.max(0, y - r); yy <= Math.min(H - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(W - 1, x + r); xx++) { s += d[yy * W + xx]; n++; }
      out[y * W + x] = s / n;
    }
    d = out;
  }
  return { width: W, height: H, data: d };
}
