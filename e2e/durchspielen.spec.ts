import { expect, test } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { WORLD2 } from '../src/content/world2';
import { WORLDS } from '../src/content/worlds';
import { puzzleCode } from '../src/core/codes';
import { INTRO_BASICS } from '../src/content/tutorial';
import { einfuehrungDurch, frisch, lege, neuesGeraet } from './helfer/spiel';

/**
 * Ein neues Kind spielt vom ersten Öffnen bis zum letzten Stern: zuerst die Einführung (Erststart, M3b),
 * dann alle Welten, nur über die Weltkarte und die Knöpfe, die es auch sieht. Am Anfang einer Welt mit eigener
 * Einführung (Welt 2: Hüpfen) kommt diese einmal, danach geht es ins Rätsel.
 */
test('neues Kind: Einführung, dann alle Welten komplett mit bester Lösung', async ({ page }) => {
  test.setTimeout(300_000);
  await neuesGeraet(page);
  await expect(page.getByText(INTRO_BASICS.pages[0].text)).toBeVisible();
  await einfuehrungDurch(page);
  for (const w of WORLDS) {
    for (const [i, def] of w.levels.entries()) {
      const code = puzzleCode(def.id);
      const node = page.getByRole('button', { name: new RegExp(`^Rätsel ${code}:`) });
      await expect(node, `Rätsel ${code} ist als Nächstes empfohlen`).toHaveAccessibleName(/als Nächstes$/);
      await expect(page.getByRole('button', { name: /als Nächstes$/ })).toHaveCount(1);
      await node.click();
      if (i === 0 && w.intro) {
        // erstes Rätsel der Welt: ihre Einführung, am Ende direkt ins Rätsel
        await expect(page.getByRole('heading', { name: w.intro.pages[0].title })).toBeVisible();
        await einfuehrungDurch(page, w.intro, `Zu Rätsel ${code}`);
      }
      await expect(page.locator('.codebadge')).toHaveText(`Rätsel ${code}`);
      await expect(page.getByText(`Rätsel ${i + 1} von ${w.levels.length}`)).toBeVisible();
      await lege(page, def.solution);
      await page.getByRole('button', { name: 'Los' }).click();
      const dialog = page.getByRole('dialog');
      const last = i === w.levels.length - 1;
      await expect(dialog.getByRole('heading', { name: last ? `Welt ${w.n} geschafft!` : 'Geschafft!' })).toBeVisible({ timeout: def.solution.length * 1000 + 3000 });
      await expect(dialog.getByLabel('3 von 3 Sternen')).toBeVisible();
      await page.getByRole('button', { name: 'Weltkarte ansehen' }).click();
    }
    await expect(page.getByRole('region', { name: new RegExp(`^Welt ${w.n}`) }).getByText(`${w.levels.length * 3} von ${w.levels.length * 3} Sternen`)).toBeVisible();
  }
  await expect(page.getByRole('button', { name: /als Nächstes$/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible(); // Einführung kommt nicht wieder
  // auch die Hüpf-Einführung nicht
  await page.getByRole('button', { name: /^Rätsel 2-1:/ }).click();
  await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-1');
});

test('«Weiter» nach dem letzten Rätsel einer Welt führt ins erste der nächsten Welt', async ({ page }) => {
  await frisch(page);
  await page.goto('./#w1-05');
  await lege(page, WORLD1[4].solution);
  await page.getByRole('button', { name: 'Los' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Welt 1 geschafft!' })).toBeVisible({ timeout: 12_000 });
  await expect(dialog).toContainText('Weiter geht es in Welt 2: «Am Bach».');
  await dialog.getByRole('button', { name: /Weiter/ }).click();
  await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-1');
  await expect(page).toHaveURL(/#w2-01$/);
  // letztes Rätsel überhaupt: kein «Weiter», Welt 2 geschafft
  await page.goto('./#w2-05');
  await lege(page, WORLD2[4].solution);
  await page.getByRole('button', { name: 'Los' }).click();
  await expect(dialog.getByRole('heading', { name: 'Welt 2 geschafft!' })).toBeVisible({ timeout: 12_000 });
  await expect(dialog.getByRole('button', { name: /Weiter/ })).toHaveCount(0);
});

test('Fortschritt bleibt nach Neustart der App erhalten', async ({ page }) => {
  await frisch(page);
  await page.getByRole('button', { name: /^Rätsel 1-1:/ }).click();
  await lege(page, WORLD1[0].solution);
  await page.getByRole('button', { name: 'Los' }).click();
  await expect(page.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
  await page.goto('./');
  await page.reload();
  await expect(page.getByRole('region', { name: /^Welt 1/ }).getByText('3 von 15 Sternen')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Rätsel 1-2:/ })).toBeEnabled();
});

test('Direktlink #w1-03 öffnet das Rätsel 1-3', async ({ page }) => {
  await page.goto('./#w1-03');
  await expect(page.locator('.codebadge')).toHaveText('Rätsel 1-3');
  await expect(page.getByRole('heading', { name: 'Steine im Weg' })).toBeVisible();
});

test('Direktlink #w2-03 öffnet das Rätsel 2-3 (Einführungen bekannt)', async ({ page }) => {
  await frisch(page);
  await page.goto('./#w2-03');
  await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-3');
  await expect(page.getByRole('heading', { name: WORLD2[2].title })).toBeVisible();
  await expect(page.getByText('Rätsel 3 von 5')).toBeVisible();
});
