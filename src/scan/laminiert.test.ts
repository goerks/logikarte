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
 * Laminierte Druckstücke (M3c, Frage der Produktverantwortung): Legeblatt, Aufgabenkarte und Karten in Folie,
 * mit Spiegelungen in drei Stärken. Satz `test-fotos/laminiert/` (Generator `--laminiert`, Seed 20261214):
 * nie zum Einstellen verwendet. Grenzen: 0 falsche Karten oder Rätsel in allen Stärken; unerkannte Felder bei
 * «leicht» höchstens 2 %, bei «mittel» und «stark» nur berichtet.
 * LAMINIERT_DIR=<ordner> wertet einen anderen Satz aus (Entwicklung, nicht eingecheckt);
 * LAMINIERT_BERICHT=1 schreibt docs/etappen/M3c-laminiert.md.
 */
const ROOT = resolve(__dirname, '../..');
const DIR = process.env.LAMINIERT_DIR ? resolve(process.env.LAMINIERT_DIR) : resolve(ROOT, 'test-fotos/laminiert');
const STRENGTHS = ['leicht', 'mittel', 'stark'] as const;
type Strength = (typeof STRENGTHS)[number];

interface Lam { staerke: Strength; spiegelungen: string[]; kartenGlanz: number; schleier: number; welleMm: number; getroffen: string[]; gesaettigt: string[] }
interface Truth { levelId: string; slots: (CardKind | null)[]; szene: { neigung: number; pxProMm: number; laminat: Lam } }
interface Row { name: string; truth: Truth; res: ScanResult; wrong: string[]; missed: number; unsure: number; cards: number; fields: number }

const jpgs = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort() : []);

function evaluate(name: string, truth: Truth, res: ScanResult): Row {
  const wrong: string[] = [];
  let missed = 0, unsure = 0;
  // Kein Rätsel ist «nicht erkannt», ein anderes Rätsel ist falsch
  if (res.levelId !== null && res.levelId !== truth.levelId) wrong.push(`Rätsel ${res.levelId} statt ${truth.levelId}`);
  truth.slots.forEach((want, i) => {
    const got = res.slots[i] ?? null;
    if (got === null) { if (want !== null) missed++; return; }
    if (got.card === '?') { unsure++; missed++; return; }
    if (got.card !== want) wrong.push(`Feld ${i + 1}: ${got.card} statt ${want ?? 'leer'}`);
  });
  return { name, truth, res, wrong, missed, unsure, cards: truth.slots.filter(Boolean).length, fields: truth.slots.length };
}

interface Group { strength: Strength; rows: Row[]; images: number; levelOk: number; cards: number; fields: number; missed: number; unsure: number; wrong: number; median: number; max: number; hit: number; sat: number }

function group(strength: Strength, rows: Row[]): Group {
  const ms = rows.map((r) => r.res.ms).sort((a, b) => a - b);
  const sum = (f: (r: Row) => number) => rows.reduce((s, r) => s + f(r), 0);
  return {
    strength, rows, images: rows.length,
    levelOk: rows.filter((r) => r.res.levelId === r.truth.levelId).length,
    cards: sum((r) => r.cards), fields: sum((r) => r.fields), missed: sum((r) => r.missed), unsure: sum((r) => r.unsure), wrong: sum((r) => r.wrong.length),
    median: ms[ms.length >> 1] ?? 0, max: ms[ms.length - 1] ?? 0,
    hit: rows.filter((r) => r.truth.szene.laminat.getroffen.length).length,
    sat: rows.filter((r) => r.truth.szene.laminat.gesaettigt.length).length
  };
}

