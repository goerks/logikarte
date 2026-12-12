import { expect, test, type Page } from '@playwright/test';
import { ALL_LEVELS } from '../src/content/worlds';
import { WORLD1 } from '../src/content/world1';
import { WORLD2 } from '../src/content/world2';
import { supplyOf } from '../src/core/supply';
import { ergebnis, scannerLiefert, waehleFoto } from './helfer/foto';
import { frisch, lege, ohneEinfuehrung } from './helfer/spiel';

/** M3e: Kartenvorrat in App, Bestätigung und Druck; Spielfeld in der Bestätigung. */

const knopf = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const rest = (page: Page, name: string) => knopf(page, `Karte ${name} legen`).locator('.rest');
const hinweis = (page: Page) => page.locator('.prog .hint');
const feld = (page: Page, i: number) => page.getByRole('button', { name: new RegExp(`^Feld ${i}: `) });
const los = (page: Page) => page.getByRole('button', { name: 'Los', exact: true });

const fehler: string[] = [];
test.beforeEach(async ({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(String(e)));
});
test.afterEach(() => { expect(fehler, 'JavaScript-Fehler').toEqual([]); });

test.describe('App: Restzahl auf den Kartenknöpfen', () => {
  test.beforeEach(async ({ page }) => { await frisch(page); });

  test('K3: Restzahl sinkt beim Legen, steigt beim Zurückgeben; aufgebraucht: gesperrt mit Hinweis', async ({ page }) => {
    const def = WORLD2[1]; // 2-2: vor 3, links 1, rechts 1, hüpfen 1
    await page.goto(`./#${def.id}`);
    for (const [k, n] of [['vor', '3'], ['links', '1'], ['rechts', '1'], ['hüpfen', '1']]) await expect(rest(page, k)).toHaveText(n);
    await expect(knopf(page, 'Karte links legen')).toHaveAccessibleDescription('noch 1 übrig');

    await lege(page, 'FL');
    await expect(rest(page, 'vor')).toHaveText('2');
    await expect(rest(page, 'links')).toHaveText('0');
    await expect(knopf(page, 'Karte links legen')).toHaveClass(/used/);
    await expect(knopf(page, 'Karte links legen')).toHaveAccessibleDescription('keine mehr übrig');
    await expect(knopf(page, 'Karte links legen')).toBeEnabled(); // antippbar: Hinweis statt stummer Sperre

    // Tippen auf die aufgebrauchte Art: kindgerechter Hinweis, keine Karte dazu
    await knopf(page, 'Karte links legen').click();
    await expect(page.locator('.prog .slotcard')).toHaveCount(2);
    await expect(hinweis(page)).toHaveText('Keine Links-Karte mehr übrig. Nimm eine aus der Leiste weg, wenn du sie woanders brauchst.');

    // Antippen in der Leiste gibt die Karte zurück
    await page.getByRole('button', { name: /^Karte 2: links/ }).click();
    await expect(rest(page, 'links')).toHaveText('1');
    await expect(knopf(page, 'Karte links legen')).not.toHaveClass(/used/);
    await expect(hinweis(page)).toHaveText('Fertig? Dann drücke auf «Los».');

    // auch «Letzte Karte weg» und «Alle Karten weg» geben zurück
    await lege(page, 'J');
    await expect(rest(page, 'hüpfen')).toHaveText('0');
    await knopf(page, 'Letzte Karte weg').click();
    await expect(rest(page, 'hüpfen')).toHaveText('1');
    await knopf(page, 'Alle Karten weg').click();
    await expect(rest(page, 'vor')).toHaveText('3');

    // Lösung geht mit dem Vorrat
    await lege(page, def.solution);
    await los(page).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 10_000 });
  });

  test('Hinweis nach dem Abspielen: aufgebrauchte Art antippen setzt Pip zurück und erklärt', async ({ page }) => {
    await page.goto('./#w2-01'); // hüpfen 1
    await lege(page, 'J');
    await los(page).click();
    await expect(hinweis(page)).toContainText('Autsch!', { timeout: 5000 });
    await knopf(page, 'Karte hüpfen legen').click();
    await expect(hinweis(page)).toHaveText('Keine Hüpf-Karte mehr übrig. Nimm eine aus der Leiste weg, wenn du sie woanders brauchst.');
    await expect(page.locator('.prog li.err')).toHaveCount(0);
  });

  test('alle Kartenknöpfe aller Rätsel zeigen die Zahl aus dem Vorrat', async ({ page }) => {
    for (const def of ALL_LEVELS) {
      await page.goto(`./#${def.id}`);
      await expect(page.getByRole('heading', { level: 1, name: def.title })).toBeVisible();
      const sup = supplyOf(def);
      for (const k of def.cards) await expect(page.locator(`.palette button .card.${k}`).locator('xpath=..').locator('.rest')).toHaveText(String(sup[k]));
    }
  });

  test('Restzahl gross genug, Knöpfe ≥ 44 px, ohne Scrollen: 2-5 mit voller Leiste', async ({ page }) => {
    const def = WORLD2[4];
    await page.goto(`./#${def.id}`);
    await lege(page, 'FFFFFFFFFLLRJ');
    await expect(page.locator('.prog .slotcard')).toHaveCount(def.maxCards);
    const m = await page.evaluate(() => ({ sh: document.scrollingElement!.scrollHeight, ih: innerHeight }));
    expect(m.sh).toBeLessThanOrEqual(m.ih + 1);
    for (const r of await page.locator('.palette .rest').all()) {
      await expect(r).toBeInViewport({ ratio: 1 });
      const box = (await r.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(30);
      expect(await r.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(20);
    }
    for (const b of await page.locator('.palette button, .controls button').all()) {
      const box = (await b.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
    await expect(los(page)).toBeInViewport({ ratio: 1 });
  });
});

test.describe('Einführung: Satz zur Restzahl', () => {
  test('Übung 1 erklärt die Zahl nach der ersten Karte', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => { localStorage.clear(); history.replaceState(null, '', location.pathname); });
    await page.reload();
    for (let i = 0; i < 4; i++) await knopf(page, 'Weiter').click();
    await expect(rest(page, 'vor')).toHaveText('3');
    await knopf(page, 'Karte vor legen').click();
    await expect(rest(page, 'vor')).toHaveText('2');
    await expect(page.getByRole('status')).toHaveText('Gut! Die Zahl zeigt, wie viele Karten du noch hast. Tippe noch einmal auf «vor».');
  });
});

