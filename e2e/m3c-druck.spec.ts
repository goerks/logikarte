import { expect, test, type Page } from '@playwright/test';
import { WORLD1 } from '../src/content/world1';
import { ALL_LEVELS, WORLDS } from '../src/content/worlds';

/** Aufgabenbogen: 6 Aufgaben pro Blatt; mit Welt 2 sind es zwei Blätter. */
const BOEGEN = Math.ceil(ALL_LEVELS.length / 6);
const blaetter = (n: number) => (n === 1 ? '1 Blatt' : `${n} Blätter`);
import { CARD_MARKER, LAY_CORNER_MARKERS, decodeGrid, levelMarker, puzzleCode } from '../src/core/codes';
import { CARD, CORNER, SLOT, TASK_CARD, TASK_MARKER, cornerCenters, layBoardLayout, taskCardSlots } from '../src/print/layout';
import { MM, blattMass } from './helfer/druck';
import { ohneEinfuehrung } from './helfer/spiel';

/**
 * M3c: Aufgabenbogen, Legeblatt und Druck-Bildschirm, gemessen im Druckmedium (1 mm = 96/25.4 CSS-Pixel).
 * Gedruckt wird A4 hoch, das Blatt liegt gedreht darauf; gemessen wird in Blatt-Koordinaten (helfer/druck.ts).
 */
const TOL = 0.5; // K1: ±0.5 mm

async function oeffne(page: Page) {
  await blattMass(page);
  await page.addInitScript(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => { (window as unknown as { __prints: number }).__prints++; };
  });
  await ohneEinfuehrung(page);
  await page.goto('./#drucken');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Zum Ausdrucken' })).toBeVisible();
}

async function drucke(page: Page, knopf: string) {
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: knopf }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.printroot .page').first()).toBeVisible();
}

/** Marker im Druckbereich als 8×8-Raster und Lage (mm relativ zum Blatt, schwarzes Quadrat). */
async function leseMarker(page: Page) {
  return page.locator('.printroot .marker').evaluateAll((els) => els.map((g) => {
    const white = g.querySelector('rect')!;
    const cells = [...g.querySelectorAll(':scope > g > rect')];
    const size = (Number(white.getAttribute('width')) * 8) / 10, c = size / 8;
    const x0 = Number(white.getAttribute('x')) + c, y0 = Number(white.getAttribute('y')) + c;
    const grid = Array.from({ length: 8 }, () => Array(8).fill(false) as boolean[]);
    for (const r of cells) grid[Math.round((Number(r.getAttribute('y')) - y0) / c)][Math.round((Number(r.getAttribute('x')) - x0) / c)] = true;
    const b = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(g.querySelector(':scope > g')!);
    return { id: Number(g.getAttribute('data-marker')), grid, ...b };
  }));
}

const drehe = (g: boolean[][]) => g[0].map((_, i) => g.map((row) => row[i]).reverse());
const lesbar = (grid: boolean[][], id: number) => {
  let g = grid;
  for (let r = 0; r < 4; r++) { if (decodeGrid(g)?.marker !== id) return false; g = drehe(g); }
  return true;
};

test.beforeEach(async ({ page }) => oeffne(page));

