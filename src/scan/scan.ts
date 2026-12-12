import { CARD_MARKER, markerMeaning } from '../core/codes';
import type { LevelDef } from '../core/level';
import type { CardKind } from '../core/types';
import { CARD, CARD_INSET, CORNER, cornerCenters, layBoardLayout, LEVEL_MARKER, puzzleLayout, type Rect } from '../print/layout';
import { decodeRefined, decodeSoft, detectMarkers, type ArMarker, type Gray } from './aruco';
import { apply, homography, invert, quadCenter, type Homography, type Point } from './geometry';
import type { ScanImage, ScanResult, ScanWarning, SlotRead } from './types';

/**
 * Foto eines Rätselblatts (Ecken 0–3) oder Legeblatts (Ecken 4–7, ab M3c) → was liegt in welchem Feld.
 * Es gilt das Blatt mit mehr gefundenen Ecken. Beim Legeblatt zählt nur der Rätselmarker im Aufgabenfeld.
 *
 * 1. Graustufen; bei sehr grossen Bildern arbeitet Durchgang 1 verkleinert (längere Kante höchstens 2400 px).
 * 2. Marker suchen (js-aruco2, AprilTag 36h11), nur Nummern mit Bedeutung.
 * 3. Mittelpunkte der Eckmarker → Homographie Bild → Blatt-Millimeter. Der Druckmassstab fällt dabei heraus.
 * 4. Pro Kartenmarker die Kartenmitte bestimmen (Marker sitzt unten auf der Karte) und dem Feld zuordnen.
 * 5. Felder ohne Marker: Ausschnitt entzerrt und vergrössert nochmals absuchen (Durchgang 2).
 *    Liegt dort sichtbar etwas (dunkel, farbig oder ein unlesbares Marker-Viereck), aber kein Marker ist lesbar → «?».
 */

const PASS1_MAX = 2400;        // px, längere Kante für Durchgang 1; grössere Bilder werden ganzzahlig verkleinert
export const CROP_PX_PER_MM = 6;     // Auflösung der entzerrten Feldausschnitte
const CROP_MARGIN = 5;        // mm um das Feld herum
const SLOT_TOLERANCE = 3;     // mm, so weit darf die Kartenmitte ausserhalb des Feldes liegen
const SAME_MARKER = 4;        // mm, näher beieinander = derselbe Marker doppelt gefunden
const SOFT_IDS = Object.values(CARD_MARKER); // alle Kartenmarker, ab M3d fünf (12 = hüpfen)
// Weiches Lesen: Mindest-Bestimmtheitsmass und Vorsprung vor dem zweitbesten Kartenmarker. Gemessen an
// Entwicklungsbildern (nicht am Prüfsatz): richtige Lesungen R² 0.82–0.96 mit Vorsprung ≥ 0.21.
// M3d (fünf Marker) unverändert: in der Simulation (weich.test.ts) 0 falsche Lesungen, falsche Erstplatzierte höchstens 0.05 Vorsprung.
const SOFT_OPTS = { minR2: 0.75, margin: 0.15, step: 0.75 };
const CARD_SHEET_MIN = 8;     // so viele Kartenmarker ohne Blatt: wohl der Kartenbogen
const TASK_FIELD_TOLERANCE = 10; // mm, so weit darf die Mitte des Rätselmarkers ausserhalb des Aufgabenfelds liegen
const TASK_PX_PER_MM = 4;    // Auflösung des entzerrten Aufgabenfelds (Rätselmarker 16 mm ≈ 64 px)
const SAME_TASK = 5;          // mm, zwei verschieden gelesene Rätselmarker so nah beieinander = derselbe Marker
// Probe Legeblatt: so weit (mm) darf jede der 16 Markerecken der Eckmarker von ihrer Sollage abweichen
const LAY_PROBE = 2.5;
// Adaptive Schwelle (Fensterradius in Pixeln, Mindestabstand zum Mittel), der Reihe nach bis etwas gefunden ist
const PASS1_KERNELS = [4, 2, 7];
const PASS2_TRIES = [{ kernel: 4, threshold: 7 }, { kernel: 2, threshold: 7 }, { kernel: 7, threshold: 7 }, { kernel: 3, threshold: 4 }, { kernel: 5, threshold: 4 }];

