import type { LevelDef } from '../core/level';
import type { ScanImage, ScanResult } from './types';

/** Platzhalter – wird von scan-entwicklung ersetzt. */
export function scanImage(_img: ScanImage, _levels: LevelDef[]): ScanResult {
  return { levelId: null, slots: [], warnings: [{ kind: 'noSheet' }], corners: [null, null, null, null], ms: 0 };
}
