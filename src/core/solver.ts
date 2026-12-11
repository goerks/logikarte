import { free, type Level } from './level';
import { DX, DY, key } from './types';

/**
 * Kleinste Anzahl Karten (vor, links, rechts, Apfel), mit der ein Level lösbar ist.
 * Breitensuche über Position, Richtung und bereits gesammelte Äpfel. -1 = unlösbar.
 */
export function minCards(level: Level, maxDepth = 40): number {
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
      if (free(level, n)) cand.push([n.x, n.y, d, m]);
      cand.push([x, y, (d + 3) % 4, m], [x, y, (d + 1) % 4, m]);
      const i = idx.get(`${x},${y}`);
      if (i !== undefined && !(m & (1 << i))) cand.push([x, y, d, m | (1 << i)]);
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
