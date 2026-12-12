import { free, inside, type Level } from './level';
import { DX, DY, key, type Cond, type Dir, type Pos, type Program, type Stmt } from './types';

/** `bump` = Programm hält, weil ein Schritt nicht ging (Stein, Rand, auch Hüpfen ins Wasser). */
export type Outcome = 'win' | 'bump' | 'end' | 'limit';

/**
 * Ein Sprung (Hüpfen): von `from` über `over` nach `to`, alles in Blickrichtung.
 * `to` kann ausserhalb des Spielfelds liegen (nur bei misslungenem Sprung).
 */
export interface JumpPath { from: Pos; over: Pos; to: Pos }

/**
 * Ein Ereignis pro Schritt. Die Bühne spielt sie ab, Tests prüfen sie.
 * Hüpfen (M3d):
 *  - `jump`: gelungen, Pip steht danach auf `to`. Ein Apfel auf `over` bleibt liegen.
 *  - `splash`: Landung im Wasser. Pip platscht und steht danach wieder auf `from`; Programm hält (outcome `bump`).
 *  - `bump` mit `jump`: Landung auf einem Stein (`edge` false) oder ausserhalb (`edge` true). Pip bleibt auf `from`.
 *    Ohne `jump` ist `bump` wie bisher das Anstossen beim Laufen (Feld direkt vor Pip).
 */
export type Ev =
  | { t: 'move'; to: Pos; src?: number }
  | { t: 'bump'; src?: number; jump?: JumpPath & { edge: boolean } }
  | ({ t: 'jump'; src?: number } & JumpPath)
  | ({ t: 'splash'; src?: number } & JumpPath)
  | { t: 'turn'; dir: Dir; delta: 1 | -1; src?: number }
  | { t: 'pick'; ok: boolean; at: Pos; src?: number }
  | { t: 'done'; outcome: Outcome; itemsLeft: number; atGoal: boolean };

export const STEP_LIMIT = 500;

export function* run(level: Level, prog: Program, limit = STEP_LIMIT): Generator<Ev> {
  const pos: Pos = { ...level.start };
  let dir: Dir = level.dir;
  const items = new Set(level.items.map(key));
  let steps = 0;
  let outcome: Outcome | null = null;

  const atGoal = () => pos.x === level.goal.x && pos.y === level.goal.y;
  const won = () => atGoal() && items.size === 0;
  const ahead = (): Pos => ({ x: pos.x + DX[dir], y: pos.y + DY[dir] });
  const test = (c: Cond) =>
    c.kind === 'blocked' ? !free(level, ahead()) : c.kind === 'onItem' ? items.has(key(pos)) : atGoal();

  // Liefert true, sobald das Programm anhalten muss.
  function* exec(list: Stmt[], depth: number): Generator<Ev, boolean> {
    for (const st of list) {
      if (++steps > limit) { outcome = 'limit'; return true; }
      switch (st.op) {
        case 'move': {
          const n = ahead();
          if (!free(level, n)) { yield { t: 'bump', src: st.src }; outcome = 'bump'; return true; }
          pos.x = n.x; pos.y = n.y;
          yield { t: 'move', to: { ...pos }, src: st.src };
          if (won()) { outcome = 'win'; return true; }
          break;
        }
        case 'jump': {
          const from = { ...pos }, over = ahead();
          const to = { x: over.x + DX[dir], y: over.y + DY[dir] };
          const path = { from, over, to };
          if (!free(level, to)) {
            // Misslungene Landung: Pip bleibt, wo er war; das Programm hält wie beim Anstossen.
            if (level.water.has(key(to))) yield { t: 'splash', ...path, src: st.src };
            else yield { t: 'bump', jump: { ...path, edge: !inside(level, to) }, src: st.src };
            outcome = 'bump'; return true;
          }
          pos.x = to.x; pos.y = to.y;
          yield { t: 'jump', ...path, src: st.src };
          if (won()) { outcome = 'win'; return true; }
          break;
        }
        case 'turn': {
          const delta = st.dir === 'L' ? -1 : 1;
          dir = ((dir + delta + 4) % 4) as Dir;
          yield { t: 'turn', dir, delta, src: st.src };
          break;
        }
        case 'act': {
          const ok = items.delete(key(pos));
          yield { t: 'pick', ok, at: { ...pos }, src: st.src };
          if (won()) { outcome = 'win'; return true; }
          break;
        }
        case 'repeat':
          for (let i = 0; i < st.times; i++) if (yield* exec(st.body, depth)) return true;
          break;
        case 'if':
          if (yield* exec(test(st.cond) ? st.then : st.else ?? [], depth)) return true;
          break;
        case 'call': {
          const body = prog.fns[st.fn];
          if (!body || depth > 20) { outcome = 'limit'; return true; }
          if (yield* exec(body, depth + 1)) return true;
          break;
        }
      }
    }
    return false;
  }

  yield* exec(prog.main, 0);
  yield { t: 'done', outcome: outcome ?? (won() ? 'win' : 'end'), itemsLeft: items.size, atGoal: atGoal() };
}

export function simulate(level: Level, prog: Program) {
  const events = [...run(level, prog)];
  const last = events[events.length - 1] as Extract<Ev, { t: 'done' }>;
  return { events, result: last };
}
