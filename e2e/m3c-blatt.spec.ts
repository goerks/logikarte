import { expect, test, type Page } from '@playwright/test';
import { ALL_LEVELS } from '../src/content/worlds';
import { puzzleCode } from '../src/core/codes';
import { CARD, CARD_INSET, PAGE, SLOT, TASK_CARD, taskCardSlots } from '../src/print/layout';
import { MM, blattMass, istA4Hoch, pdfSeiten as seitenAusPdf } from './helfer/druck';
import { ohneEinfuehrung } from './helfer/spiel';

/**
 * M3c (Produktverantwortung C/D): Jedes Blatt (quer gestaltet, 297 × 210 mm) liegt gedreht ganz auf einer
 * A4-Hochformat-Seite, mit 8 mm Sicherheitsrand, eine PDF-Seite pro Blatt; Karten passen in die Felder des Legeblatts.
 * Gemessen wird in Blatt-Koordinaten (helfer/druck.ts).
 */
const RAND = 8;
const TOL = 0.05;

async function oeffne(page: Page, adresse = './#drucken') {
  await blattMass(page);
  await page.addInitScript(() => { window.print = () => {}; });
  await ohneEinfuehrung(page);
  await page.goto(adresse);
  await page.reload();
  await expect(page.locator('.print')).toBeVisible();
}

async function drucke(page: Page, knopf: string) {
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.getByRole('button', { name: knopf }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.printroot .page').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

interface Box { x: number; y: number; r: number; b: number; what: string; card: number }

/**
 * Bounding-Boxen aller gezeichneten Elemente pro Seite in mm (relativ zum Blatt), beschnitten auf
 * verschachtelte SVGs ohne overflow=visible. Ohne: Seitenhintergrund, Schneidlinien, Scheren und den weissen
 * Ruherand der Marker (darf näher am Rand liegen, layout.ts). `card` = Index der Aufgabenkarte oder -1.
 */
async function boxen(page: Page): Promise<Box[][]> {
  // Das Blatt füllt die Seite genau (gedreht 210 × 297 mm): dann heisst «im Blatt» auch «auf der Seite»
  for (const p of await page.locator('.printroot .page').all()) {
    const seite = (await p.boundingBox())!, blatt = (await p.locator('svg.sheet').boundingBox())!;
    expect(Math.abs(seite.width / MM - 210)).toBeLessThan(0.5);
    expect(Math.abs(seite.height / MM - 297)).toBeLessThan(0.5);
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(blatt[k] - seite[k]) / MM, `Blatt ${k}`).toBeLessThan(0.5);
  }
  return page.locator('.printroot .page > svg.sheet').evaluateAll((sheets) => sheets.map((sheet) => {
    const mm = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt;
    const out: { x: number; y: number; r: number; b: number; what: string; card: number }[] = [];
    const cards = [...sheet.querySelectorAll('svg.taskcard')];
    for (const el of sheet.querySelectorAll('rect, circle, ellipse, path, polygon, polyline, line, text, foreignObject')) {
      if (el.parentElement === sheet && el.matches('rect:first-child')) continue;
      if (el.closest('.cutlines, .scissors')) continue;
      if (el.matches('.marker > rect')) continue;
      const b = mm(el);
      if (!b.w && !b.h) continue;
      let x = b.x, y = b.y, r = b.x + b.w, bo = b.y + b.h;
      for (let a = el.parentElement; a && a !== sheet; a = a.parentElement) {
        if (a.tagName.toLowerCase() === 'svg' && a.getAttribute('overflow') !== 'visible') {
          const c = mm(a);
          x = Math.max(x, c.x); y = Math.max(y, c.y); r = Math.min(r, c.x + c.w); bo = Math.min(bo, c.y + c.h);
        }
      }
      if (r <= x || bo <= y) continue;
      const tc = el.closest('svg.taskcard');
      out.push({ x, y, r, b: bo, what: `${el.tagName}${el.textContent ? ` «${el.textContent.slice(0, 20)}»` : ''}`, card: tc ? cards.indexOf(tc) : -1 });
    }
    return out;
  }));
}

function imRand(seiten: Box[][]) {
  const slots = taskCardSlots();
  seiten.forEach((boxes, p) => {
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) {
      const msg = `Seite ${p + 1}: ${b.what} (${b.x.toFixed(1)}, ${b.y.toFixed(1)} – ${b.r.toFixed(1)}, ${b.b.toFixed(1)})`;
      // Inhalt der Aufgabenkarte: ≥ 8 mm vom Kartenrand (gilt damit auch zum Blattrand)
      const f = b.card >= 0 ? slots[b.card] : { x: 0, y: 0, w: PAGE.w, h: PAGE.h };
      expect(b.x, msg).toBeGreaterThanOrEqual(f.x + RAND - TOL);
      expect(b.y, msg).toBeGreaterThanOrEqual(f.y + RAND - TOL);
      expect(b.r, msg).toBeLessThanOrEqual(f.x + f.w - RAND + TOL);
      expect(b.b, msg).toBeLessThanOrEqual(f.y + f.h - RAND + TOL);
    }
  });
}

