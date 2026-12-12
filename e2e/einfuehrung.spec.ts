import { expect, test, type Page } from '@playwright/test';
import { INTRO_BASICS } from '../src/content/tutorial';
import { WORLD1 } from '../src/content/world1';
import { ALL_LEVELS } from '../src/content/worlds';
import { INTRO_KEY, einfuehrungDurch, frisch, neuesGeraet } from './helfer/spiel';

/** M3b: Einführung beim ersten Start (docs/etappen/M3b.md, K1–K8). */

const knopf = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const weltkarte = (page: Page) => page.getByRole('heading', { name: 'Logikarte' });
const blase = (page: Page) => page.getByRole('status');
const merker = (page: Page) => page.evaluate((k) => localStorage.getItem(k), INTRO_KEY);

/** Kein Scrollen und alle sichtbaren Knöpfe mindestens 44 px. */
async function passt(page: Page) {
  const [sh, ih, sw, iw] = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth]);
  expect(sh, 'kein senkrechtes Scrollen').toBeLessThanOrEqual(ih);
  expect(sw, 'kein waagrechtes Scrollen').toBeLessThanOrEqual(iw);
  for (const b of await page.getByRole('button').all()) {
    if (!(await b.isVisible())) continue;
    const box = (await b.boundingBox())!;
    const name = (await b.getAttribute('aria-label')) ?? (await b.innerText());
    expect(box.width, `Breite «${name}»`).toBeGreaterThanOrEqual(44);
    expect(box.height, `Höhe «${name}»`).toBeGreaterThanOrEqual(44);
  }
}

/** Der Finger zeigt auf diesen Knopf (leuchtet, hat den Finger). */
async function gezeigt(page: Page, name: string | RegExp) {
  const b = typeof name === 'string' ? knopf(page, name) : page.getByRole('button', { name });
  await expect(b).toHaveClass(/target/);
  await expect(b.locator('.finger')).toBeVisible();
  return b;
}

async function bisZurUebung(page: Page) {
  for (let i = 0; i < 4; i++) await knopf(page, 'Weiter').click();
  await expect(page.getByText(`Übung 1 von ${INTRO_BASICS.exercises.length}`)).toBeVisible();
}

const fehler: string[] = [];
test.beforeEach(({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(String(e)));
});
test.afterEach(() => { expect(fehler, 'JavaScript-Fehler').toEqual([]); });

test('K1: frisches Gerät startet mit der Einführung statt der Weltkarte', async ({ page }) => {
  await neuesGeraet(page);
  await expect(page).toHaveURL(/#anleitung$/);
  await expect(page.getByRole('heading', { name: 'Pip' })).toBeVisible();
  await expect(page.getByText('Das ist Pip, der Igel. Pip will zum Stern.')).toBeVisible();
  await expect(weltkarte(page)).toHaveCount(0);
});

test('K2: mit Fortschritt oder gesehener Einführung startet die Weltkarte; Direktlinks gehen direkt', async ({ page }) => {
  await neuesGeraet(page);
  await page.evaluate(() => { localStorage.setItem('logikarte.progress.v1', JSON.stringify({ 'w1-01': 3 })); history.replaceState(null, '', location.pathname); });
  await page.reload();
  await expect(weltkarte(page)).toBeVisible();
  expect(await merker(page)).toBeNull();

  await frisch(page); // nur Merker, kein Fortschritt
  await expect(weltkarte(page)).toBeVisible();

  await neuesGeraet(page);
  await page.goto('./#w1-03');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Steine im Weg' })).toBeVisible();
  await page.goto('./#drucken');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Zum Ausdrucken' })).toBeVisible();
});

test('K3: «Überspringen» auf Seite 1 führt zur Weltkarte, danach kommt die Einführung nicht mehr', async ({ page }) => {
  await neuesGeraet(page);
  await knopf(page, 'Überspringen').click();
  await expect(weltkarte(page)).toBeVisible();
  expect(await merker(page)).not.toBeNull();
  await page.reload();
  await expect(weltkarte(page)).toBeVisible();
  await page.goto('./');
  await expect(weltkarte(page)).toBeVisible();
});

test('K3: «Überspringen» gibt es auf jeder Seite und in jeder Übung', async ({ page }) => {
  await neuesGeraet(page);
  for (let i = 0; i < 4; i++) { await expect(knopf(page, 'Überspringen')).toBeVisible(); await knopf(page, 'Weiter').click(); }
  await expect(page.getByText(`Übung 1 von ${INTRO_BASICS.exercises.length}`)).toBeVisible();
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Überspringen').click();
  await expect(weltkarte(page)).toBeVisible();
  expect(await merker(page)).not.toBeNull();
  await page.reload();
  await expect(weltkarte(page)).toBeVisible();
});

test('K4: vier Bilderseiten mit Bild, kurzem Text, Vorlesen und «Weiter»; die Karten wie im Spiel', async ({ page }) => {
  await neuesGeraet(page);
  const seiten = [
    'Das ist Pip, der Igel. Pip will zum Stern.',
    'Pip läuft nur, wenn du ihm Karten gibst.',
    'Lege Karten in die Leiste. Dann tippe auf Los.',
    'Am Tisch geht das auch: Aufgabenkarte und Karten aufs Legeblatt legen und mit Foto zeigen.'
  ];
  const vorlesen = await page.evaluate(() => 'speechSynthesis' in window);
  for (const [i, text] of seiten.entries()) {
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.locator('.introbody .art')).toBeVisible();
    if (vorlesen) await expect(knopf(page, 'Vorlesen')).toBeVisible();
    if (i === 1) {
      for (const [k, lbl] of [['move', 'vor'], ['turnL', 'links'], ['turnR', 'rechts'], ['pick', 'sammeln']]) {
        await expect(page.locator(`.cards4 .card.${k}`)).toContainText(lbl);
      }
    }
    await knopf(page, 'Weiter').click();
  }
  await expect(page.getByText(`Übung 1 von ${INTRO_BASICS.exercises.length}`)).toBeVisible();
});

