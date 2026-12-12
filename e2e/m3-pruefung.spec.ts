import { chromium, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { puzzleCode } from '../src/core/codes';
import type { CardKind } from '../src/core/types';
import { CARD_LABEL } from '../src/ui/Card';
import { ergebnis, KORPUS, scannerLiefert, waehleFoto } from './helfer/foto';
import { INTRO_JUMP_KEY, INTRO_KEY, frisch, ohneEinfuehrung } from './helfer/spiel';

/**
 * Prüfung M3 (Rolle qualitaet-test): K1–K9 mit echter Erkennung, Fake-Kamera (Chromium) und Grenzfällen.
 * Kamera-Tests brauchen ffmpeg (Korpus-JPEG → y4m für --use-file-for-fake-video-capture); ohne ffmpeg übersprungen.
 */

const BILDER = fileURLToPath(new URL('../test-results/m3-pruefung-bilder', import.meta.url)); // Auswahl verkleinert in docs/etappen/M3-pruefung/
const TMP = fileURLToPath(new URL('../test-results/m3-kamera', import.meta.url));
const BASE = 'http://localhost:4173/logikarte/';
type Slot = CardKind | null;
const truth = (name: string): { levelId: string | null; slots: Slot[] } =>
  JSON.parse(readFileSync(join(KORPUS, `${name}.json`), 'utf8'));

const feld = (page: Page, i: number) => page.getByRole('button', { name: new RegExp(`^Feld ${i}: `) });
const los = (page: Page) => page.getByRole('button', { name: 'Los', exact: true });
const seen = (page: Page) => page.getByRole('heading', { name: /^Ich sehe / });

/** Erkannte Felder mit der Lösung vergleichen; «unsicher» ist erlaubt (K6), eine andere Karte nicht. Gibt Anzahl exakter Treffer. */
async function vergleiche(page: Page, name: string) {
  const t = truth(name);
  await expect(page.locator('.seen .codebadge')).toContainText(puzzleCode(t.levelId!));
  await expect(page.getByRole('button', { name: /^Feld / })).toHaveCount(t.slots.length);
  let exakt = 0;
  for (const [i, s] of t.slots.entries()) {
    const label = (await feld(page, i + 1).getAttribute('aria-label'))!;
    const want = s === null ? 'leer' : CARD_LABEL[s];
    expect(label, `${name} Feld ${i + 1}`).toMatch(new RegExp(`^Feld ${i + 1}: (${want}|unsicher)`));
    if (label.startsWith(`Feld ${i + 1}: ${want}.`)) exakt++;
  }
  return exakt;
}

/** Beobachter: getUserMedia-Aufrufe, Kamera-Spuren, Laufzeiten aus dem Worker. */
const SPION = () => {
  const w = window as unknown as Record<string, unknown[]>;
  w.__gum = []; w.__tracks = []; w.__scans = [];
  const W = window.Worker;
  window.Worker = class extends W {
    constructor(u: string | URL, o?: WorkerOptions) {
      super(u, o);
      this.addEventListener('message', (e: MessageEvent) => { if (e.data?.result) w.__scans.push(e.data.result.ms); });
    }
  };
  const md = navigator.mediaDevices;
  if (md?.getUserMedia) {
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async (c?: MediaStreamConstraints) => {
      w.__gum.push(JSON.parse(JSON.stringify(c ?? {})));
      const s = await orig(c);
      w.__tracks.push(...s.getTracks());
      return s;
    };
  }
};
const spuren = (page: Page) => page.evaluate(() => ((window as unknown as { __tracks: MediaStreamTrack[] }).__tracks).map((t) => t.readyState));
const scans = (page: Page) => page.evaluate(() => (window as unknown as { __scans: number[] }).__scans);

/** Korpusbild im Browser umrechnen (Drehung, Breite, Format) – wie ein Foto aus der Mediathek. */
async function bild(page: Page, name: string, o: { rot?: number; w?: number; type?: 'image/png' | 'image/jpeg' } = {}) {
  const b64 = readFileSync(join(KORPUS, `${name}.jpg`)).toString('base64');
  const out = await page.evaluate(async ({ b64, rot, w, type }) => {
    const img = new Image();
    img.src = `data:image/jpeg;base64,${b64}`;
    await img.decode();
    const W = w ?? img.naturalWidth, H = Math.round((img.naturalHeight * W) / img.naturalWidth);
    const c = document.createElement('canvas'), swap = rot === 90 || rot === 270;
    c.width = swap ? H : W; c.height = swap ? W : H;
    const x = c.getContext('2d')!;
    x.translate(c.width / 2, c.height / 2); x.rotate((rot * Math.PI) / 180); x.drawImage(img, -W / 2, -H / 2, W, H);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), type, 0.9));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { b64: btoa(s), w: c.width, h: c.height };
  }, { b64, rot: o.rot ?? 0, w: o.w, type: o.type ?? 'image/jpeg' });
  const ext = o.type === 'image/png' ? 'png' : 'jpg';
  return { file: { name: `${name}.${ext}`, mimeType: o.type ?? 'image/jpeg', buffer: Buffer.from(out.b64, 'base64') }, w: out.w, h: out.h };
}

