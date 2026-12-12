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
 * Korpus-Test (M3, K5; M3c, K6): Alle Bilder scannen und mit der Lösung daneben (<name>.json) vergleichen.
 * Getrennte Sätze mit denselben Grenzen:
 * - Korpus `test-fotos/` (50 Bilder, altes Rätselblatt): an ihm wurde der Scanner entwickelt und eingestellt.
 * - Prüfsatz `test-fotos/pruefsatz/` (anderer Seed, etwas härter): nur zum Prüfen, nie zum Einstellen.
 * - Legeblatt `test-fotos/legeblatt/` (M3c, Ecken 4–7, Aufgabenkarte im Feld) und
 *   Legeblatt-Prüfsatz `test-fotos/legeblatt-pruefsatz/` (anderer Seed, härter, nie zum Einstellen).
 * Bericht bei jedem Lauf; mit KORPUS_BERICHT=1 zusätzlich nach docs/etappen/M3-korpus.md und M3c-korpus.md,
 * mit KORPUS_BERICHT=M3c nur M3c-korpus.md.
 */
const ROOT = resolve(__dirname, '../..');
const SETS = [
  { name: 'Korpus', dir: resolve(ROOT, 'test-fotos'), min: 40 },
  { name: 'Prüfsatz', dir: resolve(ROOT, 'test-fotos/pruefsatz'), min: 20 },
  { name: 'Legeblatt', dir: resolve(ROOT, 'test-fotos/legeblatt'), min: 40 },
  { name: 'Legeblatt-Prüfsatz', dir: resolve(ROOT, 'test-fotos/legeblatt-pruefsatz'), min: 20 }
];
const LAY_SLOTS = 15;

interface Scene {
  drehung: number; neigung: number; druck: number; unschaerfe: number; jpeg: number; pxProMm: number; schief: number[]; verkehrt: number[]; daneben: number;
  aufgabe?: { dx: number; dy: number; drehung: number; druck: number } | null; aufgabenDaneben?: number;
}
interface Truth { blatt?: 'legeblatt'; levelId: string | null; slots: (CardKind | null)[]; missingCorner?: number[]; warning?: 'noTask'; szene?: Scene }
interface Row { name: string; truth: Truth; res: ScanResult; wrong: string[]; missed: number; fields: number }
interface Summary { set: string; rows: Row[]; lines: string[]; wrong: number; missed: number; fields: number; negOk: boolean; median: number }

function compare(name: string, truth: Truth, res: ScanResult): Row {
  const wrong: string[] = [];
  let missed = 0;
  if (res.levelId !== truth.levelId) wrong.push(`Rätsel ${res.levelId} statt ${truth.levelId}`);
  if (truth.warning && !res.warnings.some((w) => w.kind === truth.warning)) wrong.push(`Warnung ${truth.warning} fehlt`);
  if (truth.blatt === 'legeblatt' && truth.levelId && res.levelId && res.slots.length !== LAY_SLOTS) wrong.push(`${res.slots.length} statt ${LAY_SLOTS} Felder`);
  truth.slots.forEach((want, i) => {
    const got = res.slots[i] ?? null;
    if (got === null) { if (want !== null) missed++; return; }
    if (got.card === '?') { missed++; return; }
    if (got.card !== want) wrong.push(`Feld ${i + 1}: ${got.card} statt ${want ?? 'leer'}`);
  });
  return { name, truth, res, wrong, missed, fields: truth.slots.length };
}

const jpgs = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort() : []);

