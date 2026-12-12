import { expect, test, type Page } from '@playwright/test';
import { INTRO_JUMP } from '../src/content/tutorial';
import { WORLD1 } from '../src/content/world1';
import { WORLD2 } from '../src/content/world2';
import { ALL_LEVELS } from '../src/content/worlds';
import { CARD_COLOR } from '../src/ui/Card';
import { ergebnis, scannerLiefert, waehleFoto } from './helfer/foto';
import { INTRO_JUMP_KEY, INTRO_KEY, anleitung, einfuehrungDurch, frisch, lege } from './helfer/spiel';

/** M3d: Hüpfkarte, Wasser und Welt 2 «Am Bach» in der App (docs/etappen/M3d.md, K3 und K6). */

const knopf = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const hinweis = (page: Page) => page.locator('.prog .hint');
const pip = (page: Page) => page.locator('svg.board g.pip');
/** Mitte eines Feldes in Bühnen-Koordinaten (100 pro Feld), wie im Stil von g.pip. */
const feldMitte = (x: number, y: number) => new RegExp(`translate\\(${x * 100 + 50}px, ${y * 100 + 50}px\\)`);

const fehler: string[] = [];
test.beforeEach(({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(String(e)));
});
test.afterEach(() => { expect(fehler, 'JavaScript-Fehler').toEqual([]); });

/** Kennt die Grundeinführung, aber die Hüpf-Einführung noch nicht (wie ein Kind nach Welt 1). */
async function nachWelt1(page: Page) {
  await frisch(page);
  await page.evaluate((k) => localStorage.removeItem(k), INTRO_JUMP_KEY);
  await page.reload();
}

