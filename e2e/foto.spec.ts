import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { puzzleCode } from '../src/core/codes';
import { WORLD1 } from '../src/content/world1';
import { CARD_LABEL } from '../src/ui/Card';
import { frisch } from './helfer/spiel';
import { ergebnis, korpus, scannerLiefert, waehleFoto } from './helfer/foto';

/** M3: Sucher, «Foto auswählen», Bestätigung «Ich sehe N Karten» und Übernahme in die Leiste. */

const feld = (page: Page, i: number) => page.getByRole('button', { name: new RegExp(`^Feld ${i}: `) });
const los = (page: Page) => page.getByRole('button', { name: 'Los', exact: true });

test.beforeEach(async ({ page }) => { await frisch(page); });

test('K1: Foto auf der Weltkarte öffnet den Sucher; ohne Kamera gibt es «Foto auswählen»; Zurück geht', async ({ page, browserName }) => {
  await page.getByRole('button', { name: 'Foto', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Foto' })).toBeVisible();
  await expect(page).toHaveURL(/#foto$/);
  await expect(page.getByRole('button', { name: 'Foto auswählen', exact: true })).toBeVisible();
  // Playwright hat keine Kamera: freundliche Meldung statt Sucherbild. Chromium meldet «keine Kamera» (NotFoundError);
  // Playwright-WebKit lehnt die Kamera ab (NotAllowedError) und bekommt die Meldung «nicht erlaubt» – beide gültig.
  const keine = 'Hier gibt es keine Kamera. Du kannst ein Foto auswählen.';
  const verboten = 'Die Kamera ist nicht erlaubt. Erlaube sie in den Einstellungen (Safari → Kamera). Du kannst auch ein Foto auswählen.';
  if (browserName === 'chromium') await expect(page.getByText(keine)).toBeVisible();
  else {
    await expect(page.locator('.nocam p')).toBeVisible();
    expect([keine, verboten]).toContain((await page.locator('.nocam p').innerText()).trim());
  }
  for (const b of await page.getByRole('button').all()) {
    const box = await b.boundingBox();
    if (box) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('button', { name: 'Zur Weltkarte' }).click();
  await expect(page.getByRole('heading', { name: 'Logikarte' })).toBeVisible();
});

test('K1: Foto im Rätsel öffnet den Sucher für dieses Rätsel, Zurück führt ins Rätsel', async ({ page }) => {
  await page.getByRole('button', { name: /^Rätsel 1-2:/ }).click();
  await page.getByRole('button', { name: 'Foto', exact: true }).click();
  await expect(page).toHaveURL(/#foto\/w1-02$/);
  await expect(page.getByText('Rätsel 1-2')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zum Rätsel' }).click();
  await expect(page.getByRole('heading', { name: 'Um die Ecke' })).toBeVisible();
});

test('Foto ohne Legeblatt ergibt eine Meldung, kein Rätsel (K6)', async ({ page }) => {
  await scannerLiefert(page, ergebnis(null, [], [{ kind: 'noSheet' }]));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('status')).toHaveText('Ich finde kein Legeblatt. Ist das ganze Blatt im Bild?');
  await expect(page.getByRole('heading', { name: 'Foto' })).toBeVisible();
});

test('altes Rätselblatt, Rätselmarker nicht lesbar: Hinweis auf das Quadrat unten in der Mitte', async ({ page }) => {
  await scannerLiefert(page, { ...ergebnis(null, [], [{ kind: 'noLevel' }]), sheet: 'puzzle' });
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('status')).toContainText('Ist das Quadrat unten in der Mitte frei?');
});

test('M3c Legeblatt: keine Aufgabenkarte im Feld oder zwei verschiedene: kindgerechter Hinweis (K5)', async ({ page }) => {
  await page.goto('./#foto');
  for (const [r, text] of [
    [{ ...ergebnis(null, [], [{ kind: 'noTask' }]), sheet: 'lay' }, 'Lege die Aufgabenkarte in das Feld oben links.'],
    [{ ...ergebnis(null, [], [{ kind: 'noLevel' }]), sheet: 'lay' }, 'Ich sehe nicht, welche Aufgabe das ist. Liegt genau eine Aufgabenkarte im Feld oben links?'],
    // Befund 2 M3c: unbekannte Aufgabenkarte kommt mit levelId null, trotzdem «kenne ich nicht»
    [{ ...ergebnis(null, [], [{ kind: 'unknownLevel', id: 'w9-01' }]), sheet: 'lay' }, 'Diese Aufgabenkarte kenne ich nicht. Ist sie aus dieser App gedruckt?'],
    [{ ...ergebnis('w9-01', [], [{ kind: 'unknownLevel', id: 'w9-01' }]), sheet: 'lay' }, 'Diese Aufgabenkarte kenne ich nicht. Ist sie aus dieser App gedruckt?']
  ] as const) {
    await scannerLiefert(page, r);
    await waehleFoto(page);
    await expect(page.getByRole('status')).toHaveText(text);
    await expect(page.getByRole('heading', { name: /^Ich sehe / })).toHaveCount(0);
  }
});

test('K4: Bestätigung zeigt Karten in Feldreihenfolge, Antippen öffnet die Auswahl, «Los» startet Pip', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-01', ['move', 'move', null, '?', 'move', null], [{ kind: 'outsideSlot', count: 2 }]));
  await page.goto('./#foto');
  await waehleFoto(page);
  // «?» zählt nicht als Karte (F5)
  await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten und 1 Feld, bei dem ich unsicher bin' })).toBeVisible();
  await expect(page.getByRole('heading', { name: WORLD1[0].title })).toBeVisible();
  await expect(page.getByText('2 Karten liegen neben den Feldern.')).toBeVisible();
  await expect(page.getByText('Feld 3 ist leer. Die Karten danach rücken nach vorne.')).toBeVisible();
  await expect(feld(page, 1)).toHaveAccessibleName(/^Feld 1: vor\./);
  await expect(feld(page, 3)).toHaveAccessibleName(/^Feld 3: leer\./);
  await expect(feld(page, 4)).toHaveAccessibleName(/^Feld 4: unsicher/);
  await expect(page.getByRole('button', { name: /^Feld / })).toHaveCount(WORLD1[0].maxCards);

  // '?' muss vor «Los» aufgelöst sein
  await los(page).click();
  await expect(page.getByRole('status')).toContainText('Bei Feld 4 bin ich unsicher');
  await expect(page.locator('.seenprog li.err')).toHaveCount(1);

  // Antippen öffnet eine Auswahl mit nur den Karten dieses Rätsels (1-1: nur «vor») plus «leer»
  await feld(page, 4).click();
  const wahl = page.getByRole('dialog', { name: 'Was liegt auf Feld 4?' });
  await expect(wahl.getByRole('button', { name: /^(vor|links|rechts|sammeln|leer)$/ })).toHaveCount(2);
  for (const b of await wahl.getByRole('button').all()) {
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await wahl.getByRole('button', { name: 'leer', exact: true }).click();
  await expect(wahl).toHaveCount(0);
  await expect(feld(page, 4)).toHaveAccessibleName(/^Feld 4: leer\./);
  // Nach einer Änderung sind es die Karten des Kindes (Testspielerin d)
  await expect(page.getByRole('heading', { name: 'Deine Karten: 3' })).toBeVisible();
  await expect(page.getByText('Die Felder 3 und 4 sind leer. Die Karten danach rücken nach vorne.')).toBeVisible();

  // «Doch nicht ändern» lässt das Feld, wie es ist
  await feld(page, 2).click();
  await page.getByRole('button', { name: 'Doch nicht ändern' }).click();
  await expect(feld(page, 2)).toHaveAccessibleName(/^Feld 2: vor\./);

  // Leere Felder werden übersprungen: vor, vor, vor → Pip läuft sofort und löst 1-1
  await los(page).click();
  await expect(page.getByRole('heading', { name: WORLD1[0].title })).toBeVisible();
  await expect(page).toHaveURL(/#w1-01$/);
  await expect(page.locator('.prog .slotcard')).toHaveCount(3);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole('dialog').getByLabel('3 von 3 Sternen')).toBeVisible();

  // Antippen in der App funktioniert weiter wie bisher (K9)
  await page.getByRole('dialog').getByRole('button', { name: 'Nochmal' }).click();
  await page.getByRole('button', { name: /^Karte 1: vor/ }).click();
  await expect(page.locator('.prog .slotcard')).toHaveCount(2);
});

test('Auswahl zeigt im Rätsel mit Apfel alle vier Karten plus «leer»; Mehrzahl bei mehreren «?»', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-04', ['?', 'move', '?', 'move']));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 2 Karten und 2 Felder, bei denen ich unsicher bin' })).toBeVisible();
  await los(page).click();
  await expect(page.getByRole('status')).toHaveText(/^Bei 2 Feldern bin ich unsicher: Feld 1 und 3\./);
  await feld(page, 3).click();
  const wahl = page.getByRole('dialog');
  for (const n of ['vor', 'links', 'rechts', 'sammeln', 'leer']) await expect(wahl.getByRole('button', { name: n, exact: true })).toBeVisible();
  await wahl.getByRole('button', { name: 'sammeln', exact: true }).click();
  await expect(feld(page, 3)).toHaveAccessibleName(/^Feld 3: sammeln\./);
  await expect(page.getByRole('heading', { name: 'Deine Karten: 3' })).toBeVisible();
});

