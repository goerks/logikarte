import { expect, type Page } from '@playwright/test';
import { INTRO_BASICS } from '../../src/content/tutorial';
import { fromCode } from '../../src/core/cards';
import { CARD_LABEL } from '../../src/ui/Card';

/** Merker im Speicher: Einführung gesehen (M3b). */
export const INTRO_KEY = 'logikarte.intro.v1';

/** Legt Karten nach Kartencode (F, L, R, P) über die Kartenknöpfe. */
export async function lege(page: Page, code: string) {
  for (const k of fromCode(code)) await page.getByRole('button', { name: `Karte ${CARD_LABEL[k]} legen` }).click();
}

/** Leerer Speicher und Start ohne Adresse; mit `intro` gilt die Einführung als gesehen. */
async function leer(page: Page, intro: boolean) {
  await page.goto('./');
  await page.evaluate(({ key, intro }) => {
    localStorage.clear();
    if (intro) localStorage.setItem(key, '1');
    history.replaceState(null, '', location.pathname); // die Einführung hat die Adresse auf #anleitung gesetzt
  }, { key: INTRO_KEY, intro });
  await page.reload();
}

/** Frischer Start wie bei einem neuen Kind, das die Einführung schon kennt: kein Fortschritt gespeichert. */
export const frisch = (page: Page) => leer(page, true);

/** Wirklich frisches Gerät: kein Fortschritt, Einführung nie gesehen. */
export const neuesGeraet = (page: Page) => leer(page, false);

/** Für Tests mit eigenem Browser-Kontext: Einführung gilt bei jedem Laden als gesehen. */
export async function ohneEinfuehrung(page: Page) {
  await page.addInitScript((key) => { try { localStorage.setItem(key, '1'); } catch { /* ohne Speicher */ } }, INTRO_KEY);
}

/** Geht die ganze Einführung durch, wie ein Kind dem Finger folgt: Seiten, alle Übungen, Abschluss. */
export async function einfuehrungDurch(page: Page) {
  const knopf = (name: string) => page.getByRole('button', { name, exact: true });
  for (let i = 0; i < INTRO_BASICS.pages.length; i++) await knopf('Weiter').click();
  for (const ex of INTRO_BASICS.exercises) {
    await expect(page.getByRole('heading', { name: ex.level.title })).toBeVisible();
    await lege(page, ex.level.solution);
    await knopf('Los').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: ex.winTitle })).toBeVisible({ timeout: 8000 });
    await dialog.getByRole('button', { name: /Weiter/ }).click();
  }
  await expect(page.getByText(INTRO_BASICS.doneText)).toBeVisible();
  await knopf('Zur Weltkarte').click();
}