/** Ausschnitt eines Korpusbilds (Pixel) als JPEG. */
async function ausschnitt(page: Page, name: string, x: number, y: number, w: number, h: number) {
  const b64 = readFileSync(join(KORPUS, `${name}.jpg`)).toString('base64');
  const out = await page.evaluate(async ({ b64, x, y, w, h }) => {
    const img = new Image();
    img.src = `data:image/jpeg;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, { b64, x, y, w, h });
  return { name: 'ausschnitt.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(out, 'base64') };
}

/** Seite passt ohne Scrollen; alle sichtbaren Knöpfe im Bild und mindestens 44 px. */
/** `scrollen`: senkrecht scrollen erlaubt (Weltkarte ab Welt 2); dann zählt nur die Breite und die Grösse der Knöpfe. */
async function passt(page: Page, was: string, scrollen = false) {
  const m = await page.evaluate(() => ({ sh: document.scrollingElement!.scrollHeight, sw: document.scrollingElement!.scrollWidth, ih: innerHeight, iw: innerWidth }));
  if (!scrollen) expect(m.sh, `${was}: Höhe`).toBeLessThanOrEqual(m.ih + 1);
  expect(m.sw, `${was}: Breite`).toBeLessThanOrEqual(m.iw + 1);
  for (const b of await page.getByRole('button').all()) {
    if (!(await b.isVisible())) continue;
    const box = (await b.boundingBox())!, name = (await b.getAttribute('aria-label')) ?? (await b.innerText());
    expect(Math.min(box.width, box.height), `${was}: ${name} Grösse`).toBeGreaterThanOrEqual(44);
    if (!scrollen) expect(box.y + box.height, `${was}: ${name} unten im Bild`).toBeLessThanOrEqual(m.ih + 1);
    expect(box.x + box.width, `${was}: ${name} rechts im Bild`).toBeLessThanOrEqual(m.iw + 1);
  }
}
const foto = async (page: Page, name: string) => {
  mkdirSync(BILDER, { recursive: true });
  await page.screenshot({ path: join(BILDER, `${test.info().project.name.includes('hoch') ? 'hoch' : 'quer'}-${name}.png`) });
};

const fehler: string[] = [];
test.beforeEach(async ({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(String(e)));
  await page.addInitScript(SPION);
  await frisch(page);
});
test.afterEach(() => { expect(fehler, 'JavaScript-Fehler').toEqual([]); });

// ---------------------------------------------------------------- Kamera (Fake-Gerät mit Korpusbild)

const HAT_FFMPEG = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
function video(name: string) {
  mkdirSync(TMP, { recursive: true });
  const out = join(TMP, `${name}.y4m`);
  if (!existsSync(out)) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(KORPUS, `${name}.jpg`), '-frames:v', '1', '-pix_fmt', 'yuv420p', out]);
  return out;
}

test.describe('Kamera', () => {
  let browser: Browser | undefined;
  test.afterEach(async () => { await browser?.close(); browser = undefined; });

  async function mitKamera(name: string): Promise<{ ctx: BrowserContext; page: Page }> {
    test.skip(test.info().project.use.browserName !== 'chromium' || !HAT_FFMPEG, 'Fake-Kamera nur in Chromium mit ffmpeg');
    browser = await chromium.launch({
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video(name)}`]
    });
    const u = test.info().project.use;
    const ctx = await browser.newContext({ viewport: u.viewport, deviceScaleFactor: u.deviceScaleFactor, isMobile: u.isMobile, hasTouch: u.hasTouch, userAgent: u.userAgent, baseURL: BASE });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fehler.push(String(e)));
    await page.addInitScript(SPION);
    await ohneEinfuehrung(page);
    await page.goto('./');
    return { ctx, page };
  }

  test('K1/K2: Rückkamera, Hinweis zum Halten, automatische Aufnahme (≥3 Bilder), Karten richtig, Kamera danach aus', async () => {
    test.setTimeout(60_000);
    const { page } = await mitKamera('w1-03-02');
    await page.getByRole('button', { name: 'Foto', exact: true }).click();
    await expect(page.locator('.foto.cam-on')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Halte das iPad ruhig über das ganze Blatt.')).toBeVisible();
    await foto(page, 'sucher-kamera');
    const gum = await page.evaluate(() => (window as unknown as { __gum: MediaStreamConstraints[] }).__gum);
    expect((gum[0].video as MediaTrackConstraints).facingMode).toBe('environment');
    // kein Knopfdruck: die Bestätigung kommt von selbst
    await expect(seen(page)).toBeVisible({ timeout: 20_000 });
    expect((await scans(page)).length, 'Mehrheitsentscheid über mehrere Bilder').toBeGreaterThanOrEqual(3);
    await vergleiche(page, 'w1-03-02');
    await foto(page, 'bestaetigung-kamera');
    expect(await spuren(page)).toEqual(['ended']);
    test.info().annotations.push({ type: 'Laufzeit Worker (ms)', description: (await scans(page)).join(', ') });
  });

  test('K2: Fehlt eine Ecke, nennt der Hinweis sie und es wird nicht aufgenommen', async () => {
    test.setTimeout(60_000);
    const { page } = await mitKamera('w1-02-ecke'); // Ecke 1 = oben rechts verdeckt
    await page.goto('./#foto');
    await page.reload();
    await expect(page.getByRole('status')).toHaveText('Ich sehe die Ecke oben rechts nicht.', { timeout: 15_000 });
    await expect(page.getByText('Halte das iPad ruhig über das ganze Blatt.')).toBeVisible();
    await foto(page, 'sucher-ecke-fehlt');
    await page.waitForTimeout(3000);
    await expect(seen(page)).toHaveCount(0);
  });

  test('K3: Kamera im Sucher von 1-1 sieht Blatt 1-3: Frage nach dem Wechsel, Kamera aus', async () => {
    // Unter Last (parallele Läufe) braucht die Erkennung von 3 Kamerabildern im Worker länger (Befund 9 M3c):
    // grosszügige Zeitgrenzen, Prüfinhalt unverändert.
    test.setTimeout(120_000);
    const { page } = await mitKamera('w1-03-02');
    await page.goto('./#foto/w1-01');
    await page.reload();
    await expect(page.locator('.foto.cam-on')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Das ist Rätsel 1-3. Dorthin wechseln?' })).toBeVisible({ timeout: 60_000 });
    await foto(page, 'frage-wechsel');
    expect((await spuren(page)).every((s) => s === 'ended')).toBe(true);
    await page.getByRole('button', { name: 'Nein, nochmal' }).click();
    // Kamera startet wieder für den neuen Versuch
    await expect.poll(() => spuren(page), { timeout: 20_000 }).toEqual(['ended', 'live']);
  });

  test('Kamera wird beim Verlassen (Zurück) und bei «Nochmal fotografieren» wirklich gestoppt', async () => {
    test.setTimeout(60_000);
    const { page } = await mitKamera('w1-03-02');
    await page.getByRole('button', { name: /^Rätsel 1-3:/ }).click();
    await page.getByRole('button', { name: 'Foto', exact: true }).click();
    await expect(page.locator('.foto.cam-on')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Zurück zum Rätsel' }).click();
    await expect(page.getByRole('heading', { name: 'Steine im Weg' })).toBeVisible();
    await expect.poll(() => spuren(page), { timeout: 1000 }).toEqual(['ended']); // Aufräumen läuft kurz nach dem Wechsel
    // neuer Anlauf bis zur Bestätigung, dann nochmal fotografieren und wieder zurück
    await page.getByRole('button', { name: 'Foto', exact: true }).click();
    await expect(seen(page)).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Nochmal fotografieren' }).click();
    await expect(page.locator('.foto.cam-on')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Zurück zum Rätsel' }).click();
    await expect.poll(() => spuren(page), { timeout: 1000 }).toEqual(['ended', 'ended', 'ended']);
  });

  test('K8: Während Kamera und Erkennung laufen, kein Netzwerkverkehr nach aussen, keine Uploads', async () => {
    test.setTimeout(60_000);
    const { ctx, page } = await mitKamera('w1-03-02');
    const req: string[] = [];
    ctx.on('request', (r) => req.push(`${r.method()} ${r.url()}`));
    await page.getByRole('button', { name: 'Foto', exact: true }).click();
    await expect(seen(page)).toBeVisible({ timeout: 20_000 });
    const fremd = req.filter((r) => !r.includes('//localhost:4173/'));
    const senden = req.filter((r) => !r.startsWith('GET '));
    test.info().annotations.push({ type: 'Requests während Scan', description: req.join(' | ') || 'keine' });
    expect(fremd).toEqual([]);
    expect(senden).toEqual([]);
  });

  test('Bildschirm Hintergrund: visibilitychange gibt die Kamera frei', async () => {
    const { page } = await mitKamera('w1-03-02');
    await page.goto('./#foto');
    await page.reload();
    await expect(page.locator('.foto.cam-on')).toBeVisible({ timeout: 10_000 });
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await spuren(page)).toEqual(['ended']);
    await expect(page.getByRole('button', { name: 'Foto auswählen', exact: true })).toBeVisible();
  });
});

// ---------------------------------------------------------------- Ohne Kamera / Foto auswählen

test('K1: Kamera verweigert → freundliche Meldung, «Foto auswählen» als Hauptknopf', async ({ page }) => {
  await page.addInitScript(() => {
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('nein', 'NotAllowedError'));
  });
  await page.goto('./#foto');
  await page.reload();
  // M3c K7: abgelehnte Erlaubnis hat einen eigenen Text (nicht «keine Kamera»)
  await expect(page.getByText('Die Kamera ist nicht erlaubt. Erlaube sie in den Einstellungen (Safari → Kamera). Du kannst auch ein Foto auswählen.')).toBeVisible();
  const pick = page.getByRole('button', { name: 'Foto auswählen', exact: true });
  await expect(pick).toBeVisible();
  await expect(pick).not.toHaveClass(/\balt\b/);
  await expect(page.locator('input[type=file]')).toHaveAttribute('accept', 'image/*');
  await passt(page, 'Sucher ohne Kamera');
  await foto(page, 'sucher-ohne-kamera');
});

