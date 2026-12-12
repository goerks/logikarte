import type { LevelDef } from '../core/level';

/**
 * Geführte Übungen der Einführung (M3b). Eigene Rätsel ausserhalb der Welten:
 * kein Rätselcode, kein Marker, nicht auf der Weltkarte, nicht im Druck, keine Sterne.
 */
export const TUTORIAL: LevelDef[] = [
  {
    id: 't-01', title: 'Zwei Schritte',
    story: 'Pip steht zwei Felder vor dem Stern.',
    grid: ['....', 'S.G.', '....'],
    dir: 'E', cards: ['move'], maxCards: 5, best: 2, solution: 'FF'
  },
  {
    id: 't-02', title: 'Abbiegen',
    story: 'Pip muss abbiegen.',
    grid: ['.G..', 'S...', '....'],
    dir: 'E', cards: ['move', 'turnL', 'turnR'], maxCards: 5, best: 3, solution: 'FLF'
  }
];
