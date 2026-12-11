/// <reference types="node" />
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { WORLD1 } from '../content/world1';
import type { CardKind } from '../core/types';
import { scanImage } from './scan';
import type { ScanResult } from './types';

/**
 * Korpus-Test (M3, K5): Alle Bilder in test-fotos/ scannen und mit der Lösung daneben (<name>.json) vergleichen.
 * Bericht bei jedem Lauf; mit KORPUS_BERICHT=1 zusätzlich nach docs/etappen/M3-korpus.md (Tabelle pro Bild).
 */
const DIR = resolve(__dirname, '../../test-fotos');

interface Scene { drehung: number; neigung: number; druck: number; unschaerfe: number; jpeg: number; pxProMm: number; schief: number[]; verkehrt: number[]; daneben: number }
interface Truth { levelId: string | null; slots: (CardKind | null)[]; missingCorner?: number[]; szene?: Scene }
interface Row { name: string; truth: Truth; res: ScanResult; wrong: string[]; missed: number; fields: number }

function compare(name: string, truth: Truth, res: ScanResult): Row {
  const wrong: string[] = [];
  let missed = 0;
  if (res.levelId !== truth.levelId) wrong.push(`Rätsel ${res.levelId} statt ${truth.levelId}`);
  truth.slots.forEach((want, i) => {
    const got = res.slots[i] ?? null;
    if (got === null) { if (want !== null) missed++; return; }
    if (got.card === '?') { missed++; return; }
    if (got.card !== want) wrong.push(`Feld ${i + 1}: ${got.card} statt ${want ?? 'leer'}`);
  });
  return { name, truth, res, wrong, missed, fields: truth.slots.length };
}

const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.jpg')).sort() : [];

describe('Testkorpus', () => {
  it('hat mindestens 40 Bilder mit Lösung', () => {
    expect(files.length).toBeGreaterThanOrEqual(40);
    for (const f of files) expect(existsSync(join(DIR, f.replace(/\.jpg$/, '.json'))), f).toBe(true);
  });

  it('0 falsche Karten, höchstens 2 % unerkannte Felder, jedes Rätsel richtig', () => {
    const rows: Row[] = [];
    for (const f of files) {
      const raw = jpeg.decode(readFileSync(join(DIR, f)), { useTArray: true, formatAsRGBA: true });
      const truth = JSON.parse(readFileSync(join(DIR, f.replace(/\.jpg$/, '.json')), 'utf8')) as Truth;
      const res = scanImage({ width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) }, WORLD1);
      rows.push(compare(f, truth, res));
    }
    const sheets = rows.filter((r) => r.truth.levelId);
    const fields = sheets.reduce((s, r) => s + r.fields, 0);
    const cards = sheets.reduce((s, r) => s + r.truth.slots.filter(Boolean).length, 0);
    const wrong = rows.reduce((s, r) => s + r.wrong.length, 0);
    const missed = rows.reduce((s, r) => s + r.missed, 0);
    const ms = rows.map((r) => r.res.ms);
    const negOk = rows.filter((r) => !r.truth.levelId).every((r) => r.res.levelId === null && r.res.warnings.some((w) => w.kind === 'noSheet'));
    const lines = [
      `Bilder: ${rows.length} (${sheets.length} Rätselblätter, ${rows.length - sheets.length} ohne Blatt)`,
      `Felder: ${fields}, davon mit Karte: ${cards}`,
      `Falsche Karten/Rätsel: ${wrong}`,
      `Unerkannte Felder («?» oder Karte übersehen): ${missed} = ${((100 * missed) / Math.max(1, fields)).toFixed(2)} %`,
      `Trefferquote Felder: ${((100 * (fields - missed)) / Math.max(1, fields)).toFixed(2)} %`,
      `Bilder ohne Blatt richtig abgewiesen: ${negOk ? 'ja' : 'NEIN'}`,
      `Laufzeit pro Bild (Node, 1600×1200): Mittel ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)} ms, Maximum ${Math.max(...ms)} ms`
    ];
    const details = rows.filter((r) => r.wrong.length || r.missed).map((r) => `  ${r.name}: ${[...r.wrong, r.missed ? `${r.missed} unerkannt` : ''].filter(Boolean).join(', ')}`);
    process.stdout.write(['', '── Korpus-Bericht ──', ...lines, ...(details.length ? ['Abweichungen:', ...details] : []), ''].join('\n') + '\n');
    if (process.env.KORPUS_BERICHT) writeReport(rows, lines);

    expect(wrong, 'falsche Karten oder Rätsel').toBe(0);
    expect(missed / fields, 'Anteil unerkannter Felder').toBeLessThanOrEqual(0.02);
    expect(negOk, 'Bilder ohne Blatt').toBe(true);
    expect(Math.max(...ms), 'Laufzeit').toBeLessThan(600);
  }, 120_000);
});