test('K10-Weg: Korpusbild 1-1 (vor, vor, vor) über «Foto auswählen» → Bestätigung → Los → Rätsel gelöst', async ({ page }) => {
  await page.getByRole('button', { name: 'Foto', exact: true }).click();
  await waehleFoto(page, join(KORPUS, 'w1-01-01.jpg'));
  await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten' })).toBeVisible({ timeout: 15_000 });
  expect(await vergleiche(page, 'w1-01-01')).toBe(6);
  await passt(page, 'Bestätigung 1-1');
  await foto(page, 'bestaetigung-1-1');
  await los(page).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 10_000 });
});

for (const [titel, name, o] of [
  ['PNG statt JPEG', 'w1-02-04', { type: 'image/png' }],
  ['sehr grosses Bild (4000 px breit)', 'w1-03-02', { w: 4000 }],
  ['Hochformat-Foto (90° gedreht)', 'w1-05-03', { rot: 90 }],
  ['Blatt verkehrt herum (180°)', 'w1-04-01', { rot: 180 }],
  ['Hochformat und 4000 px hoch', 'w1-02-04', { rot: 270, w: 4000 }]
] as const) {
  test(`Foto auswählen: ${titel} wird erkannt, keine falsche Karte`, async ({ page }) => {
    test.setTimeout(45_000);
    await page.goto('./#foto');
    await page.reload();
    const b = await bild(page, name, o);
    const t0 = Date.now();
    await waehleFoto(page, b.file);
    await expect(seen(page)).toBeVisible({ timeout: 20_000 });
    const dauer = Date.now() - t0;
    const exakt = await vergleiche(page, name);
    test.info().annotations.push({ type: 'Messung', description: `${b.w}×${b.h}, Worker ${(await scans(page)).join('/')} ms, bis Bestätigung ${dauer} ms, ${exakt}/${truth(name).slots.length} Felder exakt` });
  });
}

