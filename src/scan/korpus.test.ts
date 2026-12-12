/// <reference types="node" />
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { ALL_LEVELS } from '../content/worlds';
import type { CardKind } from '../core/types';
import { scanImage } from './scan';
import type { ScanResult } from './types';

/**
 * Korpus-Test (M3, K5; M3c, K6): Alle Bilder scannen und mit der Lösung daneben (<name>.json) vergleichen.
 * Getrennte Sätze mit denselben Grenzen: 0 falsche Karten oder Rätsel; höchstens 2 % unerkannte Felder, gezählt
 * pro Feld (beim Legeblatt alle 15 Felder, auch leere). Zusätzlich ausgewiesen, aber nicht begrenzt: unerkannt
 * bezogen auf die gelegten Karten (strenger, weil leere Felder nicht mitzählen).
 * - Korpus `test-fotos/` (50 Bilder, altes Rätselblatt): an ihm wurde der Scanner entwickelt und eingestellt.
 * - Prüfsatz `test-fotos/pruefsatz/` (anderer Seed, etwas härter): nur zum Prüfen, nie zum Einstellen.
 * - Legeblatt `test-fotos/legeblatt/` (M3c, Ecken 4–7, Aufgabenkarte im Feld) und
 *   Legeblatt-Prüfsatz `test-fotos/legeblatt-pruefsatz/` (anderer Seed, härter, nie zum Einstellen).
 * - Hüpfen `test-fotos/huepfen/` (M3d, Legeblatt mit Aufgabenkarten von Welt 2 und Hüpfkarten) und
 *   Hüpfen-Prüfsatz `test-fotos/huepfen-pruefsatz/` (anderer Seed, härter, nie zum Einstellen).
 * Gescannt wird mit allen Rätseln aller Welten (ALL_LEVELS), wie im Worker der App.
 * Bericht bei jedem Lauf; mit KORPUS_BERICHT=1 zusätzlich nach docs/etappen/M3-korpus.md, M3c-korpus.md und
 * M3d-korpus.md, mit KORPUS_BERICHT=M3c bzw. M3d nur den jeweiligen Bericht.
 */
const ROOT = resolve(__dirname, '../..');
const SETS = [
  { name: 'Korpus', dir: resolve(ROOT, 'test-fotos'), min: 40 },
  { name: 'Prüfsatz', dir: resolve(ROOT, 'test-fotos/pruefsatz'), min: 20 },
  { name: 'Legeblatt', dir: resolve(ROOT, 'test-fotos/legeblatt'), min: 40 },
  { name: 'Legeblatt-Prüfsatz', dir: resolve(ROOT, 'test-fotos/legeblatt-pruefsatz'), min: 20 },
  { name: 'Hüpfen', dir: resolve(ROOT, 'test-fotos/huepfen'), min: 25 },
  { name: 'Hüpfen-Prüfsatz', dir: resolve(ROOT, 'test-fotos/huepfen-pruefsatz'), min: 12 }
];
const LAY_SLOTS = 15;

interface Scene {
  drehung: number; neigung: number; druck: number; unschaerfe: number; jpeg: number; pxProMm: number; schief: number[]; verkehrt: number[]; daneben: number;
  aufgabe?: { dx: number; dy: number; drehung: number; druck: number } | null; aufgabenDaneben?: number;
}
interface Truth { blatt?: 'legeblatt'; levelId: string | null; slots: (CardKind | null)[]; missingCorner?: number[]; warning?: 'noTask'; szene?: Scene }
interface Row { name: string; truth: Truth; res: ScanResult; wrong: string[]; missed: number; fields: number }
interface Summary { set: string; rows: Row[]; lines: string[]; wrong: number; missed: number; fields: number; cards: number; negOk: boolean; median: number }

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
    const res = scanImage({ width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) }, ALL_LEVELS);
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
  // Hüpfkarten (M3d) eigens gezählt: gelegt, richtig gelesen, «?»/übersehen, als andere Karte gelesen
  const jump = { laid: 0, ok: 0, missed: 0, wrong: 0, wrongInto: 0 };
  for (const r of sheets) r.truth.slots.forEach((want, i) => {
    const got = r.res.slots[i] ?? null;
    if (want === 'jump') {
      jump.laid++;
      if (got === null || got.card === '?') jump.missed++; else if (got.card === 'jump') jump.ok++; else jump.wrong++;
    } else if (got?.card === 'jump') jump.wrongInto++;
  });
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
    ...(jump.laid ? [`Hüpfkarten: ${jump.laid} gelegt, ${jump.ok} richtig gelesen, ${jump.missed} unerkannt, ${jump.wrong} als andere Karte gelesen; andere Karte oder leeres Feld als «hüpfen» gelesen: ${jump.wrongInto}`] : []),
    lay ? `Ohne Aufgabenkarte im Feld richtig «noTask» (kein Rätsel, 15 Felder gelesen): ${negOk ? 'ja' : 'NEIN'}` : `Bilder ohne Blatt richtig abgewiesen: ${negOk ? 'ja' : 'NEIN'}`,
    `Laufzeit pro Bild (Node, 1600×1200): Median ${median} ms, Mittel ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)} ms, Maximum ${ms[ms.length - 1]} ms`
  ];
  const details = rows.filter((r) => r.wrong.length || r.missed).map((r) => `  ${r.name}: ${[...r.wrong, r.missed ? `${r.missed} unerkannt` : ''].filter(Boolean).join(', ')}`);
  process.stdout.write(['', `── ${set} ──`, ...lines, ...(details.length ? ['Abweichungen:', ...details] : []), ''].join('\n') + '\n');
  return { set, rows, lines, wrong, missed, fields, cards, negOk, median };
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
    const pick = (...names: string[]) => names.map((n) => done.find((d) => d.set === n)!);
    const only = process.env.KORPUS_BERICHT;
    if (only === '1') writeReport(pick('Korpus', 'Prüfsatz'));
    if (only === '1' || only === 'M3c') writeLayReport(pick('Legeblatt', 'Legeblatt-Prüfsatz'));
    if (only === '1' || only === 'M3d') writeJumpReport(done, pick('Hüpfen', 'Hüpfen-Prüfsatz'));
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
    'Felder: V vor, L links, R rechts, A Apfel, H hüpfen, · leer, ? unsicher.',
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
    'Felder: V vor, L links, R rechts, A Apfel, H hüpfen, · leer, ? unsicher.',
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

