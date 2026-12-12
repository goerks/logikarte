import type { LevelDef } from '../core/level';

/** Welt 1: Die Wiese. Stufe 1 (Abfolge) mit ersten Drehungen und Äpfeln. */
export const WORLD1: LevelDef[] = [
  {
    id: 'w1-01', title: 'Los geht’s',
    story: 'Pip möchte zum Stern. Lege so viele Vorwärts-Karten, wie Pip Schritte braucht.',
    grid: ['......', '......', 'S..G..', '......'],
    dir: 'E', cards: ['move'], maxCards: 6, supply: { move: 5 }, best: 3, solution: 'FFF'
  },
  {
    id: 'w1-02', title: 'Um die Ecke',
    story: 'Der Stern liegt oben. Pip muss sich einmal nach links drehen. Links und rechts sind von Pip aus gesehen: Der orange Pfeil zeigt Pips linke Seite.',
    grid: ['...G..', '......', 'S.....', '......'],
    dir: 'E', cards: ['move', 'turnL', 'turnR'], maxCards: 9, supply: { move: 7, turnL: 2, turnR: 2 }, best: 6, solution: 'FFFLFF'
  },
  {
    id: 'w1-03', title: 'Steine im Weg',
    story: 'Steine kann Pip nicht übersteigen. Finde einen Weg drum herum.',
    grid: ['S.#...', '.##...', '......', '...G..'],
    dir: 'E', cards: ['move', 'turnL', 'turnR'], maxCards: 11, supply: { move: 8, turnL: 2, turnR: 2 }, best: 8, solution: 'RFFFLFFF'
  },
  {
    id: 'w1-04', title: 'Ein Apfel für Pip',
    story: 'Pip hat Hunger. Mit der Sammel-Karte hebt Pip den Apfel auf, wenn er genau darauf steht.',
    grid: ['......', '......', 'S.a..G', '......'],
    dir: 'E', cards: ['move', 'turnL', 'turnR', 'pick'], maxCards: 9, supply: { move: 7, turnL: 1, turnR: 1, pick: 2 }, best: 6, solution: 'FFPFFF'
  },
  {
    id: 'w1-05', title: 'Apfel hinter dem Stein',
    story: 'Zuerst den Apfel holen, dann zum Stern. Der Stein steht genau dazwischen.',
    grid: ['......', '..a...', 'S.#.G.', '......'],
    dir: 'E', cards: ['move', 'turnL', 'turnR', 'pick'], maxCards: 13, supply: { move: 8, turnL: 2, turnR: 3, pick: 2 }, best: 10, solution: 'FLFRFPFFRF'
  }
];
