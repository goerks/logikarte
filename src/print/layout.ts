import type { LevelDef } from '../core/level';
import type { CardKind } from '../core/types';

/**
 * Masse aller Druckstücke in Millimetern. Eine Quelle für Druck und Scanner:
 * Der Scanner rechnet das Foto über die Eckmarker in diese Koordinaten um und liest dann die Felder.
 */
export const PAGE = { w: 297, h: 210 } as const; // A4 quer
export const CARD = { w: 28, h: 36, panel: 25, marker: 8 } as const;
/** Kartenrand: Einzug plus Strichbreite in mm. */
export const CARD_INSET = 0.9;
export const SLOT = { w: 29, h: 37, cols: 5, rows: 3 } as const;
export const MAX_SLOTS = SLOT.cols * SLOT.rows;
export const CORNER = { size: 14, inset: 10 } as const; // Kantenlänge des schwarzen Quadrats, Abstand zum Blattrand
export const LEVEL_MARKER = 16;

export interface Rect { x: number; y: number; w: number; h: number }

/** Mittelpunkte der vier Eckmarker: oben links, oben rechts, unten rechts, unten links (= Marker 0–3). */
export function cornerCenters(): [number, number][] {
  const a = CORNER.inset + CORNER.size / 2, bx = PAGE.w - a, by = PAGE.h - a;
  return [[a, a], [bx, a], [bx, by], [a, by]];
}

export interface PuzzleLayout {
  /** Fläche der Spielfeld-Zellen (ohne grünen Rahmen); jede Zelle ist genau `cell` mm gross. */
  board: Rect & { cell: number };
  slots: Rect[];
  levelMarker: Rect;
  legend: Rect;
}

/** Lage aller Teile eines Rätselblatts. */
export function puzzleLayout(def: LevelDef): PuzzleLayout {
  if (def.maxCards > MAX_SLOTS) throw new Error(`${def.id}: höchstens ${MAX_SLOTS} Felder passen aufs Blatt`);
  const w = def.grid[0].length, h = def.grid.length;
  const cell = Math.min(20, 120 / w, 80 / h);
  const board = { x: 14, y: 46, w: cell * w, h: cell * h, cell };
  const sx = PAGE.w - 12 - SLOT.cols * SLOT.w, sy = 46;
  const slots = Array.from({ length: def.maxCards }, (_, i) => ({
    x: sx + (i % SLOT.cols) * SLOT.w, y: sy + Math.floor(i / SLOT.cols) * SLOT.h, w: SLOT.w, h: SLOT.h
  }));
  return {
    board,
    slots,
    levelMarker: { x: 112, y: 140, w: LEVEL_MARKER, h: LEVEL_MARKER },
    legend: { x: 30, y: 134, w: 76, h: 40 }
  };
}

/** Zusammensetzung des Kartenbogens: 36 Karten, 9 × 4. */
export const CARD_SHEET: { kind: CardKind; count: number }[] = [
  { kind: 'move', count: 16 }, { kind: 'turnL', count: 8 }, { kind: 'turnR', count: 8 }, { kind: 'pick', count: 4 }
];
export const CARD_GRID = { cols: 9, rows: 4 } as const;
