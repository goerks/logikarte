import { expect, test } from '@playwright/test';
import { ohneEinfuehrung } from './helfer/spiel';

/** Schmale Bildschirme (iPhone): nichts überlappt im Kopf, keine Seite lässt sich seitlich verschieben. */
test.use({ viewport: { width: 390, height: 844 } });

test('Druck-Bildschirm: Knopf «Alles drucken» überlappt den Titel nicht', async ({ page }) => {
  await ohneEinfuehrung(page);
  await page.goto('./#drucken');
  const titel = await page.locator('.bar h1').boundingBox();
  const knopf = await page.getByRole('button', { name: /Alles drucken/ }).boundingBox();
  expect(titel && knopf).toBeTruthy();
  const ueber = titel!.x < knopf!.x + knopf!.width && knopf!.x < titel!.x + titel!.width && titel!.y < knopf!.y + knopf!.height && knopf!.y < titel!.y + titel!.height;
  expect(ueber).toBe(false);
});

for (const [name, adresse] of [['Weltkarte', ''], ['Druck', '#drucken'], ['Rätsel', '#w1-05'], ['Foto', '#foto'], ['Anleitung', '#anleitung']]) {
  test(`${name}: kein seitliches Verschieben auf dem iPhone`, async ({ page }) => {
    await ohneEinfuehrung(page);
    await page.goto('./' + adresse);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
