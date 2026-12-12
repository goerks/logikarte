import { expect, test } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { CARD_MARKER, levelMarker } from '../src/core/codes';
import { CARD_SHEET } from '../src/print/layout';
import { ohneEinfuehrung } from './helfer/spiel';

const MM = 96 / 25.4; // CSS-Pixel pro Millimeter

test.describe('Druckmaterial', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { window.print = () => {}; });
    await ohneEinfuehrung(page);
    await page.goto('./');
    await page.getByRole('button', { name: 'Karten und Rätsel ausdrucken' }).click();
  });

  test('Vorschau zeigt Kartenbogen und alle Rätselblätter', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Zum Ausdrucken' })).toBeVisible();
    await expect(page.locator('.docs > li')).toHaveCount(1 + WORLD1.length);
    for (const def of WORLD1) await expect(page.locator(`[data-doc="${def.id}"]`)).toBeVisible();
  });

  test('Alles drucken ergibt eine A4-Seite pro Blatt in Originalgrösse', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'PDF-Erzeugung gibt es nur in Chromium; die Seitengrösse wird dort geprüft');
    await page.getByRole('button', { name: 'Alles drucken' }).click();
    await page.emulateMedia({ media: 'print' });
    const pages = page.locator('.printroot .page');
    await expect(pages).toHaveCount(1 + WORLD1.length);
    const box = await pages.first().locator('svg.sheet').boundingBox();
    expect(Math.abs(box!.width - 297 * MM)).toBeLessThan(1);
    expect(Math.abs(box!.height - 210 * MM)).toBeLessThan(1);
    const pdf = await page.pdf({ width: '297mm', height: '210mm', printBackground: true });
    expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1 + WORLD1.length);
  });

  test('Kartenbogen: richtige Anzahl Karten, je mit ihrem Marker', async ({ page }) => {
    await page.getByRole('button', { name: 'Kartenbogen drucken' }).click();
    await page.emulateMedia({ media: 'print' });
    const root = page.locator('.printroot');
    for (const { kind, count } of CARD_SHEET) {
      await expect(root.locator(`.pcard[data-card="${kind}"]`)).toHaveCount(count);
      await expect(root.locator(`.pcard[data-card="${kind}"] .marker[data-marker="${CARD_MARKER[kind]}"]`)).toHaveCount(count);
    }
    // Karte 28 × 36 mm
    const card = await root.locator('.pcard').first().boundingBox();
    expect(Math.abs(card!.width - 27.4 * MM)).toBeLessThan(2);
  });

  test('Rätselblatt: Code, Eckmarker, Rätselmarker und Felder', async ({ page }) => {
    const def = WORLD1[2];
    await page.getByRole('button', { name: /^Rätsel 1-3 .* drucken$/ }).click();
    await page.emulateMedia({ media: 'print' });
    const sheet = page.locator('.printroot svg.sheet');
    await expect(sheet.locator('.pcode')).toHaveText('1-3');
    for (const m of [0, 1, 2, 3]) await expect(sheet.locator(`.marker[data-marker="${m}"]`)).toHaveCount(1);
    await expect(sheet.locator(`.marker[data-marker="${levelMarker(def.id)}"]`)).toHaveCount(1);
    await expect(sheet.locator('.pslot')).toHaveCount(def.maxCards);
  });
});
