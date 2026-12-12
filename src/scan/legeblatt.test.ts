/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { ALL_LEVELS } from '../content/worlds';
import { levelMarker } from '../core/codes';
import { CORNER, cornerCenters } from '../print/layout';
import { detectMarkers } from './aruco';
import { apply, homography, quadCenter, type Point } from './geometry';
import { layPlausible, scanImage } from './scan';
import type { ScanImage } from './types';

/** M3c: Legeblatt (Ecken 4–7), Aufgabenkarte im Aufgabenfeld, 15 Felder. Bilder aus test-fotos/legeblatt (Einstellsatz). */

const FOTOS = resolve(__dirname, '../../test-fotos');
const load = (name: string): ScanImage => {
  const raw = jpeg.decode(readFileSync(resolve(FOTOS, name)), { useTArray: true, formatAsRGBA: true });
  return { width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) };
};
const truth = (name: string) => JSON.parse(readFileSync(resolve(FOTOS, name.replace(/\.jpg$/, '.json')), 'utf8'));
const cards = (r: ReturnType<typeof scanImage>) => r.slots.map((s) => s?.card ?? null);

function gray(img: ScanImage) {
  const out = new Uint8ClampedArray(img.width * img.height);
  for (let i = 0; i < out.length; i++) out[i] = (img.data[4 * i] * 77 + img.data[4 * i + 1] * 150 + img.data[4 * i + 2] * 29) >> 8;
  return { width: img.width, height: img.height, data: out };
}

/** Rechteck (x, y, w, h) aus src an die Stelle (dx, dy) in dst kopieren. */
function paste(dst: ScanImage, src: ScanImage, [x, y, w, h]: number[], [dx, dy]: number[]) {
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    const s = ((y + v) * src.width + x + u) * 4, d = ((dy + v) * dst.width + dx + u) * 4;
    for (let k = 0; k < 4; k++) dst.data[d + k] = src.data[s + k];
  }
}

function blank(w: number, h: number): ScanImage {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(200) };
}

/** Ausschnitt um einen Marker (Bounding Box plus Ruherand). */
function markerBox(img: ScanImage, id: number): number[] {
  const m = detectMarkers(gray(img), { kernel: 4 }).find((mm) => mm.id === id);
  if (!m) throw new Error(`Marker ${id} nicht gefunden`);
  const xs = m.corners.map((c) => c.x), ys = m.corners.map((c) => c.y);
  const pad = 0.3 * (Math.max(...xs) - Math.min(...xs));
  const x0 = Math.floor(Math.min(...xs) - pad), y0 = Math.floor(Math.min(...ys) - pad);
  return [x0, y0, Math.ceil(Math.max(...xs) + pad) - x0, Math.ceil(Math.max(...ys) + pad) - y0];
}

describe('Legeblatt', () => {
  it('Aufgabenkarte im Feld: richtiges Rätsel, 15 Felder; Aufgabenkarte neben dem Blatt zählt nicht (K4, K5)', () => {
    const name = 'legeblatt/w1-05-02.jpg', t = truth(name);
    expect(t.szene.aufgabenDaneben).toBeGreaterThan(0);
    const r = scanImage(load(name), ALL_LEVELS);
    expect(r.sheet).toBe('lay');
    expect(r.levelId).toBe('w1-05');
    expect(r.slots).toHaveLength(15);
    expect(cards(r)).toEqual(t.slots);
    expect(r.corners.every(Boolean)).toBe(true);
    expect(r.warnings.filter((w) => w.kind !== 'outsideSlot')).toEqual([]);
  });

  it('keine Aufgabenkarte im Feld (nur eine daneben): noTask, kein Rätsel, aber 15 Felder gelesen', () => {
    const name = 'legeblatt/ohne-aufgabe-2.jpg';
    expect(truth(name).szene.aufgabenDaneben).toBe(1);
    const r = scanImage(load(name), ALL_LEVELS);
    expect(r).toMatchObject({ levelId: null, sheet: 'lay', warnings: [{ kind: 'noTask' }] });
    expect(r.slots).toHaveLength(15);
    expect(r.slots.filter(Boolean).length).toBeGreaterThan(0);
  });

  it('Rätselmarker im Feld unkenntlich: noTask, die Felder sind dieselben wie mit Aufgabe', () => {
    const name = 'legeblatt/w1-05-02.jpg', t = truth(name);
    const img = load(name);
    const [x, y, w, h] = markerBox(img, levelMarker('w1-05'));
    for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) for (let k = 0; k < 3; k++) img.data[(v * img.width + u) * 4 + k] = 235;
    const r = scanImage(img, ALL_LEVELS);
    expect(r).toMatchObject({ levelId: null, sheet: 'lay' });
    expect(r.warnings).toContainEqual({ kind: 'noTask' });
    expect(cards(r)).toEqual(t.slots);
  });

  it('unbekannte Aufgabenkarte: unknownLevel, kein Rätsel, Felder trotzdem gelesen', () => {
    const name = 'legeblatt/w1-05-02.jpg', t = truth(name);
    const r = scanImage(load(name), ALL_LEVELS.filter((l) => l.id !== 'w1-05'));
    expect(r.levelId).toBeNull();
    expect(r.warnings).toContainEqual({ kind: 'unknownLevel', id: 'w1-05' });
    expect(cards(r)).toEqual(t.slots);
  });

  it('zweiter, anderer Rätselmarker: im Aufgabenfeld → noLevel (Felder trotzdem), sonst auf dem Blatt ignoriert', () => {
    const name = 'legeblatt/w1-05-02.jpg', t = truth(name);
    const base = load(name);
    const box = markerBox(base, levelMarker('w1-04')); // Aufgabenkarte 1-4 liegt neben dem Blatt
    const r0 = scanImage(base, ALL_LEVELS);
    const mmToImg = homography(cornerCenters(), r0.corners as Point[])!;
    const at = (mm: Point) => { const p = apply(mmToImg, mm); return [Math.round(p[0] - box[2] / 2), Math.round(p[1] - box[3] / 2)]; };

    const inField = load(name);
    paste(inField, base, box, at([55, 85])); // auf der Aufgabenkarte, mitten im Aufgabenfeld
    const a = scanImage(inField, ALL_LEVELS);
    expect(a.levelId).toBeNull();
    expect(a.warnings).toContainEqual({ kind: 'noLevel' });
    expect(cards(a)).toEqual(t.slots);

    const onGuide = load(name);
    paste(onGuide, base, box, at([200, 178])); // auf der Bildanleitung, ausserhalb des Feldes
    const b = scanImage(onGuide, ALL_LEVELS);
    expect(b.levelId).toBe('w1-05');
    expect(cards(b)).toEqual(t.slots);
  });

  it('verdeckte Ecke: Rückfall über drei Eckmarker, Felder gelesen, Ecke genannt', () => {
    const name = 'legeblatt/w1-03-ecke.jpg', t = truth(name);
    const r = scanImage(load(name), ALL_LEVELS);
    expect(r.warnings).toContainEqual({ kind: 'missingCorner', corners: t.missingCorner });
    expect(r.levelId).toBe('w1-03');
    expect(cards(r)).toEqual(t.slots);
  });

  it('altes Rätselblatt bleibt lesbar und wird als solches gemeldet', () => {
    const r = scanImage(load('w1-02-04.jpg'), ALL_LEVELS);
    expect(r.sheet).toBe('puzzle');
    expect(r.slots).toHaveLength(9);
    expect(cards(r)).toEqual(truth('w1-02-04.jpg').slots);
  });
});