/** Mitte des Kartenmarkers relativ zur Kartenmitte, in Kartenrichtung «nach unten» (mm bei 100 %). */
const MARKER_BELOW_CENTER = CARD.panel + (CARD.h - CARD_INSET - CARD.panel - CARD.marker) / 2 + CARD.marker / 2 - CARD.h / 2;

interface Found { marker: ArMarker; img: Point[] } // Ecken in Bildkoordinaten (Originalauflösung)
interface CardHit { card: CardKind; center: Point; hamming: number }

export function scanImage(img: ScanImage, levels: LevelDef[]): ScanResult {
  const t0 = now();
  const gray = toGray(img);
  const result = (r: Omit<ScanResult, 'ms'>): ScanResult => ({ ...r, ms: Math.round(now() - t0) });

  // --- Durchgang 1: ganzes Bild ---
  const f = Math.max(1, Math.ceil(Math.max(gray.width, gray.height) / PASS1_MAX));
  const small = f > 1 ? downscale(gray, f) : gray;
  const pass1 = (kernel: number): Found[] => detectMarkers(small, { kernel })
    .map((m) => ({ marker: m, img: m.corners.map((c) => [(c.x + 0.5) * f - 0.5, (c.y + 0.5) * f - 0.5] as Point) }));
  const found = pass1(PASS1_KERNELS[0]);
  // Fehlt etwas, mit anderer Fenstergrösse der adaptiven Schwelle nochmals (andere Markergrössen, Unschärfe)
  for (const k of PASS1_KERNELS.slice(1)) {
    if (complete(found)) break;
    for (const fd of pass1(k)) if (!found.some((o) => o.marker.id === fd.marker.id && dist(quadCenter(o.img), quadCenter(fd.img)) < 5)) found.push(fd);
  }

  const oldFound = pickCorners(found, 'corner'), layFound = pickCorners(found, 'layCorner');
  const nOld = oldFound.filter(Boolean).length, nLay = layFound.filter(Boolean).length;
  const levelFound = found.filter((fd) => markerMeaning(fd.marker.id).kind === 'level');

  if (nOld === 0 && nLay === 0 && levelFound.length === 0) {
    // Viele Karten, aber kein Blatt: wohl der Kartenbogen (die App sagt dann, was zu fotografieren ist)
    const cards = found.filter((fd) => markerMeaning(fd.marker.id).kind === 'card').length;
    const w: ScanWarning[] = cards >= CARD_SHEET_MIN ? [{ kind: 'noSheet' }, { kind: 'cardSheet' }] : [{ kind: 'noSheet' }];
    return result({ levelId: null, slots: [], warnings: w, corners: [null, null, null, null] });
  }
  // Ecken beider Blätter im Bild: Es gilt das Blatt mit mehr gefundenen Ecken; bei Gleichstand nicht raten
  if (nOld > 0 && nOld === nLay) {
    return result({ levelId: null, slots: [], warnings: [{ kind: 'missingCorner', corners: [] }], corners: [null, null, null, null] });
  }
  return nLay > nOld
    ? result(scanLayBoard(img, gray, found, layFound, levelFound, levels))
    : result(scanPuzzleSheet(img, gray, found, oldFound, levelFound, levels));
}

/** Pro Eckposition der beste Eckmarker der Art: zuerst kleinerer Hamming-Abstand, bei Gleichstand der grössere. */
function pickCorners(found: Found[], kind: 'corner' | 'layCorner'): (Found | null)[] {
  const out: (Found | null)[] = [null, null, null, null];
  for (const fd of found) {
    const mm = markerMeaning(fd.marker.id);
    if (mm.kind !== kind) continue;
    const prev = out[mm.index];
    const better = !prev || fd.marker.hammingDistance < prev.marker.hammingDistance
      || (fd.marker.hammingDistance === prev.marker.hammingDistance && area(fd.img) > area(prev.img));
    if (better) out[mm.index] = fd;
  }
  return out;
}