function run(set: string, dir: string): Summary {
  const rows: Row[] = [];
  for (const f of jpgs(dir)) {
    const raw = jpeg.decode(readFileSync(join(dir, f)), { useTArray: true, formatAsRGBA: true });
    const truth = JSON.parse(readFileSync(join(dir, f.replace(/\.jpg$/, '.json')), 'utf8')) as Truth;
    const res = scanImage({ width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) }, WORLD1);
    rows.push(compare(f, truth, res));
  }
  const sheets = rows.filter((r) => r.truth.levelId);
  const fields = sheets.reduce((s, r) => s + r.fields, 0);
  const cards = sheets.reduce((s, r) => s + r.truth.slots.filter(Boolean).length, 0);
  const wrong = rows.reduce((s, r) => s + r.wrong.length, 0);
  const missed = rows.reduce((s, r) => s + r.missed, 0);
  const ms = rows.map((r) => r.res.ms).sort((a, b) => a - b);
  const median = ms[ms.length >> 1];
  // Ohne Rätsel: kein Blatt (noSheet) bzw. Legeblatt ohne Aufgabenkarte (noTask)
  const negOk = rows.filter((r) => !r.truth.levelId)
    .every((r) => r.res.levelId === null && r.res.warnings.some((w) => w.kind === (r.truth.warning ?? 'noSheet'))
      // Legeblatt ohne Aufgabenkarte: Felder trotzdem gelesen (15); ohne Blatt: keine
      && r.res.slots.length === (r.truth.warning === 'noTask' ? LAY_SLOTS : 0));
  const lay = rows.some((r) => r.truth.blatt === 'legeblatt');
  const lines = [
    lay
      ? `Bilder: ${rows.length} (${sheets.length} Legeblätter mit Aufgabenkarte, ${rows.length - sheets.length} ohne Aufgabenkarte im Feld)`
      : `Bilder: ${rows.length} (${sheets.length} Rätselblätter, ${rows.length - sheets.length} ohne Blatt)`,
    `Felder: ${fields}, davon mit Karte: ${cards}`,
    `Falsche Karten/Rätsel: ${wrong}`,
    `Unerkannte Felder («?» oder Karte übersehen): ${missed} = ${((100 * missed) / Math.max(1, fields)).toFixed(2)} %`,
    `Trefferquote Felder: ${((100 * (fields - missed)) / Math.max(1, fields)).toFixed(2)} %`,
    // Beim Legeblatt sind viele der 15 Felder leer; strenger ist der Anteil an den gelegten Karten
    ...(lay ? [`Unerkannt bezogen auf gelegte Karten: ${missed} von ${cards} = ${((100 * missed) / Math.max(1, cards)).toFixed(2)} %`] : []),
    lay ? `Ohne Aufgabenkarte im Feld richtig «noTask» (kein Rätsel, 15 Felder gelesen): ${negOk ? 'ja' : 'NEIN'}` : `Bilder ohne Blatt richtig abgewiesen: ${negOk ? 'ja' : 'NEIN'}`,
    `Laufzeit pro Bild (Node, 1600×1200): Median ${median} ms, Mittel ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)} ms, Maximum ${ms[ms.length - 1]} ms`
  ];
  const details = rows.filter((r) => r.wrong.length || r.missed).map((r) => `  ${r.name}: ${[...r.wrong, r.missed ? `${r.missed} unerkannt` : ''].filter(Boolean).join(', ')}`);
  process.stdout.write(['', `── ${set} ──`, ...lines, ...(details.length ? ['Abweichungen:', ...details] : []), ''].join('\n') + '\n');
  return { set, rows, lines, wrong, missed, fields, negOk, median };
}

const done: Summary[] = [];

describe('Testkorpus und Prüfsatz', () => {
  for (const { name, dir, min } of SETS) {
    it(`${name}: mindestens ${min} Bilder mit Lösung`, () => {
      const files = jpgs(dir);
      expect(files.length).toBeGreaterThanOrEqual(min);
      for (const f of files) expect(existsSync(join(dir, f.replace(/\.jpg$/, '.json'))), f).toBe(true);
    });

    it(`${name}: 0 falsche Karten, höchstens 2 % unerkannte Felder, jedes Rätsel richtig`, () => {
      const r = run(name, dir);
      done.push(r);
      expect(r.wrong, 'falsche Karten oder Rätsel').toBe(0);
      expect(r.missed / r.fields, 'Anteil unerkannter Felder').toBeLessThanOrEqual(0.02);
      expect(r.negOk, 'Bilder ohne Blatt bzw. ohne Aufgabenkarte').toBe(true);
      // Median statt Maximum: robust gegen einzelne Ausreisser auf langsamen Rechnern (CI); Maximum steht im Bericht
      expect(r.median, 'Laufzeit (Median)').toBeLessThan(600);
    }, 120_000);
  }

  it.runIf(!!process.env.KORPUS_BERICHT)('Bericht schreiben', () => {
    expect(done.length).toBe(SETS.length);
    if (process.env.KORPUS_BERICHT !== 'M3c') writeReport(done.slice(0, 2));
    writeLayReport(done.slice(2));
  });
});

