import type { LevelDef } from '../core/level';

/**
 * Einführungen als reine Daten (M3b): Bilderseiten und geführte Übungen.
 * Spätere Einführungen neuer Karten (z.B. Schleife) sind ein weiteres `Intro`-Objekt.
 * Übungen sind eigene Rätsel ausserhalb der Welten: kein Rätselcode, kein Marker,
 * nicht auf der Weltkarte, nicht im Druck, keine Sterne.
 */

/** Bilder der Bildergeschichte; die Oberfläche zeichnet sie (src/ui/IntroScreen.tsx). */
export type IntroArt = 'pip' | 'cards' | 'bar' | 'table';

export interface IntroPage { title: string; text: string; art: IntroArt }

export interface IntroExercise {
  /** Die Beispiellösung ist zugleich die geführte Kartenfolge. */
  level: LevelDef;
  /** Zusätzlicher Satz vor einem Schritt (Index in der Lösung). */
  notes?: Partial<Record<number, string>>;
  winTitle: string;
  winText: string;
}

export interface Intro {
  /** Bestimmt den Merker im Speicher (src/store/intro.ts). */
  id: string;
  pages: IntroPage[];
  exercises: IntroExercise[];
  doneText: string;
}

const LEFT = 'Links und rechts sind aus Pips Sicht. Schau auf den orangen Punkt: Dort ist links.';
const RIGHT = 'Schau auf den violetten Punkt: Dort ist rechts.';

/** Erste Einführung beim ersten Start: Pip, Karten, Leiste, Los, links und rechts. */
export const INTRO_BASICS: Intro = {
  id: 'grundlagen',
  pages: [
    { title: 'Pip', text: 'Das ist Pip, der Igel. Pip will zum Stern.', art: 'pip' },
    { title: 'Die Karten', text: 'Pip läuft nur, wenn du ihm Karten gibst.', art: 'cards' },
    { title: 'Leiste und Los', text: 'Lege Karten in die Leiste. Dann tippe auf Los.', art: 'bar' },
    { title: 'Am Tisch', text: 'Am Tisch geht das auch: Aufgabenkarte und Karten aufs Legeblatt legen und mit Foto zeigen.', art: 'table' }
  ],
  exercises: [
    {
      level: {
        id: 't-01', title: 'Zwei Schritte',
        story: 'Pip steht zwei Felder vor dem Stern.',
        grid: ['....', 'S.G.', '....'],
        dir: 'E', cards: ['move'], maxCards: 5, best: 2, solution: 'FF'
      },
      winTitle: 'Super!', winText: 'So einfach ist das.'
    },
    {
      level: {
        id: 't-02', title: 'Nach links',
        story: 'Pip muss nach links abbiegen.',
        grid: ['.G..', 'S...', '....'],
        dir: 'E', cards: ['move', 'turnL', 'turnR'], maxCards: 5, best: 3, solution: 'FLF'
      },
      notes: { 0: 'Pip muss abbiegen.', 1: LEFT },
      winTitle: 'Toll!', winText: 'Pip ist nach links abgebogen.'
    },
    {
      level: {
        id: 't-03', title: 'Nach rechts',
        story: 'Pip muss nach rechts abbiegen.',
        grid: ['....', 'S...', '.G..'],
        dir: 'E', cards: ['move', 'turnL', 'turnR'], maxCards: 5, best: 3, solution: 'FRF'
      },
      notes: { 0: 'Jetzt geht es auf die andere Seite.', 1: RIGHT },
      winTitle: 'Prima!', winText: 'Jetzt kennst du links und rechts.'
    }
  ],
  doneText: 'Jetzt kannst du es alleine!'
};

/** Alle Übungs-Rätsel (für Tests: Löserwert, ausserhalb der Welten). */
export const TUTORIAL: LevelDef[] = INTRO_BASICS.exercises.map((e) => e.level);