test('K5/K6: geführte Übungen bis zum Ende, falsches Tippen ist keine Sackgasse, keine Sterne', async ({ page }) => {
  await neuesGeraet(page);
  await bisZurUebung(page);

  // Übung 1: vor, vor, Los
  await expect(blase(page)).toHaveText('Tippe auf «vor».');
  await expect(knopf(page, 'Los')).toHaveClass(/dim/);
  await (await gezeigt(page, 'Karte vor legen')).click();
  // zu früh auf «Los»: freundlicher Hinweis, weiter geht es mit «vor»
  await knopf(page, 'Los').click();
  await expect(blase(page)).toContainText('Pip braucht noch mehr Karten', { timeout: 5000 });
  await (await gezeigt(page, 'Karte vor legen')).click();
  await expect(blase(page)).toContainText('Los');
  await (await gezeigt(page, 'Los')).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Super!' })).toBeVisible({ timeout: 8000 });
  await expect(dialog.getByText('So einfach ist das.')).toBeVisible();
  await expect(dialog.getByLabel(/von 3 Sternen/)).toHaveCount(0);
  await dialog.getByRole('button', { name: /Weiter/ }).click();

  // Übung 2: vor, links, vor, Los – dazwischen falsch «rechts»
  await expect(page.getByText(`Übung 2 von ${INTRO_BASICS.exercises.length}`)).toBeVisible();
  await (await gezeigt(page, 'Karte vor legen')).click();
  await expect(blase(page)).toContainText('Schau auf den orangen Punkt: Dort ist links.');
  await expect(page.locator('.boardwrap.showturn-left')).toBeVisible();
  await gezeigt(page, 'Karte links legen');
  await expect(knopf(page, 'Karte rechts legen')).toHaveClass(/dim/);
  await expect(knopf(page, 'Karte rechts legen')).toBeEnabled(); // gedämpft, aber bedienbar
  await knopf(page, 'Karte rechts legen').click();
  await expect(blase(page)).toContainText('Hoppla, das ist «rechts». Hier braucht Pip «links».');
  await (await gezeigt(page, /^Karte 2: rechts/)).click();
  await expect(page.locator('.prog .slotcard')).toHaveCount(1);
  await (await gezeigt(page, 'Karte links legen')).click();
  await (await gezeigt(page, 'Karte vor legen')).click();
  await (await gezeigt(page, 'Los')).click();
  await expect(dialog.getByRole('heading', { name: 'Toll!' })).toBeVisible({ timeout: 8000 });
  // Jubel nur einmal angesagt: die Blase dahinter ist im Sieg kein Status
  await expect(page.getByRole('status')).toHaveCount(0);
  await dialog.getByRole('button', { name: /Weiter/ }).click();

  // Übung 3: vor, rechts, vor – der violette Punkt leuchtet, falsch «links» lässt sich wegnehmen
  await expect(page.getByText(`Übung 3 von ${INTRO_BASICS.exercises.length}`)).toBeVisible();
  await (await gezeigt(page, 'Karte vor legen')).click();
  await expect(blase(page)).toContainText('Schau auf den violetten Punkt: Dort ist rechts.');
  await expect(page.locator('.boardwrap.showturn-right')).toBeVisible();
  await expect(page.locator('.boardwrap.showturn-left')).toHaveCount(0);
  await knopf(page, 'Karte links legen').click();
  await expect(blase(page)).toContainText('Hoppla, das ist «links». Hier braucht Pip «rechts».');
  await (await gezeigt(page, /^Karte 2: links/)).click();
  await (await gezeigt(page, 'Karte rechts legen')).click();
  await (await gezeigt(page, 'Karte vor legen')).click();
  await (await gezeigt(page, 'Los')).click();
  await expect(dialog.getByRole('heading', { name: 'Prima!' })).toBeVisible({ timeout: 8000 });
  await dialog.getByRole('button', { name: /Weiter/ }).click();

  // Abschluss
  await expect(page.getByText('Jetzt kannst du es alleine!')).toBeVisible();
  await knopf(page, 'Zur Weltkarte').click();
  await expect(weltkarte(page)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Rätsel 1-1:.*als Nächstes$/ })).toBeVisible();
  await expect(page.getByRole('region', { name: /^Welt 1/ }).getByText(`0 von ${WORLD1.length * 3} Sternen`)).toBeVisible();
  await expect(page.locator('.path li')).toHaveCount(ALL_LEVELS.length);
  const progress = JSON.parse(await page.evaluate(() => localStorage.getItem('logikarte.progress.v1') ?? '{}'));
  expect(Object.keys(progress).filter((k) => k.startsWith('t-'))).toEqual([]);
  expect(await merker(page)).not.toBeNull();
  await page.reload();
  await expect(weltkarte(page)).toBeVisible();
});

