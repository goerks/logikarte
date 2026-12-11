import { describe, expect, it } from 'vitest';
import { markerGrid } from '../core/codes';
import { detectMarkers } from './aruco';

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
    for (const m of [0, 1, 2, 3, 8, 9, 10, 11, 32, 36, 51]) {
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

  it('ignoriert Marker ohne Bedeutung (z.B. 5) und leere Bilder', () => {
    expect(detectMarkers(image(markerGrid(5)))).toEqual([]);
    expect(detectMarkers({ width: 50, height: 50, data: new Uint8ClampedArray(2500).fill(200) })).toEqual([]);
  });

  it('verträgt zwei falsche Bits', () => {
    const g = markerGrid(9).map((r) => [...r]);
    g[2][3] = !g[2][3]; g[5][5] = !g[5][5];
    expect(detectMarkers(image(g)).map((f) => [f.id, f.hammingDistance])).toEqual([[9, 2]]);
  });
});
