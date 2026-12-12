import { expect, test, type Page } from '@playwright/test';
import { WORLD2 } from '../src/content/world2';
import { ergebnis, korpus, KORPUS, scannerLiefert, waehleFoto } from './helfer/foto';
import { frisch, lege } from './helfer/spiel';
import { join } from 'node:path';

/**
 * Prüfung M3e (Rollen review + qualitaet-test): Lücken neben m3e-vorrat.spec.ts.
 * - ein durch die Umstellung auf den Vorrat verlorener Fall (Stern ohne Apfel nach Sprung über den Apfel)
 * - Restzahl nach Foto-Übernahme
 * - Reihenfolge der Hinweise in der Bestätigung (gibt es nicht → Vorrat → unsicher), zwei Arten zugleich
 * - Vorrat kleiner als maxCards: keine Sackgasse
 * - alte Kartenbögen mit «Apfel» (Marker 11) werden als «sammeln» erkannt
 */

const knopf = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const rest = (page: Page, name: string) => knopf(page, `Karte ${name} legen`).locator('.rest');
const hinweis = (page: Page) => page.locator('.prog .hint');
const feld = (page: Page, i: number) => page.getByRole('button', { name: new RegExp(`^Feld ${i}: `) });
const los = (page: Page) => page.getByRole('button', { name: 'Los', exact: true });
const status = (page: Page) => page.getByRole('status');
const feldMitte = (x: number, y: number) => new RegExp(`translate\\(${x * 100 + 50}px, ${y * 100 + 50}px\\)`);

const fehler: string[] = [];
test.beforeEach(async ({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(String(e)));
});
test.afterEach(() => { expect(fehler, 'JavaScript-Fehler').toEqual([]); });

test.describe('App', () => {
  test.beforeEach(async ({ page }) => { await frisch(page); });

  test('über den Apfel gehüpft und trotzdem auf dem Stern: kein Sieg, Hinweis nennt die Hüpf-Karte (Ersatz für den alten 2-4-Fall)', async ({ page }) => {
    // 2-5: vor, rechts, über den Apfel hüpfen, unten herum zum Stern (11 Karten, im Vorrat)
    await page.goto('./#w2-05');
    await lege(page, 'FRJFLFFFFLF');
    await los(page).click();
    await expect(hinweis(page)).toHaveText('Ein Apfel fehlt noch. Bei Karte 3 ist Pip über den Apfel gehüpft. Dabei bleibt der Apfel liegen. Pip muss auf dem Apfel stehen, dann die Sammel-Karte.', { timeout: 15_000 });
    await expect(page.locator('svg.board g.pip')).toHaveAttribute('style', feldMitte(5, 2)); // auf dem Stern
    await expect(page.locator('svg.board .apple')).toHaveCount(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('Vorrat kleiner als maxCards (2-1: 3 vor + 1 hüpfen < 6): alles aufgebraucht, keine Sackgasse', async ({ page }) => {
    const def = WORLD2[0];
    await page.goto(`./#${def.id}`);
    await lege(page, 'FFFJ');
    for (const k of ['vor', 'hüpfen']) {
      await expect(rest(page, k)).toHaveText('0');
      await expect(knopf(page, `Karte ${k} legen`)).toBeEnabled();
    }
    await expect(hinweis(page)).toHaveText('Fertig? Dann drücke auf «Los».');
    await knopf(page, 'Karte vor legen').click();
    await expect(hinweis(page)).toHaveText('Keine Vorwärts-Karte mehr übrig. Nimm eine aus der Leiste weg, wenn du sie woanders brauchst.');
    await expect(page.locator('.prog .slotcard')).toHaveCount(4);
    // falsche Reihenfolge abspielen, dann umbauen: Pip zurück, Karte zurückgeben, Lösung legen
    await los(page).click();
    await expect(hinweis(page)).not.toHaveText('Pip läuft …', { timeout: 10_000 });
    await knopf(page, 'Alle Karten weg').click();
    await expect(rest(page, 'vor')).toHaveText('3');
    await expect(rest(page, 'hüpfen')).toHaveText('1');
    await lege(page, def.solution);
    await los(page).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 10_000 });
  });

  test('«Pip zurück» und «Nochmal» ändern die Restzahl nicht', async ({ page }) => {
    await page.goto('./#w2-02');
    await lege(page, 'FJRF');
    await los(page).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 10_000 });
    await page.getByRole('dialog').getByRole('button', { name: 'Nochmal' }).click();
    await expect(rest(page, 'vor')).toHaveText('1');
    await expect(rest(page, 'hüpfen')).toHaveText('0');
    await expect(rest(page, 'rechts')).toHaveText('0');
    await expect(rest(page, 'links')).toHaveText('1');
  });

  test('Kartenknopf und Leiste heissen «sammeln» (Text und Vorlesename)', async ({ page }) => {
    await page.goto('./#w1-04');
    await expect(knopf(page, 'Karte sammeln legen').locator('.card')).toContainText('sammeln');
    await lege(page, 'P');
    await expect(page.getByRole('button', { name: /^Karte 1: sammeln\. Antippen zum Wegnehmen$/ })).toBeVisible();
    await expect(page.getByText('Apfel-Karte')).toHaveCount(0);
  });
});