function writeReport(sets: Summary[]) {
  const [k, p] = sets;
  const md = [
    '# M3 – Korpus-Bericht (synthetische Fotos)',
    '',
    'Erzeugt mit `KORPUS_BERICHT=1 npm run korpus`. Generator: `e2e/korpus/erzeuge.mjs` (fester Seed, Lauf reproduzierbar).',
    '',
    '- **Korpus** `test-fotos/` (Seed 20261211): daran wurde der Scanner entwickelt und eingestellt.',
    '- **Prüfsatz** `test-fotos/pruefsatz/` (Seed 2412, `--hart`): unabhängig, erst nach dem Einstellen erzeugt und',
    '  nie zum Einstellen verwendet. Etwas härter: Neigung bis 35°, Unschärfe bis 1.4 px, Blatt kleiner im Bild,',
    '  mehr Rauschen, dunkleres Licht.',
    '- Verlauf: Ein erster Prüfsatz (Seed 4711) ergab 0 falsche Karten, aber 3.27 % unerkannte Felder. Verbessert',
    '  wurde danach nur an eigenen, harten Entwicklungsbildern (Seeds 999 und 1234, nicht eingecheckt); Seed 4711',
    '  wurde dabei zweimal nachgemessen (2.34 %, 1.40 %) und gilt seither als gesehen. Darum ist der jetzige Prüfsatz',
    '  neu (Seed 2412) und wurde genau einmal ausgewertet.',
    '- Grenzen für beide: 0 falsche Karten oder Rätsel, höchstens 2 % unerkannte Felder, Bilder ohne Blatt abgewiesen,',
    '  Median der Laufzeit unter 600 ms (Maximum nur berichtet).',
    '',
    '## Ergebnis Korpus',
    '',
    ...k.lines.map((l) => `- ${l}`),
    '',
    '## Ergebnis Prüfsatz',
    '',
    ...p.lines.map((l) => `- ${l}`),
    '',
    '## Zusammensetzung Korpus',
    '',
    ...composition(k.rows),
    '',
    '## Zusammensetzung Prüfsatz',
    '',
    ...composition(p.rows),
    '',
    '## Bewertung',
    '',
    '- Falsch = andere Karte als gelegt, Karte in leerem Feld oder falsches Rätsel. Unerkannt = «?» oder Karte als leer gelesen.',
    '- Die verbleibenden «?» sind Karten, deren Marker teilweise unter der Nachbarkarte liegt oder sehr unscharf ist:',
    '  Der Scanner sieht, dass das Feld belegt ist, rät aber nicht (K6).',
    '- Synthetische Bilder ersetzen keine echten Fotos: echte Kamera-Unschärfe, Glanz, gewellte Blätter und',
    '  Daumen im Bild fehlen. Echte Fotos der Familie kommen nach dem ersten Druck dazu (Spieltest-Auftrag).',
    '',
    '## Pro Bild: Korpus',
    '',
    'Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.',
    '',
    ...table(k.rows),
    '',
    '## Pro Bild: Prüfsatz',
    '',
    ...table(p.rows),
    ''
  ].join('\n');
  writeFileSync(resolve(ROOT, 'docs/etappen/M3-korpus.md'), md);
}