test('F1: gewähltes Foto mit Rätselmarker, aber ohne lesbare Felder: Meldung statt Bestätigung', async ({ page }) => {
  await page.goto('./#foto');
  for (const [r, text] of [
    [ergebnis('w1-02', [], [{ kind: 'missingCorner', corners: [] }]), 'Das Blatt ist zu schräg oder unscharf. Probiere es nochmal von oben.'],
    [ergebnis('w1-02', [], [{ kind: 'missingCorner', corners: [1, 2] }]), 'Ich sehe die Ecken oben rechts und unten rechts nicht.'],
    [ergebnis('w1-02', []), 'Ich kann die Felder nicht lesen. Probiere es nochmal von oben.'],
    [ergebnis(null, [], [{ kind: 'noSheet' }, { kind: 'cardSheet' }]), 'Das ist der Kartenbogen. Fotografiere das Legeblatt mit deinen Karten.']
  ] as const) {
    await scannerLiefert(page, r);
    await waehleFoto(page);
    await expect(page.getByRole('status')).toHaveText(text);
    await expect(page.getByRole('heading', { name: /^Ich sehe / })).toHaveCount(0);
  }
});

test('F2: «Los» ist direkt nach dem Wechsel-Dialog kurz gesperrt (Doppeltippen startet Pip nicht)', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-04', ['move', 'pick']));
  await page.goto('./#foto/w1-03');
  await page.reload();
  await waehleFoto(page);
  await page.getByRole('button', { name: 'Ja, zu 1-4' }).click();
  await expect(los(page)).toBeDisabled();
  await expect(los(page)).toBeEnabled();
  await expect(page).toHaveURL(/#foto\/w1-03$/);
});