const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(2)} %`;
const warn = (r: ScanResult) => r.warnings.map((w) => w.kind + ('corners' in w ? ` ${w.corners.join(',')}` : '') + ('count' in w ? ` ${w.count}` : '')).join('; ');

function line(g: Group) {
  return `| ${g.strength} | ${g.images} | ${g.hit} / ${g.sat} | ${g.levelOk} von ${g.images} | ${g.wrong} | ${g.missed} von ${g.cards} Karten (${pct(g.missed, g.cards)}); bezogen auf alle ${g.fields} Felder ${pct(g.missed, g.fields)} | ${g.unsure} | ${g.median} / ${g.max} ms |`;
}

const groups: Group[] = [];

describe('Laminiert (M3c)', () => {
  it.runIf(jpgs(DIR).length > 0)('0 falsche Karten oder Rätsel; bei leichter Spiegelung höchstens 2 % unerkannt', () => {
    const rows: Row[] = [];
    for (const f of jpgs(DIR)) {
      const raw = jpeg.decode(readFileSync(join(DIR, f)), { useTArray: true, formatAsRGBA: true });
      const truth = JSON.parse(readFileSync(join(DIR, f.replace(/\.jpg$/, '.json')), 'utf8')) as Truth;
      rows.push(evaluate(f, truth, scanImage({ width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data.buffer) }, ALL_LEVELS)));
    }
    for (const s of STRENGTHS) groups.push(group(s, rows.filter((r) => r.truth.szene.laminat.staerke === s)));
    const out = ['', `── Laminiert (${DIR}) ──`, '| Stärke | Bilder | Glanz auf Marker / gesättigt | Rätsel erkannt | falsch | unerkannt | davon «?» | Median / Max |', ...groups.map(line)];
    for (const r of rows) if (r.wrong.length || r.missed) out.push(`  ${r.name}: ${[...r.wrong, r.missed ? `${r.missed} unerkannt (${r.unsure} «?»)` : ''].filter(Boolean).join(', ')} – ${warn(r.res)} – Glanz: ${r.truth.szene.laminat.gesaettigt.join(', ') || '–'}`);
    process.stdout.write(out.join('\n') + '\n');
    if (process.env.LAMINIERT_BERICHT && !process.env.LAMINIERT_DIR) writeReport(groups, rows);

    expect(rows.flatMap((r) => r.wrong.map((w) => `${r.name}: ${w}`)), 'falsche Karten oder Rätsel').toEqual([]);
    const light = groups[0];
    expect(light.missed / light.fields, 'unerkannt bei leichter Spiegelung').toBeLessThanOrEqual(0.02);
  }, 120_000);
});

const SHORT: Record<CardKind, string> = { move: 'V', turnL: 'L', turnR: 'R', pick: 'A', jump: 'H' /* M3d-Platzhalter (Kern): App-Rolle ersetzt */ };

function writeReport(gs: Group[], rows: Row[]) {
  const show = (r: ScanResult) => (r.slots.length ? r.slots.map((s) => (s === null ? '·' : s.card === '?' ? '?' : SHORT[s.card])).join('') : '(keine Felder)');
  const want = (t: Truth) => t.slots.map((s) => (s === null ? '·' : SHORT[s])).join('');
  const md = [
    '# M3c – Laminierte Druckstücke (synthetische Fotos)',
    '',
    'Frage der Produktverantwortung: Kann man Legeblatt, Aufgabenkarten und Karten laminieren, ohne dass die Erkennung leidet?',
    '',
    'Erzeugt mit `LAMINIERT_BERICHT=1 npx vitest run src/scan/laminiert.test.ts`. Bilder: `node e2e/korpus/erzeuge.mjs --laminiert`',
    '(Seed 20261214, 30 Bilder, je 10 leicht, mittel, stark; `test-fotos/laminiert/`). Der Satz wurde nie zum Einstellen verwendet.',
    '',
    '## Was simuliert wird',
    '',
    '- Spiegelungen von Fenster (Rechteck), Leuchtstoffröhre (Streifen) und Lampe (Ellipse) mit weichem Hof:',
    '  **leicht** 1 Spiegelung, Deckkraft 25–45 %; **mittel** 1–2, 55–80 %, etwas grösser; **stark** 2–3, 90–100 %',
    '  (Kern praktisch weiss, Marker darunter ausgelöscht), deutlich grösser.',
    '- Folie: Grauschleier (2–12 %), leichte Farbverschiebung, Folienrand 4 mm mit Glanzkante, leichte Wellung (bis 1.5 mm Verschiebung).',
    '- Karten und Aufgabenkarte laminiert: Folienrand, grösserer Schatten, eigene Glanzpunkte (10/25/40 % der Karten).',
    '- Im JSON pro Bild: Stärke, Spiegelungen, welche Marker vom Glanz getroffen (Kern ≥ 50 % über dem Marker) und welche',
    '  gesättigt sind (Markermitte im Kern, Deckkraft ≥ 90 %).',
    '- Sonst wie der Legeblatt-Korpus: Drehung, Neigung bis 30°, Druckmassstab 90–100 %, Licht, Rauschen, Unschärfe, JPEG.',
    '',
    '## Ergebnis',
    '',
    '| Stärke | Bilder | Glanz auf Marker / gesättigt (Bilder) | Rätsel erkannt | falsche Karten/Rätsel | unerkannt | davon «?» | Laufzeit Median / Max |',
    '|---|---|---|---|---|---|---|---|',
    ...gs.map(line),
    '',
    ...REPORT_TEXT,
    '',
    '## Pro Bild',
    '',
    'Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.',
    '',
    '| Bild | Rätsel | erwartet | erkannt | Hinweise | gesättigt | ms |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.name} | ${r.res.levelId ?? '–'} | ${want(r.truth)} | ${show(r.res)} | ${warn(r.res)} | ${r.truth.szene.laminat.gesaettigt.join(', ') || '–'} | ${r.res.ms} |`),
    ''
  ].join('\n');
  writeFileSync(resolve(ROOT, 'docs/etappen/M3c-laminiert.md'), md);
}

