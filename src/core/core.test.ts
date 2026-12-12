import { describe, expect, it } from 'vitest';
import { INTRO_BASICS, TUTORIAL } from '../content/tutorial';
import { WORLD1 } from '../content/world1';
import { cardsToProgram, fromCode } from './cards';
import { parseLevelId } from './codes';
import { parseLevel } from './level';
import { simulate } from './interpreter';
import { minCards } from './solver';
import type { Program } from './types';

const lvl = (grid: string[], dir: 'E' | 'S' | 'W' | 'N' = 'E') =>
  parseLevel({ id: 't', title: '', story: '', grid, dir, cards: [], maxCards: 9, best: 0, solution: '' });

describe('Inhalte Welt 1 und Übungen der Einführung', () => {
  for (const def of [...WORLD1, ...TUTORIAL]) {
    const level = parseLevel(def);
    it(`${def.id}: Beispiellösung gewinnt`, () => {
      expect(simulate(level, cardsToProgram(fromCode(def.solution))).result.outcome).toBe('win');
    });
    it(`${def.id}: Bestwert stimmt und passt in die Leiste`, () => {
      expect(minCards(level)).toBe(def.best);
      expect(fromCode(def.solution).length).toBe(def.best);
      expect(def.maxCards).toBeGreaterThanOrEqual(def.best);
    });
    it(`${def.id}: Lösung nutzt nur erlaubte Karten`, () => {
      for (const c of fromCode(def.solution)) expect(def.cards).toContain(c);
    });
  }
});

describe('Übungen der Einführung', () => {
  it('Zusatzsätze gehören zu einem Schritt der Lösung; beim Abbiegen passt die Farbe', () => {
    for (const ex of INTRO_BASICS.exercises) {
      const steps = fromCode(ex.level.solution);
      for (const [i, note] of Object.entries(ex.notes ?? {})) {
        expect(Number(i)).toBeLessThan(steps.length);
        if (steps[Number(i)] === 'turnL') expect(note).toMatch(/orange/);
        if (steps[Number(i)] === 'turnR') expect(note).toMatch(/violett/);
      }
    }
  });
  it('übt links und rechts', () => {
    const all = INTRO_BASICS.exercises.flatMap((e) => fromCode(e.level.solution));
    expect(all).toContain('turnL');
    expect(all).toContain('turnR');
  });
  it('liegen ausserhalb der Welten: eigene IDs, kein Rätselcode', () => {
    for (const def of TUTORIAL) {
      expect(def.id).toMatch(/^t-\d\d$/);
      expect(WORLD1.some((w) => w.id === def.id)).toBe(false);
      expect(() => parseLevelId(def.id)).toThrow();
    }
  });
});

describe('Interpreter', () => {
  it('meldet Anstossen an einem Stein mit der richtigen Karte', () => {
    const { events, result } = simulate(lvl(['S#G']), cardsToProgram(fromCode('FF')));
    expect(result.outcome).toBe('bump');
    expect(events[0]).toEqual({ t: 'bump', src: 0 });
  });
  it('meldet Anstossen am Rand', () => {
    expect(simulate(lvl(['G..', 'S..'], 'W'), cardsToProgram(fromCode('F'))).result.outcome).toBe('bump');
  });
  it('gewinnt erst, wenn alle Äpfel gesammelt sind', () => {
    const l = lvl(['SaG']);
    const r = simulate(l, cardsToProgram(fromCode('FF'))).result;
    expect(r).toMatchObject({ outcome: 'end', atGoal: true, itemsLeft: 1 });
    expect(simulate(l, cardsToProgram(fromCode('FPF'))).result.outcome).toBe('win');
  });
  it('hält sofort beim Ziel an', () => {
    const { events } = simulate(lvl(['SG.']), cardsToProgram(fromCode('FFF')));
    expect(events.map((e) => e.t)).toEqual(['move', 'done']);
  });
  it('Apfel-Karte ohne Apfel ist harmlos', () => {
    const { events } = simulate(lvl(['S.G']), cardsToProgram(fromCode('PFF')));
    expect(events[0]).toMatchObject({ t: 'pick', ok: false });
  });
  it('kennt schon Schleife, Bedingung und Funktion (für Variante B)', () => {
    const prog: Program = {
      main: [{ op: 'repeat', times: 2, body: [{ op: 'call', fn: 'hop' }] }],
      fns: { hop: [{ op: 'if', cond: { kind: 'blocked' }, then: [{ op: 'turn', dir: 'R' }], else: [{ op: 'move' }] }] }
    };
    expect(simulate(lvl(['S.G']), prog).result.outcome).toBe('win');
  });
  it('stoppt Endlosschleifen freundlich', () => {
    const prog: Program = { main: [{ op: 'repeat', times: 1e6, body: [{ op: 'turn', dir: 'L' }] }], fns: {} };
    expect(simulate(lvl(['S.G']), prog).result.outcome).toBe('limit');
  });
});

describe('Level-Parser', () => {
  it('lehnt kaputte Raster ab', () => {
    expect(() => lvl(['S..', 'G.'])).toThrow(/Länge/);
    expect(() => lvl(['S..'])).toThrow(/Ziel/);
    expect(() => lvl(['SxG'])).toThrow(/unbekannt/);
  });
});
