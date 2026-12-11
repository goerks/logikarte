import { describe, expect, it } from 'vitest';
import type { CardKind } from '../core/types';
import type { ScanResult, SlotRead } from './types';
import { vote } from './vote';

const R = (levelId: string | null, cells: (CardKind | '?' | null)[]): ScanResult => ({
  levelId, warnings: [], corners: [[0, 0], [1, 0], [1, 1], [0, 1]], ms: 10,
  slots: cells.map((c): SlotRead => (c === null ? null : { card: c, confidence: c === '?' ? 0 : 1 }))
});
const cards = (r: ScanResult) => r.slots.map((s) => (s === null ? null : s.card));

describe('Mehrheitsentscheid', () => {
  it('drei gleiche Bilder ergeben dasselbe', () => {
    const r = vote([R('w1-02', ['move', 'turnL', null]), R('w1-02', ['move', 'turnL', null]), R('w1-02', ['move', 'turnL', null])]);
    expect(r.levelId).toBe('w1-02');
    expect(cards(r)).toEqual(['move', 'turnL', null]);
    expect(r.ms).toBe(30);
  });

  it('ein unsicheres oder fehlendes Feld wird von der Mehrheit überstimmt', () => {
    const r = vote([R('w1-02', ['move', '?', null]), R('w1-02', ['move', 'turnL', null]), R('w1-02', ['move', 'turnL', null])]);
    expect(cards(r)).toEqual(['move', 'turnL', null]);
    const s = vote([R('w1-02', ['move', null]), R('w1-02', ['move', 'pick']), R('w1-02', ['move', 'pick'])]);
    expect(cards(s)).toEqual(['move', 'pick']);
    const t = vote([R('w1-02', [null]), R('w1-02', [null]), R('w1-02', ['pick'])]);
    expect(cards(t)).toEqual(['?']); // Mehrheit «leer», aber ein Bild sieht eine Karte: lieber nachfragen
  });

  it('widersprechen sich Karten, gibt es «?» – auch bei Mehrheit', () => {
    const r = vote([R('w1-02', ['move']), R('w1-02', ['turnL']), R('w1-02', ['move'])]);
    expect(cards(r)).toEqual(['?']);
  });

  it('ohne absolute Mehrheit «?»', () => {
    const r = vote([R('w1-02', ['move']), R('w1-02', ['?']), R('w1-02', [null]), R('w1-02', ['move'])]);
    expect(cards(r)).toEqual(['?']);
  });

  it('Bilder eines anderen Rätsels oder ohne Felder zählen nicht', () => {
    const r = vote([R('w1-02', ['move', 'turnR']), R('w1-03', ['pick', 'pick']), R(null, []), R('w1-02', ['move', 'turnR'])]);
    expect(r.levelId).toBe('w1-02');
    expect(cards(r)).toEqual(['move', 'turnR']);
  });

  it('Gleichstand zwischen zwei Rätseln: nicht raten; gar nichts erkannt: letztes Bild', () => {
    const a = R('w1-02', ['move']), b = R('w1-03', ['pick']);
    expect(vote([a, b])).toMatchObject({ levelId: null, slots: [], warnings: [{ kind: 'noLevel' }] });
    expect(vote([]).warnings).toEqual([{ kind: 'noSheet' }]);
    expect(vote([R(null, [])]).levelId).toBeNull();
  });
});
