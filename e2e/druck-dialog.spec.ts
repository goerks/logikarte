/// <reference types="node" />
import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jpeg from 'jpeg-js';
import { ALL_LEVELS } from '../src/content/worlds';
import { ohneEinfuehrung } from './helfer/spiel';

/**
 * Druckdialog wie auf iPhone/iPad: Safari meldet «afterprint», während der Dialog noch offen ist, und dort lässt
 * sich die Ausrichtung wechseln. Der Druckinhalt muss stehen bleiben. Die App druckt A4 hoch (Standard überall),
 * jedes quer gestaltete Blatt liegt gedreht vollständig darauf. Erzwingt der Dialog quer, ist trotzdem nichts leer.
 */
const HAS_PDFTOPPM = (() => { try { execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; } })();

async function oeffne(page: Page) {
  await page.addInitScript(() => { window.print = () => {}; });
  await ohneEinfuehrung(page);
  await page.goto('./#drucken');
  await expect(page.locator('.print')).toBeVisible();
}

test('Druckinhalt bleibt nach «afterprint» stehen (iOS meldet es bei offenem Dialog)', async ({ page }) => {
  await oeffne(page);
  await page.getByRole('button', { name: 'Legeblatt drucken' }).click();
  await expect(page.locator('.printroot .page')).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.waitForTimeout(300);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.printroot .page')).toHaveCount(1);
  await expect(page.locator('.printroot svg.sheet')).toHaveAttribute('aria-label', 'Legeblatt');
  // Neue Wahl ersetzt den Inhalt
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'Kartenbogen drucken' }).click();
  await expect(page.locator('.printroot svg.sheet')).toHaveAttribute('aria-label', 'Kartenbogen');
});

/** Anteil dunkler Pixel in einem Rechteck (mm) einer gerasterten Seite. */
function dunkel(img: { width: number; height: number; data: Uint8Array }, pxmm: number, x: number, y: number, w: number, h: number) {
  let n = 0, d = 0;
  for (let yy = Math.round(y * pxmm); yy < Math.round((y + h) * pxmm); yy++)
    for (let xx = Math.round(x * pxmm); xx < Math.round((x + w) * pxmm); xx++) {
      const i = (yy * img.width + xx) * 4; n++;
      if (img.data[i] + img.data[i + 1] + img.data[i + 2] < 3 * 90) d++;
    }
  return d / n;
}

for (const [blatt, knopf] of [['Legeblatt', 'Legeblatt drucken'], ['Kartenbogen', 'Kartenbogen drucken'], ['Aufgaben', 'Aufgabenbogen drucken']] as const) {
  test(`Hochformat (Standard): ${blatt} passt gedreht ganz auf eine A4-Seite`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' || !HAS_PDFTOPPM, 'PDF nur in Chromium, Rasterung braucht pdftoppm');
    await oeffne(page);
    await page.getByRole('button', { name: knopf }).click();
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.fonts.ready);
    const dir = mkdtempSync(join(tmpdir(), 'hoch-'));
    const f = join(dir, 'b.pdf');
    // Ohne Zusatz: die App selbst gibt A4 hoch vor (wie der Standard in Safari auf iPhone/iPad)
    writeFileSync(f, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    const info = execFileSync('pdfinfo', [f]).toString();
    // Aufgaben: 6 pro Blatt (ab Welt 2 mehr als ein Blatt), jedes Blatt eine Seite
    const seiten = blatt === 'Aufgaben' ? Math.ceil(ALL_LEVELS.length / 6) : 1;
    expect(info).toMatch(new RegExp(`Pages:\\s+${seiten}\\b`));
    const [, w, h] = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(info)!;
    expect(Math.abs(Number(w) - 595.3)).toBeLessThan(2); // 210 mm
    expect(Math.abs(Number(h) - 841.9)).toBeLessThan(2); // 297 mm
    const PX = 4; // px pro mm
    execFileSync('pdftoppm', ['-r', String(PX * 25.4), '-jpeg', f, join(dir, 'p')]);
    const bilder = readdirSync(dir).filter((n) => n.endsWith('.jpg')).sort();
    expect(bilder).toHaveLength(seiten);
    for (const bild of bilder) {
    const img = jpeg.decode(readFileSync(join(dir, bild)));
    // Gedreht (90° im Uhrzeigersinn): Blatt-Ecke (x, y) quer liegt hoch bei (210 − y, x)
    const rot = (x: number, y: number, s: number) => [210 - y - s, x] as const;
    if (blatt === 'Legeblatt') {
      // alle vier Eckmarker (14 mm, Mitte 17 mm vom Rand) sind vollständig auf der Seite
      for (const [cx, cy] of [[17, 17], [280, 17], [280, 193], [17, 193]]) {
        const [x, y] = rot(cx - 7, cy - 7, 14);
        expect(dunkel(img, PX, x, y, 14, 14), `Eckmarker bei ${cx}/${cy}`).toBeGreaterThan(0.3);
      }
    }
    // nichts am Seitenrand abgeschnitten: 6 mm breiter Streifen ringsum ist leer (Inhalt hält 8 mm)
    for (const [x, y, ww, hh] of [[0, 0, 210, 6], [0, 291, 210, 6], [0, 0, 6, 297], [204, 0, 6, 297]])
      expect(dunkel(img, PX, x, y, ww, hh), `Rand ${x}/${y}`).toBeLessThan(0.002);
    // und die Seite ist nicht leer
    expect(dunkel(img, PX, 10, 10, 190, 277)).toBeGreaterThan(0.01);
    }
  });
}

for (const [blatt, knopf] of [['Legeblatt', 'Legeblatt drucken'], ['Kartenbogen', 'Kartenbogen drucken']] as const) {
  test(`Vom Dialog erzwungenes Querformat: ${blatt} ist nicht leer`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' || !HAS_PDFTOPPM, 'PDF nur in Chromium, Rasterung braucht pdftoppm');
    await oeffne(page);
    await page.getByRole('button', { name: knopf }).click();
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.fonts.ready);
    // Wie ein Dialog, der quer erzwingt: Seitengrösse überschrieben, die App-Regeln bleiben
    await page.addStyleTag({ content: '@page { size: A4 landscape !important; margin: 0; }' });
    await expect(page.locator('.printroot svg.sheet')).toHaveAttribute('aria-label', blatt);
    const dir = mkdtempSync(join(tmpdir(), 'quer-'));
    const f = join(dir, 'b.pdf');
    writeFileSync(f, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    const info = execFileSync('pdfinfo', [f]).toString();
    const [, w, h] = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(info)!;
    expect(Number(w)).toBeGreaterThan(Number(h)); // wirklich quer
    const n = Number(/Pages:\s+(\d+)/.exec(info)![1]);
    expect(n).toBeGreaterThanOrEqual(1);
    const PX = 2;
    execFileSync('pdftoppm', ['-r', String(PX * 25.4), '-f', '1', '-l', '1', '-jpeg', f, join(dir, 'p')]);
    const img = jpeg.decode(readFileSync(join(dir, readdirSync(dir).find((x) => x.endsWith('.jpg'))!)));
    // erste Seite hat Inhalt (Marker, Karten): nicht leer. Quer erzwungen verteilt sich das gedrehte Blatt
    // auf zwei Seiten (bekannt, im Hinweis steht «Hochformat (Standard)»); entscheidend ist: nichts ist leer.
    expect(dunkel(img, PX, 0, 0, img.width / PX - 1, img.height / PX - 1)).toBeGreaterThan(0.003);
  });
}
