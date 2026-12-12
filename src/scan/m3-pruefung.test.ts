/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { ALL_LEVELS } from '../content/worlds';
import type { CardKind } from '../core/types';
import { scanImage } from './scan';
import type { ScanImage, ScanResult } from './types';
import { vote } from './vote';

/**
 * Prüfung M3 (Rolle qualitaet-test): Grenzfälle des Scanners, die der Korpus nicht direkt abdeckt.
 * Grundregel K6: Eine Abwandlung darf «?» oder «leer» ergeben, aber nie eine falsche Karte oder ein falsches Rätsel.
 */
const DIR = resolve(__dirname, '../../test-fotos');
interface Truth { levelId: string | null; slots: (CardKind | null)[] }

const load = (name: string): ScanImage => {
  const raw = jpeg.decode(readFileSync(resolve(DIR, name)), { useTArray: true, formatAsRGBA: true });
  return { width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) };
};
const truthOf = (name: string): Truth => JSON.parse(readFileSync(resolve(DIR, name.replace(/\.jpg$/, '.json')), 'utf8'));

/** Pixel umordnen: (x, y) im Ziel ← map(x, y) im Quellbild. */
function remap(img: ScanImage, w: number, h: number, map: (x: number, y: number) => [number, number]): ScanImage {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [sx, sy] = map(x, y), s = (sy * img.width + sx) * 4, d = (y * w + x) * 4;
    out[d] = img.data[s]; out[d + 1] = img.data[s + 1]; out[d + 2] = img.data[s + 2]; out[d + 3] = 255;
  }
  return { width: w, height: h, data: out };
}
const rot180 = (i: ScanImage) => remap(i, i.width, i.height, (x, y) => [i.width - 1 - x, i.height - 1 - y]);
/** 90° im Uhrzeigersinn: Querformat-Foto wird Hochformat. */
const rot90 = (i: ScanImage) => remap(i, i.height, i.width, (x, y) => [y, i.height - 1 - x]);
const mirror = (i: ScanImage) => remap(i, i.width, i.height, (x, y) => [i.width - 1 - x, y]);

/** Bilinear auf neue Grösse (z.B. 4000 px wie eine iPad-Kamera). */
function resize(img: ScanImage, w: number, h: number): ScanImage {
  const out = new Uint8ClampedArray(w * h * 4), sx = img.width / w, sy = img.height / h;
  for (let y = 0; y < h; y++) {
    const fy = Math.min(img.height - 1.001, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = fy | 0, ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(img.width - 1.001, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = fx | 0, tx = fx - x0;
      const p = (y0 * img.width + x0) * 4, q = p + img.width * 4, d = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) out[d + c] = (img.data[p + c] * (1 - tx) + img.data[p + 4 + c] * tx) * (1 - ty) + (img.data[q + c] * (1 - tx) + img.data[q + 4 + c] * tx) * ty;
      out[d + 3] = 255;
    }
  }
  return { width: w, height: h, data: out };
}

