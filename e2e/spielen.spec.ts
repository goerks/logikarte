import { expect, test, type Page } from '@playwright/test';
import { frisch } from './helfer/spiel';

const LABEL: Record<string, string> = { F: 'vor', L: 'links', R: 'rechts', P: 'sammeln' };

async function lege(page: Page, code: string) {
  for (const c of code) await page.getByRole('button', { name: `Karte ${LABEL[c]} legen` }).click();
}

test.beforeEach(async ({ page }) => { await frisch(page); });

test('Weltkarte zeigt Welt 1, alle Rätsel sind offen, 1-1 ist als Nächstes markiert', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Rätsel 1-1:/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /Rätsel 1-1:.*als Nächstes$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Rätsel 1-3:/ })).toBeEnabled();
});

test('Rätsel 1 lösen gibt 3 Sterne und schaltet Rätsel 2 frei', async ({ page }) => {
  await page.getByRole('button', { name: /Rätsel 1-1:/ }).click();
  await lege(page, 'FFF');
  await page.getByRole('button', { name: 'Los' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
  await expect(dialog.getByLabel('3 von 3 Sternen')).toBeVisible();
  await page.goto('./');
  await expect(page.getByRole('button', { name: /Rätsel 1-2: Um die Ecke, als Nächstes$/ })).toBeEnabled();
  await expect(page.getByText('3 von 15 Sternen')).toBeVisible();
});

test('Sterne im Rätselkopf sind nach dem Lösen sichtbar gelb (nicht gelb auf gelb)', async ({ page }) => {
  await page.getByRole('button', { name: /Rätsel 1-1:/ }).click();
  await lege(page, 'FFF');
  await page.getByRole('button', { name: 'Los' }).click();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 });
  const kopf = page.locator('header.bar').getByLabel('3 von 3 Sternen');
  await expect(kopf).toBeVisible();
  const [stern, hinten] = await kopf.evaluate((e) => [getComputedStyle(e.querySelector('.star.on path')!).fill, getComputedStyle(e).backgroundColor]);
  expect(hinten).toBe('rgb(255, 255, 255)');
  expect(stern).not.toBe(hinten);
});

test('Gegen einen Stein: verantwortliche Karte wird genannt und markiert', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('logikarte.progress.v1', JSON.stringify({ 'w1-01': 3, 'w1-02': 3 })));
  await page.reload();
  await page.getByRole('button', { name: /Rätsel 1-3:/ }).click();
  await lege(page, 'FF');
  await page.getByRole('button', { name: 'Los' }).click();
  await expect(page.getByRole('status')).toContainText('Bei Karte 2', { timeout: 6000 });
  await expect(page.locator('.prog li.err')).toHaveCount(1);
});

test('Karte antippen nimmt sie wieder weg', async ({ page }) => {
  await page.getByRole('button', { name: /Rätsel 1-1:/ }).click();
  await lege(page, 'FF');
  await page.getByRole('button', { name: /Karte 1: vor/ }).click();
  await expect(page.locator('.prog .slotcard')).toHaveCount(1);
});

test('Bedienelemente sind gross genug für Kinderfinger', async ({ page }) => {
  await page.getByRole('button', { name: /Rätsel 1-1:/ }).click();
  for (const b of await page.getByRole('button').all()) {
    const box = await b.boundingBox();
    if (box) expect(Math.min(box.width, box.height), await b.getAttribute('aria-label') ?? '').toBeGreaterThanOrEqual(44);
  }
});
