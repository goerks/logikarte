import type { LevelDef } from '../core/level';
import { INTRO_JUMP, type Intro } from './tutorial';
import { WORLD1 } from './world1';
import { WORLD2 } from './world2';

/** Eine Welt auf der Weltkarte. `n` ist die Weltnummer in den Rätsel-IDs (`w<n>-NN`). */
export interface World {
  n: number;
  title: string;
  levels: LevelDef[];
  /** Einführung, die beim ersten Öffnen der Welt erscheint (Merker aus `intro.id`). */
  intro?: Intro;
}

/** Alle Welten in Spielreihenfolge. Die App, der Druck und der Scanner lesen von hier. */
export const WORLDS: World[] = [
  { n: 1, title: 'Die Wiese', levels: WORLD1 },
  { n: 2, title: 'Am Bach', levels: WORLD2, intro: INTRO_JUMP }
];

/** Alle Rätsel aller Welten, z.B. für Scanner und Direktaufruf `#w2-03`. */
export const ALL_LEVELS: LevelDef[] = WORLDS.flatMap((w) => w.levels);
