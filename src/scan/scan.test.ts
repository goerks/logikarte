/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { WORLD1 } from '../content/world1';
import { scanImage } from './scan';

const load = (name: string) => {
  const raw = jpeg.decode(readFileSync(resolve(__dirname, '../../test-fotos', name)), { useTArray: true, formatAsRGBA: true });
  return { width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) };
};

describe('scanImage', () => {
  it('leeres Bild: kein Blatt', () => {
    const r = scanImage({ width: 400, height: 300, data: new Uint8ClampedArray(400 * 300 * 4).fill(230) }, WORLD1);
    expect(r).toMatchObject({ levelId: null, slots: [], warnings: [{ kind: 'noSheet' }], corners: [null, null, null, null] });
  });

  it('Graustufen und RGBA ergeben dasselbe', () => {
    const rgba = load('w1-02-04.jpg');
    const gray = new Uint8ClampedArray(rgba.width * rgba.height);
    for (let i = 0; i < gray.length; i++) gray[i] = (rgba.data[4 * i] * 77 + rgba.data[4 * i + 1] * 150 + rgba.data[4 * i + 2] * 29) >> 8;
    const a = scanImage(rgba, WORLD1), b = scanImage({ width: rgba.width, height: rgba.height, data: gray }, WORLD1);
    expect(a.levelId).toBe('w1-02');
    expect(b.slots).toEqual(a.slots);
    expect(a.corners.every(Boolean)).toBe(true);
  });

  it('Rätsel, das es nicht gibt: Warnung, keine Felder', () => {
    const r = scanImage(load('w1-02-04.jpg'), WORLD1.filter((l) => l.id !== 'w1-02'));
    expect(r.levelId).toBeNull();
    expect(r.slots).toEqual([]);
    expect(r.warnings).toContainEqual({ kind: 'unknownLevel', id: 'w1-02' });
  });

  it('verdeckte Ecke: Warnung nennt sie, Felder trotzdem gelesen (Rückfall über den Rätselmarker)', () => {
    const r = scanImage(load('w1-02-ecke.jpg'), WORLD1);
    const truth = JSON.parse(readFileSync(resolve(__dirname, '../../test-fotos/w1-02-ecke.json'), 'utf8'));
    expect(r.warnings).toContainEqual({ kind: 'missingCorner', corners: truth.missingCorner });
    expect(r.slots.map((s) => s?.card ?? null)).toEqual(truth.slots);
  });
});