function writeLayReport(sets: Summary[]) {
  const [k, p] = sets;
  const md = [
    '# M3c – Korpus-Bericht Legeblatt (synthetische Fotos)',
    '',
    'Erzeugt mit `KORPUS_BERICHT=M3c npm run korpus`. Generator: `e2e/korpus/erzeuge.mjs --blatt legeblatt` (fester Seed,',
    'Lauf reproduzierbar). Legeblatt und Aufgabenkarten kommen aus dem echten Druck-Bildschirm (`#drucken`,',
    '`data-doc="legeblatt"`, `svg.taskcard[data-task]`), Karten aus dem Kartenbogen.',
    '',
    '- **Legeblatt** `test-fotos/legeblatt/` (Seed 20261212): daran wurde die Legeblatt-Erkennung entwickelt.',
    '- **Legeblatt-Prüfsatz** `test-fotos/legeblatt-pruefsatz/` (Seed 7319, `--hart`): erst nach der Entwicklung erzeugt',
    '  und genau einmal ausgewertet, nie zum Einstellen verwendet. Härter: Neigung bis 35°, Unschärfe bis 1.4 px,',
    '  Blatt kleiner im Bild, mehr Rauschen, dunkleres Licht.',
    '- Verlauf: Beide Sätze wurden ein zweites Mal erzeugt (gleiche Seeds), weil die Druck-Rolle danach den',
    '  Rätselmarker auf der Aufgabenkarte 2 mm nach innen verschoben hat (`TASK_MARKER` 8 statt 6 mm vom Rand).',
    '  Der Scanner wurde zwischen den Auswertungen nicht verändert; beide Stände: 0 falsche Karten oder Rätsel.',
    '- Szenen: Aufgabenkarte im Aufgabenfeld um ±5 mm verschoben und ±8° gedreht, mit eigenem Druckmassstab;',
    '  manchmal 1–2 weitere Aufgabenkarten neben dem Blatt (müssen ignoriert werden); einige Bilder ohne Aufgabenkarte',
    '  im Feld (Erwartung `noTask`, kein Rätsel, 15 Felder gelesen); Karten schief, mit Lücken, verkehrt, selten eine Karte mehr als',
    '  `maxCards` (wird normal gemeldet); verdeckte Ecke (Rückfall über drei Eckmarker).',
    '- Grenzen wie M3: 0 falsche Karten oder Rätsel, höchstens 2 % unerkannte Felder (alle 15 Felder gezählt),',
    '  Bilder ohne Aufgabenkarte geben `noTask`, Median der Laufzeit unter 600 ms (Maximum nur berichtet).',
    '- Der alte Korpus und Prüfsatz (Rätselblatt, Ecken 0–3) laufen unverändert mit (Bericht `M3-korpus.md`).',
    '',
    '## Ergebnis Legeblatt',
    '',
    ...k.lines.map((l) => `- ${l}`),
    '',
    '## Ergebnis Legeblatt-Prüfsatz',
    '',
    ...p.lines.map((l) => `- ${l}`),
    '',
    '## Zusammensetzung Legeblatt',
    '',
    ...composition(k.rows),
    '',
    '## Zusammensetzung Legeblatt-Prüfsatz',
    '',
    ...composition(p.rows),
    '',
    '## Probe der Entzerrung beim Legeblatt',
    '',
    '- Beim alten Rätselblatt prüft der Rätselmarker an fester Stelle die Homographie. Die Aufgabenkarte liegt lose,',
    '  diese Probe gibt es hier nicht. Stattdessen müssen alle vier Ecken jedes Eckmarkers (16 Punkte) auf 2.5 mm an',
    '  ihrer Sollage liegen. In die Rechnung gehen nur die vier Mittelpunkte ein; Grösse (14 mm), Form und Drehung',
    '  jedes Eckmarkers prüfen sie unabhängig. Im Rückfall (eine Ecke fehlt) wird über die 12 Markerecken der drei',
    '  übrigen Eckmarker ausgeglichen, und dieselbe Probe prüft deren Restfehler.',
    '- Zusätzlich muss der Rätselmarker im Feld 16 mm × 0.8–1.25 gross und ungefähr quadratisch sein, Kartenmarker',
    '  wie bisher 8 mm × 0.75–1.25.',
    '',
    '## Pro Bild: Legeblatt',
    '',
    'Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.',
    '',
    ...table(k.rows),
    '',
    '## Pro Bild: Legeblatt-Prüfsatz',
    '',
    ...table(p.rows),
    ''
  ].join('\n');
  writeFileSync(resolve(ROOT, 'docs/etappen/M3c-korpus.md'), md);
}

