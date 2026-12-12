import { free, type Level } from './level';
import { DX, DY, key, type CardKind } from './types';

/**
 * Kleinste Anzahl Karten, mit der ein Level lösbar ist. Es zählen nur die erlaubten Karten
 * (Standard: `cards` des Levels, also z.B. Hüpfen nur, wo es angeboten wird).
 * Breitensuche über Position, Richtung und bereits gesammelte Äpfel. -1 = unlösbar.
 */
export function minCards(level: Level, maxDepth = 40, cards: readonly CardKind[] = level.def.cards): number {
  const can = new Set(cards);
  const idx = new Map(level.items.map((p, i) => [key(p), i]));
  const full = (1 << level.items.length) - 1;
  const id = (x: number, y: number, d: number, m: number) => `${x},${y},${d},${m}`;
  let frontier = [[level.start.x, level.start.y, level.dir, 0]];
  const seen = new Set([id(level.start.x, level.start.y, level.dir, 0)]);
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: number[][] = [];
    for (const [x, y, d, m] of frontier) {
      const cand: number[][] = [];
      const n = { x: x + DX[d], y: y + DY[d] };
      if (can.has('move') && free(level, n)) cand.push([n.x, n.y, d, m]);
      // Hüpfen: das Feld dazwischen ist egal (auch Stein, Wasser, Apfel), die Landung muss frei sein.
      const j = { x: x + 2 * DX[d], y: y + 2 * DY[d] };
      if (can.has('jump') && free(level, j)) cand.push([j.x, j.y, d, m]);
      if (can.has('turnL')) cand.push([x, y, (d + 3) % 4, m]);
      if (can.has('turnR')) cand.push([x, y, (d + 1) % 4, m]);
      const i = idx.get(`${x},${y}`);
      if (can.has('pick') && i !== undefined && !(m & (1 << i))) cand.push([x, y, d, m | (1 << i)]);
      for (const s of cand) {
        if (s[0] === level.goal.x && s[1] === level.goal.y && s[3] === full) return depth;
        const k = id(s[0], s[1], s[2], s[3]);
        if (!seen.has(k)) { seen.add(k); next.push(s); }
      }
    }
    frontier = next;
  }
  return -1;
}