test('«Nochmal fotografieren» führt zurück in den Sucher', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-02', ['move']));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 1 Karte' })).toBeVisible();
  await page.getByRole('button', { name: 'Nochmal fotografieren' }).click();
  await expect(page.getByRole('heading', { name: 'Foto' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Foto auswählen', exact: true })).toBeVisible();
});

test('K3: Foto eines anderen Rätsels fragt, ob gewechselt werden soll', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-04', ['move', 'move', 'pick', 'move', 'move', 'move']));
  await page.goto('./#foto/w1-03');
  await page.reload();
  await waehleFoto(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Das ist Rätsel 1-4. Dorthin wechseln?' })).toBeVisible();
  for (const b of await dialog.getByRole('button').all()) {
    const box = await b.boundingBox();
    expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
  }
  await dialog.getByRole('button', { name: 'Ja, zu 1-4' }).click();
  await expect(page.getByRole('heading', { name: 'Ich sehe 6 Karten' })).toBeVisible();
  await expect(feld(page, 3)).toHaveAccessibleName(/^Feld 3: sammeln\./);
  await los(page).click();
  await expect(page).toHaveURL(/#w1-04$/);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 10000 });
});

test('K3: «Nein» beim Wechseln bleibt im Sucher des offenen Rätsels', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-04', ['move']));
  await page.goto('./#foto/w1-03');
  await page.reload();
  await waehleFoto(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Nein, nochmal' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Rätsel 1-3')).toBeVisible();
});

