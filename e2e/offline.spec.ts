import { expect, test } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { lege, ohneEinfuehrung } from './helfer/spiel';

/** Die App muss nach dem ersten Laden ohne Internet funktionieren (PWA mit Service Worker). */
test('nach dem ersten Laden offline startbar und spielbar', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright-WebKit unterstützt Service Worker nicht zuverlässig; auf dem iPad manuell prüfen');
  await ohneEinfuehrung(page);
  await page.goto('./');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  // Bis der Service Worker die Seite steuert (erstes Laden), einmal neu laden.
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
  // Schriften kommen aus dem Cache, nicht aus dem Netz
  expect(await page.evaluate(() => document.fonts.check('600 20px Fredoka'))).toBe(true);
  await page.getByRole('button', { name: /^Rätsel 1-1:/ }).click();
  await lege(page, WORLD1[0].solution);
  await page.getByRole('button', { name: 'Los' }).click();
  await expect(page.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
  await page.goto('./#drucken');
  await expect(page.getByRole('heading', { name: 'Zum Ausdrucken' })).toBeVisible();
  await context.setOffline(false);
});

test('Manifest und Symbole für die Installation sind vorhanden', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json();
  expect(manifest).toMatchObject({ name: 'Logikarte', display: 'standalone', lang: 'de-CH' });
  for (const icon of manifest.icons) expect((await request.get(new URL(icon.src, page.url()).toString())).ok()).toBe(true);
  expect((await request.get(new URL('apple-touch-icon.png', page.url()).toString())).ok()).toBe(true);
});

test('neue Version wird sofort übernommen (Service Worker wartet nicht)', async ({ request }) => {
  // Ohne skipWaiting bliebe auf dem iPad die alte Version stehen, bis alle Fenster der App zu sind.
  const sw = await (await request.get('sw.js')).text();
  expect(sw).toContain('skipWaiting()');
  expect(sw).toContain('clientsClaim()');
});

test('Weltkarte zeigt den Stand der Version', async ({ page }) => {
  await ohneEinfuehrung(page);
  await page.goto('./');
  await expect(page.getByText(/^Stand \d{1,2}\.\d{1,2}\.\d{4} · \w+$/)).toBeVisible();
});