/** PDF: genau `n` Seiten, jede A4 hoch (210 × 297 mm). */
async function pdfSeiten(page: Page, n: number) {
  const boxes = seitenAusPdf(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(boxes).toHaveLength(n);
  for (const b of boxes) expect(istA4Hoch(b), `Seite ${b.join(' × ')} pt`).toBe(true);
}

test.describe('C: A4 hoch, Blatt gedreht, alles im Sicherheitsrand, eine PDF-Seite pro Blatt', () => {
  test.beforeEach(({ browserName }) => test.skip(browserName !== 'chromium', 'PDF nur in Chromium'));

  test('Aufgabenbogen mit 1 bis alle Aufgabenkarten', async ({ page }) => {
    await oeffne(page);
    await page.getByRole('button', { name: 'Keine', exact: true }).click();
    // 1 … 6 Karten (volles Blatt, ab Welt 2 möglich): Aufgaben der Reihe nach über alle Welten
    for (let n = 1; n <= Math.min(ALL_LEVELS.length, TASK_CARD.cols * TASK_CARD.rows); n++) {
      await page.emulateMedia({ media: 'screen' });
      await page.getByRole('button', { name: new RegExp(`^Aufgabe ${puzzleCode(ALL_LEVELS[n - 1].id)} `) }).click();
      await drucke(page, 'Aufgabenbogen drucken');
      await expect(page.locator('.printroot .taskcard')).toHaveCount(n);
      imRand(await boxen(page));
      await pdfSeiten(page, 1);
    }
  });

  for (const [knopf, name] of [['Legeblatt drucken', 'Legeblatt'], ['Kartenbogen drucken', 'Kartenbogen']]) {
    test(name, async ({ page }) => {
      await oeffne(page);
      await drucke(page, knopf);
      await expect(page.locator('.printroot svg.sheet')).toHaveAttribute('aria-label', name);
      imRand(await boxen(page));
      await pdfSeiten(page, 1);
    });
  }

  test('Alles drucken: Aufgabenbogen, Legeblatt, Kartenbogen', async ({ page }) => {
    await oeffne(page);
    await drucke(page, 'Alles drucken');
    const n = Math.ceil(ALL_LEVELS.length / 6) + 2;
    await expect(page.locator('.printroot .page')).toHaveCount(n);
    imRand(await boxen(page));
    await pdfSeiten(page, n);
  });

  test('altes Rätselblatt (#drucken/alt)', async ({ page }) => {
    await oeffne(page, './#drucken/alt');
    await drucke(page, 'Alles drucken');
    await expect(page.locator('.printroot .page')).toHaveCount(1 + ALL_LEVELS.length);
    imRand(await boxen(page));
    await pdfSeiten(page, 1 + ALL_LEVELS.length);
  });
});

test.describe('D: Karten passen aufs Legeblatt', () => {
  test('Karte aus dem Kartenbogen passt in jedes Feld, Feldnummer stört den Kartenmarker nicht; Felder wie im alten Blatt', async ({ page }) => {
    await oeffne(page);
    // Karte im Kartenbogen: Raster CARD.w × CARD.h, gezeichnet mit Einzug
    await drucke(page, 'Kartenbogen drucken');
    const karte = await page.locator('.printroot .pcard').first().evaluate((g) => {
      const mm = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt;
      const b = mm(g), m = mm(g.querySelector('.marker > g')!);
      return { w: b.w, h: b.h, mx: m.x - b.x, my: m.y - b.y, mr: m.x + m.w - b.x, mb: m.y + m.h - b.y };
    });
    expect(karte.w).toBeLessThanOrEqual(CARD.w + TOL);
    expect(karte.h).toBeLessThanOrEqual(CARD.h + TOL);
    expect(CARD.w).toBeLessThan(SLOT.w);
    expect(CARD.h).toBeLessThan(SLOT.h);

    await drucke(page, 'Legeblatt drucken');
    const felder = await page.locator('.printroot .pslot').evaluateAll((gs) => gs.map((g) => {
      const mm = (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt;
      const r = mm(g.querySelector('rect')!), t = g.querySelector('text')!, tb = mm(t);
      return { x: r.x, y: r.y, w: r.w, h: r.h, tx: tb.x, ty: tb.y, tr: tb.x + tb.w, tb: tb.y + tb.h, fill: t.getAttribute('fill') };
    }));
    expect(felder).toHaveLength(15);
    for (const [i, f] of felder.entries()) {
      // ganze Karte (Schnittmass) passt ins Feld, mit Spiel
      expect(f.w, `Feld ${i + 1}`).toBeGreaterThanOrEqual(CARD.w - 2 * CARD_INSET);
      expect(f.w).toBeLessThanOrEqual(SLOT.w);
      expect(f.h).toBeLessThanOrEqual(SLOT.h);
      // Nummer liegt im Feld …
      expect(f.tx).toBeGreaterThanOrEqual(f.x); expect(f.tr).toBeLessThanOrEqual(f.x + f.w);
      expect(f.ty).toBeGreaterThanOrEqual(f.y); expect(f.tb).toBeLessThanOrEqual(f.y + f.h);
      // … ist hell (stört die Kamera nicht) …
      const hex = f.fill!.replace('#', ''), lum = [0, 2, 4].map((o) => parseInt(hex.slice(o, o + 2), 16) / 255);
      expect(0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2], `Feld ${i + 1}`).toBeGreaterThan(0.7);
      // … und überdeckt den Kartenmarker samt Ruherand nicht, wenn die Karte mittig im Feld liegt
      const cx = f.x + (f.w - karte.w) / 2, cy = f.y + (f.h - karte.h) / 2, ruhe = CARD.marker / 8;
      const mx = cx + karte.mx - ruhe, my = cy + karte.my - ruhe, mr = cx + karte.mr + ruhe, mb = cy + karte.mb + ruhe;
      const trifft = f.tx < mr && mx < f.tr && f.ty < mb && my < f.tb;
      expect(trifft, `Feld ${i + 1}: Nummer unter dem Kartenmarker`).toBe(false);
    }

    // gleich gross wie im alten Rätselblatt
    await page.goto('./#drucken/alt');
    await page.reload();
    await drucke(page, 'Alles drucken');
    const alt = await page.locator('.printroot .pslot > rect').evaluateAll((rs) => rs.map((r) => (window as unknown as { __blatt: (e: Element) => { x: number; y: number; w: number; h: number } }).__blatt(r)));
    expect(alt.length).toBeGreaterThan(0);
    for (const a of alt) {
      expect(Math.abs(a.w - felder[0].w)).toBeLessThan(0.5);
      expect(Math.abs(a.h - felder[0].h)).toBeLessThan(0.5);
    }
  });
});