test.describe('Foto-Bestätigung: Vorrat und Spielfeld', () => {
  test.beforeEach(async ({ page }) => { await frisch(page); });

  test('K5: Vorrat überzogen: Hinweis, Felder markiert, «Los» erst nach Korrektur; Auswahl nur mit Rest; Spielfeld sichtbar', async ({ page }) => {
    // 2-2: links 1, rechts 1; gelegt sind 2 links
    await scannerLiefert(page, ergebnis('w2-02', ['move', 'turnL', 'turnL', 'move']));
    await page.goto('./#foto');
    await waehleFoto(page);
    await expect(page.getByRole('heading', { name: 'Ich sehe 4 Karten' })).toBeVisible();
    const brett = page.getByRole('img', { name: 'Spielfeld der Aufgabe 2-2' });
    await expect(brett).toBeInViewport({ ratio: 1 });
    await expect(brett.locator('g.pip')).toHaveAttribute('style', /translate\(50px, 50px\) rotate\(0deg\)/); // Pip am Start, Blick nach Osten
    await expect(brett.locator('.turnhint')).toHaveCount(2);

    const text = 'Du hast 2 Links-Karten gelegt, es gibt nur 1. Tippe eine davon an und wähle etwas anderes.';
    await expect(page.getByRole('status')).toHaveText(text);
    await expect(feld(page, 2)).toHaveAccessibleName(/^Feld 2: links, zu viele davon gelegt\./);
    await expect(page.locator('.seenprog li.bad')).toHaveCount(2);
    await page.waitForTimeout(500); // Sperre nach dem Erscheinen
    await los(page).click();
    await expect(page.getByRole('heading', { name: 'Ich sehe 4 Karten' })).toBeVisible();
    await expect(page.locator('.seenprog li.err')).toHaveCount(2);

    // Auswahl für Feld 3: links ist schon in Feld 2 aufgebraucht, vor hat noch 1 (3 − 2), rechts und hüpfen je 1
    await feld(page, 3).click();
    const wahl = page.getByRole('dialog');
    for (const n of ['vor', 'rechts', 'hüpfen', 'leer']) await expect(wahl.getByRole('button', { name: n, exact: true })).toBeVisible();
    await expect(wahl.getByRole('button', { name: 'links', exact: true })).toHaveCount(0);
    await wahl.getByRole('button', { name: 'hüpfen', exact: true }).click();
    await expect(page.locator('.seenprog li.bad')).toHaveCount(0);
    await expect(page.getByRole('status')).toHaveText('Stimmt alles? Dann drücke auf «Los». Sonst tippe eine Karte an, um sie zu ändern.');
    await los(page).click();
    await expect(page).toHaveURL(/#w2-02$/);
    await expect(page.locator('.prog .slotcard')).toHaveCount(4);
  });

  test('Auswahl: die Karte im Feld selbst zählt nicht mit (vorhandene Art bleibt wählbar)', async ({ page }) => {
    await scannerLiefert(page, ergebnis('w2-02', ['move', 'turnL', '?']));
    await page.goto('./#foto');
    await waehleFoto(page);
    await feld(page, 2).click();
    const wahl = page.getByRole('dialog');
    await expect(wahl.getByRole('button', { name: 'links', exact: true })).toBeVisible();
    await wahl.getByRole('button', { name: 'Doch nicht ändern' }).click();
    await feld(page, 3).click();
    await expect(wahl.getByRole('button', { name: 'links', exact: true })).toHaveCount(0);
  });

  test('Layout ohne Scrollen mit 13 und 15 Feldern, Spielfeld neben (quer) bzw. über (hoch) den Karten', async ({ page }) => {
    const voll = (n: number) => Array.from({ length: n }, (_, i) => (['move', 'turnL', 'move', 'turnR', 'pick'] as const)[i % 5]);
    for (const [id, n] of [['w1-05', 13], ['w2-05', 15]] as const) {
      await scannerLiefert(page, { ...ergebnis(id, voll(n)), sheet: 'lay' as const });
      await page.goto('./#foto');
      await page.reload();
      await waehleFoto(page);
      await expect(page.locator('.seenprog li')).toHaveCount(n);
      const m = await page.evaluate(() => ({ sh: document.scrollingElement!.scrollHeight, ih: innerHeight, sw: document.scrollingElement!.scrollWidth, iw: innerWidth }));
      expect(m.sh, `${id}: Höhe`).toBeLessThanOrEqual(m.ih + 1);
      expect(m.sw, `${id}: Breite`).toBeLessThanOrEqual(m.iw + 1);
      const brett = (await page.locator('.seenboard svg').boundingBox())!, karten = (await page.locator('.seenprog').boundingBox())!;
      if (test.info().project.name.includes('hoch')) expect(brett.y + brett.height).toBeLessThanOrEqual(karten.y + 1);
      else expect(brett.x + brett.width).toBeLessThanOrEqual(karten.x + 1);
      expect(brett.height).toBeGreaterThan(120);
      for (const b of await page.getByRole('button').all()) {
        const box = (await b.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        expect(box.y + box.height).toBeLessThanOrEqual(m.ih + 1);
      }
    }
  });
});

test.describe('Druck: Vorrat auf der Aufgabenkarte', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { window.print = () => {}; });
    await ohneEinfuehrung(page);
  });

  test('K4: jede Aufgabenkarte zeigt bei jeder erlaubten Karte «n×»', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Karten und Rätsel ausdrucken' }).click();
    for (const def of ALL_LEVELS) {
      const sup = supplyOf(def);
      const card = page.locator(`[data-doc^="aufgaben-"] .taskcard[data-task="${def.id}"]`);
      for (const k of def.cards) await expect(card.locator(`.allowed > g[data-card="${k}"] .psupply text`)).toHaveText(`${sup[k]}×`);
    }
    // Beispiel 1-4: vor 7, links 1, rechts 1, sammeln 2
    const c = page.locator('[data-doc^="aufgaben-"] .taskcard[data-task="w1-04"] .psupply text');
    await expect(c).toHaveText(['7×', '1×', '1×', '2×']);
    expect(WORLD1[3].supply).toEqual({ move: 7, turnL: 1, turnR: 1, pick: 2 });
  });

  test('altes Rätselblatt (#drucken/alt) zeigt den Vorrat unter den erlaubten Karten', async ({ page }) => {
    await page.goto('./#drucken/alt');
    await page.reload();
    const def = WORLD2[4];
    const sheet = page.getByRole('img', { name: 'Rätselblatt 2-5' });
    await expect(sheet.locator('.psupply')).toHaveText(def.cards.map((k) => `${supplyOf(def)[k]}×`));
  });
});
