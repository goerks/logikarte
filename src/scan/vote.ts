import type { ScanResult } from './types';

/** Mehrheitsentscheid pro Feld über mehrere Bilder desselben Blatts. Platzhalter – wird ersetzt. */
export function vote(results: ScanResult[]): ScanResult {
  return results[results.length - 1];
}
