import { describe, expect, it } from 'vitest';
import { CODE, cardsToProgram, cardToStmt, fromCode } from './cards';
import { parseLevel } from './level';
import { simulate } from './interpreter';
import { minCards } from './solver';
import type { CardKind } from './types';

const ALL: CardKind[] = ['move', 'turnL', 'turnR', 'pick', 'jump'];
const lvl = (grid: string[], dir: 'E' | 'S' | 'W' | 'N' = 'E', cards: CardKind[] = ALL) =>
  parseLevel({ id: 't', title: '', story: '', grid, dir, cards, maxCards: 15, best: 0, solution: '' });
const play = (grid: string[], code: string, dir: 'E' | 'S' | 'W' | 'N' = 'E') =>
  simulate(lvl(grid, dir), cardsToProgram(fromCode(code)));

describe('Hüpf-Karte: Kartencode und Programmbaum', () => {
  it('hat den Code J und wird zu op jump mit Herkunft', () => {
    expect(CODE.jump).toBe('J');
    expect(fromCode('FJ')).toEqual(['move', 'jump']);
    expect(cardToStmt('jump', 3)).toEqual({ op: 'jump', src: 3 });
  });
});

describe('Hüpfen: Regeln im Interpreter', () => {
  it('springt über einen Stein und meldet von, über, nach', () => {
    const { events, result } = play(['S#G'], 'J');
    expect(events[0]).toEqual({ t: 'jump', from: { x: 0, y: 0 }, over: { x: 1, y: 0 }, to: { x: 2, y: 0 }, src: 0 });
    expect(result.outcome).toBe('win');
  });
  it('springt über Wasser', () => {
    expect(play(['S~G'], 'J').result.outcome).toBe('win');
  });
  it('springt über Wiese (zwei Felder weit)', () => {
    const { events } = play(['S...G'], 'JJ');
    expect(events.map((e) => e.t)).toEqual(['jump', 'jump', 'done']);
    expect(events[1]).toMatchObject({ t: 'jump', to: { x: 4, y: 0 } });
  });
  it('lässt einen übersprungenen Apfel liegen', () => {
    const r = play(['Sa.', '..G'], 'JRF').result;
    expect(r).toMatchObject({ outcome: 'end', atGoal: true, itemsLeft: 1 });
  });
  it('kann auf einem Apfel landen und ihn dann aufheben', () => {
    expect(play(['S.a', '..G'], 'JPRF').result.outcome).toBe('win');
  });
  it('gewinnt nicht beim Überspringen des Sterns', () => {
    const { events, result } = play(['SG.'], 'J');
    expect(events[0]).toMatchObject({ t: 'jump', to: { x: 2, y: 0 } });
    expect(result).toMatchObject({ outcome: 'end', atGoal: false });
  });
  it('Landung im Wasser: platsch, Pip bleibt stehen, Programm hält, Karte markiert', () => {
    const { events, result } = play(['S..~G'], 'FJF');
    expect(events[1]).toEqual({ t: 'splash', from: { x: 1, y: 0 }, over: { x: 2, y: 0 }, to: { x: 3, y: 0 }, src: 1 });
    expect(events.map((e) => e.t)).toEqual(['move', 'splash', 'done']);
    expect(result.outcome).toBe('bump');
  });
  it('Landung auf einem Stein: Anstossen mit Sprungweg, nicht am Rand', () => {
    const { events, result } = play(['S.#G'], 'JF');
    expect(events[0]).toEqual({ t: 'bump', src: 0, jump: { from: { x: 0, y: 0 }, over: { x: 1, y: 0 }, to: { x: 2, y: 0 }, edge: false } });
    expect(result.outcome).toBe('bump');
  });
  it('Landung ausserhalb des Felds: Anstossen am Rand', () => {
    const { events, result } = play(['G..', '.S.'], 'J', 'S');
    expect(events[0]).toMatchObject({ t: 'bump', src: 0, jump: { over: { x: 1, y: 2 }, to: { x: 1, y: 3 }, edge: true } });
    expect(result.outcome).toBe('bump');
  });
  it('Hüpfen direkt am Rand (das übersprungene Feld liegt schon draussen)', () => {
    const { events } = play(['G.S'], 'J');
    expect(events[0]).toMatchObject({ t: 'bump', jump: { over: { x: 3, y: 0 }, to: { x: 4, y: 0 }, edge: true } });
  });
  it('Laufen ins Wasser ist Anstossen wie bei einem Stein (ohne Sprungweg)', () => {
    const { events, result } = play(['S~G'], 'F');
    expect(events[0]).toEqual({ t: 'bump', src: 0 });
    expect(result.outcome).toBe('bump');
  });
  it('zusammen mit Drehen: hüpft in die neue Blickrichtung', () => {
    const { events, result } = play(['S..', '~..', 'G..'], 'RJ');
    expect(events[1]).toMatchObject({ t: 'jump', from: { x: 0, y: 0 }, over: { x: 0, y: 1 }, to: { x: 0, y: 2 } });
    expect(result.outcome).toBe('win');
    expect(play(['..G', '.~~', 'S..'], 'JLJ', 'E').result.outcome).toBe('win');
  });
});

describe('Hüpfen: Löser', () => {
  it('kennt Hüpfen über Stein und Wasser', () => {
    expect(minCards(lvl(['S#G']))).toBe(1);
    expect(minCards(lvl(['S~.G']))).toBe(2);
  });
  it('landet nie im Wasser oder auf einem Stein', () => {
    expect(minCards(lvl(['S~~G']))).toBe(-1); // zwei Felder Wasser sind zu breit
    expect(minCards(lvl(['S~#G']))).toBe(-1); // Landung auf dem Stein geht nicht
  });
  it('nutzt nur erlaubte Karten (Standard: cards des Levels)', () => {
    const l = lvl(['S..', '#..', 'G..'], 'S', ['move', 'turnL', 'turnR']);
    expect(minCards(l)).toBe(7); // ohne Hüpfen: um den Stein herum (LFRFFRF)
    expect(minCards(l, 40, ALL)).toBe(1);
  });
  it('hüpft über einen Apfel, ohne ihn zu sammeln', () => {
    expect(minCards(lvl(['Sa.G']))).toBe(3); // F P J: der Apfel muss aufgehoben werden, JF reicht nicht
  });
});