describe('Gemischte Ecken (Rätselblatt und Legeblatt im selben Bild)', () => {
  const lay = 'legeblatt/w1-05-02.jpg', old = 'w1-02-04.jpg';

  it('mehr Ecken des Legeblatts: das Legeblatt gilt', () => {
    const a = load(lay), b = load(old);
    // Ein Eckmarker des alten Blatts kommt rechts neben das Legeblatt-Foto
    const c0 = scanImage(b, ALL_LEVELS).corners[0]!;
    const img = blank(a.width + 260, a.height);
    paste(img, a, [0, 0, a.width, a.height], [0, 0]);
    paste(img, b, [Math.round(c0[0] - 100), Math.round(c0[1] - 100), 200, 200], [a.width + 30, 500]);
    expect(detectMarkers(gray(img), { kernel: 4 }).some((m) => m.id === 0), 'alter Eckmarker 0 im Bild').toBe(true);
    const r = scanImage(img, ALL_LEVELS);
    expect(r.sheet).toBe('lay');
    expect(r.levelId).toBe('w1-05');
    expect(cards(r)).toEqual(truth(lay).slots);
  });

  it('gleich viele Ecken beider Blätter: nicht raten (Ecken unstimmig)', () => {
    const a = load(lay), b = load(old);
    const img = blank(a.width + b.width, Math.max(a.height, b.height));
    paste(img, a, [0, 0, a.width, a.height], [0, 0]);
    paste(img, b, [0, 0, b.width, b.height], [a.width, 0]);
    const r = scanImage(img, ALL_LEVELS);
    expect(r).toMatchObject({ levelId: null, slots: [], warnings: [{ kind: 'missingCorner', corners: [] }] });
  });
});

describe('Probe der Entzerrung (Legeblatt)', () => {
  const square = ([cx, cy]: Point, s: number): Point[] => [[cx - s / 2, cy - s / 2], [cx + s / 2, cy - s / 2], [cx + s / 2, cy + s / 2], [cx - s / 2, cy + s / 2]];
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  it('Eckmarker in Sollgrösse und -lage: bestanden; deutlich zu gross, gedreht oder verschoben: durchgefallen', () => {
    const ok = cornerCenters().map((c) => square(c, CORNER.size));
    expect(layPlausible(I, ok)).toBe(true);
    expect(layPlausible(I, ok.map((q, i) => (i === 1 ? square(quadCenter(q), CORNER.size * 1.1) : q)))).toBe(true);
    expect(layPlausible(I, ok.map((q, i) => (i === 2 ? square(quadCenter(q), CORNER.size * 1.4) : q)))).toBe(false);
    // um 90° gedrehter Marker (Ecken zyklisch vertauscht): falsche Lage der Markerecken
    expect(layPlausible(I, ok.map((q, i) => (i === 0 ? [q[1], q[2], q[3], q[0]] : q)))).toBe(false);
    expect(layPlausible(I, ok.map((q, i) => (i === 3 ? q.map(([x, y]) => [x + 4, y] as Point) : q)))).toBe(false);
    // fehlende Ecke wird nicht geprüft
    expect(layPlausible(I, [ok[0], null, ok[2], ok[3]])).toBe(true);
  });
});
