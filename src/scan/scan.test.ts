/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { ALL_LEVELS } from '../content/worlds';
import { cornerCenters, puzzleLayout } from '../print/layout';
import { apply, homography, type Point } from './geometry';
import { CROP_PX_PER_MM, looksCovered, scanImage } from './scan';
import type { ScanImage } from './types';

const load = (name: string) => {
  const raw = jpeg.decode(readFileSync(resolve(__dirname, '../../test-fotos', name)), { useTArray: true, formatAsRGBA: true });
  return { width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) };
};

describe('scanImage', () => {
  it('leeres Bild: kein Blatt', () => {
    const r = scanImage({ width: 400, height: 300, data: new Uint8ClampedArray(400 * 300 * 4).fill(230) }, ALL_LEVELS);
    expect(r).toMatchObject({ levelId: null, slots: [], warnings: [{ kind: 'noSheet' }], corners: [null, null, null, null] });
  });

  it('Graustufen und RGBA ergeben dasselbe', () => {
    const rgba = load('w1-02-04.jpg');
    const gray = new Uint8ClampedArray(rgba.width * rgba.height);
    for (let i = 0; i < gray.length; i++) gray[i] = (rgba.data[4 * i] * 77 + rgba.data[4 * i + 1] * 150 + rgba.data[4 * i + 2] * 29) >> 8;
    const a = scanImage(rgba, ALL_LEVELS), b = scanImage({ width: rgba.width, height: rgba.height, data: gray }, ALL_LEVELS);
    expect(a.levelId).toBe('w1-02');
    expect(b.slots).toEqual(a.slots);
    expect(a.corners.every(Boolean)).toBe(true);
  });

  it('Rätsel, das es nicht gibt: Warnung, keine Felder', () => {
    const r = scanImage(load('w1-02-04.jpg'), ALL_LEVELS.filter((l) => l.id !== 'w1-02'));
    expect(r.levelId).toBeNull();
    expect(r.slots).toEqual([]);
    expect(r.warnings).toContainEqual({ kind: 'unknownLevel', id: 'w1-02' });
  });

  it('verdeckte Ecke: Warnung nennt sie, Felder trotzdem gelesen (Rückfall über den Rätselmarker)', () => {
    const r = scanImage(load('w1-02-ecke.jpg'), ALL_LEVELS);
    const truth = JSON.parse(readFileSync(resolve(__dirname, '../../test-fotos/w1-02-ecke.json'), 'utf8'));
    expect(r.warnings).toContainEqual({ kind: 'missingCorner', corners: truth.missingCorner });
    expect(r.slots.map((s) => s?.card ?? null)).toEqual(truth.slots);
  });

  it('Foto vom Kartenbogen: kein Blatt, aber Hinweis «Kartenbogen»', () => {
    const r = scanImage(load('leer-kartenbogen.jpg'), ALL_LEVELS);
    expect(r.levelId).toBeNull();
    expect(r.warnings).toEqual([{ kind: 'noSheet' }, { kind: 'cardSheet' }]);
    // lose Karten auf dem Tisch sind kein Kartenbogen
    expect(scanImage(load('leer-karten.jpg'), ALL_LEVELS).warnings).toEqual([{ kind: 'noSheet' }]);
  });

  it('Karte liegt, Marker verdeckt (Lichtreflex oder Daumen): «?», nie leer und nie falsch', () => {
    // w1-02-08: Felder 2–4 sind orange «links»-Karten (hell, der schwierigste Fall für «liegt etwas?»)
    const name = 'w1-02-08.jpg';
    const truth = JSON.parse(readFileSync(resolve(__dirname, '../../test-fotos', name.replace('.jpg', '.json')), 'utf8'));
    const base = scanImage(load(name), ALL_LEVELS);
    expect(base.slots.map((s) => s?.card ?? null)).toEqual(truth.slots);
    const H = homography(cornerCenters(), base.corners as Point[])!; // mm → Bild
    const slots = puzzleLayout(ALL_LEVELS.find((l) => l.id === 'w1-02')!).slots;
    // weisser Reflex, Daumen; dazu überbelichtet (helle Karten fast so hell wie Papier, nur die Farbe hilft)
    for (const [color, gain] of [[[250, 250, 250], 1], [[214, 160, 130], 1], [[255, 255, 255], 1.35]] as [number[], number][]) {
      const img = load(name);
      for (let k = 0; k < img.data.length; k++) if (k % 4 !== 3) img.data[k] = img.data[k] * gain;
      for (const i of [1, 2, 3]) blot(img, H, [slots[i].x + 14.5, slots[i].y + 30.5], 8.5, color);
      const r = scanImage(img, ALL_LEVELS);
      expect(r.slots.map((s) => s?.card ?? null), `Farbe ${color}, Belichtung ${gain}`).toEqual(truth.slots.map((c: string | null, i: number) => ([1, 2, 3].includes(i) ? '?' : c)));
    }
  });
});

describe('Feld belegt, obwohl kein Marker lesbar ist', () => {
  // Feld 29×37 mm mit 5 mm Rand, wie im Scanner entzerrt
  const s = { x: 5, y: 5, w: 29, h: 37 }, o: Point = [0, 0], W = 39 * CROP_PX_PER_MM, H = 47 * CROP_PX_PER_MM;
  function crop(paper: number[], panel: number[] | null) {
    const gray = new Uint8ClampedArray(W * H), chroma = new Uint8ClampedArray(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const inPanel = panel && y < (5 + 25) * CROP_PX_PER_MM && y > 5.5 * CROP_PX_PER_MM && x > 5.5 * CROP_PX_PER_MM && x < 33.5 * CROP_PX_PER_MM;
      const [r, g, b] = inPanel ? panel : paper;
      gray[y * W + x] = (r * 77 + g * 150 + b * 29) >> 8;
      chroma[y * W + x] = Math.max(r, g, b) - Math.min(r, g, b);
    }
    return [{ width: W, height: H, data: gray }, { width: W, height: H, data: chroma }];
  }
  it('helle orange Karte unter warmem Licht: nur an der Farbe zu erkennen', () => {
    const [g, c] = crop([250, 235, 215], [255, 190, 120]); // Karte fast so hell wie das Papier
    expect(looksCovered(g, null, s, o)).toBe(false); // Helligkeit allein reicht nicht
    expect(looksCovered(g, c, s, o)).toBe(true);
  });
  it('leeres Feld unter warmem Licht bleibt leer', () => {
    const [g, c] = crop([250, 222, 190], null);
    expect(looksCovered(g, c, s, o)).toBe(false);
  });
  it('dunkle Karte auch ohne Farbe (Graustufenbild)', () => {
    const [g] = crop([240, 240, 240], [60, 120, 160]);
    expect(looksCovered(g, null, s, o)).toBe(true);
  });
});

/** Kreis mit Radius r (mm) um c (mm) im Foto übermalen. */
function blot(img: ScanImage, H: number[], c: Point, r: number, [R, G, B]: number[]) {
  const [cx, cy] = apply(H, c), e = apply(H, [c[0] + r, c[1]]), rp = Math.hypot(e[0] - cx, e[1] - cy) * 1.05;
  for (let y = Math.floor(cy - rp); y <= cy + rp; y++) for (let x = Math.floor(cx - rp); x <= cx + rp; x++) {
    if ((x - cx) ** 2 + (y - cy) ** 2 > rp * rp) continue;
    const k = (y * img.width + x) * 4;
    img.data[k] = R; img.data[k + 1] = G; img.data[k + 2] = B;
  }
}