test('Bestätigung: Bedienelemente gross genug', async ({ page }) => {
  await scannerLiefert(page, ergebnis('w1-05', ['move', 'turnL', null, '?', 'pick']));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten und 1 Feld, bei dem ich unsicher bin' })).toBeVisible();
  for (const b of await page.getByRole('button').all()) {
    const box = await b.boundingBox();
    if (box) expect(Math.min(box.width, box.height), await b.getAttribute('aria-label') ?? '').toBeGreaterThanOrEqual(44);
  }
});

// K10/K4 mit echter Erkennung: wartet auf den Korpus der Scanner-Rolle (test-fotos/*.jpg + .json)
// und auf den echten Scanner (solange scan.ts ein Platzhalter ist, erkennt er nichts).
const bilder = korpus();
const platzhalter = readFileSync(fileURLToPath(new URL('../src/scan/scan.ts', import.meta.url)), 'utf8').includes('Platzhalter');
const warteAufFoto = async (page: Page) => {
  const seen = page.getByRole('heading', { name: /^Ich sehe / });
  // warten, bis die Bestätigung oder eine Meldung zum Foto da ist
  await expect.poll(async () => (await seen.isVisible()) ||
    !/Kamera startet|Halte das iPad|Ich schaue/.test(await page.getByRole('status').innerText().catch(() => '')), { timeout: 15_000 }).toBe(true);
  return seen.isVisible();
};

test('echtes Korpusbild über «Foto auswählen» ergibt die erwarteten Karten', async ({ page }) => {
  const mitBlatt = bilder.filter((b) => b.levelId);
  test.skip(!mitBlatt.length, 'test-fotos/ ist noch leer');
  test.skip(platzhalter, 'src/scan/scan.ts ist noch ein Platzhalter');
  test.setTimeout(60_000);
  let geprueft = 0;
  for (const b of mitBlatt.slice(0, 4)) {
    await page.goto('./#foto');
    await page.reload();
    await waehleFoto(page, b.jpg);
    if (!(await warteAufFoto(page))) continue; // unerkannt ist erlaubt (K6), falsch nicht
    await expect(page.locator('.seen .codebadge')).toContainText(puzzleCode(b.levelId!));
    for (const [i, s] of b.slots.entries()) {
      const name = await feld(page, i + 1).getAttribute('aria-label');
      const want = s === null ? 'leer' : s === '?' ? 'unsicher' : CARD_LABEL[s];
      // Lieber nicht erkannt als falsch: '?' ist erlaubt, eine andere Karte nicht
      expect(name, `${b.jpg} Feld ${i + 1}`).toMatch(new RegExp(`^Feld ${i + 1}: (${want}|unsicher)`));
    }
    geprueft++;
  }
  expect(geprueft, 'mindestens ein Korpusbild wird erkannt').toBeGreaterThan(0);
});

test('echtes Korpusbild ohne Rätselblatt ergibt eine Meldung, kein Rätsel (K6)', async ({ page }) => {
  const leer = bilder.filter((b) => !b.levelId);
  test.skip(!leer.length, 'test-fotos/ hat keine Bilder ohne Rätselblatt');
  await page.goto('./#foto');
  await waehleFoto(page, leer[0].jpg);
  expect(await warteAufFoto(page)).toBe(false);
  await expect(page.getByRole('status')).toHaveText(/Ich finde kein Legeblatt|Ich sehe nicht, welche|Lege die Aufgabenkarte|Das ist der Kartenbogen/);
});