const show = (r: ScanResult) => r.slots.map((s) => (s === null ? '·' : s.card === '?' ? '?' : SHORT[s.card])).join('');
const want = (t: Truth) => t.slots.map((s) => (s === null ? '·' : SHORT[s])).join('');
const table = (rows: Row[]) => [
  '| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |',
  '|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.name} | ${r.res.levelId ?? '–'} | ${want(r.truth)} | ${show(r.res)} | ${r.res.warnings.map((w) => w.kind + ('corners' in w ? ` ${w.corners.join(',')}` : '') + ('count' in w ? ` ${w.count}` : '')).join('; ')} | ${r.res.ms} |`)
];

function composition(rows: Row[]): string[] {
  const sc = rows.map((r) => r.truth.szene).filter((x): x is Scene => !!x);
  const range = (f: (s: Scene) => number, d = 0) => `${Math.min(...sc.map(f)).toFixed(d)}–${Math.max(...sc.map(f)).toFixed(d)}`;
  const count = (f: (s: Scene) => number) => sc.reduce((a, s) => a + f(s), 0);
  const per = new Map<string, number>();
  for (const r of rows) if (r.truth.levelId) per.set(r.truth.levelId, (per.get(r.truth.levelId) ?? 0) + 1);
  return [
    `- Rätsel: ${[...per].map(([id, n]) => `${id} ${n}×`).join(', ')}; ${rows.some((r) => r.truth.blatt) ? 'ohne Aufgabenkarte' : 'ohne Blatt'}: ${rows.filter((r) => !r.truth.levelId).length}${rows.some((r) => r.truth.blatt) ? '' : ' (leerer Tisch, Kartenbogen, lose Karten)'}`,
    `- Drehung ${range((s) => s.drehung)}°, Neigung ${range((s) => s.neigung)}°, Druckmassstab ${range((s) => s.druck * 100)} %`,
    `- Auflösung des Blatts ${range((s) => s.pxProMm, 1)} px/mm (Kartenmarker 8 mm ≈ ${range((s) => s.pxProMm * 8)} px), Unschärfe ${range((s) => s.unschaerfe, 1)} px, JPEG-Qualität ${range((s) => s.jpeg)}`,
    `- Karten schief am Feldrand: ${count((s) => s.schief.length)}, verkehrt herum: ${count((s) => s.verkehrt.length)}, Karten neben dem Blatt: ${count((s) => s.daneben)}`,
    `- Bilder mit verdeckter Ecke: ${rows.filter((r) => r.truth.missingCorner).length} (Rückfall über ${rows.some((r) => r.truth.blatt) ? 'drei Eckmarker' : 'Rätselmarker'})`,
    ...(rows.some((r) => r.truth.blatt) ? layComposition(sc) : []),
    '- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.'
  ];
}

function layComposition(sc: Scene[]): string[] {
  const t = sc.map((s) => s.aufgabe).filter((a): a is NonNullable<Scene['aufgabe']> => !!a);
  const range = (f: (a: (typeof t)[number]) => number, d = 1) => `${Math.min(...t.map(f)).toFixed(d)} bis ${Math.max(...t.map(f)).toFixed(d)}`;
  return [
    `- Aufgabenkarte im Feld: ${t.length} Bilder, verschoben x ${range((a) => a.dx)} mm, y ${range((a) => a.dy)} mm, gedreht ${range((a) => a.drehung)}°, Druckmassstab ${range((a) => a.druck * 100, 0)} %`,
    `- Ohne Aufgabenkarte im Feld: ${sc.length - t.length} Bilder; weitere Aufgabenkarten neben dem Blatt: ${sc.reduce((a, s) => a + (s.aufgabenDaneben ?? 0), 0)} (in ${sc.filter((s) => s.aufgabenDaneben).length} Bildern)`
  ];
}

const SHORT: Record<CardKind, string> = { move: 'V', turnL: 'L', turnR: 'R', pick: 'A', jump: 'H' /* M3d-Platzhalter (Kern): App-Rolle ersetzt */ };