function writeJumpReport(all: Summary[], sets: Summary[]) {
  const [k, p] = sets;
  const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(2)} %`;
  const md = [
    '# M3d – Korpus-Bericht Hüpfkarte und Welt 2 (synthetische Fotos)',
    '',
    'Erzeugt mit `KORPUS_BERICHT=M3d npm run korpus`. Generator: `e2e/korpus/erzeuge.mjs --huepfen` (fester Seed, Lauf',
    'reproduzierbar). Legeblatt, Aufgabenkarten von Welt 2 (`svg.taskcard[data-task="w2-0x"]`) und Karten kommen aus dem',
    'echten Druck-Bildschirm (`#drucken`), die Hüpfkarte aus dem Kartenbogen (`.pcard[data-card="jump"]`, Kartenmarker 12).',
    '',
    '- **Hüpfen** `test-fotos/huepfen/` (Seed 20261216, 5 Bilder pro Rätsel 2-1 … 2-5, 2 mit verdeckter Ecke, 3 ohne',
    '  Aufgabenkarte im Feld): Entwicklungssatz. Am Scanner musste nichts eingestellt werden.',
    '- **Hüpfen-Prüfsatz** `test-fotos/huepfen-pruefsatz/` (Seed 8821, `--hart`, 2 Bilder pro Rätsel, 2 Ecke, 3 ohne',
    '  Aufgabe): erst erzeugt, als der Scanner fertig war, und genau einmal ausgewertet. Härter: Neigung bis 35°,',
    '  Unschärfe bis 1.4 px, Blatt kleiner im Bild, mehr Rauschen, dunkleres Licht.',
    '- Szenen wie beim Legeblatt-Korpus (M3c): Aufgabenkarte verschoben und gedreht, weitere Aufgabenkarten neben dem',
    '  Blatt, Karten schief, mit Lücken, verkehrt, selten eine Karte mehr als `maxCards`, lose Karten neben dem Blatt,',
    '  verdeckte Ecke. Neu: Hüpfkarten in den Feldern (erlaubt in allen Rätseln von Welt 2) und als falsch gelegte',
    '  oder lose Karte; Rätsel aus Welt 2 mit bis zu 13 Karten (2-5).',
    '- Gescannt wird mit allen Rätseln aller Welten (`ALL_LEVELS`), wie im Worker der App.',
    '- Grenzen wie M3/M3c: 0 falsche Karten oder Rätsel, höchstens 2 % unerkannte Felder, Bilder ohne Aufgabenkarte',
    '  geben `noTask`, Median der Laufzeit unter 600 ms.',
    '- **Die 2-%-Grenze gilt pro Feld:** gezählt werden alle 15 Felder des Legeblatts, auch die leeren (wie M3c).',
    '  Zusätzlich steht «unerkannt pro gelegte Karte» da (nur Felder mit Karte im Nenner). Diese Zahl ist strenger und',
    '  wird berichtet, aber nicht begrenzt; im Hüpfen-Prüfsatz liegt sie über 2 % (siehe Bewertung).',
    '',
    '## Alle Sätze (gleicher Lauf, Scanner mit fünf Kartenmarkern)',
    '',
    '| Satz | Bilder | Felder | gelegte Karten | falsch | unerkannt pro Feld (Grenze 2 %) | unerkannt pro gelegte Karte (nur berichtet) | Median ms |',
    '|---|---|---|---|---|---|---|---|',
    ...all.map((x) => `| ${x.set} | ${x.rows.length} | ${x.fields} | ${x.cards} | ${x.wrong} | ${x.missed} = ${pct(x.missed, x.fields)} | ${pct(x.missed, x.cards)} | ${x.median} |`),
    '',
    'Die alten Sätze (Korpus, Prüfsatz, Legeblatt, Legeblatt-Prüfsatz) sind nicht neu erzeugt (bytegleich) und ergeben',
    'dieselben Zahlen wie vor M3d (`M3-korpus.md`, `M3c-korpus.md`).',
    '',
    '## Ergebnis Hüpfen',
    '',
    ...k.lines.map((l) => `- ${l}`),
    '',
    '## Ergebnis Hüpfen-Prüfsatz',
    '',
    ...p.lines.map((l) => `- ${l}`),
    '',
    '## Zusammensetzung Hüpfen',
    '',
    ...composition(k.rows),
    '',
    '## Zusammensetzung Hüpfen-Prüfsatz',
    '',
    ...composition(p.rows),
    '',
    '## Bewertung',
    '',
    '- Falsch = andere Karte als gelegt, Karte in leerem Feld oder falsches Rätsel. Unerkannt = «?» oder Karte als leer gelesen.',
    '- Keine Hüpfkarte wurde als andere Karte gelesen, keine andere Karte als Hüpfkarte. Alle Rätsel 2-1 … 2-5 wurden',
    '  über die Aufgabenkarte richtig erkannt, auch neben Aufgabenkarten anderer Rätsel und mit verdeckter Ecke.',
    '- Die drei «?» im Prüfsatz liegen alle in einem Bild (w2-04-ecke, 10 Karten, Ecke verdeckt): Die Karten der',
    '  zweiten Reihe liegen auf den Markern der ersten Reihe. Der Scanner sieht die Felder belegt und meldet «?» statt',
    '  zu raten. Pro Feld 3 von 180 = 1.67 % (Grenze 2 %, erfüllt); pro gelegte Karte 3 von 73 = 4.11 % (nicht begrenzt,',
    '  über 2 %). Die Datenbasis für Hüpfkarten ist klein (63 über beide Sätze); vor M4 sollten echte Fotos mit',
    '  Hüpfkarten oder mehr Prüfsatz-Bilder dazukommen.',
    '- Gegenprobe Druck: Der Legeblatt-Korpus wurde mit dem neuen Kartenbogen (mit Hüpfkarten) und gleichem Seed',
    '  probeweise neu erzeugt (nicht eingecheckt): gleiche Lösungen (JSON bytegleich), 39 von 45 Bildern anders, weil',
    '  sich der Druck geändert hat; Ergebnis wie mit den alten Bildern (0 falsch, 4 von 630 Feldern unerkannt).',
    '- Synthetische Bilder ersetzen keine echten Fotos (siehe M3-korpus.md).',
    '',
    '## Fünf Kartenmarker beim weichen Lesen',
    '',
    '- Das weiche Lesen vergleicht unscharfe Marker mit den Mustern aller Kartenmarker; mit der Hüpfkarte sind es fünf',
    '  statt vier. Schwellen unverändert (R² ≥ 0.75, Vorsprung ≥ 0.15). Begründung und Messung in `docs/codes.md`:',
    '  engstes Paar 9/12 (ideales Muster: Vorsprung 0.28, vorher 8/10 mit 0.31); in der Simulation `src/scan/weich.test.ts`',
    '  (fester Seed, 2 × 1600 Marker, auch sehr unscharf und mit verfehltem Viereck) 0 falsche weiche Lesungen, falsche Erstplatzierte höchstens 0.05',
    '  Vorsprung. Hamming-Abstand von 12 zu den anderen Kartenmarkern mindestens 12 (wie 8/10 bisher).',
    '',
    '## Pro Bild: Hüpfen',
    '',
    'Felder: V vor, L links, R rechts, A Apfel, H hüpfen, · leer, ? unsicher.',
    '',
    ...table(k.rows),
    '',
    '## Pro Bild: Hüpfen-Prüfsatz',
    '',
    ...table(p.rows),
    ''
  ].join('\n');
  writeFileSync(resolve(ROOT, 'docs/etappen/M3d-korpus.md'), md);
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

const SHORT: Record<CardKind, string> = { move: 'V', turnL: 'L', turnR: 'R', pick: 'A', jump: 'H' };
