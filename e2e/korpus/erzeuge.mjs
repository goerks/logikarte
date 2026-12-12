// Synthetischer Testkorpus für den Scanner (M3, K5).
//
// Baut die App in einen eigenen Ordner, startet eine Vorschau, nimmt aus der Druckansicht (#drucken)
// die echten Rätselblätter und Karten (SVG) und legt daraus «Fotos»: Karten von Kinderhand in den
// Feldern, Blatt auf einem Tisch, Kamera schräg und gedreht, ungleiches Licht, Rauschen, Unschärfe, JPEG.
//
// Ablauf pro Bild: 1. Tisch, Blatt und Karten flach und scharf rendern (6 px/mm, Screenshot PNG).
// 2. Im Browser-Canvas mit einer Lochkamera perspektivisch abbilden (eigene Homographie, 2×2-Überabtastung),
// dann Unschärfe, Licht, Schatten, Rauschen, JPEG. (CSS-3D würde nahe Bildteile unscharf hochskalieren.)
// Neben jedes Bild kommt <name>.json mit der erwarteten Lösung.
//
//   node e2e/korpus/erzeuge.mjs [--port 4174] [--no-build] [--seed N] [--out ordner] [--pro-raetsel N] [--hart] [--blatt legeblatt]
//
// --blatt legeblatt (M3c): Legeblatt (Ecken 4–7) aus der Druckansicht (#drucken, data-doc="legeblatt") mit einer
// Aufgabenkarte (svg.taskcard[data-task]) im Aufgabenfeld, leicht verschoben und gedreht; manchmal weitere
// Aufgabenkarten neben dem Blatt (müssen ignoriert werden), manchmal keine (Erwartung noTask).
//   Korpus:    node e2e/korpus/erzeuge.mjs --blatt legeblatt
//   Prüfsatz:  node e2e/korpus/erzeuge.mjs --blatt legeblatt --seed 7319 --out test-fotos/legeblatt-pruefsatz --pro-raetsel 3 --hart
// Ohne --blatt: altes Rätselblatt (Ecken 0–3) aus #drucken/alt.
//
// --laminiert (M3c, Frage «laminieren?»): Legeblatt wie oben, aber Blatt, Aufgabenkarte und Karten laminiert:
// glänzende Spiegelungen (Fenster, Leuchtstoffröhre, Lampe; leicht/mittel/stark, stark bis zur Sättigung),
// Grauschleier, leichte Farbverschiebung, Folienrand mit Glanzkante, leichte Wölbung, Karten mit Folienrand,
// eigenen Glanzpunkten und grösserem Schatten. Je ein Drittel leicht, mittel, stark. Nicht zum Einstellen.
//   node e2e/korpus/erzeuge.mjs --laminiert            (Seed 20261214, 30 Bilder nach test-fotos/laminiert)
//
// --huepfen (M3d): Legeblatt wie --blatt legeblatt, aber mit den Aufgabenkarten von Welt 2 (w2-01 … w2-05) und
// Hüpfkarten (Kartenmarker 12, aus dem Kartenbogen .pcard[data-card="jump"]); Karten neben dem Blatt und falsch
// gelegte Karten können auch Hüpfkarten sein. Gleiche Störungen wie der Legeblatt-Korpus.
//   Korpus:    node e2e/korpus/erzeuge.mjs --huepfen      (Seed 20261216, 5 pro Rätsel + 2 Ecke + 3 ohne Aufgabe = 30)
//   Prüfsatz:  node e2e/korpus/erzeuge.mjs --huepfen --seed 8821 --out test-fotos/huepfen-pruefsatz --pro-raetsel 2 --hart
// Ohne --huepfen bleiben Zufallsfolge und Kartenarten wie bisher (alte Sätze reproduzierbar, solange der Druck gleich bleibt).
//
// Fester Zufalls-Seed: Ein zweiter Lauf erzeugt dieselben Bilder.
// Korpus (zum Entwickeln):  node e2e/korpus/erzeuge.mjs
// Prüfsatz (nur zum Prüfen, nie zum Einstellen verwenden):
//   node e2e/korpus/erzeuge.mjs --seed 2412 --out test-fotos/pruefsatz --pro-raetsel 4 --hart
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = join(ROOT, 'node_modules/.korpus-dist'); // eigener Build-Ordner, stört dist/ der anderen nicht
const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const LAM = process.argv.includes('--laminiert');
const HOP = process.argv.includes('--huepfen');
const LAY = LAM || HOP || arg('--blatt', 'raetselblatt') === 'legeblatt';
const OUT = resolve(ROOT, arg('--out', LAM ? 'test-fotos/laminiert' : HOP ? 'test-fotos/huepfen' : LAY ? 'test-fotos/legeblatt' : 'test-fotos'));
const PORT = Number(arg('--port', '4174'));
const W = 1600, H = 1200;
const SEED = Number(arg('--seed', LAM ? '20261214' : HOP ? '20261216' : LAY ? '20261212' : '20261211'));
const PER_LEVEL = Number(arg('--pro-raetsel', LAM ? '6' : HOP ? '5' : LAY ? '8' : '9'));
// Härter (Prüfsatz): stärker geneigt, unschärfer, kleiner im Bild, mehr Rauschen, dunkleres Licht
const HARD = process.argv.includes('--hart');

// --- Zufall mit festem Seed (mulberry32) ---
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p
  };
}

// --- Masse wie src/print/layout.ts (bewusst hier wiederholt: der Generator läuft ohne TS) ---
const PAGE = { w: 297, h: 210 };
const SLOT = { w: 29, h: 37, cols: 5 };
const CARD = { w: 28, h: 36 };
const slotRect = (i) => ({ x: PAGE.w - 12 - SLOT.cols * SLOT.w + (i % SLOT.cols) * SLOT.w, y: 46 + Math.floor(i / SLOT.cols) * SLOT.h });
// Kartenarten für falsch gelegte und lose Karten; Hüpfen nur mit --huepfen (sonst ändert sich die Zufallsfolge)
const KINDS = HOP ? ['move', 'turnL', 'turnR', 'pick', 'jump'] : ['move', 'turnL', 'turnR', 'pick'];
// Legeblatt (wie layBoardLayout() und TASK_CARD in src/print/layout.ts)
const TASK_CARD = { w: 99, h: 105 };
const TASK_FIELD = { x: 24, y: 44, w: TASK_CARD.w + 4, h: TASK_CARD.h + 4 };
const LAY_SLOTS = 15;