/**
 * Reicht Durchgang 1? Rätselblatt: vier Ecken 0–3 und ein Rätselmarker. Legeblatt: vier Ecken 4–7 und ein
 * Rätselmarker, dessen Mitte im Aufgabenfeld liegt (Marker neben dem Blatt zählen nicht).
 */
function complete(found: Found[]): boolean {
  const levels = found.filter((fd) => markerMeaning(fd.marker.id).kind === 'level');
  if (!levels.length) return false;
  const old = pickCorners(found, 'corner');
  if (old.every(Boolean)) return true;
  const lay = pickCorners(found, 'layCorner');
  if (!lay.every(Boolean)) return false;
  const H = homography(lay.map((c) => quadCenter(c!.img)), cornerCenters());
  return !!H && levels.some((fd) => inTaskField(apply(H, quadCenter(fd.img))));
}

/** Altes Rätselblatt (Ecken 0–3, Rätselmarker an fester Stelle, Felder nach maxCards). Unverändert seit M3. */
function scanPuzzleSheet(img: ScanImage, gray: Gray, found: Found[], cornerFound: (Found | null)[], levelFound: Found[], levels: LevelDef[]): Omit<ScanResult, 'ms'> {
  const corners = cornerFound.map((c) => (c ? quadCenter(c.img) : null));
  const missing = corners.flatMap((c, i) => (c ? [] : [i]));
  const warnings: ScanWarning[] = [];
  if (missing.length) warnings.push({ kind: 'missingCorner', corners: missing });

  // Rätsel: bei mehreren verschiedenen Rätselmarkern den mit dem kleinsten Hamming-Abstand
  levelFound.sort((a, b) => a.marker.hammingDistance - b.marker.hammingDistance || area(b.img) - area(a.img));
  const levelHit = levelFound[0];
  const lid = levelHit ? (markerMeaning(levelHit.marker.id) as { id: string }).id : null;
  const def = lid ? levels.find((l) => l.id === lid) ?? null : null;
  if (lid && !def) warnings.push({ kind: 'unknownLevel', id: lid });
  if (!lid) warnings.push({ kind: 'noLevel' });
  if (!def) return { levelId: null, slots: [], warnings, corners, sheet: 'puzzle' };

  // --- Homographie Bild → mm ---
  const layout = puzzleLayout(def);
  let H: Homography | null = null;
  if (missing.length === 0) {
    H = homography(corners as Point[], cornerCenters());
  } else if (missing.length === 1 && levelHit) {
    // Rückfall: drei Ecken und der Rätselmarker, je mit allen vier Markerecken (kleinste Quadrate)
    const src: Point[] = [], dst: Point[] = [];
    cornerFound.forEach((c, i) => { if (c) { src.push(...c.img); dst.push(...squareCorners(cornerCenters()[i], CORNER.size)); } });
    const lm = layout.levelMarker;
    src.push(...levelHit.img);
    dst.push(...squareCorners([lm.x + lm.w / 2, lm.y + lm.h / 2], lm.w));
    H = homography(src, dst);
  }
  const Hinv = H && invert(H);
  if (!H || !Hinv || !plausible(H, corners, levelHit, layout.levelMarker)) {
    if (!missing.length) warnings.push({ kind: 'missingCorner', corners: [] });
    return { levelId: def.id, slots: [], warnings, corners, sheet: 'puzzle' };
  }
  const { reads, outside } = readSlots(img, gray, found, H, Hinv, layout.slots);
  if (outside) warnings.push({ kind: 'outsideSlot', count: outside });
  return { levelId: def.id, slots: reads, warnings, corners, sheet: 'puzzle' };
}

/**
 * Legeblatt (ab M3c): Ecken 4–7 → Homographie auf dieselben `cornerCenters()`. Die Aufgabenkarte liegt lose
 * im Aufgabenfeld; gilt nur ein Rätselmarker, dessen Mitte im Feld liegt (±10 mm). Programmleiste: 15 Felder.
 */
