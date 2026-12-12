import { expect, test, type Page } from '@playwright/test';
import { INTRO_JUMP } from '../src/content/tutorial';
import { WORLD1 } from '../src/content/world1';
import { WORLD2 } from '../src/content/world2';
import { ergebnis, scannerLiefert, waehleFoto } from './helfer/foto';
import { INTRO_JUMP_KEY, INTRO_KEY, frisch, lege } from './helfer/spiel';

/** M3d-Prüfung (Qualität): Ergänzungen zu welt2.spec.ts – Rückwärtskompatibilität, Grenzfälle, Touch, Layout. */

const knopf = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const hinweis = (page: Page) => page.locator('.prog .hint');
const PROGRESS = 'logikarte.progress.v1';

const fehler: string[] = [];
test.beforeEach(({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(String(e)));
});
test.afterEach(() => { expect(fehler, 'JavaScript-Fehler').toEqual([]); });

test('Aktualisierung: Fortschritt aus Welt 1 (Format vor M3d) bleibt, Grundeinführung kommt nicht wieder', async ({ page }) => {
  await page.goto('./');
  // Stand eines Kindes vor M3d: nur Merker der Grundeinführung, Sterne in Welt 1, teils 2 Sterne
  await page.evaluate(({ k, p, ids }) => {
    localStorage.clear();
    localStorage.setItem(k, '1');
    localStorage.setItem(p, JSON.stringify(Object.fromEntries(ids.map((id, i) => [id, i === 2 ? 2 : 3]))));
    history.replaceState(null, '', location.pathname);
  }, { k: INTRO_KEY, p: PROGRESS, ids: WORLD1.map((d) => d.id) });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
  await expect(page.getByRole('region', { name: /^Welt 1/ }).getByText('14 von 15 Sternen')).toBeVisible();
  const naechstes = page.getByRole('button', { name: /als Nächstes$/ });
  await expect(naechstes).toHaveAccessibleName(/^Rätsel 2-1:/);
  await expect(naechstes).toBeInViewport();
  // erstes Öffnen von Welt 2: Hüpf-Einführung (nicht die Grundeinführung)
  await naechstes.click();
  await expect(page.getByRole('heading', { name: INTRO_JUMP.pages[0].title })).toBeVisible();
  await knopf(page, 'Überspringen').click();
  await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-1');
  // Fortschritt unverändert
  const p = JSON.parse(await page.evaluate((k) => localStorage.getItem(k) ?? '{}', PROGRESS));
  expect(Object.keys(p).sort()).toEqual(WORLD1.map((d) => d.id).sort());
});

test('Foto einer Welt-2-Aufgabe vor der Hüpf-Einführung: erst Einführung, danach laufen die erkannten Karten', async ({ page }) => {
  await frisch(page);
  await page.evaluate((k) => localStorage.removeItem(k), INTRO_JUMP_KEY);
  await scannerLiefert(page, ergebnis('w2-01', ['move', 'jump', 'move']));
  await page.goto('./#foto');
  await page.reload();
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten' })).toBeVisible();
  await page.waitForTimeout(450);
  await knopf(page, 'Los').click();
  await expect(page.getByRole('heading', { name: INTRO_JUMP.pages[0].title })).toBeVisible();
  await knopf(page, 'Überspringen').click();
  await expect(page.locator('.codebadge')).toHaveText('Rätsel 2-1');
  // die Karten aus dem Foto sind nicht verloren
  await expect(page.getByRole('button', { name: /^Karte \d+: / })).toHaveCount(3);
  await expect(page.getByRole('dialog').getByLabel('3 von 3 Sternen')).toBeVisible({ timeout: 8000 });
});

