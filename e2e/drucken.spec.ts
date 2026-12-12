import { expect, test } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { ALL_LEVELS } from '../src/content/worlds';
import { CARD_MARKER } from '../src/core/codes';
import { CARD_SHEET } from '../src/print/layout';
import { istA4Hoch, pdfSeiten } from './helfer/druck';
import { ohneEinfuehrung } from './helfer/spiel';

const MM = 96 / 25.4; // CSS-Pixel pro Millimeter
const AUFGABENBOGEN = Math.ceil(ALL_LEVELS.length / 6);

test.describe('Druckmaterial', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { window.print = () => {}; });
    await ohneEinfuehrung(page);
    await page.goto('./');
    await page.getByRole('button', { name: 'Karten und Rätsel ausdrucken' }).click();
  });

  test('Vorschau zeigt Aufgabenbogen, Legeblatt und Kartenbogen, kein altes Rätselblatt', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Zum Ausdrucken' })).toBeVisible();
    for (const h of ['Aufgaben', 'Legeblatt', 'Kartenbogen']) await expect(page.getByRole('heading', { name: h, exact: true })).toBeVisible();
    await expect(page.locator('[data-doc^="aufgaben-"]')).toHaveCount(AUFGABENBOGEN);
    await expect(page.locator('[data-doc="legeblatt"] svg.sheet')).toBeVisible();
    await expect(page.locator('[data-doc="karten"] svg.sheet')).toBeVisible();
    for (const def of ALL_LEVELS) {
      await expect(page.locator(`[data-doc="${def.id}"]`)).toHaveCount(0);
      await expect(page.locator(`[data-doc^="aufgaben-"] .taskcard[data-task="${def.id}"]`)).toHaveCount(1);
    }
  });

  test('Alles drucken ergibt eine A4-Seite pro Blatt in Originalgrösse', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'PDF-Erzeugung gibt es nur in Chromium; die Seitengrösse wird dort geprüft');
    await page.getByRole('button', { name: 'Alles drucken' }).click();
    await page.emulateMedia({ media: 'print' });
    const pages = page.locator('.printroot .page');
    await expect(pages).toHaveCount(AUFGABENBOGEN + 2);
    for (let i = 0; i < AUFGABENBOGEN + 2; i++) {
      // Seite A4 hoch, Blatt (297 × 210 mm) gedreht darauf: Rahmen 210 × 297 mm
      const box = await pages.nth(i).locator('svg.sheet').boundingBox();
      expect(Math.abs(box!.width - 210 * MM)).toBeLessThan(1);
      expect(Math.abs(box!.height - 297 * MM)).toBeLessThan(1);
    }
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(AUFGABENBOGEN + 2);
    expect(pdfSeiten(pdf).every(istA4Hoch)).toBe(true);
  });

  test('Kartenbogen: richtige Anzahl Karten, je mit ihrem Marker', async ({ page }) => {
    await page.getByRole('button', { name: 'Kartenbogen drucken' }).click();
    await page.emulateMedia({ media: 'print' });
    const root = page.locator('.printroot');
    for (const { kind, count } of CARD_SHEET) {
      await expect(root.locator(`.pcard[data-card="${kind}"]`)).toHaveCount(count);
      await expect(root.locator(`.pcard[data-card="${kind}"] .marker[data-marker="${CARD_MARKER[kind]}"]`)).toHaveCount(count);
    }
    // Karte 28 × 36 mm (gedreht: Höhe auf der Seite = Breite der Karte)
    const card = await root.locator('.pcard').first().boundingBox();
    expect(Math.abs(card!.height - 27.4 * MM)).toBeLessThan(2);
  });

  test('Aufgabenkarte: Code, Titel, Aufgabe, erlaubte Karten, höchstens N, Rätselmarker', async ({ page }) => {
    const def = WORLD1[2];
    await page.getByRole('button', { name: 'Aufgabenbogen drucken' }).click();
    await page.emulateMedia({ media: 'print' });
    const card = page.locator(`.printroot .taskcard[data-task="${def.id}"]`);
    await expect(card.locator('.pcode')).toHaveText('1-3');
    await expect(card.locator('.ptitle')).toHaveText(def.title);
    await expect(card.locator('.pgoal')).toHaveText('Bringe Pip zum Stern.');
    await expect(card.locator('.allowed > g')).toHaveCount(def.cards.length);
    await expect(card.locator('.pmax')).toHaveText(`höchstens ${def.maxCards} Karten`);
    await expect(card.locator('.marker')).toHaveCount(1);
    await expect(card.locator('.pmarkcode')).toHaveText('1-3');
  });
});
