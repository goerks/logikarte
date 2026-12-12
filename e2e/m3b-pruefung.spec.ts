import { expect, test, type Page } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { puzzleCode } from '../src/core/codes';
import { INTRO_KEY, frisch, lege, neuesGeraet } from './helfer/spiel';

/**
 * Prüfung M3b (Rollen review und qualitaet-test): Ergänzungen zu e2e/einfuehrung.spec.ts.
 * Grenzfälle der Erststart-Logik, Abgrenzung des normalen Spiels vom geführten Modus,
 * Übungen ausserhalb von Adressen und Foto, offline, Screenshots aller Einführungs-Bildschirme.
 */

const knopf = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const weltkarte = (page: Page) => page.getByRole('heading', { name: 'Logikarte' });
const SEITE1 = 'Das ist Pip, der Igel. Pip will zum Stern.';
const merker = (page: Page) => page.evaluate((k) => localStorage.getItem(k), INTRO_KEY);

const fehler: string[] = [];
test.beforeEach(({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(String(e)));
});
test.afterEach(() => { expect(fehler, 'JavaScript-Fehler').toEqual([]); });

async function bisZurUebung(page: Page) {
  for (let i = 0; i < 4; i++) await knopf(page, 'Weiter').click();
  await expect(page.getByText('Übung 1 von 2')).toBeVisible();
}

test.describe('Erststart-Logik', () => {
  test('leere Adresse mit «#» zählt wie ohne Adresse: Einführung', async ({ page }) => {
    await neuesGeraet(page);
    await page.goto('./#');
    await page.reload();
    await expect(page.getByText(SEITE1)).toBeVisible();
  });

  test('Abbruch mitten in der Einführung: Merker bleibt leer, beim nächsten Start kommt sie wieder', async ({ page }) => {
    await neuesGeraet(page);
    await bisZurUebung(page);
    await knopf(page, 'Karte vor legen').click();
    expect(await merker(page)).toBeNull();
    await page.goto('./');
    await page.evaluate(() => history.replaceState(null, '', location.pathname));
    await page.reload();
    await expect(page.getByText(SEITE1)).toBeVisible();
  });

  test('Direktlink auf ein Rätsel beim frischen Gerät, gelöst: danach startet die App mit der Weltkarte', async ({ page }) => {
    await neuesGeraet(page);
    await page.goto('./#w1-01');
    await page.reload();
    await lege(page, 'FFF');
    await knopf(page, 'Los').click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 });
    await page.goto('./');
    await page.evaluate(() => history.replaceState(null, '', location.pathname));
    await page.reload();
    await expect(weltkarte(page)).toBeVisible();
    expect(await merker(page)).toBeNull(); // Fortschritt allein genügt (K2)
  });

  test('Browser-Zurück nach «Überspringen» (Befund): landet wieder in der Einführung', async ({ page }) => {
    await neuesGeraet(page);
    await knopf(page, 'Überspringen').click();
    await expect(weltkarte(page)).toBeVisible();
    await page.goBack();
    // Dokumentiert das heutige Verhalten: #anleitung liegt noch im Verlauf. Siehe Befund in docs/etappen/M3b-pruefung.md.
    await expect(page.getByText(SEITE1)).toBeVisible();
    await knopf(page, 'Überspringen').click();
    await expect(weltkarte(page)).toBeVisible();
  });

  test('Browser-Zurück aus der Einführung (über «Anleitung») führt zur Weltkarte, Fortschritt bleibt', async ({ page }) => {
    await frisch(page);
    await page.evaluate(() => localStorage.setItem('logikarte.progress.v1', JSON.stringify({ 'w1-01': 3 })));
    await page.reload();
    await knopf(page, 'Anleitung').click();
    await bisZurUebung(page);
    await knopf(page, 'Karte vor legen').click();
    await page.goBack();
    await expect(weltkarte(page)).toBeVisible();
    await expect(page.getByText(`3 von ${WORLD1.length * 3} Sternen`)).toBeVisible();
  });
});