function scanLayBoard(img: ScanImage, gray: Gray, found: Found[], cornerFound: (Found | null)[], levelFound: Found[], levels: LevelDef[]): Omit<ScanResult, 'ms'> {
  const corners = cornerFound.map((c) => (c ? quadCenter(c.img) : null));
  const missing = corners.flatMap((c, i) => (c ? [] : [i]));
  const warnings: ScanWarning[] = [];
  const fail = (): Omit<ScanResult, 'ms'> => ({ levelId: null, slots: [], warnings, corners, sheet: 'lay' });
  if (missing.length) warnings.push({ kind: 'missingCorner', corners: missing });
  // Ohne Entzerrung ist nicht zu sagen, welche Aufgabenkarte im Feld liegt: lieber nichts als raten
  if (missing.length > 1) return fail();

  // --- Homographie Bild → mm ---
  let H: Homography | null;
  if (missing.length === 0) {
    H = homography(corners as Point[], cornerCenters());
  } else {
    // Rückfall: nur die drei Eckmarker, je mit allen vier Markerecken (kleinste Quadrate, 12 Punkte)
    const src: Point[] = [], dst: Point[] = [];
    cornerFound.forEach((c, i) => { if (c) { src.push(...c.img); dst.push(...squareCorners(cornerCenters()[i], CORNER.size)); } });
    H = homography(src, dst);
  }
  const Hinv = H && invert(H);
  if (!H || !Hinv || !layPlausible(H, cornerFound.map((c) => c?.img ?? null))) {
    if (!missing.length) warnings.push({ kind: 'missingCorner', corners: [] });
    return fail();
  }

  // --- Aufgabe: Rätselmarker im Aufgabenfeld ---
  let tasks: TaskHit[] = levelFound.map((fd) => ({ id: (markerMeaning(fd.marker.id) as { id: string }).id, mm: fd.img.map((p) => apply(H!, p)), hamming: fd.marker.hammingDistance }));
  let distinct = distinctTasks(tasks);
  // Nichts im Feld (z.B. Glanz auf laminierter Karte, wenig Kontrast): Feld entzerrt und vergrössert nochmals absuchen,
  // nur hart gelesen (Hamming-Abstand ≤ 2), nur Rätselmarker in Grösse und Lage einer Aufgabenkarte
  if (distinct.length === 0) {
    tasks = taskPass2(gray, Hinv);
    distinct = distinctTasks(tasks);
  }
  const lid = distinct.length === 1 ? distinct[0].id : null;
  const def = lid ? levels.find((l) => l.id === lid) ?? null : null;
  if (distinct.length === 0) warnings.push({ kind: 'noTask' });
  else if (distinct.length > 1) warnings.push({ kind: 'noLevel' });
  else if (!def) warnings.push({ kind: 'unknownLevel', id: lid! });

  // Felder hängen beim Legeblatt nicht vom Rätsel ab: auch ohne (erkanntes) Rätsel lesen, levelId bleibt dann null.
  // Die App kann sie dem gerade offenen Rätsel zuordnen (#foto/w1-04).
  const { reads, outside } = readSlots(img, gray, found, H, Hinv, layBoardLayout().slots);
  if (outside) warnings.push({ kind: 'outsideSlot', count: outside });
  return { levelId: def?.id ?? null, slots: reads, warnings, corners, sheet: 'lay' };
}

interface TaskHit { id: string; mm: Point[]; hamming: number }

/** Rätselmarker im Aufgabenfeld; derselbe Marker an derselben Stelle verschieden gelesen: der sicherere zählt. */
function distinctTasks(all: TaskHit[]): TaskHit[] {
  const tasks = all.filter((t) => inTaskField(quadCenter(t.mm)) && taskSized(t.mm))
    .sort((a, b) => a.hamming - b.hamming || area(b.mm) - area(a.mm));
  const out: TaskHit[] = [];
  for (const t of tasks) if (!out.some((o) => o.id === t.id || dist(quadCenter(o.mm), quadCenter(t.mm)) < SAME_TASK)) out.push(t);
  return out;
}