test('Über den Stern hüpfen zählt nicht: Pip steht hinter dem Stern, Hinweis «noch nicht beim Stern»', async ({ page }) => {
  await frisch(page);
  // 2-5: Apfel holen, unten herum bis unter den Stern, dann mit der einen Hüpf-Karte (Vorrat M3e) über den Stern hinaus
  await page.goto('./#w2-05');
  await lege(page, 'FRFPFFLFFFFLJ');
  await knopf(page, 'Los').click();
  await expect(hinweis(page)).toHaveText('Die Karten sind fertig, aber Pip ist noch nicht beim Stern.', { timeout: 12000 });
  await expect(page.locator('svg.board g.pip')).toHaveAttribute('style', /translate\(550px, 150px\)/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Hüpfen direkt am Rand (übersprungenes Feld schon draussen): Karte markiert, Pip bleibt', async ({ page }) => {
  await frisch(page);
  // 2-5: unten herum ganz nach rechts, dann hüpfen ins Leere (eine Hüpf-Karte im Vorrat, M3e)
  await page.goto('./#w2-05');
  await lege(page, 'RFFFLFFFFFJ');
  await knopf(page, 'Los').click();
  await expect(hinweis(page)).toContainText('Hoppla! Bei Karte 11', { timeout: 12000 });
  await expect(page.locator('.prog li.err')).toHaveCount(1);
  await expect(page.locator('.prog li').nth(10)).toHaveClass(/err/);
  await expect(page.locator('svg.board g.pip')).toHaveAttribute('style', /translate\(550px, 350px\)/);
});

test('Zur Weltkarte mitten im Platsch: keine hängigen Zeitgeber, keine Fehler', async ({ page }) => {
  await frisch(page);
  await page.goto('./#w2-02');
  await lege(page, 'J');
  await knopf(page, 'Los').click();
  await page.waitForTimeout(800); // Pip ist im Flug bzw. im Wasser
  await page.getByRole('button', { name: 'Zur Weltkarte' }).click();
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^Rätsel 2-2:/ }).click();
  await expect(page.locator('svg.board .splash')).toHaveCount(0);
  await expect(page.locator('svg.board .mood.sunk')).toHaveCount(0);
});

for (const def of [WORLD2[3], WORLD2[4]]) {
  test(`${def.id}: ganzer Vorrat in der Leiste (2-5: volle Leiste) mit fünf Kartenknöpfen – Touch-Ziele ≥ 44 px, «Los» ohne Scrollen sichtbar`, async ({ page }) => {
    await frisch(page);
    await page.goto(`./#${def.id}`);
    // So viele Karten wie möglich: jede Art bis zum Vorrat (M3e), höchstens maxCards
    const code = { move: 'F', turnL: 'L', turnR: 'R', pick: 'P', jump: 'J' } as const;
    const alle = def.cards.flatMap((k) => code[k].repeat(def.supply![k]!)).join('').slice(0, def.maxCards);
    await lege(page, alle);
    await expect(page.locator('.prog .slotcard')).toHaveCount(alle.length);
    if (def.id === 'w2-05') expect(alle.length).toBe(def.maxCards);
    const ziele = [
      ...(await page.locator('.palette button').all()),
      ...(await page.locator('.prog li button').all()),
      ...(await page.locator('.controls button').all())
    ];
    expect(ziele.length).toBeGreaterThanOrEqual(5 + alle.length + 3);
    for (const b of ziele) {
      const box = (await b.boundingBox())!;
      expect(Math.min(box.width, box.height), `Touch-Ziel ${await b.getAttribute('aria-label') ?? await b.textContent()}`).toBeGreaterThanOrEqual(44);
    }
    await expect(knopf(page, 'Los')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.palette button')).toHaveCount(5);
    for (const b of await page.locator('.palette button').all()) await expect(b).toBeInViewport({ ratio: 1 });
    // Restzahlen sichtbar und für Kinder gross genug
    for (const r of await page.locator('.palette .rest').all()) {
      await expect(r).toBeInViewport({ ratio: 1 });
      expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(30);
    }
    const breite = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(breite).toBeLessThanOrEqual(1);
  });
}

test('Weltkarte: Welt 2 ganz erreichbar (scrollen), alle Knoten ≥ 44 px, keine Überbreite', async ({ page }) => {
  await frisch(page);
  for (const def of WORLD2) {
    const n = page.getByRole('button', { name: new RegExp(`^Rätsel ${def.id.replace('w', '').replace('-0', '-')}:`) });
    await n.scrollIntoViewIfNeeded();
    await expect(n).toBeInViewport();
    const box = (await n.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('Screenshots M3d: Weltkarte unten, 2-5 mit Bach, Platsch-Hinweis', async ({ page }, info) => {
  await frisch(page);
  await page.evaluate((ids) => localStorage.setItem('logikarte.progress.v1', JSON.stringify(Object.fromEntries(ids.map((id) => [id, 3])))), WORLD1.map((d) => d.id));
  await page.reload();
  await page.screenshot({ path: `test-results/m3d-pruefung/${info.project.name}-weltkarte.png` });
  await page.goto('./#w2-05');
  await lege(page, WORLD2[4].solution);
  await page.screenshot({ path: `test-results/m3d-pruefung/${info.project.name}-w2-05.png` });
  await page.goto('./#w2-02');
  await lege(page, 'J');
  await knopf(page, 'Los').click();
  await expect(hinweis(page)).toContainText('Platsch!', { timeout: 6000 });
  await page.screenshot({ path: `test-results/m3d-pruefung/${info.project.name}-platsch.png` });
});