test('K8: Laufzeit im Browser-Worker für 1600-px-Bilder unter 600 ms', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('./#foto');
  await page.reload();
  const alle: number[] = [];
  for (const n of ['w1-01-01', 'w1-02-04', 'w1-03-02', 'w1-04-01', 'w1-05-03', 'w1-05-09']) {
    await waehleFoto(page, join(KORPUS, `${n}.jpg`));
    await expect(seen(page)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Nochmal fotografieren' }).click();
  }
  alle.push(...(await scans(page)));
  test.info().annotations.push({ type: 'Worker-Laufzeiten (ms)', description: alle.join(', ') });
  expect(alle).toHaveLength(6);
  for (const ms of alle) expect(ms).toBeLessThan(600);
});

test('K8: «Foto auswählen» ohne Netzwerkverkehr nach aussen; Foto nicht gespeichert (Speicher, Cache, IndexedDB)', async ({ page, context }) => {
  await page.goto('./#foto');
  await page.reload();
  const speicher = () => page.evaluate(async () => ({
    ls: Object.keys(localStorage).sort(), ss: Object.keys(sessionStorage).length,
    cacheUrls: (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat(),
    idb: (await indexedDB.databases()).map((d) => d.name)
  }));
  const vorher = await speicher();
  const req: string[] = [];
  context.on('request', (r) => req.push(`${r.method()} ${r.url()}`));
  await waehleFoto(page, join(KORPUS, 'w1-02-04.jpg'));
  await expect(seen(page)).toBeVisible({ timeout: 15_000 });
  await los(page).click();
  await page.waitForTimeout(500);
  const nachher = await speicher();
  expect(req.filter((r) => !r.includes('//localhost:4173/'))).toEqual([]);
  expect(req.filter((r) => !r.startsWith('GET '))).toEqual([]);
  expect(nachher.ls).toEqual([INTRO_JUMP_KEY, INTRO_KEY, 'logikarte.progress.v1'].filter((k) => nachher.ls.includes(k)).sort()); // höchstens Fortschritt und Merker der Einführungen
  expect(nachher.ls.length).toBeLessThanOrEqual(vorher.ls.length + 1);
  expect(nachher.ss).toBe(vorher.ss);
  expect(nachher.idb).toEqual(vorher.idb);
  // Cache: nur Dateien der App (Service-Worker-Precache füllt sich im Hintergrund), kein Bild, kein blob:
  for (const u of nachher.cacheUrls) {
    expect(u).toMatch(/^http:\/\/localhost:4173\/logikarte\//);
    expect(u).not.toMatch(/blob:|\.jpe?g|w1-02-04/i);
  }
});

test('K8: Erkennung offline (nach dem ersten Laden, Service Worker)', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright-WebKit unterstützt Service Worker nicht zuverlässig; auf dem iPad manuell prüfen');
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.goto('./#foto');
  await page.reload();
  await waehleFoto(page, join(KORPUS, 'w1-02-04.jpg'));
  await expect(seen(page)).toBeVisible({ timeout: 15_000 });
  await vergleiche(page, 'w1-02-04');
  await context.setOffline(false);
});

test('K3: echtes Foto von Blatt 1-4 im Sucher von 1-1 fragt nach dem Wechsel', async ({ page }) => {
  await page.goto('./#foto/w1-01');
  await page.reload();
  await waehleFoto(page, join(KORPUS, 'w1-04-01.jpg'));
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Das ist Rätsel 1-4. Dorthin wechseln?' })).toBeVisible({ timeout: 15_000 });
  await passt(page, 'Frage Wechsel');
  await page.getByRole('button', { name: 'Ja, zu 1-4' }).click();
  await vergleiche(page, 'w1-04-01');
});

test('K6: echte Bilder ohne Blatt (Tisch, Kartenbogen, lose Karten) ergeben je eine Meldung, kein Rätsel', async ({ page }) => {
  await page.goto('./#foto');
  await page.reload();
  for (const n of ['leer-tisch', 'leer-kartenbogen', 'leer-karten']) {
    await page.evaluate(() => { (window as unknown as { __scans: number[] }).__scans.length = 0; });
    await waehleFoto(page, join(KORPUS, `${n}.jpg`));
    await expect.poll(() => scans(page).then((s) => s.length), { timeout: 15_000 }).toBe(1);
    await expect(seen(page)).toHaveCount(0);
    await expect(page.getByRole('status')).toHaveText(/Ich finde kein Legeblatt|Ich sehe nicht, welche|Lege die Aufgabenkarte|Das ist der Kartenbogen/);
  }
});

test('F1: Foto mit nur halbem Blatt (zwei Ecken fehlen, Rätselmarker sichtbar) nennt die Ecken statt «Ich sehe keine Karte»', async ({ page }) => {
  await page.goto('./#foto');
  await page.reload();
  // rechte Hälfte von w1-02-04: Scanner liefert levelId w1-02, slots [], missingCorner [2,3] (siehe m3-pruefung.test.ts)
  await waehleFoto(page, await ausschnitt(page, 'w1-02-04', 800, 0, 800, 1200));
  await expect.poll(() => scans(page).then((s) => s.length), { timeout: 15_000 }).toBe(1);
  await page.waitForTimeout(300);
  await foto(page, 'halbes-blatt');
  await expect(seen(page)).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText(/Ich sehe die Ecken .* nicht\./);
});

test('Bestätigung mit nur leeren Feldern: «Ich sehe keine Karte», «Los» erklärt statt zu starten', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-02', [null, null, null, null, null, null, null, null, null]));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe keine Karte' })).toBeVisible();
  await los(page).click();
  await expect(page.getByRole('status')).toHaveText('Ich sehe keine Karte. Lege Karten in die Felder und fotografiere nochmal.');
  await expect(page).toHaveURL(/#foto$/);
});

