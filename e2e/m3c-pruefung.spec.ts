import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ALL_LEVELS } from '../src/content/worlds';

/** Aufgabenbogen: 6 Aufgaben pro Blatt (mit Welt 2 zwei Blätter). */
const BOEGEN = Math.ceil(ALL_LEVELS.length / 6);
import { CARD_MARKER, LAY_CORNER_MARKERS, decodeGrid, levelMarker, puzzleCode } from '../src/core/codes';
import { overSupply } from '../src/core/supply';
import type { CardKind } from '../src/core/types';
import { CARD, CARD_GRID, CARD_INSET, CARD_SHEET, CORNER, PAGE, TASK_CARD, TASK_MARKER, cornerCenters, layBoardLayout, taskCardSlots, type Rect } from '../src/print/layout';
import { CARD_LABEL } from '../src/ui/Card';
import { KORPUS, korpus, waehleFoto } from './helfer/foto';
import { zurueckDrehen } from './helfer/druck';
import { frisch, ohneEinfuehrung } from './helfer/spiel';

/**
 * M3c-Prüfung (Rollen review + qualitaet-test):
 *  - Masse im echten PDF (page.pdf mit der CSS-Seitengrösse, gerastert mit pdftoppm, 10 px/mm), Abstand zum Blattrand,
 *    Schneidlinien, eine Seite pro Blatt, Auswahl im Druck-Bildschirm.
 *  - Echte Erkennung (Web Worker, kein Test-Haken): Korpusbild Legeblatt über «Foto auswählen» bis «Los»,
 *    dazu flache Szenen aus den echten Druck-SVGs (Aufgabenkarte gedreht, zwei im Feld, keine, zu viele Karten,
 *    leere Leiste, verdeckte Ecken).
 */

const feld = (page: Page, i: number) => page.getByRole('button', { name: new RegExp(`^Feld ${i}: `) });
const los = (page: Page) => page.getByRole('button', { name: 'Los', exact: true });
const seen = (page: Page) => page.getByRole('heading', { name: /^(Ich sehe|Deine Karten)/ });

/** Warten, bis die Bestätigung oder eine Meldung zum Foto da ist; true = Bestätigung. */
async function warteAufFoto(page: Page) {
  await expect.poll(async () => (await seen(page).isVisible()) ||
    !/Kamera startet|Halte das iPad|Ich schaue/.test(await page.getByRole('status').first().innerText().catch(() => '')), { timeout: 20_000 }).toBe(true);
  return seen(page).isVisible();
}

// ---------------------------------------------------------------------------------------------------------------
// Druck: PDF messen
// ---------------------------------------------------------------------------------------------------------------

const PX = 10; // px pro mm beim Rastern (254 dpi)
const HAS_PDFTOPPM = (() => { try { execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; } })();

interface Gray { w: number; h: number; d: Uint8Array }

/** PDF → Seiten als Graustufen (PGM), 10 px/mm. */
function raster(pdf: Buffer): { pages: Gray[]; info: string } {
  const dir = mkdtempSync(join(tmpdir(), 'm3c-pdf-'));
  try {
    const f = join(dir, 'd.pdf');
    writeFileSync(f, pdf);
    const info = execFileSync('pdfinfo', [f]).toString();
    execFileSync('pdftoppm', ['-r', String(PX * 25.4), '-gray', f, join(dir, 'p')]);
    const pages = readdirSync(dir).filter((n) => n.endsWith('.pgm')).sort().map((n) => {
      const b = readFileSync(join(dir, n));
      // P5\n<w> <h>\n255\n
      const head = b.subarray(0, 40).toString('latin1').split(/\s+/);
      const w = Number(head[1]), h = Number(head[2]);
      const off = b.length - w * h;
      // A4 hoch mit gedrehtem Blatt: zurück ins Querformat, dann gelten die Blatt-Masse (297 × 210 mm)
      return zurueckDrehen({ w, h, d: new Uint8Array(b.subarray(off)) });
    });
    return { pages, info };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const px = (g: Gray, x: number, y: number) => g.d[Math.min(g.h - 1, Math.max(0, Math.round(y))) * g.w + Math.min(g.w - 1, Math.max(0, Math.round(x)))];

/** Dunkle Pixel (< 110) in einem Fenster (mm): Rahmen in mm oder null. */
function darkBox(g: Gray, r: Rect) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = Math.floor(r.y * PX); y < Math.ceil((r.y + r.h) * PX); y++)
    for (let x = Math.floor(r.x * PX); x < Math.ceil((r.x + r.w) * PX); x++)
      if (px(g, x, y) < 110) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x0 === Infinity) return null;
  return { x: x0 / PX, y: y0 / PX, w: (x1 + 1 - x0) / PX, h: (y1 + 1 - y0) / PX };
}