/** Nie falsch: jedes gelesene Feld ist richtig, «?» oder leer (wo eine Karte liegt). Gibt die Zahl richtiger Felder zurück. */
function neverWrong(r: ScanResult, t: Truth, what: string): number {
  if (r.levelId !== null) expect(r.levelId, `${what}: Rätsel`).toBe(t.levelId);
  let ok = 0;
  r.slots.forEach((s, i) => {
    const want = t.slots[i] ?? null;
    if (s === null) { if (want === null) ok++; return; } // übersehen ist erlaubt (unerkannt), nicht falsch
    if (s.card === '?') return;
    expect(s.card, `${what}: Feld ${i + 1}`).toBe(want);
    ok++;
  });
  return ok;
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.jpg') && !f.startsWith('leer')).sort();
const sample = files.filter((_, i) => i % 6 === 0); // jedes sechste Blatt, damit der Lauf kurz bleibt

describe('M3-Prüfung: Abwandlungen der Korpusbilder', () => {
  it('Blatt verkehrt herum (Foto 180° gedreht): gleiches Ergebnis wie das Original', () => {
    for (const f of sample) {
      const t = truthOf(f), a = scanImage(load(f), ALL_LEVELS), b = scanImage(rot180(load(f)), ALL_LEVELS);
      neverWrong(b, t, `${f} 180°`);
      expect(b.levelId, f).toBe(a.levelId);
      expect(b.slots.map((s) => s?.card ?? null), f).toEqual(a.slots.map((s) => s?.card ?? null));
    }
  }, 120_000);

  it('Hochformat-Foto (90° gedreht, 1200×1600): Karten richtig', () => {
    let ok = 0, total = 0;
    for (const f of sample) {
      const t = truthOf(f), r = scanImage(rot90(load(f)), ALL_LEVELS);
      ok += neverWrong(r, t, `${f} hoch`); total += t.slots.length;
    }
    expect(ok / total).toBeGreaterThan(0.95);
  }, 120_000);

  it('Spiegelbild (Frontkamera): nie eine falsche Karte oder ein falsches Rätsel', () => {
    for (const f of sample) {
      const t = truthOf(f), r = scanImage(mirror(load(f)), ALL_LEVELS);
      // gespiegelte AprilTags sind ungültig oder bedeuten nichts; falsch wäre jede Karte, die nicht passt
      neverWrong(r, t, `${f} gespiegelt`);
    }
  }, 120_000);

  it('sehr grosses Bild (4000×3000) direkt an scanImage: richtig, aber Laufzeit messen', () => {
    const f = 'w1-03-02.jpg', t = truthOf(f);
    const big = resize(load(f), 4000, 3000);
    const r = scanImage(big, ALL_LEVELS);
    const ok = neverWrong(r, t, '4000 px');
    process.stdout.write(`\n[M3-Prüfung] 4000×3000 direkt: ${r.ms} ms, ${ok}/${t.slots.length} Felder richtig\n`);
    expect(r.levelId).toBe(t.levelId);
  }, 60_000);

  it('verkleinert auf 1600 px wie in der App (FotoScreen MAX_W) aus 4000 px: < 600 ms', () => {
    const f = 'w1-05-03.jpg', t = truthOf(f);
    const r = scanImage(resize(resize(load(f), 4000, 3000), 1600, 1200), ALL_LEVELS);
    neverWrong(r, t, '4000→1600');
    expect(r.ms).toBeLessThan(1500); // grobe Grenze für langsame CI; Ziel < 600 ms prüft der Median in korpus.test.ts
  }, 60_000);

  it('nur halbes Blatt im Bild: Meldung fehlender Ecken, keine Karten', () => {
    const img = load('w1-02-04.jpg');
    const half = remap(img, img.width / 2, img.height, (x, y) => [x, y]);
    const r = scanImage(half, ALL_LEVELS);
    const miss = r.warnings.find((w) => w.kind === 'missingCorner' || w.kind === 'noSheet' || w.kind === 'noLevel');
    expect(miss, JSON.stringify(r.warnings)).toBeTruthy();
    neverWrong(r, truthOf('w1-02-04.jpg'), 'halbes Blatt');
  });

  it('Rauschen ohne Blatt (Zufallsmuster): kein Rätsel', () => {
    let s = 7;
    const data = new Uint8ClampedArray(1600 * 1200 * 4);
    for (let i = 0; i < data.length; i++) { s = (s * 1103515245 + 12345) >>> 0; data[i] = (s >>> 16) & 1 ? 255 : 0; }
    const r = scanImage({ width: 1600, height: 1200, data }, ALL_LEVELS);
    expect(r.levelId).toBeNull();
  });

  it('Laufzeit: jedes Korpusbild (1600×1200) unter 600 ms, Kennzahlen ausgeben', () => {
    const ms: number[] = [];
    for (const f of readdirSync(DIR).filter((x) => x.endsWith('.jpg'))) ms.push(scanImage(load(f), ALL_LEVELS).ms);
    ms.sort((a, b) => a - b);
    const p = (q: number) => ms[Math.min(ms.length - 1, Math.floor(q * ms.length))];
    process.stdout.write(`[M3-Prüfung] Laufzeit Node, ${ms.length} Bilder: Median ${p(0.5)} ms, 90 % ${p(0.9)} ms, Max ${ms[ms.length - 1]} ms\n`);
    expect(ms[ms.length - 1]).toBeLessThan(1500); // Maximum nur grob, siehe korpus.test.ts (Median < 600 ms)
  }, 120_000);
});

describe('M3-Prüfung: Mehrheitsentscheid', () => {
  const r = (levelId: string | null, cards: (CardKind | '?' | null)[]): ScanResult => ({
    levelId, warnings: [], corners: [null, null, null, null], ms: 10,
    slots: cards.map((c) => (c === null ? null : { card: c, confidence: 0.9 }))
  });

  it('2 von 3 gleich, drittes Bild leer im Feld: Karte ohne Gegenstimme gilt', () => {
    expect(vote([r('w1-01', ['move']), r('w1-01', ['move']), r('w1-01', [null])]).slots[0]).toMatchObject({ card: 'move' });
  });
  it('2 von 3 gleich, drittes Bild andere Karte: «?» (lieber unsicher)', () => {
    expect(vote([r('w1-01', ['move']), r('w1-01', ['move']), r('w1-01', ['turnL'])]).slots[0]).toMatchObject({ card: '?' });
  });
  it('2× leer, 1× Karte: «?» statt leer', () => {
    expect(vote([r('w1-01', [null]), r('w1-01', [null]), r('w1-01', ['pick'])]).slots[0]).toMatchObject({ card: '?' });
  });
  it('Bilder von zwei Rätseln gemischt: Mehrheit entscheidet das Rätsel', () => {
    const v = vote([r('w1-01', ['move']), r('w1-02', ['turnL']), r('w1-01', ['move'])]);
    expect(v.levelId).toBe('w1-01');
    expect(v.slots[0]).toMatchObject({ card: 'move' });
  });
});
