import { expect, test } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { puzzleCode } from '../src/core/codes';
import { frisch, lege } from './helfer/spiel';

/**
 * Ein neues Kind spielt Welt 1 vom ersten Öffnen bis zum letzten Stern durch,
 * nur über die Weltkarte und die Knöpfe, die es auch sieht.
 */
test('Welt 1 komplett durchspielen mit bester Lösung', async ({ page }) => {
  test.setTimeout(120_000);
  await frisch(page);
  for (const [i, def] of WORLD1.entries()) {
    const code = puzzleCode(def.id);
    const node = page.getByRole('button', { name: new RegExp(`^Rätsel ${code}:`) });
    await expect(node, `Rätsel ${code} ist offen`).toBeEnabled();
    if (i + 1 < WORLD1.length) {
      await expect(page.getByRole('button', { name: new RegExp(`^Rätsel ${puzzleCode(WORLD1[i + 1].id)}:.*gesperrt`) })).toBeDisabled();
    }
    await node.click();
    await expect(page.locator('.codebadge')).toHaveText(`Rätsel ${code}`);
    await lege(page, def.solution);
    await page.getByRole('button', { name: 'Los' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: def.solution.length * 900 + 3000 });
    await expect(dialog.getByLabel('3 von 3 Sternen')).toBeVisible();
    await page.getByRole('button', { name: 'Weltkarte ansehen' }).click();
  }
  await expect(page.getByText(`${WORLD1.length * 3} von ${WORLD1.length * 3} Sternen`)).toBeVisible();
});

test('Fortschritt bleibt nach Neustart der App erhalten', async ({ page }) => {
  await frisch(page);
  await page.getByRole('button', { name: /^Rätsel 1-1:/ }).click();
  await lege(page, WORLD1[0].solution);
  await page.getByRole('button', { name: 'Los' }).click();
  await expect(page.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
  await page.goto('./');
  await page.reload();
  await expect(page.getByText('3 von 15 Sternen')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Rätsel 1-2:/ })).toBeEnabled();
});

test('Direktlink #w1-03 öffnet das Rätsel 1-3', async ({ page }) => {
  await page.goto('./#w1-03');
  await expect(page.locator('.codebadge')).toHaveText('Rätsel 1-3');
  await expect(page.getByRole('heading', { name: 'Steine im Weg' })).toBeVisible();
});