/** Durchgang 2 für die Aufgabe: Aufgabenfeld (mit Toleranz) entzerrt, mehrere Schwellen, dann leicht verschoben gelesen. */
function taskPass2(gray: Gray, Hinv: Homography): TaskHit[] {
  const f = layBoardLayout().taskField, t = TASK_FIELD_TOLERANCE, px = TASK_PX_PER_MM;
  const o: Point = [f.x - t, f.y - t], wMm = f.w + 2 * t, hMm = f.h + 2 * t;
  const toMm = (c: { x: number; y: number }): Point => [o[0] + (c.x + 0.5) / px, o[1] + (c.y + 0.5) / px];
  const crop = rectify(gray, Hinv, o, wMm, hMm, px);
  const hits: TaskHit[] = [], rejected: { x: number; y: number }[][] = [];
  const take = (m: { id: number; corners: { x: number; y: number }[]; hammingDistance: number } | null) => {
    const mm = m && markerMeaning(m.id);
    if (m && mm?.kind === 'level') hits.push({ id: mm.id, mm: m.corners.map(toMm), hamming: m.hammingDistance });
  };
  for (const tr of PASS2_TRIES) {
    for (const m of detectMarkers(crop, { ...tr, minEdge: 24, rejected })) take(m);
    if (distinctTasks(hits).length) return hits;
  }
  for (const q of rejected) if (taskSized(q.map(toMm)) && inTaskField(quadCenter(q.map(toMm)))) take(decodeRefined(crop, q));
  return hits;
}