test.describe('K3 Druck-Bildschirm', () => {
  test('Vorgabe alle Aufgaben; «Keine», einzelne Kachel, «Alle»; Anzahl Blätter', async ({ page }) => {
    const anzahl = page.locator('.pcount');
    // nach Welt gruppiert, jede Welt mit ihren Aufgaben
    for (const w of WORLDS) {
      const kacheln = page.getByRole('group', { name: `Welt ${w.n}` }).getByRole('button', { name: /^Aufgabe / });
      await expect(kacheln).toHaveCount(w.levels.length);
      await expect(page.getByRole('group', { name: `Welt ${w.n}` }).getByRole('heading')).toHaveText(`Welt ${w.n} · ${w.title}`);
    }
    for (const def of ALL_LEVELS) await expect(page.getByRole('button', { name: `Aufgabe ${puzzleCode(def.id)} · ${def.title}` })).toHaveAttribute('aria-pressed', 'true');
    await expect(anzahl).toHaveText(`${ALL_LEVELS.length} Aufgaben · ${blaetter(BOEGEN)}`);

    await page.getByRole('button', { name: 'Keine', exact: true }).click();
    await expect(anzahl).toHaveText('Keine Aufgabe gewählt');
    await expect(page.getByRole('button', { name: 'Aufgabenbogen drucken' })).toBeDisabled();
    await expect(page.locator('[data-doc^="aufgaben-"]')).toHaveCount(0);

    await page.getByRole('button', { name: /^Aufgabe 1-3 / }).click();
    await expect(page.getByRole('button', { name: /^Aufgabe 1-3 / })).toHaveAttribute('aria-pressed', 'true');
    await expect(anzahl).toHaveText('1 Aufgabe · 1 Blatt');
    await drucke(page, 'Aufgabenbogen drucken');
    await expect(page.locator('.printroot .page')).toHaveCount(1);
    await expect(page.locator('.printroot .taskcard')).toHaveCount(1);
    await expect(page.locator('.printroot .taskcard')).toHaveAttribute('data-task', 'w1-03');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);

    await page.emulateMedia({ media: 'screen' });
    await page.getByRole('button', { name: 'Alle', exact: true }).click();
    await expect(anzahl).toHaveText(`${ALL_LEVELS.length} Aufgaben · ${blaetter(BOEGEN)}`);
  });

  test('«Alles drucken» nennt die Gesamtzahl der Blätter; Auswahl bleibt nach erneutem Öffnen', async ({ page }) => {
    await expect(page.getByRole('button', { name: `Alles drucken · ${BOEGEN + 2} Blätter` })).toBeVisible();
    await expect(page.locator('.printhelp')).toContainText(`druckt die gewählten Aufgaben, das Legeblatt und den Kartenbogen: ${BOEGEN + 2} Blätter`);
    await expect(page.locator('.printhelp')).toContainText('Hochformat');
    await page.getByRole('button', { name: 'Keine', exact: true }).click();
    await page.getByRole('button', { name: /^Aufgabe 1-2 / }).click();
    await page.getByRole('button', { name: /^Aufgabe 1-3 / }).click();
    await expect(page.locator('.pcount')).toHaveText('2 Aufgaben · 1 Blatt');
    await page.reload();
    await expect(page.locator('.pcount')).toHaveText('2 Aufgaben · 1 Blatt');
    await expect(page.getByRole('button', { name: /^Aufgabe 1-3 / })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /^Aufgabe 1-1 / })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Keine', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Alles drucken · 2 Blätter' })).toBeVisible();
    await drucke(page, 'Alles drucken');
    await expect(page.locator('.printroot .page')).toHaveCount(2);
  });

  test('Schere auf dem Aufgabenbogen mindestens 8 mm vom Blattrand', async ({ page }) => {
    await drucke(page, 'Aufgabenbogen drucken');
    const boxes = await page.locator('.printroot svg.sheet > g[transform*="scale(0.22)"]').evaluateAll((gs) => gs.map((g) => {
      const b = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(g);
      return { x: b.x, y: b.y, r: b.x + b.w, b: b.y + b.h };
    }));
    expect(boxes).toHaveLength(2 * BOEGEN); // 2 Scheren pro Blatt
    for (const b of boxes) expect(Math.min(b.x, b.y, 297 - b.r, 210 - b.b)).toBeGreaterThanOrEqual(8 - 0.1);
  });

  test('eine einzelne Aufgabe drucken: Drucker-Knopf an der Kachel ergibt 1 Blatt mit dieser Karte, Auswahl bleibt', async ({ page }) => {
    await page.getByRole('button', { name: 'Nur Aufgabe 1-4 drucken' }).click();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.printroot .page')).toHaveCount(1);
    await expect(page.locator('.printroot .taskcard')).toHaveCount(1);
    await expect(page.locator('.printroot .taskcard')).toHaveAttribute('data-task', 'w1-04');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);
    // Druckinhalt bleibt nach «afterprint» stehen (iOS meldet es bei offenem Dialog, druck-dialog.spec.ts)
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(page.locator('.printroot .taskcard')).toHaveCount(1);
    await expect(page.locator('.pcount')).toHaveText(`${ALL_LEVELS.length} Aufgaben · ${blaetter(BOEGEN)}`);
    await expect(page.locator('.printhelp')).toContainText('Aufgaben drucken ist freiwillig');
  });

  test('jeder Bereich einzeln: genau eine A4-Seite pro Blatt', async ({ page }) => {
    const bogen = Array.from({ length: BOEGEN }, (_, i) => `Aufgabenbogen ${i + 1}`);
    for (const [knopf, blaetter] of [['Aufgabenbogen drucken', bogen], ['Legeblatt drucken', ['Legeblatt']], ['Kartenbogen drucken', ['Kartenbogen']]] as const) {
      await drucke(page, knopf);
      await expect(page.locator('.printroot .page')).toHaveCount(blaetter.length);
      for (const [i, blatt] of blaetter.entries()) {
      const sheet = page.locator('.printroot svg.sheet').nth(i);
      await expect(sheet).toHaveAttribute('aria-label', blatt);
      // A4 hoch: Blatt 297 × 210 mm gedreht, Rahmen auf der Seite 210 × 297 mm, Seite genau so gross
      const box = await sheet.boundingBox(), seite = await page.locator('.printroot .page').nth(i).boundingBox();
      expect(Math.abs(box!.width / MM - 210)).toBeLessThan(TOL);
      expect(Math.abs(box!.height / MM - 297)).toBeLessThan(TOL);
      expect(Math.abs(seite!.width / MM - 210)).toBeLessThan(TOL);
      expect(Math.abs(seite!.height / MM - 297)).toBeLessThan(TOL);
      expect(Math.abs(box!.x - seite!.x)).toBeLessThan(1);
      expect(Math.abs(box!.y - seite!.y)).toBeLessThan(1);
      }
    }
  });

  test('Hinweise: A4 Hochformat (Standard), 100 %, gedreht, Kartenbogen und Legeblatt gleich; Touch-Ziele ≥ 44 px', async ({ page }) => {
    const help = page.locator('.printhelp');
    await expect(help).toContainText('A4, Hochformat (Standard), Originalgrösse 100 %. Die Blätter sind quer gestaltet und liegen gedreht auf der Seite.');
    await expect(help).toContainText('Kartenbogen und Legeblatt gleich drucken (beide 100 %), sonst passen die Karten nicht in die Felder.');
    await expect(help).toContainText('An Seite anpassen');
    await expect(help).not.toContainText('Quer wählen');
    await expect(help).not.toContainText('Querformat');
    for (const b of await page.getByRole('button').all()) {
      const box = await b.boundingBox();
      expect(box!.height, await b.textContent() ?? '').toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe('K1 Aufgabenbogen', () => {
  test.beforeEach(async ({ page }) => drucke(page, 'Aufgabenbogen drucken'));

  test('Schneidlinien im Raster 99 × 105 mm, Rätselmarker 16 mm an TASK_MARKER, eindeutig und lesbar', async ({ page }) => {
    const lines = await page.locator('.printroot .cutlines line').evaluateAll((ls) => ls.map((l) => {
      const r = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(l);
      return r.h > r.w ? { v: true, pos: r.x + r.w / 2 } : { v: false, pos: r.y + r.h / 2 };
    }));
    const xs = lines.filter((l) => l.v).map((l) => l.pos), ys = lines.filter((l) => !l.v).map((l) => l.pos);
    expect(xs).toHaveLength((TASK_CARD.cols - 1) * BOEGEN);
    expect(ys).toHaveLength((TASK_CARD.rows - 1) * BOEGEN);
    // je Blatt dieselben Linien
    xs.forEach((x, i) => expect(Math.abs(x - ((i % (TASK_CARD.cols - 1)) + 1) * TASK_CARD.w)).toBeLessThan(TOL));
    ys.forEach((y, i) => expect(Math.abs(y - ((i % (TASK_CARD.rows - 1)) + 1) * TASK_CARD.h)).toBeLessThan(TOL));

    const markers = await leseMarker(page);
    expect(markers.map((m) => m.id)).toEqual(ALL_LEVELS.map((d) => levelMarker(d.id)));
    const slots = taskCardSlots();
    markers.forEach((m, i) => {
      expect(Math.abs(m.w - TASK_MARKER.w), `Marker ${m.id}`).toBeLessThan(TOL);
      expect(Math.abs(m.h - TASK_MARKER.h), `Marker ${m.id}`).toBeLessThan(TOL);
      expect(Math.abs(m.x - (slots[i % 6].x + TASK_MARKER.x)), `Marker ${m.id} x`).toBeLessThan(TOL);
      expect(Math.abs(m.y - (slots[i % 6].y + TASK_MARKER.y)), `Marker ${m.id} y`).toBeLessThan(TOL);
      expect(lesbar(m.grid, m.id), `Marker ${m.id}`).toBe(true);
    });
    expect(new Set(markers.map((m) => m.id)).size).toBe(markers.length);
  });

  test('jede Karte: Code gross, Pip in Startrichtung, erlaubte Karten', async ({ page }) => {
    const DIRS: Record<string, number> = { E: 0, S: 90, W: 180, N: 270 };
    for (const def of ALL_LEVELS) {
      const card = page.locator(`.printroot .taskcard[data-task="${def.id}"]`);
      await expect(card.locator('.pcode')).toHaveText(puzzleCode(def.id));
      expect(Number(await card.locator('.pcode').getAttribute('font-size'))).toBeGreaterThanOrEqual(10);
      await expect(card.locator('g.pip')).toHaveAttribute('style', new RegExp(`rotate\\(${DIRS[def.dir]}deg\\)`));
      await expect(card.locator('.allowed > g')).toHaveCount(def.cards.length);
      for (const k of def.cards) await expect(card.locator(`.allowed > g[data-card="${k}"]`)).toHaveCount(1);
    }
  });
});

test.describe('K2 Legeblatt', () => {
  test.beforeEach(async ({ page }) => drucke(page, 'Legeblatt drucken'));

  test('Eckmarker 4–7 (14 mm) an cornerCenters, lesbar; keine weiteren Marker', async ({ page }) => {
    const markers = await leseMarker(page);
    expect(markers.map((m) => m.id)).toEqual([...LAY_CORNER_MARKERS]);
    cornerCenters().forEach(([cx, cy], i) => {
      const m = markers[i];
      expect(Math.abs(m.w - CORNER.size)).toBeLessThan(TOL);
      expect(Math.abs(m.h - CORNER.size)).toBeLessThan(TOL);
      expect(Math.abs(m.x + m.w / 2 - cx)).toBeLessThan(TOL);
      expect(Math.abs(m.y + m.h / 2 - cy)).toBeLessThan(TOL);
      expect(lesbar(m.grid, m.id)).toBe(true);
    });
  });

  test('Aufgabenfeld und 15 nummerierte Felder: Raster 29 × 37 mm, sichtbar 28 × 36 mm', async ({ page }) => {
    const L = layBoardLayout();
    const rel = (sel: string) => page.locator(sel).evaluateAll((rs) => rs.map((r) => {
      return (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(r);
    }));
    const slots = await rel('.printroot .pslot > rect');
    expect(slots).toHaveLength(15);
    await expect(page.locator('.printroot .pslot text')).toHaveText(Array.from({ length: 15 }, (_, i) => String(i + 1)));
    await expect(page.locator('.printroot .pslot').first()).toHaveAttribute('data-slot', '0');
    slots.forEach((s, i) => {
      // Rechteck mit Strich: 0.5 mm Einzug, Strich 0.4 mm → sichtbar 28.4 × 36.4 mm
      expect(Math.abs(s.w - CARD.w)).toBeLessThan(TOL + 0.2);
      expect(Math.abs(s.h - CARD.h)).toBeLessThan(TOL + 0.2);
      expect(Math.abs(s.x + s.w / 2 - (L.slots[i].x + SLOT.w / 2))).toBeLessThan(TOL);
      expect(Math.abs(s.y + s.h / 2 - (L.slots[i].y + SLOT.h / 2))).toBeLessThan(TOL);
    });
    expect(Math.abs(slots[1].x - slots[0].x - SLOT.w)).toBeLessThan(TOL);
    expect(Math.abs(slots[5].y - slots[0].y - SLOT.h)).toBeLessThan(TOL);
    const [field] = await rel('.printroot .ptask > rect');
    const t = L.taskField;
    expect(Math.abs(field.x + field.w / 2 - (t.x + t.w / 2))).toBeLessThan(TOL);
    expect(Math.abs(field.y + field.h / 2 - (t.y + t.h / 2))).toBeLessThan(TOL);
    expect(Math.abs(field.w - t.w)).toBeLessThan(TOL + 0.2);
    expect(Math.abs(field.h - t.h)).toBeLessThan(TOL + 0.2);
    await expect(page.locator('.printroot .ptask')).toContainText('hier hinlegen');
    await expect(page.locator('.printroot .layguide')).toContainText('Aufgabe hinlegen');
    await expect(page.locator('.printroot .layguide')).toContainText('Karten legen');
    await expect(page.locator('.printroot .layguide')).toContainText('Foto machen');
  });
});

test('Alles drucken: alle Marker eindeutig pro Blatt, Grössen 14 / 16 / 8 mm', async ({ page }) => {
  await drucke(page, 'Alles drucken');
  const markers = await leseMarker(page);
  const karten = Object.values(CARD_MARKER);
  for (const m of markers) {
    const soll = (LAY_CORNER_MARKERS as readonly number[]).includes(m.id) ? CORNER.size : karten.includes(m.id) ? CARD.marker : TASK_MARKER.w;
    expect(Math.abs(m.w - soll), `Marker ${m.id}`).toBeLessThan(TOL);
    expect(lesbar(m.grid, m.id), `Marker ${m.id}`).toBe(true);
  }
  expect(markers.filter((m) => m.id >= 32).map((m) => m.id)).toEqual(ALL_LEVELS.map((d) => levelMarker(d.id)));
  expect(markers.filter((m) => m.id < 8).map((m) => m.id)).toEqual([...LAY_CORNER_MARKERS]);
  expect(markers.filter((m) => m.id < 4)).toHaveLength(0); // altes Rätselblatt wird nicht gedruckt
});
