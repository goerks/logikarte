import type { LevelDef } from '../core/level';

/**
 * Einführungen als reine Daten (M3b): Bilderseiten und geführte Übungen.
 * Spätere Einführungen neuer Karten (z.B. Schleife) sind ein weiteres `Intro`-Objekt.
 * Übungen sind eigene Rätsel ausserhalb der Welten: kein Rätselcode, kein Marker,
 * nicht auf der Weltkarte, nicht im Druck, keine Sterne.
 */

/**
 * Bilder der Bildergeschichte; die Oberfläche zeichnet sie (src/ui/IntroScreen.tsx).
 * Hüpfkarte (M3d):
 *  - `jump`: Pip springt in einem Bogen über einen Stein (und daneben Wasser) auf die Wiese; Hüpf-Karte daneben.
 *  - `land`: links Pip landet im Wasser («platsch!», rot markiert), rechts Pip springt über einen Apfel,
 *    der Apfel bleibt liegen.
 */
export type IntroArt = 'pip' | 'cards' | 'bar' | 'table' | 'jump' | 'land';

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
        dir: 'E', cards: ['move'], maxCards: 5, supply: { move: 3 }, best: 2, solution: 'FF'
      },
      // Erste Begegnung mit dem Kartenvorrat (M3e): die Zahl auf dem Knopf ist eben kleiner geworden
      notes: { 1: 'Die Zahl zeigt, wie viele Karten du noch hast.' },
      winTitle: 'Super!', winText: 'So einfach ist das.'
    },
    {
      level: {
        id: 't-02', title: 'Nach links',
        story: 'Pip muss nach links abbiegen.',
        grid: ['.G..', 'S...', '....'],
        dir: 'E', cards: ['move', 'turnL', 'turnR'], maxCards: 5, supply: { move: 3, turnL: 2, turnR: 2 }, best: 3, solution: 'FLF'
      },
      notes: { 0: 'Pip muss abbiegen.', 1: LEFT },
      winTitle: 'Toll!', winText: 'Pip ist nach links abgebogen.'
    },
    {
      level: {
        id: 't-03', title: 'Nach rechts',
        story: 'Pip muss nach rechts abbiegen.',
        grid: ['....', 'S...', '.G..'],
        dir: 'E', cards: ['move', 'turnL', 'turnR'], maxCards: 5, supply: { move: 3, turnL: 2, turnR: 2 }, best: 3, solution: 'FRF'
      },
      notes: { 0: 'Jetzt geht es auf die andere Seite.', 1: RIGHT },
      winTitle: 'Prima!', winText: 'Jetzt kennst du links und rechts.'
    }
  ],
  doneText: 'Jetzt kannst du es alleine!'
};

/**
 * Einführung der Hüpf-Karte (M3d): einmal beim ersten Öffnen von Welt 2, über «Anleitung» wieder aufrufbar.
 * Merker im Speicher: logikarte.intro.huepfen.v1
 */
export const INTRO_JUMP: Intro = {
  id: 'huepfen',
  pages: [
    { title: 'Die Hüpf-Karte', text: 'Mit der Hüpf-Karte springt Pip zwei Felder weit. Er springt über Steine, Wasser und Wiese.', art: 'jump' },
    { title: 'Gut landen', text: 'Pip muss auf der Wiese landen. Im Wasser macht es platsch! Springt Pip über einen Apfel, bleibt der Apfel liegen.', art: 'land' }
  ],
  exercises: [
    {
      level: {
        id: 't-j1', title: 'Hopp!',
        story: 'Ein Stein liegt vor dem Stern. Pip hüpft darüber.',
        grid: ['....', 'S.#G', '....'],
        dir: 'E', cards: ['move', 'jump'], maxCards: 5, supply: { move: 3, jump: 2 }, best: 2, solution: 'FJ'
      },
      notes: { 0: 'Pip ist noch zu weit weg. Erst ein Schritt vor.', 1: 'Jetzt liegt der Stein direkt vor Pip. Nimm die Hüpf-Karte.' },
      winTitle: 'Super!', winText: 'Pip ist über den Stein gehüpft.'
    }
  ],
  doneText: 'Jetzt kann Pip hüpfen. Auf zum Bach!'
};

/** Alle Einführungen (für Tests und die Anleitung). */
export const INTROS: Intro[] = [INTRO_BASICS, INTRO_JUMP];

/** Alle Übungs-Rätsel (für Tests: Löserwert, ausserhalb der Welten). */
export const TUTORIAL: LevelDef[] = INTROS.flatMap((i) => i.exercises.map((e) => e.level));