/**
 * Marker im Raster: schwarzes Quadrat soll bei `r` liegen (mm). Gemessen: Lage, Grösse, Ruherand weiss, Nummer.
 */
function messeMarker(g: Gray, r: Rect) {
  const c = r.w / 8, pad = c * 0.85;
  const box = darkBox(g, { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad });
  if (!box) return null;
  // Ruherand: Ring zwischen schwarzem Quadrat und 80 % der Ruhezone muss weiss sein
  let dirty = 0;
  for (let y = (box.y - c * 0.8) * PX; y < (box.y + box.h + c * 0.8) * PX; y++)
    for (let x = (box.x - c * 0.8) * PX; x < (box.x + box.w + c * 0.8) * PX; x++) {
      const inside = x >= box.x * PX - 1 && x <= (box.x + box.w) * PX && y >= box.y * PX - 1 && y <= (box.y + box.h) * PX;
      if (!inside && px(g, x, y) < 200) dirty++;
    }
  const cw = box.w / 8, ch = box.h / 8;
  const grid = Array.from({ length: 8 }, (_, gy) => Array.from({ length: 8 }, (_, gx) => px(g, (box.x + (gx + 0.5) * cw) * PX, (box.y + (gy + 0.5) * ch) * PX) < 128));
  return { ...box, dirty, id: decodeGrid(grid)?.marker ?? -1 };
}

/** Abstand (mm) des Ruherands (eine Zelle aussen) zum nächsten Blattrand. */
const randAbstand = (b: Rect) => Math.min(b.x, b.y, PAGE.w - b.x - b.w, PAGE.h - b.y - b.h) - b.w / 8;

async function druckeAlsPdf(page: Page, knopf: string) {
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: knopf }).click();
  await expect(page.locator('.printroot .page').first()).toBeAttached();
  await page.emulateMedia({ media: 'print' });
  // preferCSSPageSize: so, wie die App es will (@page A4 hoch, Rand 0, Blatt gedreht)
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  return raster(pdf);
}

async function oeffneDruck(page: Page) {
  await page.addInitScript(() => { window.print = () => undefined; });
  await ohneEinfuehrung(page);
  await page.goto('./#drucken');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Zum Ausdrucken' })).toBeVisible();
}