/** Karten den Feldern zuordnen (Durchgang 1 plus Durchgang 2 in leeren Feldern). */
function readSlots(img: ScanImage, gray: Gray, found: Found[], H: Homography, Hinv: Homography, slots: Rect[]): { reads: SlotRead[]; outside: number } {
  // --- Karten aus Durchgang 1 ---
  const hits: CardHit[] = [];
  for (const fd of found) {
    const mm = markerMeaning(fd.marker.id);
    if (mm.kind !== 'card') continue;
    const hit = cardHit(mm.card, fd.img.map((p) => apply(H, p)), fd.marker.hammingDistance);
    if (hit) addHit(hits, hit);
  }

  // --- Durchgang 2: Felder ohne Karte entzerrt und vergrössert absuchen ---
  const covered = new Set<number>(); // etwas liegt im Feld, aber kein Marker ist lesbar
  let chroma: Gray | null | undefined; // Farbigkeit (max − min der RGB-Kanäle), erst bei Bedarf berechnet
  const occupied = (i: number) => hits.some((h) => slotOf(h.center, slots) === i);
  for (let i = 0; i < slots.length; i++) {
    if (occupied(i)) continue;
    const s = slots[i];
    const o: Point = [s.x - CROP_MARGIN, s.y - CROP_MARGIN];
    const px = CROP_PX_PER_MM, toMm = (c: { x: number; y: number }): Point => [o[0] + (c.x + 0.5) / px, o[1] + (c.y + 0.5) / px];
    const crop = rectify(gray, Hinv, o, s.w + 2 * CROP_MARGIN, s.h + 2 * CROP_MARGIN, px);
    const rejected: { x: number; y: number }[][] = [];
    for (const t of PASS2_TRIES) {
      for (const m of detectMarkers(crop, { ...t, minEdge: 16, rejected })) {
        const mm = markerMeaning(m.id);
        if (mm.kind !== 'card') continue;
        const hit = cardHit(mm.card, m.corners.map(toMm), m.hammingDistance);
        if (hit) addHit(hits, hit);
      }
      if (occupied(i)) break;
    }
    if (occupied(i)) continue;
    // Unlesbare Vierecke in Markergrösse mitten im Feld: leicht verschoben nochmals lesen (Unschärfe),
    // sonst liegt dort eine Karte mit verdecktem Marker
    const sized = rejected.filter((q) => markerSized(q.map(toMm), s));
    for (const q of sized) {
      const m = decodeRefined(crop, q);
      const mm = m && markerMeaning(m.id);
      if (!m || mm?.kind !== 'card') continue;
      const hit = cardHit(mm.card, m.corners.map(toMm), m.hammingDistance);
      if (hit) addHit(hits, hit);
    }
    // Immer noch nichts: weich lesen, nur gegen die Kartenmarker und nur mit klarem Vorsprung
    for (const q of occupied(i) ? [] : sized) {
      const m = decodeSoft(crop, q, SOFT_IDS, SOFT_OPTS);
      const mm = m && markerMeaning(m.id);
      if (!m || mm?.kind !== 'card') continue;
      const hit = cardHit(mm.card, m.corners.map(toMm), m.hammingDistance);
      if (hit) addHit(hits, hit);
    }
    if (occupied(i)) continue;
    const blocked = sized.length > 0;
    if (chroma === undefined) chroma = img.data.length === img.width * img.height * 4 ? toChroma(img) : null;
    const cCrop = chroma && rectify(chroma, Hinv, o, s.w + 2 * CROP_MARGIN, s.h + 2 * CROP_MARGIN, px);
    if (blocked || looksCovered(crop, cCrop, s, o)) covered.add(i);
  }

  // --- Felder belegen ---
  const per: CardHit[][] = slots.map(() => []);
  let outside = 0;
  for (const h of hits) {
    const i = slotOf(h.center, slots);
    if (i < 0) outside++; else per[i].push(h);
  }
  const reads: SlotRead[] = per.map((list, i) => {
    if (list.length === 0) return covered.has(i) ? { card: '?', confidence: 0 } : null;
    if (list.length > 1) return { card: '?', confidence: 0 };
    const h = list[0], s = slots[i];
    const d = Math.hypot(h.center[0] - (s.x + s.w / 2), h.center[1] - (s.y + s.h / 2));
    const conf = Math.max(0.3, Math.min(1, 1 - 0.15 * h.hamming - Math.max(0, d - 4) / 20));
    return { card: h.card, confidence: Math.round(conf * 100) / 100 };
  });
  return { reads, outside };
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Ecken eines achsenparallelen Quadrats um c, im Uhrzeigersinn ab oben links (wie js-aruco2). */
function squareCorners([cx, cy]: Point, size: number): Point[] {
  const a = size / 2;
  return [[cx - a, cy - a], [cx + a, cy - a], [cx + a, cy + a], [cx - a, cy + a]];
}

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function area(q: Point[]): number {
  let s = 0;
  for (let i = 0; i < q.length; i++) { const [x1, y1] = q[i], [x2, y2] = q[(i + 1) % q.length]; s += x1 * y2 - x2 * y1; }
  return Math.abs(s) / 2;
}

/**
 * Probe der Homographie. Bei vier Ecken gehen deren Mittelpunkte exakt ein; die eigentliche Probe ist dann
 * der Rätselmarker, der unabhängig auf wenige mm an seinem Platz liegen muss. Im Rückfall (drei Ecken)
 * prüft sie, ob die Ecken zur Ausgleichsrechnung passen. Schützt vor Fehlgriffen (z.B. zweites Blatt im Bild).
 */
function plausible(H: Homography, corners: (Point | null)[], level: Found | undefined, lm: Rect): boolean {
  const cc = cornerCenters();
  for (let i = 0; i < 4; i++) {
    const c = corners[i];
    if (c && dist(apply(H, c), cc[i]) > 4) return false;
  }
  if (level && dist(apply(H, quadCenter(level.img)), [lm.x + lm.w / 2, lm.y + lm.h / 2]) > 8) return false;
  return true;
}

/** Mitte (mm) im Aufgabenfeld des Legeblatts, mit Toleranz? */
function inTaskField([x, y]: Point): boolean {
  const f = layBoardLayout().taskField, t = TASK_FIELD_TOLERANCE;
  return x > f.x - t && x < f.x + f.w + t && y > f.y - t && y < f.y + f.h + t;
}

/**
 * Rätselmarker (mm) in plausibler Grösse? Die Aufgabenkarte kann mit anderem Massstab gedruckt sein als das
 * Legeblatt (je 90–100 %), darum 16 mm × 0.8–1.25 und ungefähr quadratisch.
 */
function taskSized(q: Point[]): boolean {
  const sides = q.map((p, k) => dist(p, q[(k + 1) % 4]));
  const lo = Math.min(...sides), hi = Math.max(...sides);
  return lo > LEVEL_MARKER * 0.8 && hi < LEVEL_MARKER * 1.25 && hi / lo < 1.25;
}

/**
 * Probe der Homographie beim Legeblatt. Der Rätselmarker liegt hier lose und taugt nicht als Probe. Stattdessen:
 * Alle vier Ecken jedes gefundenen Eckmarkers (nicht nur seine Mitte) müssen auf LAY_PROBE mm an ihrer Sollage
 * liegen. Bei vier Ecken gehen nur die Mittelpunkte in die Rechnung ein; die 16 Markerecken prüfen damit
 * unabhängig Grösse (14 mm), Form und Drehung jedes Eckmarkers. Ein falscher Eckmarker (zweites Blatt, Fehlgriff)
 * verzerrt die Abbildung und fällt auf. Im Rückfall (drei Ecken, Ausgleich über 12 Markerecken) prüft sie die
 * Restfehler der Ausgleichsrechnung.
 */
export function layPlausible(H: Homography, cornerQuads: (Point[] | null)[]): boolean {
  const cc = cornerCenters();
  for (let i = 0; i < 4; i++) {
    const q = cornerQuads[i];
    if (!q) continue;
    const want = squareCorners(cc[i], CORNER.size);
    if (q.some((p, k) => dist(apply(H, p), want[k]) > LAY_PROBE)) return false;
  }
  return true;
}

/** Viereck (mm) etwa so gross wie ein Kartenmarker, ungefähr quadratisch, Mitte im Feld (1 mm Abstand zum Rand)? */
function markerSized(q: Point[], s: Rect): boolean {
  const sides = q.map((p, k) => dist(p, q[(k + 1) % 4]));
  const lo = Math.min(...sides), hi = Math.max(...sides);
  if (lo < CARD.marker * 0.7 || hi > CARD.marker * 1.3 || hi / lo > 1.3) return false;
  const [x, y] = quadCenter(q);
  return x > s.x + 1 && x < s.x + s.w - 1 && y > s.y + 1 && y < s.y + s.h - 1;
}

/** Kartenmitte aus den Markerecken in mm; null bei unplausibler Markergrösse. */
function cardHit(card: CardKind, q: Point[], hamming: number): CardHit | null {
  const side = (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])
    + Math.hypot(q[3][0] - q[2][0], q[3][1] - q[2][1]) + Math.hypot(q[0][0] - q[3][0], q[0][1] - q[3][1])) / 4;
  if (side < CARD.marker * 0.75 || side > CARD.marker * 1.25) return null;
  const c = quadCenter(q);
  // «Unten» der Karte = Richtung obere → untere Markerkante
  let dx = (q[3][0] - q[0][0] + q[2][0] - q[1][0]) / 2, dy = (q[3][1] - q[0][1] + q[2][1] - q[1][1]) / 2;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  const k = (MARKER_BELOW_CENTER * side) / CARD.marker; // Karten im selben Massstab gedruckt wie ihr Marker
  return { card, center: [c[0] - dx * k, c[1] - dy * k], hamming };
}

