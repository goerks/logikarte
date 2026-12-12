import { expect, test, type Page } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { ALL_LEVELS } from '../src/content/worlds';
import { CARD_MARKER, CORNER_MARKERS, decodeGrid, levelMarker, puzzleCode } from '../src/core/codes';
import { CARD, CARD_GRID, CORNER, LEVEL_MARKER, SLOT } from '../src/print/layout';
import { CARD_LABEL } from '../src/ui/Card';
import { blattMass, istA4Hoch, pdfSeiten } from './helfer/druck';
import { frisch, lege } from './helfer/spiel';

/**
 * Prüfung M2: Ergänzungen zu drucken/durchspielen/offline für K1–K9, gemessen am gedruckten Blatt
 * (Druckmedium, 1 mm = 96/25.4 CSS-Pixel), sowie Grenzfälle aus der QS-Rolle.
 */
const TOL = 0.5; // K7: ±0.5 mm
/** «Alles drucken» ab M3c: Aufgabenbogen (6 pro Blatt), Legeblatt, Kartenbogen. */
const BLAETTER = Math.ceil(ALL_LEVELS.length / 6) + 2;
const DIRS: Record<string, number> = { E: 0, S: 90, W: 180, N: 270 };

async function druckvorschau(page: Page, knopf: string | RegExp, adresse = './#drucken') {
  await blattMass(page); // Masse in Blatt-Koordinaten, auch wenn das Blatt gedreht auf der A4-Hochformat-Seite liegt
  await page.addInitScript(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => { (window as unknown as { __prints: number }).__prints++; };
  });
  await page.goto(adresse);
  await page.getByRole('button', { name: knopf }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.printroot .page').first()).toBeVisible();
}

/** Liest alle Marker im Druckbereich als 8×8-Raster zurück, so wie die Kamera sie sähe (aus den schwarzen Zellen). */
async function leseMarker(page: Page) {
  return page.locator('.printroot .marker').evaluateAll((els) => els.map((g) => {
    const white = g.querySelector('rect')!;
    const cells = [...g.querySelectorAll(':scope > g > rect')];
    const size = (Number(white.getAttribute('width')) * 8) / 10, c = size / 8;
    const x0 = Number(white.getAttribute('x')) + c, y0 = Number(white.getAttribute('y')) + c;
    const grid = Array.from({ length: 8 }, () => Array(8).fill(false) as boolean[]);
    for (const r of cells) grid[Math.round((Number(r.getAttribute('y')) - y0) / c)][Math.round((Number(r.getAttribute('x')) - x0) / c)] = true;
    const box = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(g.querySelector(':scope > g')!); // mm
    return { id: Number(g.getAttribute('data-marker')), grid, w: box.w, h: box.h };
  }));
}

/**
 * Rätsel per Adresse öffnen. Neu laden, weil ein Hash-Wechsel direkt nach dem Laden verloren gehen kann
 * (Bericht M2-pruefung, F3: hashchange vor dem Effekt, der den Listener setzt).
 */
async function oeffne(page: Page, id: string) {
  await page.goto(`./#${id}`);
  await page.reload();
}

const drehe = (g: boolean[][]) => g[0].map((_, i) => g.map((row) => row[i]).reverse());

test.describe('K1 Drucken', () => {
  test('jedes Blatt einzeln druckbar: genau eine Seite, das richtige Blatt, Druckdialog wird geöffnet', async ({ page }) => {
    await druckvorschau(page, 'Kartenbogen drucken');
    await expect(page.locator('.printroot .page')).toHaveCount(1);
    await expect(page.locator('.printroot svg.sheet')).toHaveAttribute('aria-label', 'Kartenbogen');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);
    // ab M3c: Aufgabenbogen und Legeblatt statt Rätselblätter
    // Aufgabenbogen: alle Aufgaben, 6 pro Blatt (ab Welt 2 zwei Blätter)
    for (const [knopf, blatt, n] of [['Aufgabenbogen drucken', 'Aufgabenbogen 1', Math.ceil(ALL_LEVELS.length / 6)], ['Legeblatt drucken', 'Legeblatt', 1]] as const) {
      await page.emulateMedia({ media: 'screen' });
      await page.getByRole('button', { name: knopf }).click();
      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('.printroot .page')).toHaveCount(n);
      await expect(page.locator('.printroot svg.sheet').first()).toHaveAttribute('aria-label', blatt);
    }
  });

  test('Seitengrösse aus dem CSS ist A4 hoch (Standard überall), Blätter gedreht darauf', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'PDF-Erzeugung gibt es nur in Chromium; die Seitengrösse wird dort geprüft');
    await druckvorschau(page, 'Alles drucken');
    const boxes = pdfSeiten(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    expect(boxes.length).toBe(BLAETTER);
    for (const b of boxes) expect(istA4Hoch(b), `Seite ${b.join(' × ')} pt`).toBe(true);
  });
});

