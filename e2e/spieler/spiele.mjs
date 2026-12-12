#!/usr/bin/env node
/**
 * Spielwerkzeug für die KI-Testspielerin: bedient die App wie ein Kind, nur über das, was sichtbar ist.
 *
 *   node e2e/spieler/spiele.mjs --sitzung <ordner> [--neu] [--hoch] aktion …
 *   node e2e/spieler/spiele.mjs --hilfe      (nur diese Hilfe, schreibt nichts)
 *
 * Aktionen:
 *   öffne              App neu öffnen (Startbildschirm)
 *   tippe:<Text>       Knopf antippen: zuerst der mit genau diesem Namen (z.B. "tippe:vor" in der Auswahl),
 *                      sonst der erste, dessen Name den Text enthält (z.B. "tippe:Karte vor legen", "tippe:Los")
 *   foto:<pfad>        Foto über «Foto auswählen» wählen (im Sucher, z.B. "foto:test-fotos/w1-03-01.jpg")
 *   warte:<ms>         warten (z.B. bis Pip fertig gelaufen ist)
 *   schaue             Bildschirmfoto speichern und beschreiben
 *
 * Fortschritt (Sterne) bleibt in <ordner>/speicher.json zwischen Aufrufen erhalten, wie auf einem echten iPad.
 * Der Sitzungsspeicher (z.B. Schritt in der Einführung) bleibt in <ordner>/sitzung.json erhalten, wie bei einer
 * App, die im Hintergrund weiterläuft. Mit --neu ist beides weg: ein wirklich frisches Gerät.
 * Gelegte Karten nicht: Einen Versuch immer in einem Aufruf machen. Die App muss laufen:
 *   npm run build && npx vite preview --port 4173   (Adresse änderbar mit LOGIKARTE_URL)
 */
import { chromium, devices } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
// Hilfe: nur den Kopfkommentar zeigen, ohne Browser, Sitzungsordner oder Bildschirmfoto
if (args.includes('--hilfe') || args.includes('-h') || args.includes('--help')) {
  const src = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  const head = src.slice(src.indexOf('/**') + 3, src.indexOf('*/'));
  process.stdout.write(head.split('\n').map((l) => l.replace(/^ \* ?/, '')).join('\n').trim() + '\n');
  process.exit(0);
}
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const flag = (n) => { const i = args.indexOf(n); if (i >= 0) { args.splice(i, 1); return true; } return false; };
const dir = opt('--sitzung') ?? '.spielerin';
const neu = flag('--neu');
const hoch = flag('--hoch');
const url = process.env.LOGIKARTE_URL ?? 'http://localhost:4173/logikarte/';

if (neu && existsSync(dir)) rmSync(dir, { recursive: true });
mkdirSync(dir, { recursive: true });
const store = join(dir, 'speicher.json');
const session = join(dir, 'sitzung.json');
let shot = readdirSync(dir).filter((f) => f.endsWith('.png')).length;

const browser = await chromium.launch();
const context = await browser.newContext({
  ...devices[hoch ? 'iPad Pro 11' : 'iPad Pro 11 landscape'],
  storageState: existsSync(store) ? store : undefined
});
// Sitzungsspeicher einmal pro Tab zurückholen (nicht bei jedem Neuladen, sonst gingen Änderungen verloren)
const saved = existsSync(session) ? JSON.parse(readFileSync(session, 'utf8')) : {};
await context.addInitScript((items) => {
  try {
    if (sessionStorage.getItem('spieler.geladen')) return;
    for (const [k, v] of Object.entries(items)) sessionStorage.setItem(k, v);
    sessionStorage.setItem('spieler.geladen', '1');
  } catch { /* ohne Speicher */ }
}, saved);
const page = await context.newPage();
const log = (s) => process.stdout.write(s + '\n');

async function beschreibe() {
  const file = join(dir, `${String(++shot).padStart(3, '0')}.png`);
  await page.screenshot({ path: file });
  const text = async (sel) => (await page.locator(sel).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  log(`\n--- Bildschirm (${file}) ---`);
  for (const h of await text('h1, h2')) log(`Überschrift: ${h}`);
  for (const t of await text('[role=status], .story p, .win p, .hero p, .nocam p, .hint.warn')) log(`Text: ${t}`);
  const buttons = await page.getByRole('button').all();
  const names = [];
  for (const b of buttons) {
    if (!(await b.isVisible())) continue;
    const n = (await b.getAttribute('aria-label')) ?? (await b.innerText()).trim();
    names.push(`${n}${(await b.isDisabled()) ? ' (geht nicht)' : ''}`);
  }
  log(`Knöpfe: ${names.join(' | ')}`);
}

try {
  await page.goto(url);
  for (const a of args) {
    const [cmd, ...rest] = a.split(':');
    const arg = rest.join(':');
    if (cmd === 'öffne') await page.goto(url);
    else if (cmd === 'tippe') {
      // Genauer Name zuerst: «vor» in der Auswahl statt «Feld 1: vor. Antippen zum Ändern»
      const exact = page.getByRole('button', { name: arg, exact: true });
      const b = (await exact.count()) ? exact.first() : page.getByRole('button', { name: arg }).first();
      if (!(await b.count())) { log(`! Keinen Knopf «${arg}» gefunden.`); await beschreibe(); break; }
      if (await b.isDisabled()) log(`! Knopf «${arg}» lässt sich gerade nicht drücken.`);
      else { await b.click(); log(`> getippt: ${arg}`); }
    } else if (cmd === 'foto') {
      const input = page.locator('input[type=file]');
      if (!(await input.count())) { log('! Hier gibt es kein «Foto auswählen». Zuerst «tippe:Foto».'); await beschreibe(); break; }
      if (!existsSync(arg)) { log(`! Foto «${arg}» gibt es nicht.`); break; }
      await input.setInputFiles(arg);
      log(`> Foto gewählt: ${arg}`);
      // warten, bis die App das Foto angeschaut hat
      await page.waitForFunction(() => !/Ich schaue mir das Foto an/.test(document.querySelector('[role=status]')?.textContent ?? ''), null, { timeout: 15000 })
        .catch(() => log('! Die App schaut immer noch.'));
    } else if (cmd === 'warte') await page.waitForTimeout(Number(arg) || 1000);
    else if (cmd === 'schaue') await beschreibe();
    else log(`! Unbekannte Aktion «${a}»`);
  }
  await beschreibe();
} finally {
  await context.storageState({ path: store });
  const items = await page.evaluate(() => Object.fromEntries(Object.entries(sessionStorage).filter(([k]) => k !== 'spieler.geladen'))).catch(() => ({}));
  writeFileSync(session, JSON.stringify(items));
  await browser.close();
}
