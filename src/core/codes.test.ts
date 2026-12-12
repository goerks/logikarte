/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_LEVELS } from '../content/worlds';
import { APRILTAG_36H11 } from './apriltag36h11';
import { CARD_MARKER, CORNER_MARKERS, LAY_CORNER_MARKERS, decodeGrid, levelMarker, markerGrid, markerMeaning, parseLevelId, puzzleCode } from './codes';

describe('Marker-Codes', () => {
  it('stimmen mit dem Wörterbuch der Scan-Bibliothek überein', () => {
    const src = readFileSync('node_modules/js-aruco2/src/dictionaries/apriltag_36h11.js', 'utf8');
    const lib = (src.match(/0x[0-9a-f]+/g) ?? []).map((h) => parseInt(h, 16));
    expect(APRILTAG_36H11).toEqual(lib.slice(0, APRILTAG_36H11.length));
  });

  it('jeder Marker lässt sich in jeder Drehung eindeutig zurücklesen', () => {
    for (let m = 0; m < APRILTAG_36H11.length; m++) {
      let g = markerGrid(m);
      for (let r = 0; r < 4; r++) {
        expect(decodeGrid(g)?.marker).toBe(m);
        g = g[0].map((_, i) => g.map((row) => row[i]).reverse());
      }
    }
  });

  it('Ecken, Karten und Rätsel überschneiden sich nicht', () => {
    const used = [...CORNER_MARKERS, ...LAY_CORNER_MARKERS, ...Object.values(CARD_MARKER), ...ALL_LEVELS.map((l) => levelMarker(l.id))];
    expect(new Set(used).size).toBe(used.length);
  });

  it('jedes Rätsel hat einen eindeutigen Marker und Code, und beide führen zurück', () => {
    for (const l of ALL_LEVELS) {
      expect(markerMeaning(levelMarker(l.id))).toEqual({ kind: 'level', id: l.id });
    }
    expect(new Set(ALL_LEVELS.map((l) => puzzleCode(l.id))).size).toBe(ALL_LEVELS.length);
    expect(puzzleCode('w2-05')).toBe('2-5');
    expect(levelMarker('w2-05')).toBe(56);
    expect(puzzleCode('w1-03')).toBe('1-3');
    expect(levelMarker('w1-01')).toBe(32);
    expect(levelMarker('w2-01')).toBe(52);
  });

  it('Kartenmarker bedeuten die richtige Karte', () => {
    for (const [card, m] of Object.entries(CARD_MARKER)) expect(markerMeaning(m)).toEqual({ kind: 'card', card });
    expect(markerMeaning(5)).toEqual({ kind: 'layCorner', index: 1 });
    for (let m = 4; m <= 7; m++) expect(markerMeaning(m)).toEqual({ kind: 'layCorner', index: m - 4 });
    expect(CARD_MARKER.jump).toBe(12);
    expect(markerMeaning(12)).toEqual({ kind: 'card', card: 'jump' });
    expect(markerMeaning(13)).toEqual({ kind: 'unknown' });
  });

  it('lehnt ungültige Rätsel-IDs ab', () => {
    expect(() => parseLevelId('welt1')).toThrow();
    expect(() => parseLevelId('w1-21')).toThrow();
  });
});
