import { APRILTAG_36H11 } from './apriltag36h11';
import type { CardKind } from './types';

/**
 * Eine Quelle für alle gedruckten Codes. Druck (src/print) und Scanner (src/scan) leiten
 * ihre Marker ausschliesslich hier ab.
 *
 * Marker-Nummern (AprilTag 36h11):
 *   0–3    Eckmarker des Rätselblatts (bis M3): oben links, oben rechts, unten rechts, unten links
 *   4–7    Eckmarker des Legeblatts (ab M3c), gleiche Reihenfolge
 *   8–31   Karten und später Puzzleteile (8 vor, 9 links, 10 rechts, 11 Apfel, 12 hüpfen, Rest reserviert)
 *   32+    Rätsel: 32 + (Welt − 1) · 20 + (Rätsel − 1), also höchstens 20 Rätsel pro Welt
 */
export const CORNER_MARKERS = [0, 1, 2, 3] as const;
export const LAY_CORNER_MARKERS = [4, 5, 6, 7] as const;

export const CARD_MARKER: Record<CardKind, number> = { move: 8, turnL: 9, turnR: 10, pick: 11, jump: 12 };

const LEVEL_BASE = 32;
const PER_WORLD = 20;

export interface PuzzleRef { world: number; n: number }

/** "w1-03" → { world: 1, n: 3 } */
export function parseLevelId(id: string): PuzzleRef {
  const m = /^w(\d+)-(\d+)$/.exec(id);
  if (!m) throw new Error(`Ungültige Rätsel-ID «${id}»`);
  const ref = { world: Number(m[1]), n: Number(m[2]) };
  if (ref.world < 1 || ref.n < 1 || ref.n > PER_WORLD) throw new Error(`Rätsel-ID ausserhalb des Bereichs: «${id}»`);
  return ref;
}

export const levelId = ({ world, n }: PuzzleRef) => `w${world}-${String(n).padStart(2, '0')}`;

/** Code für Menschen, steht gross auf dem Blatt und in der App: "1-3". */
export const puzzleCode = (id: string) => { const r = parseLevelId(id); return `${r.world}-${r.n}`; };

export function levelMarker(id: string): number {
  const { world, n } = parseLevelId(id);
  const m = LEVEL_BASE + (world - 1) * PER_WORLD + (n - 1);
  if (m >= APRILTAG_36H11.length) throw new Error(`Kein Marker mehr frei für «${id}»`);
  return m;
}

export type MarkerMeaning =
  | { kind: 'corner'; index: number }
  | { kind: 'layCorner'; index: number }
  | { kind: 'card'; card: CardKind }
  | { kind: 'level'; id: string }
  | { kind: 'unknown' };

/** Was bedeutet eine erkannte Marker-Nummer? (für den Scanner) */
export function markerMeaning(marker: number): MarkerMeaning {
  if (marker >= 0 && marker <= 3) return { kind: 'corner', index: marker };
  if (marker >= 4 && marker <= 7) return { kind: 'layCorner', index: marker - 4 };
  const card = (Object.keys(CARD_MARKER) as CardKind[]).find((k) => CARD_MARKER[k] === marker);
  if (card) return { kind: 'card', card };
  if (marker >= LEVEL_BASE && marker < APRILTAG_36H11.length) {
    const i = marker - LEVEL_BASE;
    return { kind: 'level', id: levelId({ world: Math.floor(i / PER_WORLD) + 1, n: (i % PER_WORLD) + 1 }) };
  }
  return { kind: 'unknown' };
}

/**
 * Bitmuster eines Markers als 8×8-Raster (true = schwarz), Rand inklusive.
 * Gleiche Anordnung wie js-aruco2 (generateSVG): schwarzer Rand, innen 6×6 Bits, Bit 1 = weiss.
 * Beim Druck braucht es aussen zusätzlich einen weissen Ruherand.
 */
export function markerGrid(marker: number): boolean[][] {
  const code = APRILTAG_36H11[marker];
  if (code === undefined) throw new Error(`Unbekannter Marker ${marker}`);
  const bits = code.toString(2).padStart(36, '0');
  return Array.from({ length: 8 }, (_, y) =>
    Array.from({ length: 8 }, (_, x) => {
      if (x === 0 || y === 0 || x === 7 || y === 7) return true;
      return bits[(y - 1) * 6 + (x - 1)] !== '1';
    }));
}

/** Liest ein 8×8-Raster zurück, in allen vier Drehungen. Für Tests und als Grundlage des Scanners. */
export function decodeGrid(grid: boolean[][]): { marker: number; rotation: number } | null {
  let g = grid;
  for (let rot = 0; rot < 4; rot++) {
    let bits = '';
    for (let y = 1; y < 7; y++) for (let x = 1; x < 7; x++) bits += g[y][x] ? '0' : '1';
    const code = parseInt(bits, 2);
    const marker = APRILTAG_36H11.indexOf(code);
    if (marker >= 0) return { marker, rotation: rot };
    g = g[0].map((_, i) => g.map((row) => row[i]).reverse()); // 90° im Uhrzeigersinn
  }
  return null;
}