async function waitForServer(url, ms = 60_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const r = await fetch(url); if (r.ok) return; } catch { /* noch nicht bereit */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Vorschau unter ${url} antwortet nicht`);
}

/** Szene für ein Bild. Alle Zufallswerte werden hier gezogen, damit der Lauf reproduzierbar ist. */
function makeScene(r, level, kind) {
  const n = kind === 'lay' ? LAY_SLOTS : level.maxCards;
  // Legeblatt: Karten bis maxCards, selten eine Karte mehr (der Scanner meldet sie, die App entscheidet)
  const limit = kind === 'lay' ? Math.min(LAY_SLOTS, level.maxCards + (r.chance(0.1) ? 1 : 0)) : n;
  const scene = {
    kind, // 'sheet' | 'negative-empty' | 'negative-cardsheet' | 'negative-cards'
    levelId: level?.id ?? null,
    rotZ: r.range(0, 360),
    tilt: r.range(0, HARD ? 35 : 30),
    tiltDir: r.range(0, 360),
    camDist: r.range(450, 1000), // Abstand Kamera–Blatt in mm (kleiner = stärkere Perspektive)
    shiftX: r.range(-1, 1), shiftY: r.range(-1, 1),
    fill: r.range(HARD ? 0.75 : 0.8, 0.97), // Anteil des Bildes, den das Blatt einnimmt
    printScale: r.chance(0.5) ? 1 : r.range(0.9, 1),
    blur: r.chance(0.3) ? 0 : r.range(0.2, HARD ? 1.4 : 1.1),
    noise: r.range(0.02, HARD ? 0.09 : 0.07),
    quality: r.int(60, 85),
    table: r.int(0, 4),
    tableHue: r.range(0, 360),
    light: { x: r.range(0, 100), y: r.range(0, 100), dark: r.range(0.15, HARD ? 0.65 : 0.55), warm: r.chance(0.4) },
    shadow: r.chance(0.5) ? { x: r.range(0, 100), y: r.range(0, 100), w: r.range(20, 60), h: r.range(10, 30), a: r.range(0.15, 0.4), rot: r.range(0, 180) } : null,
    // Gegenstände auf dem Tisch (mm, relativ zur linken oberen Blattecke), liegen unter dem Blatt
    clutter: Array.from({ length: r.int(0, 4) }, () => ({ x: r.range(-60, 330), y: r.range(-60, 240), w: r.range(20, 90), h: r.range(6, 60), rot: r.range(0, 180), hue: r.range(0, 360), l: r.range(30, 90) })),
    cards: [],
    loose: [], // Karten neben dem Blatt
    coverCorner: null,
    task: null,       // Aufgabenkarte im Feld (Legeblatt)
    extraTasks: []    // Aufgabenkarten neben dem Blatt
  };
  if (kind === 'sheet' || kind === 'lay') {
    const cardScale = r.chance(0.8) ? scene.printScale : r.range(0.9, 1);
    scene.cardScale = cardScale;
    const allowed = level.cards;
    const count = r.int(Math.max(1, Math.floor(limit * 0.4)), limit);
    const slots = new Array(n).fill(null);
    // Meist von vorne gefüllt, mal mit Lücken dazwischen
    const gaps = r.chance(0.5);
    let placed = 0;
    for (let i = 0; i < n && placed < count; i++) {
      if (gaps && r.chance(0.25)) continue;
      slots[i] = r.chance(0.85) ? r.pick(allowed) : r.pick(KINDS);
      placed++;
    }
    for (let i = 0; i < n; i++) {
      if (!slots[i]) continue;
      const crooked = r.chance(0.12);
      let dx = r.range(-2.5, 2.5), dy = r.range(-2.5, 2.5), rot = r.range(-8, 8);
      if (crooked) {
        // Schief am Feldrand: Richtung, in der das Nachbarfeld frei ist (oder der Rand der Leiste)
        const col = i % SLOT.cols, free = (j) => j < 0 || j >= n || !slots[j];
        const dirs = [];
        if (col === SLOT.cols - 1 || free(i + 1)) dirs.push([1, 0]);
        if (col === 0 || free(i - 1)) dirs.push([-1, 0]);
        dirs.push([0, 1]);
        const [ux, uy] = r.pick(dirs);
        const d = r.range(3, 5.5);
        dx = ux * d + r.range(-1, 1); dy = uy * d + r.range(-1, 1);
        rot = (r.chance(0.5) ? 1 : -1) * r.range(8, 16);
      }
      if (r.chance(0.08)) rot += 180; // Karte verkehrt herum gelegt
      scene.cards.push({ slot: i, kind: slots[i], dx, dy, rot, crooked });
    }
    scene.slots = slots;
    if (r.chance(0.15)) scene.loose.push({ kind: r.pick(KINDS), x: r.pick([-40, PAGE.w + 10]), y: r.range(20, 150), rot: r.range(0, 360) });
  }
  if (kind === 'lay') {
    scene.task = { id: level.id, dx: r.range(-5, 5), dy: r.range(-5, 5), rot: r.range(-8, 8), scale: r.chance(0.6) ? scene.printScale : r.range(0.9, 1) };
    // Weitere Aufgabenkarten neben dem Blatt (links, oben oder unten), ganz ausserhalb des Blatts
    if (r.chance(0.35)) {
      const sides = ['links', 'oben', 'unten'];
      for (let k = r.int(1, 2); k > 0; k--) {
        const side = sides.splice(r.int(0, sides.length - 1), 1)[0];
        const gap = r.range(4, 15);
        const pos = side === 'links' ? { x: -TASK_CARD.w - gap, y: r.range(-10, PAGE.h - TASK_CARD.h + 10) }
          : side === 'oben' ? { x: r.range(0, PAGE.w - TASK_CARD.w), y: -TASK_CARD.h - gap }
            : { x: r.range(0, PAGE.w - TASK_CARD.w), y: PAGE.h + gap };
        scene.extraTasks.push({ ...pos, rot: r.range(-20, 20), scale: r.range(0.9, 1), id: null }); // id später
      }
    }
  }
  return scene;
}

function sceneHtml(scene, assets) {
  const s = scene;
  const sheet = s.kind === 'sheet' ? assets.sheets[s.levelId] : s.kind === 'lay' ? assets.laySheet : s.kind === 'negative-cardsheet' ? assets.cardSheet : null;
  const cardSvg = (c, x, y, scale) => {
    const a = assets.cards[c.kind];
    // Karte um ihren Mittelpunkt drehen; (x, y) = gewünschte linke obere Ecke ohne Drehung
    const cx = x + (CARD.w * scale) / 2, cy = y + (CARD.h * scale) / 2;
    // Schatten als versetztes, halbtransparentes Rechteck (SVG-Filter würden unter 3D-Transformation grob gerastert)
    const g = `<g transform="translate(${cx} ${cy}) rotate(${c.rot}) scale(${scale}) translate(${-CARD.w / 2 - a.x} ${-CARD.h / 2 - a.y})">`;
    if (s.lam) {
      // Laminiert: durchsichtiger Folienrand m (mm) rund um die Karte (leichter Schleier, helle Kante), dicker → grösserer Schatten
      const m = s.lam.cardMargin;
      return g + `<rect x="${a.x - m + 1.8}" y="${a.y - m + 2.2}" width="${CARD.w + 2 * m}" height="${CARD.h + 2 * m}" rx="3" fill="rgba(0,0,0,.28)"/>`
        + `<rect x="${a.x - m}" y="${a.y - m}" width="${CARD.w + 2 * m}" height="${CARD.h + 2 * m}" rx="3" fill="rgba(248,250,252,.25)" stroke="rgba(255,255,255,.95)" stroke-width="0.35"/>${a.html}</g>`;
    }
    return g + `<rect x="${a.x + 0.9}" y="${a.y + 1.1}" width="${CARD.w - 1.2}" height="${CARD.h - 1.2}" rx="2.4" fill="rgba(0,0,0,.22)"/>${a.html}</g>`;
  };
  // Aufgabenkarte (ausgeschnitten, weiss, mit leichtem Schatten), (cx, cy) = Kartenmitte
  const taskSvg = (t, cx, cy) => `<g transform="translate(${cx} ${cy}) rotate(${t.rot}) scale(${t.scale}) translate(${-TASK_CARD.w / 2} ${-TASK_CARD.h / 2})">`
    + (s.lam
      ? `<rect x="-0.3" y="0.2" width="${TASK_CARD.w + 4}" height="${TASK_CARD.h + 4}" rx="3" fill="rgba(0,0,0,.24)"/>`
        + `<rect x="-2" y="-2" width="${TASK_CARD.w + 4}" height="${TASK_CARD.h + 4}" rx="3" fill="rgba(248,250,252,.25)" stroke="rgba(255,255,255,.95)" stroke-width="0.35"/>`
      : `<rect x="0.8" y="1.1" width="${TASK_CARD.w}" height="${TASK_CARD.h}" fill="rgba(0,0,0,.18)"/>`)
    + `<rect width="${TASK_CARD.w}" height="${TASK_CARD.h}" fill="#fff" stroke="#e4e2ec" stroke-width="0.2"/>`
    + `<g font-family="Nunito, sans-serif">${assets.tasks[t.id]}</g></g>`;
  let inner = '';
  if (sheet) {
    const sc = s.kind === 'sheet' || s.kind === 'lay' ? s.printScale : 1;
    inner += `<g transform="translate(${PAGE.w / 2} ${PAGE.h / 2}) scale(${sc}) translate(${-PAGE.w / 2} ${-PAGE.h / 2})">${sheet}</g>`;
  }
  if (s.task) {
    // Mitte des Aufgabenfelds im gedruckten (skalierten) Blatt, plus Verschiebung des Kindes
    const fx = TASK_FIELD.x + TASK_FIELD.w / 2, fy = TASK_FIELD.y + TASK_FIELD.h / 2;
    inner += taskSvg(s.task, PAGE.w / 2 + (fx - PAGE.w / 2) * s.printScale + s.task.dx, PAGE.h / 2 + (fy - PAGE.h / 2) * s.printScale + s.task.dy);
  }
  const cards = [...s.cards].sort((a, b) => Number(a.crooked) - Number(b.crooked));
  for (const c of cards) {
    const r0 = slotRect(c.slot), sc = s.printScale, ks = s.cardScale;
    // Feldmitte im gedruckten (skalierten) Blatt
    const mx = PAGE.w / 2 + (r0.x + SLOT.w / 2 - PAGE.w / 2) * sc, my = PAGE.h / 2 + (r0.y + SLOT.h / 2 - PAGE.h / 2) * sc;
    inner += cardSvg(c, mx - (CARD.w * ks) / 2 + c.dx, my - (CARD.h * ks) / 2 + c.dy, ks);
  }
  for (const c of s.loose) inner += cardSvg(c, c.x, c.y, 1);
  for (const t of s.extraTasks) inner += taskSvg(t, t.x + TASK_CARD.w / 2, t.y + TASK_CARD.h / 2);
  // Laminiert: Folie 4 mm über das Papier hinaus, durchsichtig mit heller Kante
  const foil = sheet && s.lam ? `<rect x="-4" y="-4" width="${PAGE.w + 8}" height="${PAGE.h + 8}" rx="4" fill="rgba(245,247,250,.3)" stroke="rgba(255,255,255,.9)" stroke-width="0.5"/>` : '';
  const paper = sheet ? `${foil}<rect width="${PAGE.w}" height="${PAGE.h}" fill="#fff"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.w} ${PAGE.h}" width="${PAGE.w}" height="${PAGE.h}" style="overflow:visible;position:absolute;left:0;top:0">
    ${paper}${inner}</svg>`;
  return svg;
}

const TABLES = [
  (h) => `repeating-linear-gradient(${h % 30}deg, hsl(${25 + (h % 20)} 45% 42%) 0 28px, hsl(${28 + (h % 20)} 48% 36%) 28px 44px, hsl(${22 + (h % 20)} 40% 46%) 44px 80px)`, // Holz
  (h) => `hsl(${h} 25% 70%)`, // heller Tisch
  (h) => `repeating-conic-gradient(hsl(${h} 40% 55%) 0 25%, hsl(${h} 40% 80%) 0 50%) 0 0 / 120px 120px`, // Tischtuch kariert
  (h) => `radial-gradient(circle at 30% 30%, hsl(${h} 10% 35%), hsl(${h} 10% 20%))`, // dunkler Tisch
  (h) => `repeating-linear-gradient(90deg, hsl(${h} 30% 88%) 0 60px, hsl(${h} 35% 78%) 60px 120px)` // gestreift
];

const PX = 6;       // Pixel pro mm der flachen Szene
const MARGIN = 190; // mm Tisch rund um das Blatt in der flachen Szene (so gross, dass das Foto selten darüber hinausreicht)
const FW = Math.round((PAGE.w + 2 * MARGIN) * PX), FH = Math.round((PAGE.h + 2 * MARGIN) * PX);

/** Flache Szene in der Seite aufbauen (läuft im Browser). */
function buildFlat({ svg, s, table, FW, FH, PX, MARGIN }) {
  document.getElementById('app')?.remove();
  document.querySelector('#korpus')?.remove();
  const root = document.createElement('div');
  root.id = 'korpus';
  root.style.cssText = `position:fixed;left:0;top:0;width:${FW}px;height:${FH}px;overflow:hidden;background:${table};z-index:99999`;
  for (const c of s.clutter) {
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;left:${(c.x + MARGIN) * PX}px;top:${(c.y + MARGIN) * PX}px;width:${c.w * PX}px;height:${c.h * PX}px;background:hsl(${c.hue} 50% ${c.l}%);border-radius:${c.h * PX * 0.4}px;transform:rotate(${c.rot}deg);box-shadow:8px 12px 20px rgba(0,0,0,.35)`;
    root.appendChild(el);
  }
  const sheet = document.createElement('div');
  sheet.style.cssText = `position:absolute;left:${MARGIN * PX}px;top:${MARGIN * PX}px;width:${297 * PX}px;height:${210 * PX}px`;
  sheet.innerHTML = svg;
  const svgEl = sheet.querySelector('svg');
  svgEl.setAttribute('width', String(297 * PX));
  svgEl.setAttribute('height', String(210 * PX));
  root.appendChild(sheet);
  document.body.appendChild(root);
}