test.describe('Weltkarte mit zwei Welten', () => {
  test('beide Welten mit Titel und Sternen; «als Nächstes» leuchtet über alle Welten', async ({ page }) => {
    await frisch(page);
    await expect(page.getByRole('heading', { name: 'Welt 1 · Die Wiese' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Welt 2 · Am Bach' })).toBeAttached();
    await expect(page.locator('.path li')).toHaveCount(ALL_LEVELS.length);
    // Welt 1 gelöst: 2-1 ist als Nächstes empfohlen und sichtbar (Weltkarte scrollt dorthin)
    await page.evaluate((ids) => localStorage.setItem('logikarte.progress.v1', JSON.stringify(Object.fromEntries(ids.map((id) => [id, 3])))), WORLD1.map((d) => d.id));
    await page.reload();
    const welt1 = page.getByRole('region', { name: /^Welt 1/ }), welt2 = page.getByRole('region', { name: /^Welt 2/ });
    await expect(welt1.getByText('15 von 15 Sternen')).toBeVisible();
    await expect(welt2.getByText('0 von 15 Sternen')).toBeVisible();
    const naechstes = page.getByRole('button', { name: /als Nächstes$/ });
    await expect(naechstes).toHaveCount(1);
    await expect(naechstes).toHaveAccessibleName(/^Rätsel 2-1:/);
    await expect(naechstes).toBeInViewport();
    // Welt 2 zeigt die neue Karte
    await expect(welt2.locator('.newcard .card.jump')).toBeVisible();
    // dezenter Hinweis: am Tisch braucht es den neuen Kartenbogen
    await expect(welt2.getByText('Am Tisch brauchst du dafür den neuen Kartenbogen')).toBeVisible();
    await expect(welt1.locator('.bogenhint')).toHaveCount(0);
  });

  test('die Hüpfkarte: eigenes Symbol, eigene Farbe, Wort «hüpfen», gleich im Knopf und in der Leiste', async ({ page }) => {
    await frisch(page);
    await page.goto('./#w2-01');
    const k = knopf(page, 'Karte hüpfen legen');
    await expect(k).toContainText('hüpfen');
    const farbe = await k.locator('.card').evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(farbe).toBe('rgb(74, 143, 34)');
    expect(CARD_COLOR.jump).toBe('#4a8f22');
    // unterscheidet sich von allen anderen Karten
    for (const c of [CARD_COLOR.move, CARD_COLOR.turnL, CARD_COLOR.turnR, CARD_COLOR.pick]) expect(c).not.toBe(CARD_COLOR.jump);
    await k.click();
    await expect(page.getByRole('button', { name: /^Karte 1: hüpfen/ }).locator('.card.jump svg')).toBeVisible();
  });
});

test.describe('Bühne: Wasser, Hüpfen, Platsch', () => {
  test.beforeEach(async ({ page }) => frisch(page));

  test('2-2 zeigt den Bach als Wasserfelder', async ({ page }) => {
    await page.goto('./#w2-02');
    await expect(page.locator('svg.board .water')).toHaveCount(4);
    await expect(page.locator('svg.board .water[data-water="2,0"]')).toBeAttached();
  });

  test('Hüpfen über den Bach: Pip landet zwei Felder weiter und löst 2-2', async ({ page }) => {
    await page.goto('./#w2-02');
    await lege(page, WORLD2[1].solution);
    await knopf(page, 'Los').click();
    // nach vor und hüpfen steht Pip am anderen Ufer (Feld 3/0)
    await expect(pip(page)).toHaveAttribute('style', feldMitte(3, 0), { timeout: 4000 });
    await expect(page.getByRole('dialog').getByLabel('3 von 3 Sternen')).toBeVisible({ timeout: 8000 });
  });

  test('Platsch: Pip bleibt nass im Wasser (Ringe am Landefeld), bis «Pip zurück»; Karte markiert, Hinweis mit Tipp', async ({ page }) => {
    await page.goto('./#w2-02');
    await lege(page, 'J');
    await knopf(page, 'Los').click();
    await expect(hinweis(page)).toHaveText('Platsch! Bei Karte 1 ist Pip ins Wasser gehüpft. Beim Hüpfen braucht er ein freies Feld zum Landen. Hüpfe erst, wenn das Wasser direkt vor Pip ist.', { timeout: 6000 });
    await expect(page.locator('.prog li').nth(0)).toHaveClass(/err/);
    // auch lange nach dem Platsch: Pip steht im Wasser (Feld 2/0), Ring am Landefeld bleibt sichtbar
    await page.waitForTimeout(2500);
    await expect(pip(page)).toHaveAttribute('style', feldMitte(2, 0));
    await expect(page.locator('svg.board .mood.wet')).toBeAttached();
    const ring = page.locator('svg.board .splash .stay');
    await expect(ring).toBeVisible();
    expect(Number(await ring.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.5);
    await expect(knopf(page, 'Pip zurück')).toBeVisible();
    await knopf(page, 'Pip zurück').click();
    await expect(page.locator('svg.board .splash')).toHaveCount(0);
    await expect(pip(page)).toHaveAttribute('style', feldMitte(0, 0));
    await expect(page.locator('svg.board .mood.wet')).toHaveCount(0);
  });

  test('Rätsel von Welt 2: Knopf «Wie geht hüpfen?» führt zur Erklärung und zurück ins Rätsel; nicht in Welt 1', async ({ page }) => {
    await page.goto('./#w1-03');
    await expect(page.getByRole('button', { name: 'Wie geht hüpfen?' })).toHaveCount(0);
    await page.goto('./#w2-03');
    const hilfe = page.getByRole('button', { name: 'Wie geht hüpfen?' });
    const box = (await hilfe.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await expect(hilfe).toBeInViewport();
    await hilfe.click();
    await expect(page.getByRole('heading', { name: INTRO_JUMP.pages[0].title })).toBeVisible();
    await knopf(page, 'Überspringen').click();
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-3');
    await expect(page).toHaveURL(/#w2-03$/);
    // ganz durch: am Ende «Zu Rätsel 2-3»
    await hilfe.click();
    await einfuehrungDurch(page, INTRO_JUMP, 'Zu Rätsel 2-3');
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-3');
    // Anleitung über die Weltkarte endet weiter auf der Weltkarte
    await page.goto('./');
    await anleitung(page, INTRO_JUMP.pages[0].title);
    await knopf(page, 'Überspringen').click();
    await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
  });

  test('Hüpfen auf einen Stein und über den Rand: Anstossen mit eigenem Hinweis, richtige Karte markiert', async ({ page }) => {
    await page.goto('./#w2-01');
    await lege(page, 'J');
    await knopf(page, 'Los').click();
    await expect(hinweis(page)).toHaveText('Autsch! Bei Karte 1 will Pip auf einen Stein hüpfen. Beim Hüpfen braucht er ein freies Feld zum Landen.', { timeout: 5000 });
    await expect(page.locator('.prog li').nth(0)).toHaveClass(/err/);
    await expect(pip(page)).toHaveAttribute('style', feldMitte(0, 2));

    await page.goto('./#w2-02');
    await lege(page, 'RFFJ'); // nach unten bis vor den Rand, dann über den Rand (eine Hüpf-Karte im Vorrat, M3e)
    await knopf(page, 'Los').click();
    await expect(hinweis(page)).toHaveText('Hoppla! Bei Karte 4 würde Pip über den Rand hüpfen. Beim Hüpfen braucht er ein freies Feld zum Landen.', { timeout: 6000 });
    await expect(page.locator('.prog li.err')).toHaveCount(1);
    await expect(page.locator('.prog li').nth(3)).toHaveClass(/err/);
    await expect(pip(page)).toHaveAttribute('style', feldMitte(0, 2));
  });

  test('Laufen ins Wasser: Anstossen mit Hinweis auf das Hüpfen', async ({ page }) => {
    await page.goto('./#w2-02');
    await lege(page, 'FF');
    await knopf(page, 'Los').click();
    await expect(hinweis(page)).toHaveText('Halt! Bei Karte 2 steht Pip am Wasser. Pip kann nicht schwimmen. Über Wasser kommt er nur mit Hüpfen.', { timeout: 5000 });
    await expect(page.locator('.prog li').nth(1)).toHaveClass(/err/);
  });

  test('Hüpfen über den Apfel: der Apfel bleibt liegen, Hinweis nennt die Hüpf-Karte', async ({ page }) => {
    // 2-5: eine Hüpf-Karte (Vorrat M3e); Pip hüpft über den Apfel und kommt so nicht mehr zum Stern
    await page.goto('./#w2-05');
    await expect(page.locator('svg.board .apple')).toHaveCount(1);
    await lege(page, 'RFLJ'); // ein Feld nach unten, dann über den Apfel
    await knopf(page, 'Los').click();
    await expect(hinweis(page)).toHaveText('Ein Apfel fehlt noch. Bei Karte 4 ist Pip über den Apfel gehüpft. Dabei bleibt der Apfel liegen. Pip muss auf dem Apfel stehen, dann die Sammel-Karte.', { timeout: 8000 });
    await expect(page.locator('svg.board .apple')).toHaveCount(1);
    await expect(page.locator('.prog li').nth(3)).toHaveClass(/err/);
    await expect(pip(page)).toHaveAttribute('style', feldMitte(2, 1));
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('reduzierte Bewegung: Hüpfen ohne Bogen, Platsch als stilles Bild', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#w2-02');
    await lege(page, 'FJ');
    await knopf(page, 'Los').click();
    await expect(page.locator('svg.board .hop')).toBeAttached({ timeout: 3000 });
    expect(await page.locator('svg.board .hop').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    await expect(pip(page)).toHaveAttribute('style', feldMitte(3, 0), { timeout: 3000 });
    await knopf(page, 'Pip zurück').click({ timeout: 5000 });
    await knopf(page, 'Alle Karten weg').click();
    await lege(page, 'J');
    await knopf(page, 'Los').click();
    await expect(page.locator('svg.board .splash .ring').first()).toBeAttached({ timeout: 3000 });
    expect(await page.locator('svg.board .splash .ring').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    await expect(hinweis(page)).toContainText('Platsch!', { timeout: 3000 });
  });
});

test.describe('Einführung der Hüpfkarte', () => {
  test('erscheint einmal beim ersten Öffnen eines Rätsels von Welt 2, überspringbar, danach direkt ins Rätsel', async ({ page }) => {
    await nachWelt1(page);
    await page.getByRole('button', { name: /^Rätsel 2-3:/ }).click();
    await expect(page.getByRole('heading', { name: INTRO_JUMP.pages[0].title })).toBeVisible();
    await expect(page.getByText(INTRO_JUMP.pages[0].text)).toBeVisible();
    await knopf(page, 'Überspringen').click();
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-3');
    expect(await page.evaluate((k) => localStorage.getItem(k), INTRO_JUMP_KEY)).not.toBeNull();
    // kommt nicht wieder: weder beim Neuladen noch in einem anderen Rätsel von Welt 2
    await page.reload();
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-3');
    await page.goto('./#w2-01');
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-1');
    // Welt 1 hat keine eigene Einführung
    await page.goto('./#w1-02');
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 1-2');
  });

  test('ganz durchgespielt: Bilder «jump» und «land», geführte Übung mit der Hüpfkarte, dann ins Rätsel 2-1', async ({ page }) => {
    await nachWelt1(page);
    await page.goto('./#w2-01');
    await expect(page.locator('.jumpart')).toBeVisible();
    await knopf(page, 'Weiter').click();
    await expect(page.getByRole('heading', { name: INTRO_JUMP.pages[1].title })).toBeVisible();
    await expect(page.locator('.landart .splash')).toBeAttached();
    await knopf(page, 'Zurück').click();
    // geführte Übung: Finger zeigt auf «vor», dann auf «hüpfen»
    await knopf(page, 'Weiter').click();
    await knopf(page, 'Weiter').click();
    await expect(page.getByRole('heading', { name: INTRO_JUMP.exercises[0].level.title })).toBeVisible();
    await expect(knopf(page, 'Karte vor legen')).toHaveClass(/target/);
    await knopf(page, 'Karte vor legen').click();
    await expect(knopf(page, 'Karte hüpfen legen')).toHaveClass(/target/);
    await expect(page.locator('.bubble')).toContainText('Nimm die Hüpf-Karte');
    await page.goto('./#w2-01'); // Neuladen mitten in der Einführung: dort weiter
    await page.reload();
    await expect(page.getByRole('heading', { name: INTRO_JUMP.exercises[0].level.title })).toBeVisible();
    await lege(page, 'FJ');
    await knopf(page, 'Los').click();
    const d = page.getByRole('dialog');
    await expect(d.getByRole('heading', { name: INTRO_JUMP.exercises[0].winTitle })).toBeVisible({ timeout: 8000 });
    await d.getByRole('button', { name: /Weiter/ }).click();
    await expect(page.getByText(INTRO_JUMP.doneText)).toBeVisible();
    await page.getByRole('button', { name: 'Zu Rätsel 2-1' }).click();
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-1');
    // Übung zählt nicht als Fortschritt
    const progress = JSON.parse(await page.evaluate(() => localStorage.getItem('logikarte.progress.v1') ?? '{}'));
    expect(Object.keys(progress).filter((k) => k.startsWith('t-'))).toEqual([]);
  });

  test('Übung geschafft: das Jubel-Fenster deckt das Spielfeld nicht zu, Pip ist auf dem Stern zu sehen', async ({ page }) => {
    await frisch(page);
    await page.goto('./#anleitung/huepfen');
    for (let i = 0; i < INTRO_JUMP.pages.length; i++) await knopf(page, 'Weiter').click();
    await lege(page, INTRO_JUMP.exercises[0].level.solution);
    await knopf(page, 'Los').click();
    const d = page.getByRole('dialog');
    await expect(d.getByRole('heading', { name: INTRO_JUMP.exercises[0].winTitle })).toBeVisible({ timeout: 8000 });
    const brett = (await page.locator('svg.board').boundingBox())!, fenster = (await d.locator('div.win').boundingBox())!;
    const ueberlappt = fenster.x < brett.x + brett.width && brett.x < fenster.x + fenster.width && fenster.y < brett.y + brett.height && brett.y < fenster.y + fenster.height;
    expect(ueberlappt, 'Fenster über dem Spielfeld').toBe(false);
    await expect(pip(page)).toHaveAttribute('style', feldMitte(3, 1));
  });

  test('«Anleitung» auf der Weltkarte: Auswahl Grundlagen oder Hüpfen; beide wieder aufrufbar', async ({ page }) => {
    await frisch(page);
    await knopf(page, 'Anleitung').click();
    const wahl = page.getByRole('dialog', { name: 'Was möchtest du anschauen?' });
    await expect(wahl.getByRole('button')).toHaveCount(3); // zwei Anleitungen und «Schliessen»
    for (const b of await wahl.getByRole('button').all()) expect(Math.min(...Object.values((await b.boundingBox())!).slice(2))).toBeGreaterThanOrEqual(44);
    await wahl.getByRole('button', { name: 'Schliessen' }).click();
    await expect(wahl).toHaveCount(0);

    await anleitung(page, INTRO_JUMP.pages[0].title);
    await expect(page).toHaveURL(/#anleitung\/huepfen$/);
    await einfuehrungDurch(page, INTRO_JUMP);
    await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
    await expect(page).not.toHaveURL(/#anleitung/);

    await anleitung(page);
    await expect(page.getByRole('heading', { name: 'Pip' })).toBeVisible();
    expect(await page.evaluate((k) => localStorage.getItem(k), INTRO_KEY)).not.toBeNull();
  });

  test('ohne Speicher (privater Modus): Hüpf-Einführung lässt sich überspringen, das Rätsel öffnet', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('verboten', 'SecurityError'); } }); });
    await page.goto('./#w2-02');
    await expect(page.getByRole('heading', { name: INTRO_JUMP.pages[0].title })).toBeVisible();
    await knopf(page, 'Überspringen').click();
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-2');
  });
});

test.describe('Foto mit Hüpfkarten', () => {
  test('Bestätigung zeigt «hüpfen», Auswahl kennt sie; in Welt 1 ist sie nicht erlaubt', async ({ page }) => {
    await frisch(page);
    await scannerLiefert(page, ergebnis('w2-02', ['move', 'jump', 'turnR', 'move']));
    await page.goto('./#foto');
    await waehleFoto(page);
    await expect(page.getByRole('heading', { name: 'Ich sehe 4 Karten' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Feld 2: hüpfen\./ })).toBeVisible();
    await page.getByRole('button', { name: /^Feld 2: / }).click();
    const wahl = page.getByRole('dialog', { name: 'Was liegt auf Feld 2?' });
    await expect(wahl.getByRole('button', { name: 'hüpfen', exact: true })).toBeVisible();
    await wahl.getByRole('button', { name: 'hüpfen', exact: true }).click();
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: 'Los', exact: true }).click();
    await expect(page).toHaveURL(/#w2-02$/);
    await expect(page.getByRole('dialog').getByLabel('3 von 3 Sternen')).toBeVisible({ timeout: 8000 });

    // Welt 1 kennt keine Hüpfkarte: Feld markiert, «Los» gesperrt
    await scannerLiefert(page, ergebnis('w1-01', ['move', 'jump', 'move']));
    await page.goto('./#foto');
    await page.reload();
    await waehleFoto(page);
    await expect(page.getByRole('button', { name: /^Feld 2: hüpfen, gibt es bei dieser Aufgabe nicht/ })).toBeVisible();
    await expect(page.getByText('Die Hüpf-Karte gibt es bei dieser Aufgabe nicht. Tippe Feld 2 an und wähle eine andere Karte.')).toBeVisible();
    await page.getByRole('button', { name: /^Feld 2: / }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'hüpfen', exact: true })).toHaveCount(0);
  });
});

test('Druck-Bildschirm: Hinweis für Erwachsene, den Kartenbogen für Welt 2 neu zu drucken', async ({ page }) => {
  await frisch(page);
  await page.goto('./#drucken');
  await expect(page.getByRole('region', { name: 'Kartenbogen' }).getByText('Neu mit Welt 2: 4 Hüpfkarten. Wer den Kartenbogen schon hat, druckt ihn für Welt 2 neu.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welt 2 · Am Bach' })).toBeVisible();
});
