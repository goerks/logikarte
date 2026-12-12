import type { Page } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CardKind } from '../../src/core/types';
import type { ScanResult } from '../../src/scan/types';

/** Kleinstes gültiges PNG (1×1), damit «Foto auswählen» etwas zu laden hat. */
export const PNG_1X1 = {
  name: 'blatt.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
};

type Slot = CardKind | '?' | null;

/** Ergebnis wie vom Scanner, aus einer kurzen Liste von Feldern. */
export function ergebnis(levelId: string | null, slots: Slot[], warnings: ScanResult['warnings'] = []): ScanResult {
  return {
    levelId,
    slots: slots.map((s) => (s === null ? null : s === '?' ? { card: '?', confidence: 0.4 } : { card: s, confidence: 0.99 })),
    warnings,
    corners: levelId ? [[100, 100], [1500, 100], [1500, 1000], [100, 1000]] : [null, null, null, null],
    ms: 1
  };
}

/**
 * Test-Haken: Der Sucher liefert dieses Ergebnis statt der echten Erkennung (window.__logikarteScanResult).
 * Gilt nur für diese Seite und nur in Tests.
 */
export async function scannerLiefert(page: Page, r: ScanResult) {
  const set = (res: ScanResult) => { (window as unknown as { __logikarteScanResult: unknown }).__logikarteScanResult = res; };
  await page.addInitScript(set, r); // für jedes neue Laden der Seite
  await page.evaluate(set, r);      // und für die schon offene Seite (Wechsel nur über die Adresse #…)
}

/** Wählt ein Foto über «Foto auswählen» (wie Mediathek oder Kamera-App auf dem iPad). */
export async function waehleFoto(page: Page, file: string | typeof PNG_1X1 = PNG_1X1) {
  await page.locator('input[type=file]').setInputFiles(file);
}

const CODE: Record<string, CardKind> = { F: 'move', L: 'turnL', R: 'turnR', P: 'pick', J: 'jump' };
const KINDS = ['move', 'turnL', 'turnR', 'pick', 'jump'];

/** Erwartete Felder aus einer Korpus-JSON lesen (tolerant gegenüber der Form). */
function leseFelder(raw: unknown): Slot[] | null {
  const one = (v: unknown): Slot | undefined => {
    if (v === null || v === '' || v === '-' || v === '.' || v === '_') return null;
    if (typeof v === 'string') return KINDS.includes(v) ? (v as CardKind) : CODE[v] ?? (v === '?' ? '?' : undefined);
    if (v && typeof v === 'object' && 'card' in v) return one((v as { card: unknown }).card);
    return undefined;
  };
  if (typeof raw === 'string') raw = [...raw];
  if (!Array.isArray(raw)) return null;
  const out = raw.map(one);
  return out.every((x) => x !== undefined) ? (out as Slot[]) : null;
}

export interface KorpusBild { jpg: string; levelId: string | null; slots: Slot[]; schwierig: number }

export const KORPUS = fileURLToPath(new URL('../../test-fotos', import.meta.url));

/** Korpusbilder aus test-fotos/ (Bild + gleichnamige .json), sofern es sie gibt; einfache zuerst. */
export function korpus(dir = KORPUS): KorpusBild[] {
  if (!existsSync(dir)) return [];
  const out: KorpusBild[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.jpg')).sort()) {
    const meta = join(dir, f.replace(/\.jpg$/, '.json'));
    if (!existsSync(meta)) continue;
    try {
      const j = JSON.parse(readFileSync(meta, 'utf8'));
      const e = j.expected ?? j;
      const slots = leseFelder(e.slots ?? e.cards ?? e.fields);
      const levelId = 'levelId' in e ? e.levelId : e.level;
      const sz = j.szene ?? {};
      const schwierig = (Number(sz.neigung) || 0) / 10 + (Number(sz.unschaerfe) || 0) + (sz.schief?.length ?? 0) + (sz.verkehrt?.length ?? 0) + (Number(sz.daneben) || 0);
      if (slots && (typeof levelId === 'string' || levelId === null)) out.push({ jpg: join(dir, f), levelId, slots, schwierig });
    } catch { /* unlesbare Beschreibung: Bild auslassen */ }
  }
  return out.sort((a, b) => a.schwierig - b.schwierig);
}