function writeReport(rows: Row[], lines: string[]) {
  const show = (r: ScanResult) => r.slots.map((s) => (s === null ? '·' : s.card === '?' ? '?' : SHORT[s.card])).join('');
  const want = (t: Truth) => t.slots.map((s) => (s === null ? '·' : SHORT[s])).join('');
  const md = [
    '# M3 – Korpus-Bericht (synthetische Fotos)',
    '',
    'Erzeugt mit `KORPUS_BERICHT=1 npm run korpus`. Bilder: `test-fotos/`, Generator: `e2e/korpus/erzeuge.mjs`.',
    '',
    '## Ergebnis',
    '',
    ...lines.map((l) => `- ${l}`),
    '',
    '## Zusammensetzung',
    '',
    ...composition(rows),
    '',
    '## Bewertung',
    '',
    '- Falsch = andere Karte als gelegt, Karte in leerem Feld oder falsches Rätsel. Unerkannt = «?» oder Karte als leer gelesen.',
    '- Die verbleibenden «?» sind Karten, deren Marker teilweise unter der Nachbarkarte liegt oder sehr unscharf ist:',
    '  Der Scanner sieht, dass das Feld belegt ist, rät aber nicht (K6).',
    '- Synthetische Bilder ersetzen keine echten Fotos: echte Kamera-Unschärfe, Glanz, gewellte Blätter und',
    '  Daumen im Bild fehlen. Echte Fotos der Familie kommen nach dem ersten Druck dazu (Spieltest-Auftrag).',
    '',
    '## Pro Bild',
    '',
    'Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.',
    '',
    '| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |',
    '|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.name} | ${r.res.levelId ?? '–'} | ${want(r.truth)} | ${show(r.res)} | ${r.res.warnings.map((w) => w.kind + ('corners' in w ? ` ${w.corners.join(',')}` : '') + ('count' in w ? ` ${w.count}` : '')).join('; ')} | ${r.res.ms} |`),
    ''
  ].join('\n');
  writeFileSync(resolve(__dirname, '../../docs/etappen/M3-korpus.md'), md);
}

function composition(rows: Row[]): string[] {
  const sc = rows.map((r) => r.truth.szene).filter((x): x is Scene => !!x);
  const range = (f: (s: Scene) => number, d = 0) => `${Math.min(...sc.map(f)).toFixed(d)}–${Math.max(...sc.map(f)).toFixed(d)}`;
  const count = (f: (s: Scene) => number) => sc.reduce((a, s) => a + f(s), 0);
  const per = new Map<string, number>();
  for (const r of rows) if (r.truth.levelId) per.set(r.truth.levelId, (per.get(r.truth.levelId) ?? 0) + 1);
  return [
    `- Rätsel: ${[...per].map(([id, n]) => `${id} ${n}×`).join(', ')}; ohne Blatt: ${rows.filter((r) => !r.truth.levelId).length} (leerer Tisch, Kartenbogen, lose Karten)`,
    `- Drehung ${range((s) => s.drehung)}°, Neigung ${range((s) => s.neigung)}°, Druckmassstab ${range((s) => s.druck * 100)} %`,
    `- Auflösung des Blatts ${range((s) => s.pxProMm, 1)} px/mm (Kartenmarker 8 mm ≈ ${range((s) => s.pxProMm * 8)} px), Unschärfe ${range((s) => s.unschaerfe, 1)} px, JPEG-Qualität ${range((s) => s.jpeg)}`,
    `- Karten schief am Feldrand: ${count((s) => s.schief.length)}, verkehrt herum: ${count((s) => s.verkehrt.length)}, Karten neben dem Blatt: ${count((s) => s.daneben)}`,
    `- Bilder mit verdeckter Ecke: ${rows.filter((r) => r.truth.missingCorner).length} (Rückfall über Rätselmarker)`,
    '- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.'
  ];
}

const SHORT: Record<CardKind, string> = { move: 'V', turnL: 'L', turnR: 'R', pick: 'A' };
