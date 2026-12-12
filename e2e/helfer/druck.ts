import type { Page } from '@playwright/test';

/**
 * Druck-Hilfen für die Tests. Gedruckt wird A4 hoch (210 × 297 mm); die quer gestalteten Blätter (297 × 210 mm)
 * liegen um 90° im Uhrzeigersinn gedreht auf der Seite: Blatt-Punkt (x, y) → Seite (210 mm − y, x).
 */

export const MM = 96 / 25.4; // CSS-Pixel pro Millimeter
/** A4 hoch in Punkten (PDF). */
export const SEITE_PT = { w: 595.28, h: 841.89 } as const;

export interface MmBox { x: number; y: number; w: number; h: number }

/**
 * Im Browser: `window.__blatt(el)` gibt die Lage eines Elements in Blatt-Koordinaten (mm, quer, 0/0 = oben links
 * des Blatts) zurück, ob das Blatt gedreht (Druck) oder ungedreht (Bildschirm) dargestellt ist.
 * Vor `page.goto` einmal aufrufen.
 */
export async function blattMass(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __blatt: (el: Element) => MmBox }).__blatt = (el: Element) => {
      const k = 96 / 25.4;
      const sheet = el.closest('svg.sheet') ?? el;
      const s = sheet.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (s.height > s.width) {
        // gedreht: Seite x' = 210 − y, y' = x
        return { x: (r.top - s.top) / k, y: (s.right - r.right) / k, w: r.height / k, h: r.width / k };
      }
      return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
    };
  });
}

/** Seitengrössen (pt) aus einem PDF. */
export function pdfSeiten(pdf: Buffer): [number, number][] {
  return [...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

/** Ist das eine A4-Hochformat-Seite (±0.5 mm)? */
export const istA4Hoch = ([w, h]: [number, number]) => Math.abs(w / (72 / 25.4) - 210) < 0.5 && Math.abs(h / (72 / 25.4) - 297) < 0.5;

/**
 * Gerasterte Hochformat-Seite zurück ins Querformat drehen (90° gegen den Uhrzeigersinn),
 * damit Masse wie auf dem Blatt (297 × 210 mm, oben links = 0/0) gelesen werden können.
 * `ch` = Kanäle pro Pixel (1 Graustufen, 4 RGBA).
 */
export function zurueckDrehen<T extends { w: number; h: number; d: Uint8Array }>(g: T, ch = 1): T {
  const w = g.h, h = g.w; // quer: Breite = Höhe der Hochformat-Seite
  const d = new Uint8Array(w * h * ch);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // Blatt (x, y) liegt auf der Seite bei (W_hoch − 1 − y, x)
      const src = (x * g.w + (g.w - 1 - y)) * ch, dst = (y * w + x) * ch;
      for (let c = 0; c < ch; c++) d[dst + c] = g.d[src + c];
    }
  return { ...g, w, h, d };
}
