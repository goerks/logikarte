import type { Page } from '@playwright/test';
import { fromCode } from '../../src/core/cards';
import { CARD_LABEL } from '../../src/ui/Card';

/** Legt Karten nach Kartencode (F, L, R, P) über die Kartenknöpfe. */
export async function lege(page: Page, code: string) {
  for (const k of fromCode(code)) await page.getByRole('button', { name: `Karte ${CARD_LABEL[k]} legen` }).click();
}

/** Frischer Start wie bei einem neuen Kind: kein Fortschritt gespeichert. */
export async function frisch(page: Page) {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}
