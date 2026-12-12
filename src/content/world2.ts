import type { LevelDef } from '../core/level';

/**
 * Welt 2: Am Bach (M3d). Neu ist genau eine Karte: hüpfen (zwei Felder weit, über Stein, Wasser,
 * Apfel oder Wiese; landen nur auf freiem Feld). Neu im Raster: `~` Wasser.
 * Jedes Rätsel braucht die Hüpf-Karte für 3 Sterne (Test in core.test.ts).
 */
export const WORLD2: LevelDef[] = [
  {
    id: 'w2-01', title: 'Der Stein im Weg',
    story: 'Ein grosser Stein liegt auf dem Weg. Mit der Hüpf-Karte springt Pip darüber. Aber erst, wenn der Stein direkt vor ihm liegt!',
    grid: ['......', '......', 'S.#.G.', '......'],
    dir: 'E', cards: ['move', 'jump'], maxCards: 6, supply: { move: 3, jump: 1 }, best: 3, solution: 'FJF'
  },
  {
    id: 'w2-02', title: 'Über den Bach',
    story: 'Der Stern liegt am anderen Ufer. Pip kann nicht schwimmen, aber er kann über den Bach hüpfen. Pass auf, dass er nicht ins Wasser springt!',
    grid: ['S.~...', '..~G..', '..~...', '..~...'],
    dir: 'E', cards: ['move', 'turnL', 'turnR', 'jump'], maxCards: 7, supply: { move: 3, turnL: 1, turnR: 1, jump: 1 }, best: 4, solution: 'FJRF'
  },
  {
    id: 'w2-03', title: 'Hüpfen und abbiegen',
    story: 'Erst über den Stein, dann über den Bach. Wo muss Pip abbiegen?',
    grid: ['....G.', '~~~~~~', '..#...', 'S.#...'],
    dir: 'E', cards: ['move', 'turnL', 'turnR', 'jump'], maxCards: 9, supply: { move: 3, turnL: 1, turnR: 1, jump: 2 }, best: 6, solution: 'FJFLFJ'
  },
  {
    id: 'w2-04', title: 'Apfel am Bach',
    story: 'Am Ufer liegt ein Apfel. Springt Pip darüber, bleibt der Apfel liegen. Hole ihn zuerst, dann geht es über den Bach.',
    grid: ['...~..', 'Sa.~..', '...~.G', '...~..'],
    dir: 'E', cards: ['move', 'turnL', 'turnR', 'pick', 'jump'], maxCards: 10, supply: { move: 4, turnL: 1, turnR: 1, pick: 1, jump: 1 }, best: 7, solution: 'FPFJFRF'
  },
  {
    id: 'w2-05', title: 'Der lange Weg',
    story: 'Unten führt ein Weg um den Bach herum. Das ist weit! Findest du einen kürzeren Weg? Vergiss den Apfel nicht.',
    grid: ['S..~..', '.a.~..', '...~.G', '......'],
    dir: 'E', cards: ['move', 'turnL', 'turnR', 'pick', 'jump'], maxCards: 13, supply: { move: 9, turnL: 2, turnR: 1, pick: 1, jump: 1 }, best: 9, solution: 'FRFPFLFJF'
  }
];
