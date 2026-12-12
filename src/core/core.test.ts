import { describe, expect, it } from 'vitest';
import { INTRO_BASICS, INTRO_JUMP, INTROS, TUTORIAL } from '../content/tutorial';
import { ALL_LEVELS, WORLDS } from '../content/worlds';
import { WORLD1 } from '../content/world1';
import { WORLD2 } from '../content/world2';
import { cardsToProgram, fromCode } from './cards';
import { levelId, parseLevelId } from './codes';
import { free, inside, parseLevel } from './level';
import { simulate } from './interpreter';
import { minCards } from './solver';
import { countCards, overSupply, supplyOf } from './supply';
import type { Program } from './types';

const lvl = (grid: string[], dir: 'E' | 'S' | 'W' | 'N' = 'E') =>
  parseLevel({ id: 't', title: '', story: '', grid, dir, cards: [], maxCards: 9, best: 0, solution: '' });

describe('Inhalte aller Welten und Übungen der Einführungen', () => {
  for (const def of [...ALL_LEVELS, ...TUTORIAL]) {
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
    it(`${def.id}: hat einen Vorrat für jede erlaubte Karte, die Bestlösung passt hinein (M3e)`, () => {
      expect(def.supply).toBeDefined();
      for (const k of def.cards) expect(def.supply?.[k]).toBeDefined();
      const sup = supplyOf(def);
      const used = countCards(fromCode(def.solution));
      for (const k of def.cards) expect(sup[k]).toBeGreaterThanOrEqual(used[k]);
      expect(overSupply(def, fromCode(def.solution))).toEqual([]);
    });
  }
});

describe('Kartenvorrat ändert keinen Bestwert (Sterne bleiben gültig, M3e)', () => {
  // Bestwerte vor M3e, fest eingetragen. Ändert sich einer, verlieren Kinder Sterne.
  const BEST_BEFORE: Record<string, number> = {
    'w1-01': 3, 'w1-02': 6, 'w1-03': 8, 'w1-04': 6, 'w1-05': 10,
    'w2-01': 3, 'w2-02': 4, 'w2-03': 6, 'w2-04': 7, 'w2-05': 9,
    't-01': 2, 't-02': 3, 't-03': 3, 't-j1': 2
  };
  it('alle Rätsel und Übungen sind erfasst', () => {
    expect(Object.keys(BEST_BEFORE).sort()).toEqual([...ALL_LEVELS, ...TUTORIAL].map((d) => d.id).sort());
  });
  for (const def of [...ALL_LEVELS, ...TUTORIAL]) {
    it(`${def.id}: best wie vorher, mit und ohne Vorrat`, () => {
      const level = parseLevel(def);
      expect(def.best).toBe(BEST_BEFORE[def.id]);
      expect(minCards(level)).toBe(BEST_BEFORE[def.id]);
      expect(minCards(level, 40, def.cards, null)).toBe(BEST_BEFORE[def.id]);
    });
  }
  it('Welt 2 ist knapper: Hüpfen höchstens so oft, wie die Bestlösung es braucht', () => {
    for (const def of WORLD2) {
      expect(def.supply?.jump).toBe(countCards(fromCode(def.solution)).jump);
    }
  });
});

describe('Welten', () => {
  it('sind fortlaufend nummeriert, Rätsel-IDs passen zur Welt und laufen ohne Lücke', () => {
    WORLDS.forEach((w, i) => {
      expect(w.n).toBe(i + 1);
      w.levels.forEach((l, j) => expect(l.id).toBe(levelId({ world: w.n, n: j + 1 })));
    });
    expect(WORLDS.map((w) => w.levels)).toEqual([WORLD1, WORLD2]);
    expect(new Set(ALL_LEVELS.map((l) => l.id)).size).toBe(ALL_LEVELS.length);
  });
  it('Welt 2 hat 5 Rätsel und führt die Hüpf-Karte ein', () => {
    expect(WORLD2).toHaveLength(5);
    expect(WORLDS[1].intro).toBe(INTRO_JUMP);
    expect(WORLDS[0].intro).toBeUndefined();
  });
  it('Welt 1 kennt die Hüpf-Karte noch nicht', () => {
    for (const def of WORLD1) expect(def.cards).not.toContain('jump');
  });
});