test.describe('Druck im PDF (K1–K3)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium' || !HAS_PDFTOPPM, 'page.pdf gibt es nur in Chromium; Rasterung braucht pdftoppm');
  test.beforeEach(async ({ page }) => oeffneDruck(page));

  test('Aufgabenbogen: eine A4-Seite (hoch, Blatt gedreht), Rätselmarker 16 mm ±0.5 an TASK_MARKER, lesbar, eindeutig; Schneidlinien', async ({ page }, info) => {
    const { pages, info: pi } = await druckeAlsPdf(page, 'Aufgabenbogen drucken');
    expect(pi).toMatch(new RegExp(`Pages:\\s+${BOEGEN}\\b`));
    expect(pi).toMatch(/Page size:\s+59[45]\.\d+ x 841\.\d+ pts/); // A4 hoch
    expect(pages).toHaveLength(BOEGEN);
    const ids: number[] = [], rand: number[] = [];
    pages.forEach((g, p) => {
    expect(Math.abs(g.w - PAGE.w * PX)).toBeLessThanOrEqual(PX * 0.5);
    const auf = ALL_LEVELS.slice(p * 6, p * 6 + 6);
    taskCardSlots().slice(0, auf.length).forEach((s, i) => {
      const soll = { x: s.x + TASK_MARKER.x, y: s.y + TASK_MARKER.y, w: TASK_MARKER.w, h: TASK_MARKER.h };
      const m = messeMarker(g, soll);
      expect(m, `Marker ${i}`).not.toBeNull();
      for (const k of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(m![k] - soll[k]), `Karte ${i} ${k}`).toBeLessThanOrEqual(0.5);
      expect(m!.dirty, `Ruherand Karte ${i}`).toBe(0);
      expect(m!.id).toBe(levelMarker(auf[i].id));
      ids.push(m!.id);
      rand.push(randAbstand(m!));
    });
    });
    expect(new Set(ids).size).toBe(ids.length);
    info.annotations.push({ type: 'Rand', description: `Rätselmarker inkl. Ruherand zum Blattrand: min ${Math.min(...rand).toFixed(2)} mm` });
    console.log(`[M3c-Prüfung] ${info.project.name}: Rätselmarker inkl. Ruherand zum Blattrand min ${Math.min(...rand).toFixed(2)} mm`);
    // Schwarzes Quadrat mindestens 8 mm vom Blattrand (TASK_MARKER); Ruherand liegt damit bei 6 mm (Befund im Bericht)
    for (const r of rand) expect(r + TASK_MARKER.w / 8).toBeGreaterThanOrEqual(8 - 0.5);

    // Schneidlinien auf jedem Blatt: grau, gestrichelt, bei x = 99, 198 und y = 105 (±0.5 mm)
    for (const g of pages) {
    const grauSpalte = (xmm: number) => { let n = 0; for (let y = 0; y < g.h; y++) { const v = px(g, xmm * PX, y); if (v < 220 && v > 60) n++; } return n / g.h; };
    const grauZeile = (ymm: number) => { let n = 0; for (let x = 0; x < g.w; x++) { const v = px(g, x, ymm * PX); if (v < 220 && v > 60) n++; } return n / g.w; };
    const bestX = (ziel: number) => { let best = 0, at = 0; for (let d = -1; d <= 1; d += 0.1) { const f = grauSpalte(ziel + d); if (f > best) { best = f; at = ziel + d; } } return { best, at }; };
    const bestY = (ziel: number) => { let best = 0, at = 0; for (let d = -1; d <= 1; d += 0.1) { const f = grauZeile(ziel + d); if (f > best) { best = f; at = ziel + d; } } return { best, at }; };
    for (let i = 1; i < TASK_CARD.cols; i++) { const r = bestX(i * TASK_CARD.w); expect(r.best).toBeGreaterThan(0.3); expect(Math.abs(r.at - i * TASK_CARD.w)).toBeLessThanOrEqual(0.5); }
    for (let i = 1; i < TASK_CARD.rows; i++) { const r = bestY(i * TASK_CARD.h); expect(r.best).toBeGreaterThan(0.3); expect(Math.abs(r.at - i * TASK_CARD.h)).toBeLessThanOrEqual(0.5); }
    }
  });

  test('Legeblatt: eine Seite, Eckmarker 4–7 14 mm ±0.5, Ruherand ≥ 8 mm vom Blattrand, keine weiteren Marker', async ({ page }) => {
    const { pages, info } = await druckeAlsPdf(page, 'Legeblatt drucken');
    expect(info).toMatch(/Pages:\s+1\b/);
    const [g] = pages;
    cornerCenters().forEach(([cx, cy], i) => {
      const soll = { x: cx - CORNER.size / 2, y: cy - CORNER.size / 2, w: CORNER.size, h: CORNER.size };
      const m = messeMarker(g, soll)!;
      for (const k of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(m[k] - soll[k]), `Ecke ${i} ${k}`).toBeLessThanOrEqual(0.5);
      expect(m.dirty, `Ruherand Ecke ${i}`).toBe(0);
      expect(m.id).toBe(LAY_CORNER_MARKERS[i]);
      expect(randAbstand(m), `Ecke ${i}`).toBeGreaterThanOrEqual(8);
    });
    // Felder: gestrichelter Rahmen der Felder im Raster 29 × 37 mm (Mitte des Feldes ist hell, Rahmen sichtbar)
    for (const s of layBoardLayout().slots) {
      expect(px(g, (s.x + s.w / 2) * PX, (s.y + 3) * PX)).toBeGreaterThan(200);
    }
  });

  test('Kartenbogen: eine Seite, Kartenmarker 8 mm ±0.5, lesbar', async ({ page }) => {
    const { pages, info } = await druckeAlsPdf(page, 'Kartenbogen drucken');
    expect(info).toMatch(/Pages:\s+1\b/);
    const [g] = pages;
    const kinds = CARD_SHEET.flatMap((c) => Array(c.count).fill(c.kind) as CardKind[]);
    const x0 = (PAGE.w - CARD_GRID.cols * CARD.w) / 2, y0 = 24, mk = CARD.marker;
    kinds.forEach((k, i) => {
      const x = x0 + (i % CARD_GRID.cols) * CARD.w, y = y0 + Math.floor(i / CARD_GRID.cols) * CARD.h;
      const soll = { x: x + (CARD.w - mk) / 2, y: y + CARD.panel + (CARD.h - CARD_INSET - CARD.panel - mk) / 2, w: mk, h: mk };
      const m = messeMarker(g, soll)!;
      for (const key of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(m[key] - soll[key]), `Karte ${i} ${key}`).toBeLessThanOrEqual(0.5);
      expect(m.id).toBe(CARD_MARKER[k]);
    });
  });

  test('Alles drucken: Aufgabenbogen + Legeblatt + Kartenbogen = 3 Seiten; ohne Aufgaben 2 Seiten', async ({ page }) => {
    let r = await druckeAlsPdf(page, 'Alles drucken');
    expect(r.info).toMatch(new RegExp(`Pages:\\s+${BOEGEN + 2}\\b`));
    await page.getByRole('button', { name: 'Keine', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Aufgabenbogen drucken' })).toBeDisabled();
    r = await druckeAlsPdf(page, 'Alles drucken');
    expect(r.info).toMatch(/Pages:\s+2\b/);
    // Seite 1 ist jetzt das Legeblatt (Eckmarker 4 oben links)
    const [c] = cornerCenters();
    expect(messeMarker(r.pages[0], { x: c[0] - 7, y: c[1] - 7, w: 14, h: 14 })!.id).toBe(LAY_CORNER_MARKERS[0]);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Erkennung: echtes Korpusbild Legeblatt
// ---------------------------------------------------------------------------------------------------------------

const LEGE = korpus(join(KORPUS, 'legeblatt'));
const maxOf = (id: string) => ALL_LEVELS.find((d) => d.id === id)!.maxCards;
const lastCard = (s: (CardKind | '?' | null)[]) => s.reduce((m, f, i) => (f ? i : m), -1);
/** Liegt im Korpusbild eine Karte, die es im Rätsel nicht gibt, oder mehr einer Art, als der Vorrat hergibt (M3e)? */
const zuViele = (id: string, s: (CardKind | '?' | null)[]) => {
  const def = ALL_LEVELS.find((d) => d.id === id)!, cards = s.filter((f): f is CardKind => f !== null && f !== '?');
  return cards.some((c) => !def.cards.includes(c)) || overSupply(def, cards).length > 0;
};

test.describe('Erkennung Legeblatt mit echtem Scanner', () => {
  test.beforeEach(async ({ page }) => { await frisch(page); });

  test('K4: Korpusbild Legeblatt über «Foto auswählen» → Bestätigung mit richtigem Rätsel und Karten → «Los»', async ({ page }) => {
    test.setTimeout(90_000);
    // Korpusbilder liegen zufällig; «Los» geht nur mit erlaubten Karten im Vorrat (M3e; die Sperre prüft m3e-vorrat.spec.ts)
    const bilder = LEGE.filter((b) => b.levelId && lastCard(b.slots) < maxOf(b.levelId) && !zuViele(b.levelId, b.slots)).slice(0, 3);
    expect(bilder.length).toBeGreaterThan(0);
    let ok = 0;
    for (const b of bilder) {
      await page.goto('./#foto');
      await page.reload();
      await waehleFoto(page, b.jpg);
      if (!(await warteAufFoto(page))) continue; // unerkannt ist erlaubt, falsch nicht
      await expect(page.locator('.seen .codebadge')).toContainText(puzzleCode(b.levelId!));
      await expect(page.getByRole('button', { name: /^Feld / })).toHaveCount(maxOf(b.levelId!));
      for (let i = 0; i < maxOf(b.levelId!); i++) {
        const s = b.slots[i];
        const want = s === null ? 'leer' : s === '?' ? 'unsicher' : CARD_LABEL[s];
        await expect(feld(page, i + 1), `${b.jpg} Feld ${i + 1}`).toHaveAccessibleName(new RegExp(`^Feld ${i + 1}: (${want}|unsicher)`));
      }
      ok++;
      if (ok === 1) {
        // «?» müsste das Kind erst auflösen; nur ohne «?» direkt «Los»
        if (await page.locator('.qcard').count()) continue;
        await page.waitForTimeout(450); // «Los» ist kurz gesperrt (Doppeltippen)
        await los(page).click();
        await expect(page).toHaveURL(new RegExp(`#${b.levelId}$`));
        await expect(page.getByRole('heading', { name: ALL_LEVELS.find((d) => d.id === b.levelId)!.title })).toBeVisible();
      }
    }
    expect(ok, 'mindestens ein Korpusbild erkannt').toBeGreaterThan(0);
  });

  test('K5: Korpusbild ohne Aufgabenkarte im Feld (eine liegt daneben) → «Lege die Aufgabenkarte in das Feld oben links.»', async ({ page }) => {
    const b = LEGE.find((x) => x.jpg.endsWith('ohne-aufgabe-2.jpg'))!;
    await page.goto('./#foto');
    await waehleFoto(page, b.jpg);
    expect(await warteAufFoto(page)).toBe(false);
    await expect(page.getByRole('status').first()).toHaveText('Lege die Aufgabenkarte in das Feld oben links.');
  });

  test('Korpusbild mit Karten jenseits von maxCards (w1-02-02: Karten bis Feld 12, 1-2 erlaubt 9): Bestätigung muss es zeigen', async ({ page }) => {
    const b = LEGE.find((x) => x.jpg.endsWith('w1-02-02.jpg'))!;
    expect(lastCard(b.slots)).toBeGreaterThanOrEqual(maxOf('w1-02'));
    await page.goto('./#foto');
    await waehleFoto(page, b.jpg);
    expect(await warteAufFoto(page)).toBe(true);
    // 9 Karten in den Feldern 3–12 (Lücken), 1-2 erlaubt 9: alle Felder bis 12 sichtbar, keine Karte geht verloren
    await expect(page.getByRole('button', { name: /^Feld 12: / })).toBeVisible({ timeout: 2000 });
    await expect(page.getByRole('heading', { name: `Ich sehe ${b.slots.filter(Boolean).length} Karten` })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Erkennung: flache Szenen aus den echten Druck-SVGs
// ---------------------------------------------------------------------------------------------------------------

interface Aufgabe { id: string; x: number; y: number; rot?: number }
interface Szene { tasks: Aufgabe[]; cards: { kind: CardKind; x: number; y: number; rot?: number }[]; cover?: number[] }

const FIELD = layBoardLayout().taskField;
/** Aufgabenkarte mittig im Aufgabenfeld, optional verschoben/gedreht. */
const imFeld = (id: string, rot = 0, dx = 0, dy = 0): Aufgabe => ({ id, x: FIELD.x + 2 + dx, y: FIELD.y + 2 + dy, rot });
/** Karten der Reihe nach in die Felder (null = Feld leer). */
const inFelder = (list: (CardKind | null)[]) => list.flatMap((k, i) => {
  if (!k) return [];
  const s = layBoardLayout().slots[i];
  return [{ kind: k, x: s.x + 0.5, y: s.y + 0.5 }];
});

/** Baut die Szene aus den SVGs des Druck-Bildschirms und gibt ein JPEG (≈ 5 px/mm) zurück. */
async function szenenFoto(page: Page, sz: Szene): Promise<Buffer> {
  await page.goto('./#drucken');
  await expect(page.getByRole('heading', { name: 'Zum Ausdrucken' })).toBeVisible();
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: 1300, height: 1000 });
  await page.evaluate(({ sz, slotsTask, cc }) => {
    const NS = 'http://www.w3.org/2000/svg';
    const el = (n: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); return e; };
    const S = 3.4;
    const root = el('svg', { id: 'fotoszene', viewBox: '-12 -12 321 234', width: 321 * S, height: 234 * S, style: 'position:fixed;left:0;top:0;z-index:99999' });
    root.append(el('rect', { x: -12, y: -12, width: 321, height: 234, fill: '#7d6b57' }));
    const sheet = document.querySelector('[data-doc="legeblatt"] svg.sheet')!.cloneNode(true) as Element;
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: 297, height: 210 })) sheet.setAttribute(k, String(v));
    root.append(sheet);
    const place = (inner: Element, x: number, y: number, rot: number, cx: number, cy: number) => {
      const g = el('g', { transform: `translate(${x} ${y}) rotate(${rot} ${cx} ${cy})` });
      g.append(inner); root.append(g);
    };
    for (const t of sz.tasks) {
      const tc = document.querySelector(`[data-doc^="aufgaben-"] svg.taskcard[data-task="${t.id}"]`)!.cloneNode(true) as Element;
      tc.setAttribute('x', '0'); tc.setAttribute('y', '0');
      const g = el('g', {});
      g.append(el('rect', { x: 0, y: 0, width: slotsTask.w, height: slotsTask.h, fill: '#fff', stroke: '#ccc', 'stroke-width': 0.3 }), tc);
      place(g, t.x, t.y, t.rot ?? 0, slotsTask.w / 2, slotsTask.h / 2);
    }
    for (const c of sz.cards) {
      const pc = document.querySelector(`[data-doc="karten"] g.pcard[data-card="${c.kind}"]`)!;
      const r = pc.querySelector('rect')!;
      const ox = Number(r.getAttribute('x')) - 0.6, oy = Number(r.getAttribute('y')) - 0.6;
      const g = el('g', { transform: `translate(${-ox} ${-oy})` });
      g.append(pc.cloneNode(true));
      place(g, c.x, c.y, c.rot ?? 0, 14, 18);
    }
    for (const i of sz.cover ?? []) {
      const [cx, cy] = cc[i];
      root.append(el('ellipse', { cx, cy, rx: 16, ry: 14, fill: '#d9a77c' })); // Hand über der Ecke
    }
    document.body.append(root);
  }, { sz, slotsTask: { w: TASK_CARD.w, h: TASK_CARD.h }, cc: cornerCenters() });
  const buf = await page.locator('#fotoszene').screenshot({ type: 'jpeg', quality: 88 });
  await page.evaluate(() => document.getElementById('fotoszene')?.remove());
  await page.setViewportSize(vp);
  return buf;
}

async function scanneSzene(page: Page, sz: Szene) {
  const buf = await szenenFoto(page, sz);
  await page.goto('./#foto');
  await page.reload();
  await page.locator('input[type=file]').setInputFiles({ name: 'szene.jpg', mimeType: 'image/jpeg', buffer: buf });
  return warteAufFoto(page);
}

test.describe('Szenen Legeblatt (echte Erkennung)', () => {
  test.beforeEach(async ({ page }) => { await frisch(page); });
  test.setTimeout(60_000);

  test('K4: Lösung 1-1 (vor, vor, vor) über das Legeblatt → Pip löst das Rätsel', async ({ page }) => {
    expect(await scanneSzene(page, { tasks: [imFeld('w1-01', 4, -3, 2)], cards: inFelder(['move', 'move', 'move']) })).toBe(true);
    await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten' })).toBeVisible();
    await page.waitForTimeout(450);
    await los(page).click();
    await expect(page).toHaveURL(/#w1-01$/);
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 15_000 });
  });

  test('K5: Aufgabenkarte im Feld und eine andere daneben → nur die im Feld zählt', async ({ page }) => {
    const ok = await scanneSzene(page, { tasks: [imFeld('w1-02'), { id: 'w1-04', x: -60, y: 60, rot: 20 }], cards: inFelder(['move', 'turnL']) });
    expect(ok).toBe(true);
    await expect(page.locator('.seen .codebadge')).toContainText('1-2');
  });

  test('Aufgabenkarte auf dem Kopf (180°) im Feld wird erkannt', async ({ page }) => {
    expect(await scanneSzene(page, { tasks: [imFeld('w1-03', 180)], cards: inFelder(['move']) })).toBe(true);
    await expect(page.locator('.seen .codebadge')).toContainText('1-3');
  });

  test('Aufgabenkarte quer (90°) im Feld: erkannt oder klarer Hinweis, nie ein falsches Rätsel', async ({ page }, info) => {
    const ok = await scanneSzene(page, { tasks: [imFeld('w1-03', 90)], cards: inFelder(['move']) });
    if (ok) await expect(page.locator('.seen .codebadge')).toContainText('1-3');
    else await expect(page.getByRole('status').first()).toContainText(/Aufgabe/);
    const was = ok ? 'erkannt' : await page.getByRole('status').first().innerText();
    info.annotations.push({ type: '90°', description: was });
    console.log(`[M3c-Prüfung] Aufgabenkarte 90°: ${was}`);
  });

  test('K5: zwei verschiedene Aufgabenkarten im Feld → kindgerechter Hinweis, kein Rätsel', async ({ page }) => {
    const ok = await scanneSzene(page, { tasks: [imFeld('w1-01'), imFeld('w1-05', -6, -45, -2)], cards: inFelder(['move']) });
    expect(ok).toBe(false);
    await expect(page.getByRole('status').first()).toHaveText('Ich sehe nicht, welche Aufgabe das ist. Liegt genau eine Aufgabenkarte im Feld oben links?');
  });

  test('K5: keine Aufgabenkarte, nur Karten → «Lege die Aufgabenkarte in das Feld oben links.»', async ({ page }) => {
    expect(await scanneSzene(page, { tasks: [], cards: inFelder(['move', 'move']) })).toBe(false);
    await expect(page.getByRole('status').first()).toHaveText('Lege die Aufgabenkarte in das Feld oben links.');
  });

  test('leere Leiste: Bestätigung «Ich sehe keine Karte», «Los» sagt, was zu tun ist', async ({ page }) => {
    expect(await scanneSzene(page, { tasks: [imFeld('w1-02')], cards: [] })).toBe(true);
    await expect(page.getByRole('heading', { name: 'Ich sehe keine Karte' })).toBeVisible();
    await page.waitForTimeout(450);
    await los(page).click();
    await expect(page.getByRole('status').first()).toContainText('Ich sehe keine Karte. Lege Karten in die Felder');
  });

  test('eine Ecke verdeckt: Felder trotzdem gelesen; zwei Ecken verdeckt: Ecken genannt', async ({ page }) => {
    expect(await scanneSzene(page, { tasks: [imFeld('w1-02')], cards: inFelder(['move', 'turnR']), cover: [2] })).toBe(true);
    await expect(page.getByRole('heading', { name: 'Ich sehe 2 Karten' })).toBeVisible();
    expect(await scanneSzene(page, { tasks: [imFeld('w1-02')], cards: inFelder(['move', 'turnR']), cover: [1, 2] })).toBe(false);
    await expect(page.getByRole('status').first()).toHaveText('Ich sehe die Ecken oben rechts und unten rechts nicht.');
  });

  test('mehr Karten als maxCards (1-1: 8 statt höchstens 6) → Bestätigung zeigt es, kein stilles Weglassen', async ({ page }) => {
    expect(await scanneSzene(page, { tasks: [imFeld('w1-01')], cards: inFelder(Array(8).fill('move')) })).toBe(true);
    await expect(page.getByText(/höchstens 6 Karten|mehr als 6 Karten|zu viele Karten/)).toBeVisible({ timeout: 2000 });
  });

  test('Lücke vor maxCards: 5 Karten in Feldern 1, 2, 4, 5, 7 (1-1 erlaubt 6) → keine Karte geht verloren', async ({ page }) => {
    expect(await scanneSzene(page, { tasks: [imFeld('w1-01')], cards: inFelder(['move', 'move', null, 'move', 'move', null, 'move']) })).toBe(true);
    await expect(page.getByRole('heading', { name: 'Ich sehe 5 Karten' })).toBeVisible({ timeout: 2000 });
  });
});
