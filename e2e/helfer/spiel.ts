import { expect, type Page } from '@playwright/test';
import { INTRO_BASICS, INTROS, type Intro } from '../../src/content/tutorial';
import { fromCode } from '../../src/core/cards';
import { CARD_LABEL } from '../../src/ui/Card';

/** Merker im Speicher: Einführung gesehen (M3b). */
export const INTRO_KEY = 'logikarte.intro.v1';
/** Merker der Hüpf-Einführung (M3d, erscheint beim ersten Öffnen eines Rätsels von Welt 2). */
export const INTRO_JUMP_KEY = 'logikarte.intro.huepfen.v1';
/** Alle Merker: wer die Einführung kennt, kennt in den Tests alle (sonst kommt die Hüpf-Einführung in Welt 2 dazwischen). */
const ALL_KEYS = INTROS.map((i) => (i === INTRO_BASICS ? INTRO_KEY : `logikarte.intro.${i.id}.v1`));

/** Legt Karten nach Kartencode (F, L, R, P) über die Kartenknöpfe. */
export async function lege(page: Page, code: string) {
  for (const k of fromCode(code)) await page.getByRole('button', { name: `Karte ${CARD_LABEL[k]} legen` }).click();
}

/** Leerer Speicher und Start ohne Adresse; mit `intro` gilt die Einführung als gesehen. */
async function leer(page: Page, intro: boolean) {
  await page.goto('./');
  await page.evaluate(({ keys, intro }) => {
    localStorage.clear();
    if (intro) for (const k of keys) localStorage.setItem(k, '1');
    history.replaceState(null, '', location.pathname); // die Einführung hat die Adresse auf #anleitung gesetzt
  }, { keys: ALL_KEYS, intro });
  await page.reload();
}

/** Frischer Start wie bei einem neuen Kind, das die Einführung schon kennt: kein Fortschritt gespeichert. */
export const frisch = (page: Page) => leer(page, true);

/** Wirklich frisches Gerät: kein Fortschritt, Einführung nie gesehen. */
export const neuesGeraet = (page: Page) => leer(page, false);

/** Für Tests mit eigenem Browser-Kontext: Einführung gilt bei jedem Laden als gesehen. */
export async function ohneEinfuehrung(page: Page) {
  await page.addInitScript((keys) => { try { for (const k of keys) localStorage.setItem(k, '1'); } catch { /* ohne Speicher */ } }, ALL_KEYS);
}

/** «Anleitung» auf der Weltkarte und dort eine Anleitung wählen (Vorgabe: Grundlagen «Pip und die Karten»). */
export async function anleitung(page: Page, welche = 'Pip und die Karten') {
  await page.getByRole('button', { name: 'Anleitung', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: welche, exact: true }).click();
}

/** Geht die ganze Einführung durch, wie ein Kind dem Finger folgt: Seiten, alle Übungen, Abschluss. */
export async function einfuehrungDurch(page: Page, intro: Intro = INTRO_BASICS, ende = 'Zur Weltkarte') {
  const knopf = (name: string) => page.getByRole('button', { name, exact: true });
  for (let i = 0; i < intro.pages.length; i++) await knopf('Weiter').click();
  for (const ex of intro.exercises) {
    await expect(page.getByRole('heading', { name: ex.level.title })).toBeVisible();
    await lege(page, ex.level.solution);
    await knopf('Los').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: ex.winTitle })).toBeVisible({ timeout: 8000 });
    await dialog.getByRole('button', { name: /Weiter/ }).click();
  }
  await expect(page.getByText(intro.doneText)).toBeVisible();
  await page.getByRole('button', { name: ende }).click();
}