test.describe('Foto', () => {
  test.beforeEach(async ({ page }) => { await frisch(page); });

  test('Foto-Übernahme: Restzahl passt zu den übernommenen Karten, Zurückgeben geht', async ({ page }) => {
    await scannerLiefert(page, ergebnis('w2-02', ['move', 'jump', 'turnR']));
    await page.goto('./#foto');
    await waehleFoto(page);
    await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten' })).toBeVisible();
    await page.waitForTimeout(500);
    await los(page).click();
    await expect(page).toHaveURL(/#w2-02$/);
    await expect(page.locator('.prog .slotcard')).toHaveCount(3);
    await expect(rest(page, 'vor')).toHaveText('2');
    await expect(rest(page, 'hüpfen')).toHaveText('0');
    await expect(rest(page, 'rechts')).toHaveText('0');
    await expect(rest(page, 'links')).toHaveText('1');
    await expect(hinweis(page)).toHaveText('Die Karten sind fertig, aber Pip ist noch nicht beim Stern.', { timeout: 10_000 });
    await knopf(page, 'Karte hüpfen legen').click();
    await expect(hinweis(page)).toHaveText('Keine Hüpf-Karte mehr übrig. Nimm eine aus der Leiste weg, wenn du sie woanders brauchst.');
    await lege(page, 'F');
    await expect(rest(page, 'vor')).toHaveText('1');
    await los(page).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 10_000 });
  });

  test('Reihenfolge: «gibt es nicht» vor «Vorrat überzogen» vor «unsicher»', async ({ page }) => {
    // 2-1: vor 3, hüpfen 1; gelegt: sammeln (gibt es nicht), 2× hüpfen (Vorrat), ? (unsicher)
    await scannerLiefert(page, ergebnis('w2-01', ['pick', 'jump', 'jump', '?']));
    await page.goto('./#foto');
    await waehleFoto(page);
    await expect(status(page)).toHaveText('Die Sammel-Karte gibt es bei dieser Aufgabe nicht. Tippe Feld 1 an und wähle eine andere Karte.');
    await expect(page.locator('.seenprog li.bad')).toHaveCount(1); // nur Feld 1, Vorrat-Felder noch nicht
    await feld(page, 1).click();
    const wahl = page.getByRole('dialog');
    // hüpfen ist schon überzogen und wird nicht angeboten
    await expect(wahl.getByRole('button', { name: 'hüpfen', exact: true })).toHaveCount(0);
    await wahl.getByRole('button', { name: 'vor', exact: true }).click();
    await expect(status(page)).toHaveText('Du hast 2 Hüpf-Karten gelegt, es gibt nur 1. Tippe eine davon an und wähle etwas anderes.');
    await expect(page.locator('.seenprog li.bad')).toHaveCount(2);
    await feld(page, 3).click();
    await wahl.getByRole('button', { name: 'vor', exact: true }).click();
    await expect(status(page)).toHaveText(/^Bei einem Feld bin ich unsicher/);
    await page.waitForTimeout(500);
    await los(page).click();
    await expect(page).toHaveURL(/#foto$/);
    await feld(page, 4).click();
    // vor: 2 gelegt (Feld 1 und 3) von 3 → noch wählbar; hüpfen 1 von 1 → nicht
    await expect(wahl.getByRole('button', { name: 'vor', exact: true })).toBeVisible();
    await expect(wahl.getByRole('button', { name: 'hüpfen', exact: true })).toHaveCount(0);
    await wahl.getByRole('button', { name: 'vor', exact: true }).click();
    await los(page).click();
    await expect(page).toHaveURL(/#w2-01$/);
  });

  test('zwei Arten zugleich überzogen: ein Satz für beide, Zahl der zu ändernden Karten', async ({ page }) => {
    await scannerLiefert(page, ergebnis('w2-02', ['move', 'move', 'move', 'move', 'turnL', 'turnL']));
    await page.goto('./#foto');
    await waehleFoto(page);
    await expect(status(page)).toHaveText('Du hast 4 Vorwärts-Karten gelegt, es gibt nur 3. Und du hast 2 Links-Karten gelegt, es gibt nur 1. Tippe 2 davon an und wähle etwas anderes.');
    await expect(page.locator('.seenprog li.bad')).toHaveCount(6);
    await expect(page.getByRole('img', { name: 'Spielfeld der Aufgabe 2-2' })).toBeInViewport({ ratio: 1 });
  });

  test('alte Kartenbögen mit «Apfel» (Marker 11, Korpus vor M3e) werden als «sammeln» erkannt', async ({ page }) => {
    test.setTimeout(90_000);
    const bilder = korpus(join(KORPUS, 'legeblatt'))
      .filter((b) => b.levelId && b.slots.slice(0, 6).includes('pick')).slice(0, 3);
    expect(bilder.length).toBeGreaterThan(0);
    let ok = 0;
    for (const b of bilder) {
      await page.goto('./#foto');
      await page.reload();
      await waehleFoto(page, b.jpg);
      const da = await page.getByRole('heading', { name: /^Ich sehe/ }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
      if (!da) continue;
      const i = b.slots.indexOf('pick');
      await expect(feld(page, i + 1), b.jpg).toHaveAccessibleName(new RegExp(`^Feld ${i + 1}: (sammeln|unsicher)`));
      if (/^Feld \d+: sammeln/.test((await feld(page, i + 1).getAttribute('aria-label')) ?? '')) ok++;
    }
    expect(ok, 'mindestens eine alte Apfel-Karte als «sammeln» erkannt').toBeGreaterThan(0);
  });
});

test('Bildschirmfotos für den Prüfbericht (docs/etappen/M3e-pruefung/)', async ({ page }) => {
  const p = test.info().project.name.includes('hoch') ? 'hoch' : 'quer';
  const dir = 'docs/etappen/M3e-pruefung';
  await frisch(page);
  await page.goto('./#w2-02');
  await lege(page, 'FL');
  await knopf(page, 'Karte links legen').click();
  await page.screenshot({ path: `${dir}/rest-${p}.png` });
  await scannerLiefert(page, ergebnis('w2-05', ['move', 'turnR', 'move', 'pick', 'move', 'turnL', 'move', 'jump', 'jump', 'move']));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(status(page)).toContainText('Hüpf-Karten');
  await page.screenshot({ path: `${dir}/bestaetigung-${p}.png` });
});

test('Übung 2 (Vorrat 3+2+2 > 5): volle Leiste sperrt weiterhin alle Kartenknöpfe (Ersatz für den alten Übung-1-Fall)', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => { localStorage.clear(); history.replaceState(null, '', location.pathname); });
  await page.reload();
  for (let i = 0; i < 4; i++) await knopf(page, 'Weiter').click();
  await lege(page, 'FF');
  await los(page).click();
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click({ timeout: 8000 });
  await lege(page, 'FLFLR');
  await expect(page.locator('.prog .slotcard')).toHaveCount(5);
  for (const b of await page.locator('.palette button').all()) await expect(b).toBeDisabled();
  await expect(page.getByRole('status')).toContainText('diese Karte braucht Pip nicht');
});
