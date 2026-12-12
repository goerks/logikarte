import type { LevelDef } from './level';
import type { CardKind } from './types';

/** Alle Kartenarten in fester Reihenfolge (wie in der App und auf der Aufgabenkarte). */
export const CARD_KINDS: readonly CardKind[] = ['move', 'turnL', 'turnR', 'pick', 'jump'];

/**
 * Kartenvorrat eines Rätsels (M3e): wie viele Karten jeder Art höchstens gelegt werden dürfen.
 * Fehlt eine erlaubte Art, ist sie unbegrenzt (nur durch `maxCards` beschränkt).
 */
export type Supply = Partial<Record<CardKind, number>>;

/** Eine überzogene Kartenart: gelegt `used`, im Vorrat nur `max`, also `over` zu viel. */
export interface Overdraw { kind: CardKind; used: number; max: number; over: number }

/**
 * Voller Vorrat: für jede Kartenart die Höchstzahl. Nicht erlaubte Arten 0,
 * erlaubte ohne Angabe `Infinity` (dann gilt nur `maxCards`).
 */
export function supplyOf(def: Pick<LevelDef, 'cards' | 'supply'>): Record<CardKind, number> {
  const out = {} as Record<CardKind, number>;
  for (const k of CARD_KINDS) out[k] = def.cards.includes(k) ? (def.supply?.[k] ?? Infinity) : 0;
  return out;
}

/** Wie oft jede Kartenart in einer Reihe vorkommt. */
export function countCards(cards: readonly CardKind[]): Record<CardKind, number> {
  const out = Object.fromEntries(CARD_KINDS.map((k) => [k, 0])) as Record<CardKind, number>;
  for (const c of cards) out[c]++;
  return out;
}

/** Wie viele Karten jeder Art noch übrig sind (nie unter 0; `Infinity` bei unbegrenzt). */
export function remaining(def: Pick<LevelDef, 'cards' | 'supply'>, cards: readonly CardKind[]): Record<CardKind, number> {
  const sup = supplyOf(def);
  const used = countCards(cards);
  const out = {} as Record<CardKind, number>;
  for (const k of CARD_KINDS) out[k] = Math.max(0, sup[k] - used[k]);
  return out;
}

/**
 * Welche erlaubten Kartenarten öfter gelegt wurden, als der Vorrat hergibt (Reihenfolge wie `CARD_KINDS`).
 * Nicht erlaubte Arten zählen hier nicht; die meldet die Prüfung «nicht erlaubt» separat.
 */
export function overSupply(def: Pick<LevelDef, 'cards' | 'supply'>, cards: readonly CardKind[]): Overdraw[] {
  const sup = supplyOf(def);
  const used = countCards(cards);
  return CARD_KINDS.filter((k) => def.cards.includes(k) && used[k] > sup[k])
    .map((k) => ({ kind: k, used: used[k], max: sup[k], over: used[k] - sup[k] }));
}

/** Prüft einen Vorrat beim Laden: nur erlaubte Arten, ganze Zahlen ab 1. Wirft mit Rätsel-ID. */
export function checkSupply(def: Pick<LevelDef, 'id' | 'cards' | 'supply'>): void {
  if (!def.supply) return;
  for (const [k, n] of Object.entries(def.supply) as [string, number | undefined][]) {
    if (!CARD_KINDS.includes(k as CardKind)) throw new Error(`${def.id}: Vorrat für unbekannte Karte «${k}»`);
    if (!def.cards.includes(k as CardKind)) throw new Error(`${def.id}: Vorrat für nicht erlaubte Karte «${k}»`);
    if (n === undefined || !Number.isInteger(n) || n < 1) throw new Error(`${def.id}: Vorrat für «${k}» muss eine ganze Zahl ab 1 sein`);
  }
}