/** Bewertung und Empfehlung (nach der einmaligen Auswertung geschrieben). */
const REPORT_TEXT: string[] = [
  '«Glanz auf Marker»: Bilder, in denen ein Spiegelungskern einen Marker mindestens teilweise überdeckt; «gesättigt»: Bilder,',
  'in denen eine Markermitte unter einem praktisch weissen Kern liegt. Unerkannt = «?» oder Karte als leer gelesen bzw.',
  'Feld nicht gelesen (Blatt nicht entzerrbar). Zum Vergleich ohne Laminat (Legeblatt-Korpus): 4 von 284 Karten = 1.41 %.',
  '',
  '## Bewertung',
  '',
  '- **Nie falsch:** In allen 30 Bildern, auch bei starker Spiegelung, keine falsche Karte und kein falsches Rätsel. Wo der',
  '  Glanz einen Marker auslöscht, kommt «?» (das Kind wählt die Karte in der Bestätigung) oder eine Meldung: fehlende',
  '  Ecke (`missingCorner`, «Ich sehe die Ecke … nicht») oder keine Aufgabe (`noTask`, «Lege die Aufgabenkarte in das',
  '  Feld»). Bei genau einer verdeckten Ecke liest der Scanner die Felder trotzdem (Rückfall über drei Ecken).',
  '- **Leicht** (matte Folie, indirektes Licht): Rätsel immer erkannt, 3 «?» bei 64 Karten. Der Grenzwert «höchstens 2 %',
  '  unerkannte Felder» ist genau erreicht (3 von 150). Die «?» liegen dort, wo die etwas grösseren laminierten Karten',
  '  (Folienrand 0.5–2 mm, Karte dann 29–32 mm breit bei 29 mm Feld) mit ihrem Rand oder Schatten den Marker der',
  '  Nachbarkarte streifen, oder ein kleiner Glanzpunkt auf einer Karte liegt.',
  '- **Mittel** (glänzende Folie, Lampe nicht direkt im Bild): Rätsel immer erkannt, 5 «?» bei 65 Karten (7.7 %).',
  '  Brauchbar, das Kind muss öfter eine Karte antippen.',
  '- **Stark** (glänzende Folie, Deckenlampe oder Fenster spiegelt sich voll): nur 6 von 10 Rätseln erkannt, knapp die',
  '  Hälfte der Karten unerkannt. Kein falsches Ergebnis, aber für das Kind mühsam: Es muss den Winkel ändern.',
  '- Scanner-Änderung dafür (am getrennten Entwicklungssatz, Seed 999, nicht eingecheckt): Findet sich im Aufgabenfeld',
  '  kein Rätselmarker, wird das Feld entzerrt und vergrössert nochmals abgesucht (mehrere Schwellen, nur hart gelesen,',
  '  Hamming-Abstand ≤ 2). Am Entwicklungssatz: bei «mittel» 1 Rätsel mehr erkannt. Alte Sätze unverändert grün.',
  '',
  '## Empfehlung für Eltern',
  '',
  '1. **Laminieren geht.** Am besten mit **matter Folie** (matte Laminierfolien oder «Anti-Glare»). Glänzende Folie geht',
  '   auch, dann aber auf das Licht achten.',
  '2. **Licht von der Seite**, nicht direkt von oben: Deckenlampe oder helles Fenster sollen sich nicht im Blatt spiegeln.',
  '   Am Tisch beim Fenster sitzen, das Fenster seitlich, nicht hinter dem Kind.',
  '3. **iPad etwas schräg halten** (10–20°), statt genau senkrecht von oben. Dann fällt die Spiegelung der Deckenlampe',
  '   neben das Blatt. Sieht man im Sucher einen weissen Fleck auf einem schwarzen Quadrat: Winkel ändern.',
  '4. **Karten knapp ausschneiden** (Folienrand höchstens 1 mm) oder die kleinen Karten gar nicht laminieren, sondern auf',
  '   Karton kleben. Laminierte Karten mit breitem Rand sind breiter als die Felder und legen sich über den Marker der',
  '   Nachbarkarte.',
  '5. Kommt ein «?», nicht schlimm: Die App rät nie, das Kind tippt die Karte an. Bei vielen «?» die Lampe oder den Winkel ändern.',
  '6. Eine Klarsichthülle wirkt wie glänzende Folie (dazu Falten): lieber nicht.',
  '',
  '## Grenzen',
  '',
  '- Synthetische Bilder: Spiegelungen sind weiche, flache Flecken. Echte Folie spiegelt je nach Winkel anders, dazu',
  '  Luftblasen, Kratzer, Wellen vom Laminiergerät, das iPad selbst oder der Kopf des Kindes als Spiegelbild.',
  '- 30 Bilder (10 pro Stärke) zeigen die Richtung, nicht die genaue Rate. Ein Test mit echten laminierten Blättern',
  '  (matt und glänzend, Deckenlicht) beim nächsten Spieltest wäre sinnvoll.'
];