test.describe('Übungen bleiben ausserhalb der Welten (K6)', () => {
  test('#t-01 und #t-02 öffnen keine Übung, sondern die Weltkarte; #foto/t-01 öffnet den Sucher ohne Rätsel', async ({ page }) => {
    await frisch(page);
    for (const id of ['t-01', 't-02']) {
      await page.goto(`./#${id}`);
      await expect(weltkarte(page)).toBeVisible();
      await expect(page.getByText('Übung', { exact: false })).toHaveCount(0);
    }
    await page.goto('./#foto/t-01');
    await expect(page.getByText(/Übung|Zwei Schritte/)).toHaveCount(0);
  });

  test('Übungen lösen ändert den Fortschritt nicht, auch nicht mit bestehendem Fortschritt', async ({ page }) => {
    await frisch(page);
    const vorher = JSON.stringify({ 'w1-01': 2 });
    await page.evaluate((v) => localStorage.setItem('logikarte.progress.v1', v), vorher);
    await page.goto('./#anleitung');
    await bisZurUebung(page);
    await lege(page, 'FF');
    await knopf(page, 'Los').click();
    await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click({ timeout: 8000 });
    await lege(page, 'FLF');
    await knopf(page, 'Los').click();
    await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click({ timeout: 8000 });
    await knopf(page, 'Zur Weltkarte').click();
    expect(await page.evaluate(() => localStorage.getItem('logikarte.progress.v1'))).toBe(vorher);
  });
});

test.describe('Geführter Modus verändert das normale Spiel nicht', () => {
  test('normales Rätsel: kein Leuchten, kein Finger, keine Dämpfung; Code, Sterne, Hinweis und Zurück sind da', async ({ page }) => {
    await frisch(page);
    await page.goto('./#w1-01');
    await expect(page.locator('.level.guided')).toHaveCount(0);
    await expect(page.locator('.target, .dim, .finger, .bubble')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Zur Weltkarte' })).toBeVisible();
    await expect(page.locator('.codebadge')).toBeVisible();
    await expect(knopf(page, 'Überspringen')).toHaveCount(0);
    await expect(page.locator('.prog .hint')).toHaveText('Tippe unten auf eine Karte. Sie kommt in die Leiste.');
    await lege(page, 'FFF');
    await knopf(page, 'Los').click();
    const d = page.getByRole('dialog');
    await expect(d.getByLabel(/von 3 Sternen/)).toBeVisible({ timeout: 8000 });
    await expect(page.locator('.target, .finger, .cheer')).toHaveCount(0);
  });
});

test.describe('Übungen: Grenzfälle ohne Sackgasse (K5)', () => {
  test('falsche Karte trotzdem abspielen: Pip stösst an, Hinweis zeigt auf die Karte, danach lösbar', async ({ page }) => {
    await neuesGeraet(page);
    await bisZurUebung(page);
    await lege(page, 'FF');
    await knopf(page, 'Los').click();
    await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click({ timeout: 8000 });
    await lege(page, 'FRF');
    await knopf(page, 'Los').click(); // «Los» ist gedämpft, aber bedienbar
    await expect(page.getByRole('status')).toContainText('Hoppla, das ist «rechts»', { timeout: 8000 });
    const falsch = page.getByRole('button', { name: /^Karte 2: rechts/ });
    await expect(falsch).toHaveClass(/target/);
    await falsch.click();
    // Leiste jetzt: vor, vor – die nachgerückte Karte ist wieder falsch, der Hinweis zeigt auf sie
    await expect(page.getByRole('status')).toContainText('Hoppla, das ist «vor». Hier braucht Pip «links».');
    await page.getByRole('button', { name: /^Karte 2: vor/ }).click();
    await knopf(page, 'Karte links legen').click();
    await knopf(page, 'Karte vor legen').click();
    await knopf(page, 'Karte vor legen').click();
    // vor, links, vor, vor -> zu viel; Hinweis zeigt auf die überzählige Karte
    await expect(page.getByRole('status')).toContainText('diese Karte braucht Pip nicht');
    await page.getByRole('button', { name: /^Karte 4: vor/ }).click();
    await knopf(page, 'Los').click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Toll!' })).toBeVisible({ timeout: 8000 });
  });

  test('schnelles Mehrfachtippen auf «vor» füllt die Leiste, jede Karte lässt sich wegnehmen', async ({ page }) => {
    await neuesGeraet(page);
    await bisZurUebung(page);
    const vor = knopf(page, 'Karte vor legen');
    for (let i = 0; i < 5; i++) await vor.click({ delay: 0 });
    await expect(page.locator('.prog .slotcard')).toHaveCount(5);
    await expect(vor).toBeDisabled();
    await expect(page.getByRole('status')).toContainText('diese Karte braucht Pip nicht');
    for (let n = 5; n > 2; n--) await page.getByRole('button', { name: new RegExp(`^Karte ${n}: vor`) }).click();
    await expect(page.getByRole('status')).toContainText('«Los»');
    await knopf(page, 'Los').click();
    await expect(page.getByRole('heading', { name: 'Super!' })).toBeVisible({ timeout: 8000 });
  });

  test('«Überspringen» während Pip läuft: Weltkarte, keine Fehler, Merker gesetzt', async ({ page }) => {
    await neuesGeraet(page);
    await bisZurUebung(page);
    await lege(page, 'FF');
    await knopf(page, 'Los').click();
    await knopf(page, 'Überspringen').click();
    await expect(weltkarte(page)).toBeVisible();
    await page.waitForTimeout(1500); // laufende Zeitgeber dürfen nichts mehr anstossen
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await merker(page)).not.toBeNull();
  });
});

