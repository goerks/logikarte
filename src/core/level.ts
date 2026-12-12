import { checkSupply, type Supply } from './supply';
import { key, type CardKind, type Dir, type Pos } from './types';

/**
 * Ein Level, wie es in den Inhaltsdateien steht.
 * Raster: `.` Wiese, `#` Stein, `~` Wasser (ab M3d), `S` Start, `G` Ziel (Stern), `a` Apfel.
 * Auf Stein und Wasser kann Pip weder laufen noch landen; überspringen (Hüpfen) darf er beides.
 */
export interface LevelDef {
  id: string;
  title: string;
  story: string;
  grid: string[];
  dir: 'E' | 'S' | 'W' | 'N';
  cards: CardKind[];
  maxCards: number;
  /**
   * Kartenvorrat (M3e): höchstens so viele Karten dieser Art, z.B. `{ move: 5, jump: 1 }`.
   * Nur für Arten aus `cards`, ganze Zahlen ab 1. Fehlt eine Art (oder der ganze Vorrat), ist sie unbegrenzt
   * bis `maxCards`. Der Löser rechnet mit dem Vorrat; `best` ist der Löserwert unter dem Vorrat.
   */
  supply?: Supply;
  /** Kleinste mögliche Anzahl Karten (wird im Test nachgerechnet). */
  best: number;
  /** Eine Beispiellösung als Kartencode, z.B. "FFLF". */
  solution: string;
}

export interface Level {
  def: LevelDef;
  w: number;
  h: number;
  rocks: Set<string>;
  /** Wasserfelder (`~`), Schlüssel wie bei `rocks` («x,y»). */
  water: Set<string>;
  start: Pos;
  dir: Dir;
  goal: Pos;
  items: Pos[];
}

const DIRS = { E: 0, S: 1, W: 2, N: 3 } as const;

export function parseLevel(def: LevelDef): Level {
  const h = def.grid.length;
  const w = def.grid[0]?.length ?? 0;
  if (!h || !w) throw new Error(`${def.id}: leeres Raster`);
  const rocks = new Set<string>();
  const water = new Set<string>();
  const items: Pos[] = [];
  let start: Pos | null = null;
  let goal: Pos | null = null;
  def.grid.forEach((row, y) => {
    if (row.length !== w) throw new Error(`${def.id}: Zeile ${y + 1} hat die falsche Länge`);
    [...row].forEach((c, x) => {
      const p = { x, y };
      if (c === '#') rocks.add(key(p));
      else if (c === '~') water.add(key(p));
      else if (c === 'a') items.push(p);
      else if (c === 'S') { if (start) throw new Error(`${def.id}: zwei Starts`); start = p; }
      else if (c === 'G') { if (goal) throw new Error(`${def.id}: zwei Ziele`); goal = p; }
      else if (c !== '.') throw new Error(`${def.id}: unbekanntes Zeichen «${c}»`);
    });
  });
  if (!start || !goal) throw new Error(`${def.id}: Start oder Ziel fehlt`);
  checkSupply(def);
  return { def, w, h, rocks, water, start, goal, items, dir: DIRS[def.dir] };
}

export const inside = (l: Level, p: Pos) => p.x >= 0 && p.y >= 0 && p.x < l.w && p.y < l.h;
/** Darf Pip hier stehen? Im Feld, kein Stein, kein Wasser. */
export const free = (l: Level, p: Pos) => inside(l, p) && !l.rocks.has(key(p)) && !l.water.has(key(p));
