import { describe, expect, it } from 'vitest';
import { WORLD1 } from '../content/world1';
import { CARD, CARD_GRID, CARD_INSET, CARD_SHEET, CORNER, LEVEL_MARKER, MAX_SLOTS, PAGE, SLOT, cornerCenters, puzzleLayout, type Rect } from './layout';

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inPage = (r: Rect, m = 8) => r.x >= m && r.y >= m && r.x + r.w <= PAGE.w - m && r.y + r.h <= PAGE.h - m;
const corners: Rect[] = cornerCenters().map(([x, y]) => ({ x: x - CORNER.size / 2 - 2, y: y - CORNER.size / 2 - 2, w: CORNER.size + 4, h: CORNER.size + 4 }));

describe('Druck-Layout', () => {
  it('eine Karte passt in ein Feld der Programmleiste', () => {
    expect(SLOT.w).toBeGreaterThan(CARD.w);
    expect(SLOT.h).toBeGreaterThan(CARD.h);
  });

  it('der Kartenbogen hat genau so viele Karten wie Plätze', () => {
    expect(CARD_SHEET.reduce((s, c) => s + c.count, 0)).toBe(CARD_GRID.cols * CARD_GRID.rows);
    expect(CARD_GRID.cols * CARD.w).toBeLessThanOrEqual(PAGE.w - 20);
  });

  it('der Kartenmarker hat seinen weissen Ruherand innerhalb der Karte', () => {
    const cell = CARD.marker / 8;
    // zwischen farbigem Feld oben und Kartenrand unten, Rand mit Einzug und Strich eingerechnet
    expect((CARD.h - CARD_INSET - CARD.panel - CARD.marker) / 2).toBeGreaterThanOrEqual(cell);
    expect((CARD.w - 2 * CARD_INSET - CARD.marker) / 2).toBeGreaterThanOrEqual(cell);
  });

  for (const def of WORLD1) {
    it(`${def.id}: alle Teile liegen auf dem Blatt und überdecken sich nicht`, () => {
      expect(def.maxCards).toBeLessThanOrEqual(MAX_SLOTS);
      const L = puzzleLayout(def);
      const p = L.board.cell * 0.12, frame = { x: L.board.x - p, y: L.board.y - p, w: L.board.w + 2 * p, h: L.board.h + 2 * p };
      const parts: Rect[] = [frame, L.levelMarker, ...L.slots];
      for (const r of parts) expect(inPage(r)).toBe(true);
      for (const r of parts) for (const c of corners) expect(overlap(r, c)).toBe(false);
      for (const s of L.slots) {
        expect(overlap(s, frame)).toBe(false);
        expect(overlap(s, L.levelMarker)).toBe(false);
      }
      expect(overlap(frame, L.levelMarker)).toBe(false);
      expect(L.slots.length).toBe(def.maxCards);
      expect(L.levelMarker.w).toBe(LEVEL_MARKER);
    });
  }
});