function addHit(hits: CardHit[], h: CardHit) {
  const same = hits.findIndex((o) => Math.hypot(o.center[0] - h.center[0], o.center[1] - h.center[1]) < SAME_MARKER);
  if (same < 0) { hits.push(h); return; }
  if (hits[same].card !== h.card) hits.push(h); // verschiedene Karten am selben Ort → später «?»
}

/** Feld, in dem die Kartenmitte liegt (mit Toleranz); -1 = keines. */
function slotOf([x, y]: Point, slots: Rect[]): number {
  let best = -1, bestD = Infinity;
  slots.forEach((s, i) => {
    const dx = Math.max(s.x - x, 0, x - (s.x + s.w)), dy = Math.max(s.y - y, 0, y - (s.y + s.h));
    const out = Math.hypot(dx, dy);
    if (out > SLOT_TOLERANCE) return;
    const d = out * 100 + Math.hypot(x - (s.x + s.w / 2), y - (s.y + s.h / 2));
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/** RGBA oder schon grau → Graustufen. */
function toGray(img: ScanImage): Gray {
  const { width: w, height: h, data } = img;
  if (data.length === w * h) return { width: w, height: h, data };
  const out = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  return { width: w, height: h, data: out };
}

/** Farbigkeit pro Pixel: grösster minus kleinster RGB-Kanal (Papier fast 0, Kartenflächen hoch). */
function toChroma(img: ScanImage): Gray {
  const { width: w, height: h, data } = img, out = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    out[j] = Math.max(r, g, b) - Math.min(r, g, b);
  }
  return { width: w, height: h, data: out };
}

/** Verkleinern um ganzzahligen Faktor (Mittelwert über f×f Pixel). */
function downscale(g: Gray, f: number): Gray {
  const w = Math.floor(g.width / f), h = Math.floor(g.height / f), out = new Uint8ClampedArray(w * h), n = f * f;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let yy = 0; yy < f; yy++) { const row = (y * f + yy) * g.width + x * f; for (let xx = 0; xx < f; xx++) s += g.data[row + xx]; }
    out[y * w + x] = s / n;
  }
  return { width: w, height: h, data: out };
}

