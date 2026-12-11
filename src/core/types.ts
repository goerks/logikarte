/** Blickrichtung: 0 = Ost, 1 = Süd, 2 = West, 3 = Nord (im Uhrzeigersinn). */
export type Dir = 0 | 1 | 2 | 3;
export const DX = [1, 0, -1, 0] as const;
export const DY = [0, 1, 0, -1] as const;

export interface Pos { x: number; y: number }
export const key = (p: Pos) => `${p.x},${p.y}`;

/** Physische Karten, die ein Kind legen kann (Variante A). */
export type CardKind = 'move' | 'turnL' | 'turnR' | 'pick';

export type Cond = { kind: 'blocked' } | { kind: 'onItem' } | { kind: 'atGoal' };

/**
 * Programmbaum. Karten (A) und Puzzleteile (B) werden beide in diese Form übersetzt.
 * `src` verweist auf die Karte bzw. das Teil, damit die Bühne es hervorheben kann.
 */
export type Stmt = (
  | { op: 'move' }
  | { op: 'turn'; dir: 'L' | 'R' }
  | { op: 'act'; what: 'pick' }
  | { op: 'repeat'; times: number; body: Stmt[] }
  | { op: 'if'; cond: Cond; then: Stmt[]; else?: Stmt[] }
  | { op: 'call'; fn: string }
) & { src?: number };

export interface Program { main: Stmt[]; fns: Record<string, Stmt[]> }
