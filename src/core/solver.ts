import { free, type Level } from './level';
import { CARD_KINDS, type Supply } from './supply';
import { DX, DY, key, type CardKind } from './types';

/**
 * Kleinste Anzahl Karten, mit der ein Level lösbar ist. Es zählen nur die erlaubten Karten
 * (Standard: `cards` des Levels, also z.B. Hüpfen nur, wo es angeboten wird) und höchstens so viele
 * jeder Art, wie der Vorrat hergibt (Standard: `supply` des Levels; `null` = ohne Vorrat rechnen).
 * Breitensuche über Position, Richtung, bereits gesammelte Äpfel und verbrauchte Karten begrenzter Arten.
 * -1 = unlösbar.
 */
export function minCards(
  level: Level,
  maxDepth = 40,
  cards: readonly CardKind[] = level.def.cards,
  supply: Supply | null = level.def.supply ?? null
): number {
  const can = new Set(cards);
  // Begrenzte Arten bekommen einen Zähler im Zustand (Index in `lim`).
  const lim = CARD_KINDS.filter((k) => can.has(k) && supply?.[k] !== undefined);
  const cap = lim.map((k) => supply![k]!);
  const slot = new Map(lim.map((k, i) => [k, i]));
  const idx = new Map(level.items.map((p, i) => [key(p), i]));
  const full = (1 << level.items.length) - 1;
  type State = { x: number; y: number; d: number; m: number; u: number[] };
  const id = (s: State) => `${s.x},${s.y},${s.d},${s.m},${s.u.join('.')}`;
  const start: State = { x: level.start.x, y: level.start.y, d: level.dir, m: 0, u: lim.map(() => 0) };
  let frontier = [start];
  const seen = new Set([id(start)]);
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: State[] = [];
    for (const s of frontier) {
      const { x, y, d, m } = s;
      /** Karte `k` legen, falls erlaubt und noch im Vorrat. */
      const use = (k: CardKind, nx: number, ny: number, nd: number, nm: number): State | null => {
        if (!can.has(k)) return null;
        const i = slot.get(k);
        if (i === undefined) return { x: nx, y: ny, d: nd, m: nm, u: s.u };
        if (s.u[i] >= cap[i]) return null;
        const u = s.u.slice(); u[i]++;
        return { x: nx, y: ny, d: nd, m: nm, u };
      };
      const cand: (State | null)[] = [];
      const n = { x: x + DX[d], y: y + DY[d] };
      if (free(level, n)) cand.push(use('move', n.x, n.y, d, m));
      // Hüpfen: das Feld dazwischen ist egal (auch Stein, Wasser, Apfel), die Landung muss frei sein.
      const j = { x: x + 2 * DX[d], y: y + 2 * DY[d] };
      if (free(level, j)) cand.push(use('jump', j.x, j.y, d, m));
      cand.push(use('turnL', x, y, (d + 3) % 4, m));
      cand.push(use('turnR', x, y, (d + 1) % 4, m));
      const i = idx.get(`${x},${y}`);
      if (i !== undefined && !(m & (1 << i))) cand.push(use('pick', x, y, d, m | (1 << i)));
      for (const c of cand) {
        if (!c) continue;
        if (c.x === level.goal.x && c.y === level.goal.y && c.m === full) return depth;
        const k = id(c);
        if (!seen.has(k)) { seen.add(k); next.push(c); }
      }
    }
    frontier = next;
  }
  return -1;
}