test('offline: frisches Gerät startet nach dem ersten Laden ohne Netz mit der Einführung', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Service Worker in Playwright-WebKit unzuverlässig');
  await page.goto('./');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.evaluate(() => { localStorage.clear(); history.replaceState(null, '', location.pathname); });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(SEITE1)).toBeVisible();
  await bisZurUebung(page);
  await lege(page, 'FF');
  await knopf(page, 'Los').click();
  await expect(page.getByRole('heading', { name: 'Super!' })).toBeVisible({ timeout: 8000 });
  await context.setOffline(false);
});

test('Screenshots aller Einführungs-Bildschirme', async ({ page }, info) => {
  const bild = async (name: string) => {
    await page.waitForTimeout(150);
    await page.screenshot({ path: `test-results/m3b-bilder/${info.project.name}-${name}.png` });
  };
  await neuesGeraet(page);
  for (let i = 1; i <= 4; i++) { await bild(`seite${i}`); await knopf(page, 'Weiter').click(); }
  await bild('uebung1-start');
  await lege(page, 'FF');
  await knopf(page, 'Los').click();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 });
  await bild('uebung1-sieg');
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click();
  await lege(page, 'F');
  await bild('uebung2-links');
  await lege(page, 'R');
  await bild('uebung2-falsch');
  await page.getByRole('button', { name: /^Karte 2: rechts/ }).click();
  await lege(page, 'LF');
  await knopf(page, 'Los').click();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 });
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click();
  await bild('abschluss');
  await knopf(page, 'Zur Weltkarte').click();
  await bild('weltkarte');
});

/**
 * Ebene 5 des Testkonzepts («vom ersten Öffnen bis zum letzten Stern»): durchspielen.spec.ts startet seit M3b
 * mit gesetztem Merker und überspringt so den echten Erststart. Hier der vollständige Weg eines neuen Kindes.
 */
test('neues Kind: Einführung ganz durchlaufen, danach Welt 1 komplett mit bester Lösung', async ({ page }) => {
  test.setTimeout(150_000);
  await neuesGeraet(page);
  await bisZurUebung(page);
  await lege(page, 'FF');
  await knopf(page, 'Los').click();
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click({ timeout: 8000 });
  await lege(page, 'FLF');
  await knopf(page, 'Los').click();
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click({ timeout: 8000 });
  await knopf(page, 'Zur Weltkarte').click();
  for (const def of WORLD1) {
    const node = page.getByRole('button', { name: new RegExp(`^Rätsel ${puzzleCode(def.id)}:`) });
    await expect(node).toHaveAccessibleName(/als Nächstes$/);
    await node.click();
    await lege(page, def.solution);
    await knopf(page, 'Los').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('3 von 3 Sternen')).toBeVisible({ timeout: def.solution.length * 900 + 3000 });
    await page.getByRole('button', { name: 'Weltkarte ansehen' }).click();
  }
  await expect(page.getByText(`${WORLD1.length * 3} von ${WORLD1.length * 3} Sternen`)).toBeVisible();
  await page.reload();
  await expect(weltkarte(page)).toBeVisible();
});