// ---------------------------------------------------------------------------------------------------------------
// M3c Korrektur: Legeblatt mit 15 Feldern in der Bestätigung
// ---------------------------------------------------------------------------------------------------------------

const legeblatt = (id: string | null, felder: Parameters<typeof ergebnis>[1], warnungen: Parameters<typeof ergebnis>[2] = []) => {
  const r = { ...ergebnis(id, [...felder, ...Array(15 - felder.length).fill(null)], warnungen), sheet: 'lay' as const };
  if (!id) r.corners = [[100, 100], [1500, 100], [1500, 1000], [100, 1000]];
  return r;
};

test('Befund 1: mehr Karten als erlaubt (1-1: 8 statt 6): alle Felder sichtbar, Hinweis, «Los» erst nach Wegnehmen', async ({ page }) => {
  await scannerLiefert(page, legeblatt('w1-01', Array(8).fill('move')));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 8 Karten' })).toBeVisible();
  await expect(page.locator('.seenprog li')).toHaveCount(8);
  const text = 'Das sind 8 Karten. Bei dieser Aufgabe darfst du höchstens 6 Karten legen. Nimm 2 weg.';
  await expect(page.getByRole('status')).toHaveText(text);
  await page.waitForTimeout(500); // Sperre nach dem Erscheinen
  await los(page).click();
  await expect(page.getByRole('heading', { name: 'Ich sehe 8 Karten' })).toBeVisible(); // bleibt in der Bestätigung
  await expect(page.locator('.seenprog li.err')).toHaveCount(2);
  for (const n of [8, 7]) {
    await feld(page, n).click();
    await page.getByRole('dialog').getByRole('button', { name: 'leer', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Deine Karten: 6' })).toBeVisible();
  // 6 Karten passen in die Leiste, aber 1-1 hat nur 5 Vorwärts-Karten (M3e): nächster Hinweis, «Los» noch gesperrt
  await expect(page.getByRole('status')).toHaveText('Du hast 6 Vorwärts-Karten gelegt, es gibt nur 5. Tippe eine davon an und wähle etwas anderes.');
  await los(page).click();
  await expect(page.locator('.seenprog li.err')).toHaveCount(6);
  await feld(page, 6).click();
  await page.getByRole('dialog').getByRole('button', { name: 'leer', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Deine Karten: 5' })).toBeVisible();
  await los(page).click();
  await expect(page).toHaveURL(/#w1-01$/);
  await expect(page.locator('.prog .slotcard')).toHaveCount(5);
});

test('Befund 1: Lücke, Karte in Feld 7 bei höchstens 6 geht nicht verloren', async ({ page }) => {
  await scannerLiefert(page, legeblatt('w1-01', ['move', 'move', null, 'move', 'move', null, 'move']));
  await page.goto('./#foto');
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 5 Karten' })).toBeVisible();
  await expect(page.locator('.seenprog li')).toHaveCount(7);
  await expect(page.getByText('Die Felder 3 und 6 sind leer. Die Karten danach rücken nach vorne.')).toBeVisible();
  await page.waitForTimeout(500);
  await los(page).click();
  await expect(page.locator('.prog .slotcard')).toHaveCount(5);
});

test('Befund 6: Karte, die es in der Aufgabe nicht gibt, ist markiert; «Los» erst nach Korrektur', async ({ page }) => {
  await scannerLiefert(page, legeblatt('w1-02', ['move', 'move', 'pick', 'move']));
  await page.goto('./#foto');
  await waehleFoto(page);
  const text = 'Die Sammel-Karte gibt es bei dieser Aufgabe nicht. Tippe Feld 3 an und wähle eine andere Karte.';
  await expect(page.getByRole('status')).toHaveText(text);
  await expect(page.locator('.seenprog li.bad')).toHaveCount(1);
  await expect(feld(page, 3)).toHaveAccessibleName(/^Feld 3: sammeln, gibt es bei dieser Aufgabe nicht\./);
  await page.waitForTimeout(500);
  await los(page).click();
  await expect(page).toHaveURL(/#foto$/);
  await expect(page.locator('.seenprog li.err')).toHaveCount(1);
  await feld(page, 3).click();
  const wahl = page.getByRole('dialog');
  await expect(wahl.getByRole('button', { name: 'sammeln', exact: true })).toHaveCount(0);
  await wahl.getByRole('button', { name: 'vor', exact: true }).click();
  await expect(page.locator('.seenprog li.bad')).toHaveCount(0);
  await los(page).click();
  await expect(page).toHaveURL(/#w1-02$/);
});

test('Testspielerin: Foto ohne Aufgabenkarte aus Rätsel 1-4 nimmt 1-4; von der Weltkarte aus Meldung', async ({ page }) => {
  await scannerLiefert(page, legeblatt(null, ['move', 'move', 'pick'], [{ kind: 'noTask' }]));
  await page.goto('./#foto/w1-04');
  await page.reload();
  await waehleFoto(page);
  await expect(page.getByRole('heading', { name: 'Ich sehe 3 Karten' })).toBeVisible();
  await expect(page.getByText('Aufgabe 1-4 vom iPad')).toBeVisible();
  await expect(page.getByRole('heading', { name: WORLD1[3].title })).toBeVisible();

  await page.goto('./#foto');
  await page.reload();
  await waehleFoto(page);
  await expect(page.getByRole('status')).toHaveText('Lege die Aufgabenkarte in das Feld oben links.');

  // zwei Aufgabenkarten im Feld bleiben eine Meldung, auch aus dem Rätsel heraus
  await scannerLiefert(page, legeblatt(null, ['move'], [{ kind: 'noLevel' }]));
  await page.goto('./#foto/w1-04');
  await page.reload();
  await waehleFoto(page);
  await expect(page.getByRole('status')).toHaveText('Ich sehe nicht, welche Aufgabe das ist. Liegt genau eine Aufgabenkarte im Feld oben links?');
});

test('K7: Kamera-Erlaubnis abgelehnt hat einen eigenen Text, «Foto auswählen» bleibt', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => Promise.reject(new DOMException('abgelehnt', 'NotAllowedError')) }
    });
  });
  await page.goto('./#foto');
  await page.reload();
  await expect(page.getByText('Die Kamera ist nicht erlaubt. Erlaube sie in den Einstellungen (Safari → Kamera). Du kannst auch ein Foto auswählen.')).toBeVisible();
  await expect(page.getByText('Hier gibt es keine Kamera.', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Foto auswählen', exact: true })).toBeVisible();
});

test('Aufgabe am iPad: echtes Legeblatt-Foto ohne Aufgabenkarte aus Rätsel 1-4 → Bestätigung für 1-4', async ({ page }) => {
  const bild = fileURLToPath(new URL('../test-fotos/legeblatt/ohne-aufgabe-1.jpg', import.meta.url));
  test.skip(!existsSync(bild), 'Korpusbild fehlt');
  await page.getByRole('button', { name: /^Rätsel 1-4:/ }).click();
  await expect(page.getByText('Am Tisch: Karten aufs Legeblatt legen, dann «Foto». Die Aufgabe siehst du hier.')).toBeVisible();
  await page.getByRole('button', { name: 'Foto', exact: true }).click();
  await expect(page.getByText('Lege deine Karten aufs Legeblatt und fotografiere es. Eine Aufgabenkarte brauchst du nicht.')).toBeVisible();
  await waehleFoto(page, bild);
  await expect(page.getByRole('heading', { name: /^Ich sehe / })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Aufgabe 1-4 vom iPad')).toBeVisible();
  await expect(page.getByRole('heading', { name: WORLD1[3].title })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0); // keine Wechsel-Frage
});