/** Entzerrter Ausschnitt: Rechteck ab o (mm), w×h mm, mit px Pixeln pro mm; bilinear aus dem Originalbild. */
function rectify(g: Gray, mmToImg: Homography, o: Point, wMm: number, hMm: number, px: number): Gray {
  const W = Math.round(wMm * px), Hh = Math.round(hMm * px), out = new Uint8ClampedArray(W * Hh);
  const [a, b, c, d, e, f, gg, hh, ii] = mmToImg, gw = g.width, gh = g.height, src = g.data;
  for (let v = 0; v < Hh; v++) {
    const y = o[1] + (v + 0.5) / px;
    for (let u = 0; u < W; u++) {
      const x = o[0] + (u + 0.5) / px;
      const z = gg * x + hh * y + ii, X = (a * x + b * y + c) / z, Y = (d * x + e * y + f) / z;
      if (X < 0 || Y < 0 || X >= gw - 1 || Y >= gh - 1) { out[v * W + u] = 255; continue; }
      const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, p = y0 * gw + x0;
      out[v * W + u] = (src[p] * (1 - fx) + src[p + 1] * fx) * (1 - fy) + (src[p + gw] * (1 - fx) + src[p + gw + 1] * fx) * fy;
    }
  }
  return { width: W, height: Hh, data: out };
}

/**
 * Liegt im Feld sichtbar etwas (Karte ohne lesbaren Marker)? Leeres Feld ist fast weiss (hellviolett),
 * Karten haben eine farbige Fläche über gut zwei Drittel. Ein Pixel zählt als «Karte», wenn es deutlich
 * dunkler ist als das hellste Zehntel im Feld oder deutlich farbiger als das Papier (Median der Farbigkeit
 * der hellsten Pixel; so stört warmes Kunstlicht nicht). Die Farbe fängt helle Karten (orange) sicher.
 */
export function looksCovered(crop: Gray, chroma: Gray | null, s: Rect, o: Point): boolean {
  const px = CROP_PX_PER_MM, inset = 3;
  const x0 = Math.round((s.x - o[0] + inset) * px), x1 = Math.round((s.x + s.w - o[0] - inset) * px);
  const y0 = Math.round((s.y - o[1] + inset) * px), y1 = Math.round((s.y + s.h - o[1] - inset) * px);
  const hist = new Uint32Array(256);
  let n = 0;
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { hist[crop.data[y * crop.width + x]]++; n++; }
  let acc = 0, ref = 255;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= n * 0.1) { ref = v; break; } }
  const limit = ref * 0.72;
  let paperChroma = 0;
  if (chroma) {
    const cs: number[] = [];
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) if (crop.data[y * crop.width + x] >= ref) cs.push(chroma.data[y * chroma.width + x]);
    cs.sort((a, b) => a - b);
    paperChroma = cs.length ? cs[cs.length >> 1] : 0;
  }
  let hit = 0;
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const k = y * crop.width + x;
    if (crop.data[k] < limit || (chroma && chroma.data[k] > paperChroma + 40)) hit++;
  }
  return hit / n > 0.3;
}