/** Flaches Bild → «Foto» (läuft im Browser): Perspektive, Unschärfe, Licht, Rauschen, JPEG. */
async function photoInPage({ png, FW, FH, PX, MARGIN, Hinv, W, H, s, cover, lam, noiseSeed, maxBytes }) {
  const img = new Image();
  img.src = 'data:image/png;base64,' + png;
  await img.decode();
  const fc = new OffscreenCanvas(FW, FH), fctx = fc.getContext('2d');
  fctx.drawImage(img, 0, 0);
  const src = fctx.getImageData(0, 0, FW, FH).data;
  const out = new ImageData(W, H), od = out.data;
  const [a, b, c, d, e, f, g, h, i] = Hinv;
  const mirror = (v, n) => { const p = 2 * (n - 1); v = ((v % p) + p) % p; return v > n - 1 ? p - v : v; };
  const acc = [0, 0, 0];
  const samp = (fx, fy) => {
    fx = mirror(fx, FW); fy = mirror(fy, FH);
    const x0 = Math.min(FW - 2, fx | 0), y0 = Math.min(FH - 2, fy | 0), tx = fx - x0, ty = fy - y0;
    const p = (y0 * FW + x0) * 4, q = p + FW * 4;
    for (let k = 0; k < 3; k++) acc[k] += (src[p + k] * (1 - tx) + src[p + 4 + k] * tx) * (1 - ty) + (src[q + k] * (1 - tx) + src[q + 4 + k] * tx) * ty;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    acc[0] = acc[1] = acc[2] = 0;
    for (const oy of [0.25, 0.75]) for (const ox of [0.25, 0.75]) {
      const X = x + ox, Y = y + oy, z = g * X + h * Y + i;
      let mx = (a * X + b * Y + c) / z, my = (d * X + e * Y + f) / z;
      if (lam && mx > -4 && mx < 301 && my > -4 && my < 214) {
        // Laminiertes Blatt leicht gewellt: weiche Verschiebung um wenige Zehntel- bis gut 1 mm
        const w = lam.wave;
        const ux = w.a * Math.sin(mx * w.k1 + w.p1) * Math.cos(my * w.k2 + w.p2), uy = w.a * Math.cos(mx * w.k3 + w.p3) * Math.sin(my * w.k4 + w.p4);
        mx += ux; my += uy;
      }
      samp((mx + MARGIN) * PX, (my + MARGIN) * PX);
    }
    const o = (y * W + x) * 4;
    od[o] = acc[0] / 4; od[o + 1] = acc[1] / 4; od[o + 2] = acc[2] / 4; od[o + 3] = 255;
  }
  const A = new OffscreenCanvas(W, H), actx = A.getContext('2d');
  actx.putImageData(out, 0, 0);
  if (cover) {
    // Etui oder Hand über einer Ecke
    actx.save();
    actx.shadowColor = 'rgba(0,0,0,.4)'; actx.shadowBlur = 20; actx.shadowOffsetX = 8; actx.shadowOffsetY = 10;
    actx.fillStyle = `hsl(${cover.hue} 45% 55%)`;
    actx.beginPath(); actx.ellipse(cover.x, cover.y, cover.r, cover.r * 0.8, cover.rot, 0, 2 * Math.PI); actx.fill();
    actx.restore();
  }
  const B = new OffscreenCanvas(W, H), ctx = B.getContext('2d');
  if (s.blur) ctx.filter = `blur(${s.blur}px)`;
  ctx.drawImage(A, 0, 0);
  ctx.filter = 'none';
  // Licht: Verlauf (multiplizieren), warmes Kunstlicht, weicher Schatten
  ctx.globalCompositeOperation = 'multiply';
  const lx = (s.light.x / 100) * W, ly = (s.light.y / 100) * H;
  const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.hypot(W, H) * 1.1);
  grad.addColorStop(0, '#fff'); grad.addColorStop(1, `rgb(${255 * (1 - s.light.dark)},${255 * (1 - s.light.dark)},${255 * (1 - s.light.dark)})`);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  if (s.light.warm) { ctx.fillStyle = '#ffe2b8'; ctx.fillRect(0, 0, W, H); }
  ctx.globalCompositeOperation = 'source-over';
  if (s.shadow) {
    const o = s.shadow;
    ctx.save();
    ctx.filter = 'blur(30px)';
    ctx.fillStyle = `rgba(0,0,0,${o.a})`;
    ctx.beginPath(); ctx.ellipse((o.x / 100) * W, (o.y / 100) * H, (o.w / 200) * W, (o.h / 200) * H, (o.rot * Math.PI) / 180, 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
  }
  if (lam) {
    // Spiegelung: weicher Hof und Kern, Kern bei «stark» bis Weiss (gesättigt)
    const glare = (gl) => {
      const shape = (k) => {
        ctx.beginPath();
        if (gl.shape === 'lampe') ctx.ellipse(0, 0, (gl.w / 2) * k, (gl.h / 2) * k, 0, 0, 2 * Math.PI);
        else ctx.rect((-gl.w / 2) * k, (-gl.h / 2) * k, gl.w * k, gl.h * k);
      };
      ctx.save();
      ctx.translate(gl.x, gl.y); ctx.rotate(gl.rot);
      ctx.filter = `blur(${gl.blur * 2.5}px)`; ctx.fillStyle = `rgba(255,255,255,${gl.alpha * 0.35})`; shape(1.7); ctx.fill();
      ctx.filter = `blur(${gl.blur}px)`; ctx.fillStyle = `rgba(255,255,255,${gl.alpha})`; shape(1); ctx.fill();
      ctx.restore();
    };
    ctx.save();
    ctx.beginPath(); lam.quad.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.clip();
    // Folie: leichte Farbverschiebung und Grauschleier (weniger Kontrast)
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = lam.tint; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(228,230,234,${lam.haze})`; ctx.fillRect(0, 0, W, H);
    for (const gl of lam.glare) glare(gl);
    ctx.restore();
    for (const gl of lam.cardGlare) glare(gl);
    // Glanzkante am Folienrand
    const [p, q] = [lam.quad[lam.edge.i], lam.quad[(lam.edge.i + 1) % 4]];
    const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    ctx.save();
    ctx.filter = 'blur(1px)'; ctx.strokeStyle = `rgba(255,255,255,${lam.edge.alpha})`; ctx.lineWidth = lam.edge.width;
    ctx.beginPath(); ctx.moveTo(...at(lam.edge.t0)); ctx.lineTo(...at(lam.edge.t1)); ctx.stroke();
    ctx.restore();
  }
  const base = ctx.getImageData(0, 0, W, H);
  // Sensorrauschen (deterministisch, Helligkeit plus etwas Farbe)
  let st = noiseSeed >>> 0;
  const rnd = () => { st = (st + 0x6d2b79f5) >>> 0; let t = Math.imul(st ^ (st >>> 15), st | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const noise = new Float32Array(W * H * 2);
  for (let k = 0; k < noise.length; k++) noise[k] = rnd() + rnd() - 1;
  let quality = s.quality, amp = s.noise * 255, url = '';
  for (;;) {
    const im = new ImageData(new Uint8ClampedArray(base.data), W, H), dd = im.data;
    for (let k = 0, p = 0; k < W * H; k++, p += 4) {
      const n = noise[2 * k] * amp, nc = noise[2 * k + 1] * amp * 0.3;
      dd[p] += n + nc; dd[p + 1] += n; dd[p + 2] += n - nc;
    }
    ctx.putImageData(im, 0, 0);
    const blob = await B.convertToBlob({ type: 'image/jpeg', quality: quality / 100 });
    if (blob.size <= maxBytes || (quality <= 60 && amp < 4)) {
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode(...buf.subarray(k, k + 0x8000));
      url = btoa(bin);
      break;
    }
    if (quality > 60) quality = Math.max(60, quality - 5); else amp *= 0.7;
  }
  return { jpeg: url, quality, noise: amp / 255 };
}

// --- Kleine Lineare Algebra für die Kamera (wie src/scan/geometry.ts) ---
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let v = M[r][n]; for (let j = r + 1; j < n; j++) v -= M[r][j] * x[j]; x[r] = v / M[r][r]; }
  return x;
}
function homography(src, dst) {
  const A = [], b = [];
  for (let k = 0; k < 4; k++) {
    const [x, y] = src[k], [u, v] = dst[k];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  return [...solve(A, b), 1];
}
const applyH = (H, [x, y]) => { const z = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z]; };

/** Lochkamera: Blatt (mm) → Bild (px). Liefert Homographie und Pixel pro mm in der Blattmitte. */
function camera(s) {
  const rad = Math.PI / 180, cz = Math.cos(s.rotZ * rad), sz = Math.sin(s.rotZ * rad);
  const tx = s.tilt * Math.cos(s.tiltDir * rad) * rad, ty = s.tilt * Math.sin(s.tiltDir * rad) * rad;
  const proj = ([x, y]) => {
    let X = x - PAGE.w / 2, Y = y - PAGE.h / 2, Z = 0;
    [X, Y] = [X * cz - Y * sz, X * sz + Y * cz];
    [Y, Z] = [Y * Math.cos(tx) - Z * Math.sin(tx), Y * Math.sin(tx) + Z * Math.cos(tx)];
    [X, Z] = [X * Math.cos(ty) + Z * Math.sin(ty), -X * Math.sin(ty) + Z * Math.cos(ty)];
    return [X / (s.camDist + Z), Y / (s.camDist + Z)];
  };
  const pageCorners = [[0, 0], [PAGE.w, 0], [PAGE.w, PAGE.h], [0, PAGE.h]];
  const p = pageCorners.map(proj);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  const k = Math.min((W * s.fill) / bw, (H * s.fill) / bh);
  const ox = (W - bw * k) / 2 + ((W - bw * k) / 2) * s.shiftX * 0.8 - Math.min(...xs) * k;
  const oy = (H - bh * k) / 2 + ((H - bh * k) / 2) * s.shiftY * 0.8 - Math.min(...ys) * k;
  const dst = p.map(([x, y]) => [x * k + ox, y * k + oy]);
  const Hm = homography(pageCorners, dst);
  const c0 = applyH(Hm, [PAGE.w / 2, PAGE.h / 2]), c1 = applyH(Hm, [PAGE.w / 2 + 1, PAGE.h / 2]);
  return { H: Hm, Hinv: homography(dst, pageCorners), pxPerMm: Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) };
}

// --- Laminat (nur mit --laminiert) ---
const STRENGTHS = ['leicht', 'mittel', 'stark'];
const LAM_PARAMS = {
  leicht: { n: [1, 1], alpha: [0.25, 0.45], size: 1, haze: [0.02, 0.05], card: 0.1 },
  mittel: { n: [1, 2], alpha: [0.55, 0.8], size: 1.25, haze: [0.04, 0.08], card: 0.25 },
  stark: { n: [2, 3], alpha: [0.9, 1], size: 1.6, haze: [0.07, 0.12], card: 0.4 }
};
const rotate = ([x, y], deg) => { const a = (deg * Math.PI) / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };

/** Mitten (mm, flache Szene) und Grössen aller Marker im Bild: Ecken, Aufgabenkarte, Karten. */
function markerPoints(s) {
  const ps = s.printScale, cx = PAGE.w / 2, cy = PAGE.h / 2, pts = [];
  [[17, 17], [280, 17], [280, 193], [17, 193]].forEach(([x, y], i) => pts.push({ name: `Ecke ${i}`, mm: [cx + (x - cx) * ps, cy + (y - cy) * ps], size: 14 * ps }));
  if (s.task) {
    const fx = TASK_FIELD.x + TASK_FIELD.w / 2, fy = TASK_FIELD.y + TASK_FIELD.h / 2;
    const tc = [cx + (fx - cx) * ps + s.task.dx, cy + (fy - cy) * ps + s.task.dy];
    const o = rotate([33.5 * s.task.scale, 36.5 * s.task.scale], s.task.rot);
    pts.push({ name: 'Aufgabe', mm: [tc[0] + o[0], tc[1] + o[1]], size: 16 * s.task.scale });
  }
  for (const c of s.cards) {
    const r0 = slotRect(c.slot), ks = s.cardScale;
    const m = [cx + (r0.x + SLOT.w / 2 - cx) * ps + c.dx, cy + (r0.y + SLOT.h / 2 - cy) * ps + c.dy];
    const o = rotate([0, 12.05 * ks], c.rot);
    pts.push({ name: `Feld ${c.slot + 1}`, mm: [m[0] + o[0], m[1] + o[1]], size: 8 * ks });
  }
  return pts;
}

/** Laminat-Effekte für ein Bild (eigener Zufall rl, damit die Szene selbst gleich bleibt). */
function makeLam(rl, strength, cam, s) {
  const P = LAM_PARAMS[strength], k = cam.pxPerMm;
  const quad = [[-4, -4], [PAGE.w + 4, -4], [PAGE.w + 4, PAGE.h + 4], [-4, PAGE.h + 4]].map((p) => applyH(cam.H, p));
  const shapeOf = (shape, f) => shape === 'fenster' ? { w: rl.range(25, 60) * f, h: rl.range(15, 40) * f }
    : shape === 'streifen' ? { w: rl.range(120, 250) * f, h: rl.range(5, 10) * f } : (() => { const d = rl.range(15, 35) * f; return { w: d, h: d * rl.range(0.7, 1) }; })();
  const glare = [];
  for (let n = rl.int(P.n[0], P.n[1]); n > 0; n--) {
    const shape = rl.pick(['fenster', 'streifen', 'lampe']);
    const sz = shapeOf(shape, P.size);
    const [x, y] = applyH(cam.H, [rl.range(0, PAGE.w), rl.range(0, PAGE.h)]);
    const w = sz.w * k, h = sz.h * k;
    glare.push({ shape, x, y, w, h, rot: rl.range(0, Math.PI), alpha: rl.range(P.alpha[0], P.alpha[1]), blur: 0.12 * Math.min(w, h) });
  }
  // Eigene Glanzpunkte auf laminierten Karten (leicht gewölbt, anders geneigt als das Blatt)
  const cardGlare = [];
  const pts = markerPoints(s);
  for (const pt of pts.filter((p) => p.name.startsWith('Feld') || p.name === 'Aufgabe')) {
    if (!rl.chance(P.card)) continue;
    const d = rl.range(6, 14) * k, [x, y] = applyH(cam.H, [pt.mm[0] + rl.range(-6, 6), pt.mm[1] + rl.range(-14, 4)]);
    cardGlare.push({ shape: 'lampe', x, y, w: d, h: d * rl.range(0.5, 1), rot: rl.range(0, Math.PI), alpha: rl.range(P.alpha[0], P.alpha[1]), blur: 0.15 * d });
  }
  const hue = rl.range(0, 360);
  const lam = {
    strength, quad, glare, cardGlare,
    tint: `hsl(${hue} 35% ${rl.range(95, 98)}%)`,
    haze: rl.range(P.haze[0], P.haze[1]),
    wave: { a: rl.range(0.3, 1.5), k1: (2 * Math.PI) / rl.range(80, 200), k2: (2 * Math.PI) / rl.range(80, 200), k3: (2 * Math.PI) / rl.range(80, 200), k4: (2 * Math.PI) / rl.range(80, 200), p1: rl.range(0, 6.3), p2: rl.range(0, 6.3), p3: rl.range(0, 6.3), p4: rl.range(0, 6.3) },
    edge: { i: rl.int(0, 3), t0: rl.range(0, 0.5), t1: rl.range(0.5, 1), alpha: rl.range(0.4, 0.9), width: rl.range(1.5, 3.5) }
  };
  // Welche Marker trifft der Glanz? getroffen: Kern überdeckt den Marker mindestens teilweise;
  // gesättigt: Markermitte im Kern und Deckkraft ≥ 0.9 (dort ist der Marker praktisch weiss)
  const hit = new Set(), sat = new Set();
  for (const pt of pts) {
    const [px, py] = applyH(cam.H, pt.mm), m = (pt.size / 2) * k;
    for (const gl of [...glare, ...cardGlare]) {
      const [u, v] = rotate([px - gl.x, py - gl.y], (-gl.rot * 180) / Math.PI);
      const inside = (mm) => gl.shape === 'lampe' ? (u / (gl.w / 2 + mm)) ** 2 + (v / (gl.h / 2 + mm)) ** 2 <= 1 : Math.abs(u) <= gl.w / 2 + mm && Math.abs(v) <= gl.h / 2 + mm;
      if (inside(m)) hit.add(pt.name);
      if (gl.alpha >= 0.9 && inside(0)) sat.add(pt.name);
    }
  }
  lam.info = {
    staerke: strength,
    spiegelungen: glare.map((gl) => `${gl.shape} ${Math.round(gl.alpha * 100)} %`),
    kartenGlanz: cardGlare.length,
    schleier: Math.round(lam.haze * 1000) / 1000,
    welleMm: Math.round(lam.wave.a * 10) / 10,
    folienrandKarteMm: Math.round(s.lam.cardMargin * 10) / 10,
    getroffen: [...hit], gesaettigt: [...sat]
  };
  return lam;
}

async function main() {
  if (!process.argv.includes('--no-build')) {
    console.log('Baue App …');
    execSync(`npx vite build --outDir ${DIST} --emptyOutDir --logLevel warn`, { cwd: ROOT, stdio: 'inherit' });
  }
  const server = spawn('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: ROOT, stdio: 'ignore', detached: true });
  const base = `http://localhost:${PORT}/logikarte/`;
  try {
    await waitForServer(base);
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: FW, height: FH }, deviceScaleFactor: 1 });
    await page.addInitScript(() => { window.print = () => {}; });
    // Altes Rätselblatt nur noch unter #drucken/alt; Legeblatt und Aufgabenkarten im Druck-Bildschirm #drucken
    await page.goto(`${base}#drucken${LAY ? '' : '/alt'}`);
    await page.locator('[data-doc="karten"] svg.sheet').waitFor();
    if (LAY) await page.locator('[data-doc="legeblatt"] svg.sheet').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const assets = await page.evaluate((LAY) => {
      const strip = (svg) => {
        const c = svg.cloneNode(true);
        c.querySelector(':scope > rect')?.remove(); // weisser Seitenhintergrund kommt separat
        return c.innerHTML;
      };
      const sheets = {}, tasks = {};
      if (!LAY) {
        for (const li of document.querySelectorAll('.docs > li[data-doc]')) {
          const id = li.getAttribute('data-doc');
          if (id !== 'karten') sheets[id] = strip(li.querySelector('svg.sheet'));
        }
      }
      // Aufgabenkarten: eigene Koordinaten 0..99 × 0..105 mm (viewBox der Karte)
      for (const t of document.querySelectorAll('svg.taskcard[data-task]')) {
        const id = t.getAttribute('data-task');
        if (!tasks[id]) tasks[id] = t.innerHTML;
      }
      const lay = document.querySelector('[data-doc="legeblatt"] svg.sheet');
      const cards = {};
      for (const g of document.querySelectorAll('[data-doc="karten"] .pcard')) {
        const k = g.getAttribute('data-card');
        if (cards[k]) continue;
        const r = g.querySelector('rect');
        cards[k] = { html: g.outerHTML, x: Number(r.getAttribute('x')) - 0.6, y: Number(r.getAttribute('y')) - 0.6 };
      }
      return { sheets, tasks, cards, laySheet: lay ? strip(lay) : null, cardSheet: strip(document.querySelector('[data-doc="karten"] svg.sheet')) };
    }, LAY);
    // Rätsel (erlaubte Karten, Felder) direkt aus dem Inhalt; Node 22 liest .ts ohne Typen
    const levelDefs = HOP ? (await import('../../src/content/world2.ts')).WORLD2 : (await import('../../src/content/world1.ts')).WORLD1;
    if (HOP && !assets.cards.jump) throw new Error('Hüpfkarte fehlt im Kartenbogen (#drucken, .pcard[data-card="jump"])');
    // Nur Bilder und Lösungen dieses Ordners ersetzen, Unterordner (z.B. pruefsatz/) bleiben
    mkdirSync(OUT, { recursive: true });
    for (const f of readdirSync(OUT)) if (/\.(jpg|json)$/.test(f)) rmSync(join(OUT, f));

    const r = rng(SEED);
    const rl = rng(SEED + 7); // nur für Laminat-Effekte
    const jobs = [];
    if (LAM) {
      if (!assets.laySheet) throw new Error('Legeblatt fehlt in der Druckansicht (#drucken, data-doc="legeblatt")');
      let n = 0;
      for (const def of levelDefs) {
        for (let k = 0; k < PER_LEVEL; k++) jobs.push({ name: `${def.id}-${String(k + 1).padStart(2, '0')}`, def, kind: 'lay', lam: STRENGTHS[n++ % 3] });
      }
    } else if (LAY) {
      if (!assets.laySheet) throw new Error('Legeblatt fehlt in der Druckansicht (#drucken, data-doc="legeblatt")');
      for (const def of levelDefs) {
        if (!assets.tasks[def.id]) throw new Error(`Aufgabenkarte ${def.id} fehlt in der Druckansicht`);
        for (let k = 0; k < PER_LEVEL; k++) jobs.push({ name: `${def.id}-${String(k + 1).padStart(2, '0')}`, def, kind: 'lay' });
      }
      // Zwei Bilder mit verdeckter Ecke (Rückfall über drei Eckmarker)
      jobs.push({ name: `${levelDefs[2].id}-ecke`, def: levelDefs[2], kind: 'lay', cover: true });
      jobs.push({ name: `${levelDefs[3].id}-ecke`, def: levelDefs[3], kind: 'lay', cover: true });
      // Drei Bilder ohne Aufgabenkarte im Feld (eines mit Aufgabenkarten neben dem Blatt): noTask
      for (let k = 1; k <= 3; k++) jobs.push({ name: `ohne-aufgabe-${k}`, def: levelDefs[k], kind: 'lay', noTask: true, extra: k === 2 });
    } else {
      for (const def of levelDefs) {
        if (!assets.sheets[def.id]) throw new Error(`Blatt ${def.id} fehlt in der Druckansicht`);
        for (let k = 0; k < PER_LEVEL; k++) jobs.push({ name: `${def.id}-${String(k + 1).padStart(2, '0')}`, def, kind: 'sheet' });
      }
      // Zwei Bilder mit verdeckter Ecke (Rückfall mit 3 Ecken + Rätselmarker)
      jobs.push({ name: `${levelDefs[1].id}-ecke`, def: levelDefs[1], kind: 'sheet', cover: true });
      jobs.push({ name: `${levelDefs[4].id}-ecke`, def: levelDefs[4], kind: 'sheet', cover: true });
      jobs.push({ name: 'leer-tisch', def: null, kind: 'negative-empty' });
      jobs.push({ name: 'leer-kartenbogen', def: null, kind: 'negative-cardsheet' });
      jobs.push({ name: 'leer-karten', def: null, kind: 'negative-cards' });
    }

    for (const job of jobs) {
      const s = makeScene(r, job.def ?? { maxCards: 0, cards: KINDS }, job.kind);
      if (job.kind === 'negative-cards') {
        for (let i = 0; i < 5; i++) s.loose.push({ kind: r.pick(KINDS), x: r.range(0, 260), y: r.range(0, 170), rot: r.range(0, 360) });
      }
      if (job.cover) { s.tilt = Math.min(s.tilt, 15); s.coverCorner = r.int(0, 3); }
      if (job.noTask) {
        s.task = null;
        if (job.extra && !s.extraTasks.length) s.extraTasks.push({ x: -TASK_CARD.w - 8, y: r.range(0, 100), rot: r.range(-20, 20), scale: 1, id: null });
      }
      // Aufgaben neben dem Blatt: andere Rätsel als das im Feld
      for (const t of s.extraTasks) t.id = r.pick(levelDefs.filter((d) => d.id !== s.task?.id)).id;
      const noiseSeed = r.int(1, 2 ** 31);
      const coverHue = r.range(0, 360), coverRot = r.range(0, Math.PI);
      // Folienrand der laminierten Karten: so knapp bzw. grosszügig wie Eltern schneiden (0.5–2 mm)
      s.lam = job.lam ? { cardMargin: rl.range(0.5, 2) } : null;
      await page.evaluate(buildFlat, { svg: sceneHtml(s, assets), s, table: TABLES[s.table](s.tableHue), FW, FH, PX, MARGIN });
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      const png = (await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: FW, height: FH } })).toString('base64');
      const cam = camera(s);
      let cover = null;
      if (s.coverCorner != null) {
        // Mittelpunkt des Eckmarkers im gedruckten (evtl. verkleinerten) Blatt
        const cc = [[17, 17], [280, 17], [280, 193], [17, 193]][s.coverCorner];
        const m = [PAGE.w / 2 + (cc[0] - PAGE.w / 2) * s.printScale, PAGE.h / 2 + (cc[1] - PAGE.h / 2) * s.printScale];
        const [x, y] = applyH(cam.H, m);
        cover = { x, y, r: 15 * cam.pxPerMm, hue: coverHue, rot: coverRot };
      }
      const lam = job.lam ? makeLam(rl, job.lam, cam, s) : null;
      const shot = await page.evaluate(photoInPage, { png, FW, FH, PX, MARGIN, Hinv: cam.Hinv, W, H, s, cover, lam, noiseSeed, maxBytes: 245 * 1024 });
      const file = join(OUT, `${job.name}${job.lam ? '-' + job.lam : ''}.jpg`);
      writeFileSync(file, Buffer.from(shot.jpeg, 'base64'));
      const corner = s.coverCorner != null ? { missingCorner: [s.coverCorner] } : {};
      const truth = job.kind === 'lay'
        ? (s.task ? { blatt: 'legeblatt', levelId: job.def.id, slots: s.slots, ...corner } : { blatt: 'legeblatt', levelId: null, slots: [], warning: 'noTask', ...corner })
        : job.kind === 'sheet'
          ? { levelId: job.def.id, slots: s.slots, ...corner }
          : { levelId: null, slots: [] };
      truth.szene = {
        drehung: Math.round(s.rotZ), neigung: Math.round(s.tilt), kamera: Math.round(s.camDist), druck: Math.round(s.printScale * 100) / 100,
        unschaerfe: Math.round(s.blur * 100) / 100, rauschen: Math.round(shot.noise * 1000) / 1000, jpeg: shot.quality, pxProMm: Math.round(cam.pxPerMm * 100) / 100,
        schief: s.cards.filter((c) => c.crooked).map((c) => c.slot), verkehrt: s.cards.filter((c) => Math.abs(c.rot) > 90).map((c) => c.slot),
        daneben: s.loose.length,
        ...(job.kind === 'lay' ? {
          aufgabe: s.task ? { dx: Math.round(s.task.dx * 10) / 10, dy: Math.round(s.task.dy * 10) / 10, drehung: Math.round(s.task.rot * 10) / 10, druck: Math.round(s.task.scale * 100) / 100 } : null,
          aufgabenDaneben: s.extraTasks.length
        } : {}),
        ...(lam ? { laminat: lam.info } : {})
      };
      writeFileSync(file.replace(/\.jpg$/, '.json'), JSON.stringify(truth, null, 1) + '\n');
      console.log(`${job.name}${job.lam ? '-' + job.lam : ''}.jpg  ${Math.round(statSync(file).size / 1024)} KB  ${JSON.stringify(truth.szene)}`);
    }
    await browser.close();
    const big = readdirSync(OUT).filter((f) => f.endsWith('.jpg') && statSync(join(OUT, f)).size > 250 * 1024);
    if (big.length) console.warn(`Achtung, grösser als 250 KB: ${big.join(', ')}`);
    console.log(`${jobs.length} Bilder in ${OUT}`);
  } finally {
    try { process.kill(-server.pid); } catch { server.kill(); }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
