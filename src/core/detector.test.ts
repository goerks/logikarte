/// <reference types="node" />
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { APRILTAG_36H11 } from './apriltag36h11';
import { markerGrid } from './codes';

// Gegenprobe mit dem echten Detector, den der Scanner (M3) benutzt: gedruckte Marker müssen erkannt werden.
const require = createRequire(import.meta.url);
const AR = require('js-aruco2').AR;
require('js-aruco2/src/dictionaries/apriltag_36h11.js');

const rot = (g: boolean[][]) => g[0].map((_, i) => g.map((r) => r[i]).reverse());

function image(g: boolean[][], px = 10) {
  const n = 14, W = n * px, data = new Uint8ClampedArray(W * W * 4).fill(255);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (g[y][x])
    for (let yy = 0; yy < px; yy++) for (let xx = 0; xx < px; xx++) {
      const i = (((y + 3) * px + yy) * W + (x + 3) * px + xx) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0;
    }
  return { W, data };
}

describe('Marker und js-aruco2-Detector', () => {
  it('jeder gedruckte Marker wird in allen Drehungen mit Abstand 0 erkannt', () => {
    const det = new AR.Detector({ dictionaryName: 'APRILTAG_36h11', maxHammingDistance: 3 });
    for (let m = 0; m < APRILTAG_36H11.length; m++) {
      let g = markerGrid(m);
      for (let r = 0; r < 4; r++) {
        const { W, data } = image(g);
        const found = det.detectImage(W, W, data) as { id: number; hammingDistance: number }[];
        expect(found.map((f) => [f.id, f.hammingDistance]), `Marker ${m}, Drehung ${r}`).toEqual([[m, 0]]);
        g = rot(g);
      }
    }
  });
});