test('Schnelles Doppeltippen auf «Los» in der Bestätigung: ein Ablauf, ein Sieg, 3 Karten', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-01', ['move', 'move', 'move']));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten' })).toBeVisible();
  await expect(los(page)).toBeEnabled(); // «Los» ist nach dem Erscheinen kurz gesperrt (F2)
  const box = (await los(page).boundingBox())!;
  // zweimal im selben Task (Skript) und dann ein echtes zweites Tippen an dieselbe Stelle kurz danach
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.trim() === 'Los')!; b.click(); b.click(); });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/#w1-01$/);
  await expect(page.locator('.prog .slotcard')).toHaveCount(3);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole('dialog')).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('logikarte.progress') ?? JSON.stringify(localStorage))).toContain('w1-01');
});

test('F2: Doppeltippen auf «Ja, zu …» im Wechsel-Dialog überspringt die Bestätigung nicht', async ({ page }) => {
  // nur quer: dort liegt «Los» der Bestätigung genau unter «Ja, zu …»; hoch nicht
  await scannerLiefert(page, ergebnis('w1-04', ['move', 'pick']));
  await page.goto('./#foto/w1-03');
  await page.reload();
  await waehleFoto(page);
  const box = (await page.getByRole('button', { name: 'Ja, zu 1-4' }).boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.click(x, y);
  await page.waitForTimeout(250); // Kinder-Doppeltippen
  const darunter = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent?.trim() ?? '', [x, y]);
  test.info().annotations.push({ type: 'Knopf unter dem Finger nach Wechsel', description: darunter });
  await page.mouse.click(x, y);
  await expect(page.getByRole('heading', { name: 'Ich sehe 2 Karten' })).toBeVisible();
  await expect(page).toHaveURL(/#foto\/w1-03$/);
});

test('Zurück während der Erkennung eines grossen Fotos: bleibt auf der Weltkarte, kein Sprung in die Bestätigung', async ({ page }) => {
  await page.goto('./#foto');
  await page.reload();
  const b = await bild(page, 'w1-03-02', { w: 4000 });
  await waehleFoto(page, b.file);
  await page.getByRole('button', { name: 'Zur Weltkarte' }).click();
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
  await expect(seen(page)).toHaveCount(0);
  // danach funktioniert der Sucher wieder normal
  await page.getByRole('button', { name: 'Foto', exact: true }).click();
  await waehleFoto(page, join(KORPUS, 'w1-02-04.jpg'));
  await expect(seen(page)).toBeVisible({ timeout: 15_000 });
});

test('Unbekannte Adresse #foto/w1-99: Sucher wie von der Weltkarte, Zurück zur Weltkarte', async ({ page }) => {
  await page.goto('./#foto/w1-99');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Foto' })).toBeVisible();
  await expect(page.getByText(/^Rätsel /)).toHaveCount(0);
  await page.getByRole('button', { name: 'Zur Weltkarte' }).click();
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
});

test('K7: Druckansicht nennt A4 Hochformat (Standard), Originalgrösse und «An Seite anpassen»', async ({ page }) => {
  await page.goto('./#drucken');
  await page.reload();
  const help = page.locator('.printhelp');
  await expect(help).toContainText('A4, Hochformat (Standard)');
  await expect(help).toContainText('Originalgrösse');
  await expect(help).toContainText('An Seite anpassen');
});

test('Layout ohne Scrollen, Touch-Ziele ≥ 44 px: Weltkarte, Rätsel mit Foto-Knopf, Bestätigung 1-5 (13 Felder) mit Fehlerzustand', async ({ page }) => {
  // Weltkarte mit zwei Welten darf scrollen; Foto, Anleitung und das empfohlene Rätsel sind ohne Scrollen sichtbar
  await passt(page, 'Weltkarte', true);
  for (const b of [page.getByRole('button', { name: 'Foto', exact: true }), page.getByRole('button', { name: 'Anleitung', exact: true }), page.getByRole('button', { name: /als Nächstes$/ })])
    await expect(b).toBeInViewport();
  await foto(page, 'weltkarte');
  await page.getByRole('button', { name: /^Rätsel 1-5:/ }).click();
  await passt(page, 'Rätsel 1-5');
  await foto(page, 'raetsel-foto-knopf');
  await scannerLiefert(page, ergebnis('w1-05', ['move', 'turnL', '?', 'turnR', 'move', 'pick', '?', 'move', 'move', 'turnR', 'move', 'move', 'move'], [{ kind: 'outsideSlot', count: 1 }]));
  await page.getByRole('button', { name: 'Foto', exact: true }).click();
  await passt(page, 'Sucher');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 11 Karten und 2 Felder, bei denen ich unsicher bin' })).toBeVisible();
  await los(page).click();
  await expect(page.locator('.seenprog li.err')).toHaveCount(2);
  await passt(page, 'Bestätigung 13 Felder mit Fehler');
  await foto(page, 'bestaetigung-13-fehler');
});