describe('Welt 2 «Am Bach»', () => {
  for (const def of WORLD2) {
    it(`${def.id}: 3 Sterne nur mit der Hüpf-Karte`, () => {
      expect(def.cards).toContain('jump');
      expect(fromCode(def.solution)).toContain('jump');
      const without = minCards(parseLevel(def), 40, def.cards.filter((c) => c !== 'jump'));
      expect(without === -1 || without > def.best).toBe(true);
    });
    it(`${def.id}: passt aufs Papier (höchstens 6×4, höchstens 15 Karten)`, () => {
      const l = parseLevel(def);
      expect(l.w).toBeLessThanOrEqual(6);
      expect(l.h).toBeLessThanOrEqual(4);
      expect(def.maxCards).toBeLessThanOrEqual(15);
    });
  }
  it('Schwierigkeit steigt: Bestwerte streng steigend', () => {
    const best = WORLD2.map((d) => d.best);
    best.slice(1).forEach((b, i) => expect(b).toBeGreaterThan(best[i]));
  });
  it('2-5: der Umweg ohne Hüpfen passt in die Leiste und in den Vorrat (2 Sterne), ist aber länger', () => {
    const def = WORLD2[4];
    // minCards rechnet hier mit dem Vorrat des Rätsels (9× vor, 2× links): genau so viel braucht der Umweg.
    const without = minCards(parseLevel(def), 40, def.cards.filter((c) => c !== 'jump'));
    expect(without).toBeGreaterThan(def.best);
    expect(without).toBeLessThanOrEqual(def.maxCards);
    // Der Vorrat an Vorwärts-Karten ist bewusst so gross: mit 8× vor ginge der Umweg nicht mehr.
    expect(minCards(parseLevel(def), 40, def.cards.filter((c) => c !== 'jump'), { ...def.supply, move: 8 })).toBe(-1);
  });
  it('2-4: über den Apfel hüpfen lässt ihn liegen', () => {
    const l = parseLevel(WORLD2[3]);
    // Hüpft Pip vom Start über den Apfel und dann über den Bach, fehlt am Ende der Apfel.
    expect(simulate(l, cardsToProgram(fromCode('JJFRF'))).result).toMatchObject({ outcome: 'end', atGoal: true, itemsLeft: 1 });
    // Hüpft Pip direkt vom Apfel, landet er im Bach.
    expect(simulate(l, cardsToProgram(fromCode('FPJ'))).events[2]).toMatchObject({ t: 'splash', src: 2 });
  });
});

describe('Übungen der Einführung', () => {
  it('Einführungen haben eindeutige IDs, Seiten und Übungen', () => {
    expect(new Set(INTROS.map((i) => i.id)).size).toBe(INTROS.length);
    expect(INTRO_JUMP.id).toBe('huepfen');
    expect(INTRO_JUMP.pages).toHaveLength(2);
    expect(INTRO_JUMP.exercises.map((e) => e.level.id)).toEqual(['t-j1']);
    expect(fromCode(INTRO_JUMP.exercises[0].level.solution)).toContain('jump');
  });
  it('Zusatzsätze gehören zu einem Schritt der Lösung; beim Abbiegen passt die Farbe', () => {
    for (const ex of INTROS.flatMap((i) => i.exercises)) {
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
    expect(new Set(TUTORIAL.map((d) => d.id)).size).toBe(TUTORIAL.length);
    for (const def of TUTORIAL) {
      expect(def.id).toMatch(/^t-[a-z]?\d+$/);
      expect(ALL_LEVELS.some((w) => w.id === def.id)).toBe(false);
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
  it('kennt Wasser «~»: nicht frei, aber im Feld', () => {
    const l = lvl(['S~G']);
    expect([...l.water]).toEqual(['1,0']);
    expect(l.rocks.size).toBe(0);
    expect(free(l, { x: 1, y: 0 })).toBe(false);
    expect(inside(l, { x: 1, y: 0 })).toBe(true);
  });
});
