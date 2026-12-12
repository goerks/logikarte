import { describe, expect, it } from 'vitest';
import { fromCode } from './cards';
import { parseLevel, type LevelDef } from './level';
import { minCards } from './solver';
import { CARD_KINDS, countCards, overSupply, remaining, supplyOf } from './supply';

const def = (over: Partial<LevelDef> = {}): LevelDef => ({
  id: 't', title: '', story: '', grid: ['S.G'], dir: 'E', cards: ['move', 'turnL', 'turnR'],
  maxCards: 9, best: 2, solution: 'FF', ...over
});

describe('Kartenvorrat: Hilfsfunktionen', () => {
  it('supplyOf: ohne Vorrat sind erlaubte Arten unbegrenzt, andere 0', () => {
    expect(supplyOf(def())).toEqual({ move: Infinity, turnL: Infinity, turnR: Infinity, pick: 0, jump: 0 });
  });
  it('supplyOf: Vorrat gilt pro Art, fehlende erlaubte Arten bleiben unbegrenzt', () => {
    expect(supplyOf(def({ supply: { move: 4, turnL: 1 } })))
      .toEqual({ move: 4, turnL: 1, turnR: Infinity, pick: 0, jump: 0 });
  });
  it('countCards zählt jede Art', () => {
    expect(countCards(fromCode('FFLJF'))).toEqual({ move: 3, turnL: 1, turnR: 0, pick: 0, jump: 1 });
  });
  it('remaining: Restzahl pro Art, nie unter 0', () => {
    const d = def({ supply: { move: 4, turnL: 1 } });
    expect(remaining(d, [])).toEqual({ move: 4, turnL: 1, turnR: Infinity, pick: 0, jump: 0 });
    expect(remaining(d, fromCode('FFLL'))).toEqual({ move: 2, turnL: 0, turnR: Infinity, pick: 0, jump: 0 });
  });
  it('overSupply: nennt überzogene Arten mit gelegt, Vorrat und Überzug', () => {
    const d = def({ supply: { move: 2, turnL: 1 } });
    expect(overSupply(d, fromCode('FFL'))).toEqual([]);
    expect(overSupply(d, fromCode('FFFLLR'))).toEqual([
      { kind: 'move', used: 3, max: 2, over: 1 },
      { kind: 'turnL', used: 2, max: 1, over: 1 }
    ]);
  });
  it('overSupply: nicht erlaubte Karten zählen nicht (dafür gibt es «nicht erlaubt»)', () => {
    expect(overSupply(def({ supply: { move: 2 } }), fromCode('JJP'))).toEqual([]);
  });
  it('CARD_KINDS kennt alle Karten', () => {
    expect(CARD_KINDS).toEqual(['move', 'turnL', 'turnR', 'pick', 'jump']);
  });
});

describe('Kartenvorrat: Prüfung beim Laden', () => {
  it('nimmt gültigen Vorrat an', () => {
    expect(parseLevel(def({ supply: { move: 2, turnR: 1 } })).def.supply).toEqual({ move: 2, turnR: 1 });
  });
  it('lehnt Vorrat für nicht erlaubte Karten ab', () => {
    expect(() => parseLevel(def({ supply: { jump: 1 } }))).toThrow(/nicht erlaubte Karte «jump»/);
  });
  it('lehnt unbekannte Karten ab', () => {
    expect(() => parseLevel(def({ supply: { fly: 1 } as never }))).toThrow(/unbekannte Karte «fly»/);
  });
  it('lehnt Anzahlen unter 1 und Bruchzahlen ab', () => {
    expect(() => parseLevel(def({ supply: { move: 0 } }))).toThrow(/ab 1/);
    expect(() => parseLevel(def({ supply: { move: 1.5 } }))).toThrow(/ab 1/);
    expect(() => parseLevel(def({ supply: { move: -1 } }))).toThrow(/ab 1/);
  });
});

describe('Kartenvorrat: Löser', () => {
  // Stein in der Mitte: hüpfen (FJ…) oder ringsherum laufen.
  const grid = ['.....', 'S.#.G', '.....'];
  const base = def({ grid, cards: ['move', 'turnL', 'turnR', 'jump'] });
  it('ohne Vorrat: kürzester Weg mit Hüpfen', () => {
    expect(minCards(parseLevel(base))).toBe(3); // F J F
  });
  it('rechnet mit dem Vorrat des Levels', () => {
    expect(minCards(parseLevel({ ...base, supply: { move: 1 } }))).toBe(-1); // F J F braucht 2× vor
    expect(minCards(parseLevel({ ...base, supply: { jump: 1 } }))).toBe(3);
  });
  it('ohne Hüpf-Karte im Vorrat (nicht erlaubt) läuft Pip herum', () => {
    expect(minCards(parseLevel({ ...base, cards: ['move', 'turnL', 'turnR'] }))).toBe(9); // L F R F F F F R F
  });
  it('knappe Drehkarten erzwingen einen anderen oder keinen Weg', () => {
    const l = parseLevel({ ...base, cards: ['move', 'turnL', 'turnR'] });
    expect(minCards(l, 40, l.def.cards, { turnR: 1 })).toBe(9); // R F L F F F F L F (gespiegelt)
    expect(minCards(l, 40, l.def.cards, { turnL: 1, turnR: 1 })).toBe(-1);
  });
  it('Vorrat lässt sich übersteuern: null = ohne Vorrat', () => {
    const l = parseLevel({ ...base, supply: { move: 1 } });
    expect(minCards(l, 40, l.def.cards, null)).toBe(3);
  });
  it('Vorrat nur für nicht übergebene Karten stört nicht', () => {
    const l = parseLevel({ ...base, supply: { jump: 1 } });
    expect(minCards(l, 40, ['move', 'turnL', 'turnR'])).toBe(9);
  });
});