test('K6: Übungen erscheinen nicht im Druck', async ({ page }) => {
  await frisch(page);
  await page.goto('./#drucken');
  await expect(page.locator('.tasktile')).toHaveCount(ALL_LEVELS.length);
  await expect(page.locator('[data-doc^="t-"]')).toHaveCount(0);
  await expect(page.locator('[data-task^="t-"]')).toHaveCount(0);
});

test('K7: «Anleitung» auf der Weltkarte startet die Einführung neu; Fortschritt bleibt', async ({ page }) => {
  await frisch(page);
  await page.evaluate(() => localStorage.setItem('logikarte.progress.v1', JSON.stringify({ 'w1-01': 3, 'w1-02': 2 })));
  await page.reload();
  const anleitung = knopf(page, 'Anleitung');
  const box = (await anleitung.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await anleitung.click();
  // M3d: Auswahl der Anleitung (Grundlagen oder Hüpfen)
  await page.getByRole('dialog').getByRole('button', { name: 'Pip und die Karten', exact: true }).click();
  await expect(page.getByText('Das ist Pip, der Igel. Pip will zum Stern.')).toBeVisible();
  await bisZurUebung(page);
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Los').click();
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click({ timeout: 8000 });
  await knopf(page, 'Überspringen').click();
  await expect(page.getByText(`5 von ${WORLD1.length * 3} Sternen`)).toBeVisible();
});

test('K8: jede Seite und Übung ohne Scrollen, alle Knöpfe ≥ 44 px', async ({ page }) => {
  await neuesGeraet(page);
  for (let i = 0; i < 4; i++) { await passt(page); await knopf(page, 'Weiter').click(); }
  await passt(page);
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Karte vor legen').click();
  await passt(page);
  await knopf(page, 'Los').click();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 });
  await passt(page);
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click();
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Karte rechts legen').click(); // längster Hinweis
  await passt(page);
  await page.getByRole('button', { name: /^Karte 2: rechts/ }).click();
  await knopf(page, 'Karte links legen').click();
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Los').click();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 });
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click();
  await knopf(page, 'Karte vor legen').click();
  await passt(page);
  await knopf(page, 'Karte rechts legen').click();
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Los').click();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 });
  await page.getByRole('dialog').getByRole('button', { name: /Weiter/ }).click();
  await passt(page);
});