test.describe('K2/K7 Kartenbogen', () => {
  test.beforeEach(async ({ page }) => druckvorschau(page, 'Kartenbogen drucken'));

  test('36 Karten mit Wort, Symbol und Kartenmarker; Schneidlinien im Raster 28 × 36 mm', async ({ page }) => {
    const root = page.locator('.printroot');
    await expect(root.locator('.pcard')).toHaveCount(36);
    for (const kind of Object.keys(CARD_MARKER) as (keyof typeof CARD_MARKER)[]) {
      const cards = root.locator(`.pcard[data-card="${kind}"]`);
      const n = await cards.count();
      for (let i = 0; i < n; i++) {
        await expect(cards.nth(i).locator('text')).toHaveText(CARD_LABEL[kind]);
        await expect(cards.nth(i).locator('svg')).toHaveCount(1); // Symbol
      }
    }
    const lines = await root.locator('g[stroke-dasharray] line').evaluateAll((ls) => ls.map((l) => {
      const r = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(l); // mm, Blatt-Koordinaten
      return { v: r.h > r.w, pos: r.h > r.w ? r.x + r.w / 2 : r.y + r.h / 2 };
    }));
    const xs = lines.filter((l) => l.v).map((l) => l.pos).sort((a, b) => a - b);
    const ys = lines.filter((l) => !l.v).map((l) => l.pos).sort((a, b) => a - b);
    expect(xs.length).toBe(CARD_GRID.cols + 1);
    expect(ys.length).toBe(CARD_GRID.rows + 1);
    for (let i = 1; i < xs.length; i++) expect(Math.abs(xs[i] - xs[i - 1] - CARD.w)).toBeLessThan(TOL);
    for (let i = 1; i < ys.length; i++) expect(Math.abs(ys[i] - ys[i - 1] - CARD.h)).toBeLessThan(TOL);
  });

  test('Prüflineal ist 100 mm lang und Kartenmarker 8.5 mm', async ({ page }) => {
    const ruler = await page.locator('.printroot .ruler line').first().evaluate((l) => (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(l));
    expect(Math.abs(ruler.w - 100)).toBeLessThan(TOL);
    for (const m of await leseMarker(page)) {
      expect(Math.abs(m.w - CARD.marker), `Marker ${m.id}`).toBeLessThan(TOL);
      expect(Math.abs(m.h - CARD.marker), `Marker ${m.id}`).toBeLessThan(TOL);
    }
  });
});

// Altes Rätselblatt (Ecken 0–3): nicht mehr angeboten, aber unter #drucken/alt für den Korpus des Scanners
test.describe('K3/K6/K7 Rätselblätter (alt)', () => {
  test.beforeEach(async ({ page }) => druckvorschau(page, 'Alles drucken', './#drucken/alt'));

  test('jedes Blatt: Code, Titel, Aufgabe, erlaubte Karten, Pip in Startrichtung, maxCards Felder', async ({ page }) => {
    for (const def of ALL_LEVELS) {
      const code = puzzleCode(def.id);
      const sheet = page.getByRole('img', { name: `Rätselblatt ${code}` });
      await expect(sheet.locator('.pcode')).toHaveText(code);
      await expect(sheet.getByText(def.title, { exact: true })).toHaveCount(1);
      await expect(sheet.getByText(def.story)).toHaveCount(1);
      for (const k of def.cards) await expect(sheet.locator('text', { hasText: new RegExp(`^${CARD_LABEL[k]}$`) })).toHaveCount(1);
      await expect(sheet.locator('.pslot')).toHaveCount(def.maxCards);
      await expect(sheet.locator('.pslot text')).toHaveText(Array.from({ length: def.maxCards }, (_, i) => String(i + 1)));
      await expect(sheet.locator('g.pip')).toHaveAttribute('style', new RegExp(`rotate\\(${DIRS[def.dir]}deg\\)`));
    }
  });

  test('Felder sind kartengross (28 × 36 mm sichtbar, Raster 29 × 37 mm), Marker 14 und 16 mm', async ({ page }) => {
    const slots = await page.locator('.printroot .pslot rect').evaluateAll((rs) => rs.map((r) => (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(r)));
    for (const s of slots) {
      expect(Math.abs(s.w - CARD.w)).toBeLessThan(TOL);
      expect(Math.abs(s.h - CARD.h)).toBeLessThan(TOL);
    }
    // Abstand benachbarter Felder auf dem ersten Blatt
    expect(Math.abs(slots[1].x - slots[0].x - SLOT.w)).toBeLessThan(TOL);
    expect(Math.abs(slots[5].y - slots[0].y - SLOT.h)).toBeLessThan(TOL);
    const markers = (await leseMarker(page)).filter((m) => !Object.values(CARD_MARKER).includes(m.id));
    for (const m of markers) {
      const soll = (CORNER_MARKERS as readonly number[]).includes(m.id) ? CORNER.size : LEVEL_MARKER;
      expect(Math.abs(m.w - soll), `Marker ${m.id}`).toBeLessThan(TOL);
      expect(Math.abs(m.h - soll), `Marker ${m.id}`).toBeLessThan(TOL);
    }
  });

  test('alle gedruckten Marker lassen sich in jeder Drehung zurücklesen und sind eindeutig', async ({ page }) => {
    const markers = await leseMarker(page);
    expect(markers.length).toBe(36 + ALL_LEVELS.length * 5);
    for (const m of markers) {
      let g = m.grid;
      for (let r = 0; r < 4; r++) {
        expect(decodeGrid(g)?.marker, `Marker ${m.id}, Drehung ${r * 90}°`).toBe(m.id);
        g = drehe(g);
      }
    }
    const levelIds = markers.filter((m) => m.id >= 32).map((m) => m.id);
    expect(levelIds).toEqual(ALL_LEVELS.map((d) => levelMarker(d.id)));
  });
});

test.describe('K4/K5 Code in der App', () => {
  test('derselbe Code auf Weltkarte, im Rätselkopf und per Direktlink für jedes Rätsel', async ({ page }) => {
    await frisch(page);
    for (const def of ALL_LEVELS) {
      const code = puzzleCode(def.id);
      await expect(page.getByRole('button', { name: new RegExp(`^Rätsel ${code}:`) })).toHaveText(code);
    }
    for (const def of ALL_LEVELS) {
      const code = puzzleCode(def.id);
      await oeffne(page, def.id);
      await expect(page.locator('.codebadge')).toHaveText(`Rätsel ${code}`);
      await expect(page.locator('.codebadge')).toContainText(code);
      await expect(page.getByRole('heading', { level: 1, name: def.title })).toBeVisible();
    }
  });
});

test.describe('K9 Pip schaut in Laufrichtung', () => {
  test('nach jeder Drehung zeigt Pip in die neue Richtung', async ({ page }) => {
    await frisch(page);
    // 1-5: links 2, rechts 3 im Vorrat (M3e)
    await oeffne(page, 'w1-05');
    const pip = page.locator('svg.board g.pip');
    await expect(pip).toHaveAttribute('style', /rotate\(0deg\)/);
    await lege(page, 'LLRRR');
    await page.getByRole('button', { name: 'Los' }).click();
    for (const deg of [-90, -180, -90, 0, 90]) await expect(pip).toHaveAttribute('style', new RegExp(`rotate\\(${deg}deg\\)`), { timeout: 3000 });
  });
});

test.describe('Grenzfälle', () => {
  test.beforeEach(async ({ page }) => {
    await frisch(page);
    await page.evaluate(() => localStorage.setItem('logikarte.progress.v1', JSON.stringify({ 'w1-01': 3 })));
  });

  test('volle Leiste: weitere Karten werden nicht angenommen, Kartenknöpfe gesperrt, Lösung läuft trotzdem', async ({ page }) => {
    await oeffne(page, 'w1-05');
    const def = WORLD1[4];
    await lege(page, def.solution);
    await lege(page, 'FFR'); // Lösung plus 3: vor 8 und rechts 3 sind damit ganz aufgebraucht (Vorrat M3e)
    await expect(page.locator('.prog .slotcard')).toHaveCount(def.maxCards);
    for (const b of await page.getByRole('region', { name: 'Karten' }).getByRole('button').all()) await expect(b).toBeDisabled();
    await page.getByRole('button', { name: 'Letzte Karte weg' }).click();
    await expect(page.getByRole('button', { name: 'Karte rechts legen' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Karte rechts legen' })).toHaveAccessibleDescription('noch 1 übrig');
  });

  test('schnelles Mehrfachtippen auf «Los» startet Pip nur einmal', async ({ page }) => {
    await oeffne(page, 'w1-02');
    await lege(page, WORLD1[1].solution);
    await page.getByRole('button', { name: 'Los' }).scrollIntoViewIfNeeded();
    const box = (await page.getByRole('button', { name: 'Los' }).boundingBox())!;
    for (let i = 0; i < 4; i++) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1500); // eine zweite Abspiel-Kette würde Pip weiterdrehen
    await expect(page.locator('svg.board g.pip')).toHaveAttribute('style', /translate\(350px, 50px\) rotate\(-90deg\)/);
    await expect(page.getByRole('dialog')).toHaveCount(1);
  });

  test('mitten im Ablauf zur Karte: kein Stern, kein Dialog, Rätsel startet danach frisch', async ({ page }) => {
    await oeffne(page, 'w1-02');
    await lege(page, WORLD1[1].solution);
    await page.getByRole('button', { name: 'Los' }).click();
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Zur Weltkarte' }).click();
    await page.waitForTimeout(5000);
    await expect(page.getByText('3 von 15 Sternen')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: /^Rätsel 1-2:/ }).click();
    await expect(page.locator('.prog .slotcard')).toHaveCount(0);
    await expect(page.locator('svg.board g.pip')).toHaveAttribute('style', /translate\(50px, 250px\) rotate\(0deg\)/);
  });

  test('mitten im Ablauf anderes Rätsel per Adresse: alter Ablauf stoppt', async ({ page }) => {
    await oeffne(page, 'w1-01');
    await lege(page, 'FFF');
    await page.getByRole('button', { name: 'Los' }).click();
    await page.waitForTimeout(700);
    await page.evaluate(() => { location.hash = 'w1-02'; });
    await expect(page.locator('.codebadge')).toHaveText('Rätsel 1-2');
    await page.waitForTimeout(3000);
    await expect(page.locator('svg.board g.pip')).toHaveAttribute('style', /translate\(50px, 250px\) rotate\(0deg\)/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('ohne Speicher (privater Modus) startet und spielt die App', async ({ page }) => {
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(e.message));
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('verboten', 'SecurityError'); } }); });
    await page.goto('./');
    // ohne Speicher kommt die Einführung bei jedem Start (M3b); sie lässt sich überspringen
    await page.getByRole('button', { name: 'Überspringen' }).click();
    await page.getByRole('button', { name: /^Rätsel 1-1:/ }).click();
    await lege(page, 'FFF');
    await page.getByRole('button', { name: 'Los' }).click();
    await expect(page.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
    expect(fehler).toEqual([]);
  });

  test('reduzierte Bewegung: Rätsel lässt sich lösen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await oeffne(page, 'w1-02');
    await lege(page, WORLD1[1].solution);
    await page.getByRole('button', { name: 'Los' }).click();
    await expect(page.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 5000 });
  });

  test('Sieg-Dialog: Knöpfe gross genug', async ({ page }) => {
    await oeffne(page, 'w1-02');
    await lege(page, WORLD1[1].solution);
    await page.getByRole('button', { name: 'Los' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
    for (const b of await dialog.getByRole('button').all()) {
      const box = (await b.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
  });

  test('«Los» ist bei leerer und voller Leiste ohne Scrollen erreichbar', async ({ page }) => {
    const vh = page.viewportSize()!.height;
    for (const def of ALL_LEVELS) {
      await oeffne(page, def.id);
      await lege(page, 'F'.repeat(def.maxCards));
      const box = (await page.getByRole('button', { name: 'Los' }).boundingBox())!;
      expect(box.y + box.height, `${def.id}`).toBeLessThanOrEqual(vh);
    }
  });
});
