import type { ScanResult, SlotRead } from './types';

/**
 * Mehrheitsentscheid pro Feld über mehrere Bilder desselben Blatts (M3: 3 Bilder kurz nacheinander).
 *
 * - Zählen nur Bilder, deren Rätsel das häufigste ist und deren Felder gelesen wurden.
 * - Pro Feld stimmt jedes Bild für seine Karte, «leer» oder «?». Übernommen wird eine Karte oder «leer»
 *   nur mit absoluter Mehrheit dieser Bilder und ohne Gegenstimme für eine andere Karte; sonst «?».
 *   (Lieber «?» als falsch: Widersprechen sich zwei Bilder bei der Karte, entscheidet das Kind.)
 * - Zwei Rätsel gleich oft: kein Rätsel, keine Felder, Warnung `noLevel`.
 * - Ecken und Warnungen kommen vom letzten verwendeten Bild, die Laufzeit ist die Summe.
 */
export function vote(results: ScanResult[]): ScanResult {
  if (results.length === 0) return { levelId: null, slots: [], warnings: [{ kind: 'noSheet' }], corners: [null, null, null, null], ms: 0 };
  const ms = results.reduce((s, r) => s + r.ms, 0);
  const counts = new Map<string, number>();
  for (const r of results) if (r.levelId && r.slots.length) counts.set(r.levelId, (counts.get(r.levelId) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  // Kein Bild mit gelesenen Feldern: das letzte Bild unverändert (seine Warnungen erklären, was fehlt)
  if (ranked.length === 0) return { ...results[results.length - 1], ms };
  // Zwei Rätsel gleich oft: nicht raten, kein Rätsel und keine Felder
  if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) {
    return { levelId: null, slots: [], warnings: [{ kind: 'noLevel' }], corners: results[results.length - 1].corners, ms };
  }
  const levelId = ranked[0][0];
  const use = results.filter((r) => r.levelId === levelId && r.slots.length);
  const n = Math.max(...use.map((r) => r.slots.length));
  const slots: SlotRead[] = Array.from({ length: n }, (_, i) => {
    const tally = new Map<string, { count: number; conf: number }>();
    for (const r of use) {
      const s = r.slots[i] ?? null;
      const key = s === null ? 'leer' : s.card;
      const t = tally.get(key) ?? { count: 0, conf: 0 };
      t.count++;
      t.conf += s === null ? 1 : s.confidence;
      tally.set(key, t);
    }
    const cards = [...tally.keys()].filter((k) => k !== 'leer' && k !== '?');
    const [key, t] = [...tally.entries()].sort((a, b) => b[1].count - a[1].count)[0];
    const majority = t.count * 2 > use.length;
    if (!majority || key === '?' || cards.length > 1) return { card: '?', confidence: 0 };
    if (key === 'leer') return cards.length ? { card: '?', confidence: 0 } : null;
    return { card: key as Exclude<SlotRead, null>['card'], confidence: Math.round((t.conf / use.length) * 100) / 100 } as SlotRead;
  });
  const last = use[use.length - 1];
  return { levelId, slots, warnings: last.warnings, corners: last.corners, ms };
}