test('K8: reduzierte Bewegung: Finger und Leuchten stehen still, Übung lässt sich lösen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await neuesGeraet(page);
  await bisZurUebung(page);
  const b = await gezeigt(page, 'Karte vor legen');
  expect(await b.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  expect(await b.locator('.finger').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await b.click();
  await knopf(page, 'Karte vor legen').click();
  await knopf(page, 'Los').click();
  await expect(page.getByRole('heading', { name: 'Super!' })).toBeVisible({ timeout: 5000 });
});

test('ohne Speicher (privater Modus): Einführung erscheint, Überspringen geht, nichts stürzt ab', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('verboten', 'SecurityError'); } }); });
  await page.goto('./');
  await expect(page.getByText('Das ist Pip, der Igel. Pip will zum Stern.')).toBeVisible();
  await knopf(page, 'Überspringen').click();
  await expect(weltkarte(page)).toBeVisible();
  // ohne Speicher gibt es keinen Merker: beim nächsten Start kommt die Einführung wieder
  await page.reload();
  await expect(page.getByText('Das ist Pip, der Igel. Pip will zum Stern.')).toBeVisible();
});

test('Korrektur T1: «Weiter» reagiert sofort auf jeder Seite, «Anleitung» gleich nach dem Öffnen', async ({ page }) => {
  await neuesGeraet(page);
  for (const p of INTRO_BASICS.pages.slice(1)) {
    await knopf(page, 'Weiter').click({ noWaitAfter: true });
    await expect(page.getByRole('heading', { name: p.title })).toBeVisible({ timeout: 500 });
  }
  // Bild 3 ist ein Bild: kein Finger, kein Knopf «Los»
  await knopf(page, 'Zurück').click();
  await expect(page.locator('.intro .finger')).toHaveCount(0);
  await expect(knopf(page, 'Los')).toHaveCount(0);
  await frisch(page);
  await page.reload();
  await knopf(page, 'Anleitung').click({ timeout: 1000 });
  await page.getByRole('dialog').getByRole('button', { name: 'Pip und die Karten', exact: true }).click({ timeout: 1000 });
  await expect(page.getByText(INTRO_BASICS.pages[0].text)).toBeVisible({ timeout: 1000 });
});

test('Korrektur T2: Neuladen mitten in der Einführung macht dort weiter; «Anleitung» beginnt vorne', async ({ page }) => {
  await neuesGeraet(page);
  await knopf(page, 'Weiter').click();
  await knopf(page, 'Weiter').click();
  await expect(page.getByRole('heading', { name: INTRO_BASICS.pages[2].title })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: INTRO_BASICS.pages[2].title })).toBeVisible();
  // App neu geöffnet (ohne Adresse), Sitzung läuft noch: ebenfalls dort weiter
  await page.evaluate(() => history.replaceState(null, '', location.pathname));
  await page.reload();
  await expect(page.getByRole('heading', { name: INTRO_BASICS.pages[2].title })).toBeVisible();
  await knopf(page, 'Weiter').click();
  await knopf(page, 'Weiter').click();
  await expect(page.getByText(`Übung 1 von ${INTRO_BASICS.exercises.length}`)).toBeVisible();
  await page.reload();
  await expect(page.getByText(`Übung 1 von ${INTRO_BASICS.exercises.length}`)).toBeVisible();
  await knopf(page, 'Überspringen').click();
  await knopf(page, 'Anleitung').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pip und die Karten', exact: true }).click();
  await expect(page.getByText(INTRO_BASICS.pages[0].text)).toBeVisible();
});

test('Korrektur P1: nach der Einführung führt Browser-Zurück nicht wieder hinein', async ({ page }) => {
  await neuesGeraet(page);
  await einfuehrungDurch(page);
  await expect(weltkarte(page)).toBeVisible();
  await expect(page).not.toHaveURL(/#anleitung/);
  // über «Anleitung» geöffnet: Zurück nach dem Überspringen bleibt auf der Weltkarte
  await knopf(page, 'Anleitung').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pip und die Karten', exact: true }).click();
  await knopf(page, 'Überspringen').click();
  await page.goBack();
  await expect(weltkarte(page)).toBeVisible();
  await expect(page.getByText(INTRO_BASICS.pages[0].text)).toHaveCount(0);
});

test('Korrektur P9: unbekannte Adresse auf frischem Gerät zeigt die Einführung', async ({ page }) => {
  await neuesGeraet(page);
  await page.goto('./#gibt-es-nicht');
  await page.reload();
  await expect(page.getByText(INTRO_BASICS.pages[0].text)).toBeVisible();
  await knopf(page, 'Überspringen').click();
  await expect(weltkarte(page)).toBeVisible();
});
