import { describe, expect, it } from 'vitest';
import { CARD_MARKER, markerGrid } from '../core/codes';
import { decodeSoft, type ArPoint, type Gray } from './aruco';

/**
 * Simulation zum weichen Lesen mit allen Kartenmarkern (M3d: fünf, 12 = hüpfen), fester Seed, reproduzierbar.
 * Synthetische Marker (5–7 px pro Zelle, leicht gedreht, alle vier Lagen) mit Gauss-Unschärfe, Rauschen,
 * Lichtverlauf, wechselndem Kontrast und einem um einige Pixel verfehlten Viereck werden mit `decodeSoft` gelesen,
 * mit denselben Schwellen wie der Scanner (`SOFT_OPTS` in scan.ts). Zwei Stufen:
 * - «normal»: Unschärfe σ 0.8–4 px, Viereck bis ±3 px daneben;
 * - «hart»:   Unschärfe σ 0.8–5.8 px, Viereck bis ±5.5 px daneben.
 * Erwartung: 0 falsche weiche Lesungen. Ein falscher Marker auf Platz 1 hat deutlich weniger Vorsprung als 0.15.
 * Der Anteil «nicht erkannt» wird berichtet (normal etwa 9 %, hart etwa 43 %) und nur grob begrenzt.
 * Ergebnisse stehen in docs/codes.md (Abschnitt Scanner, weiches Lesen).
 */
const SOFT_OPTS = { minR2: 0.75, margin: 0.15, step: 0.75 }; // wie scan.ts
const IDS = Object.values(CARD_MARKER);
const N = 1600; // Marker pro Stufe (Laufzeit unter 20 s)

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Stage { name: string; seed: number; sigma: number; err: number; maxNone: number }
const STAGES: Stage[] = [
  { name: 'normal', seed: 42, sigma: 3.2, err: 2.5, maxNone: 0.2 },
  { name: 'hart', seed: 4242, sigma: 5, err: 5, maxNone: 0.6 }
];

/** Ein unscharfer Marker im Bild (96 × 96 px, Graustufen) und das gefundene, etwas verfehlte Viereck. */
function sample(r: () => number, id: number, st: Stage): { img: Gray; quad: ArPoint[] } {
  const S = 96, c = S / 2, cell = 5 + r() * 2, ang = (r() - 0.5) * 0.12;
  let g = markerGrid(id);
  for (let k = Math.floor(r() * 4); k > 0; k--) g = g[0].map((_, i) => g.map((row) => row[i]).reverse());
  const black = 20 + r() * 80, white = black + 40 + r() * 140;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const gx = (r() - 0.5) * 2, gy = (r() - 0.5) * 2, gs = r() * 0.4; // Lichtverlauf
  const img = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let acc = 0;
    for (const oy of [0.25, 0.75]) for (const ox of [0.25, 0.75]) {
      const dx = x + ox - c, dy = y + oy - c;
      const u = (cos * dx + sin * dy) / cell + 4, v = (-sin * dx + cos * dy) / cell + 4;
      const ix = Math.floor(u), iy = Math.floor(v);
      acc += ix >= 0 && iy >= 0 && ix < 8 && iy < 8 && g[iy][ix] ? black : white;
    }
    img[y * S + x] = (acc / 4) * (1 - gs * (0.5 + 0.5 * ((x / S - 0.5) * gx + (y / S - 0.5) * gy)));
  }
  // Gauss-Unschärfe, getrennt in x und y
  const sigma = 0.8 + r() * st.sigma, rad = Math.ceil(3 * sigma), ker: number[] = [];
  for (let k = -rad; k <= rad; k++) ker.push(Math.exp(-(k * k) / (2 * sigma * sigma)));
  const ks = ker.reduce((a, b) => a + b, 0), cl = (v: number) => Math.min(S - 1, Math.max(0, v));
  const tmp = new Float32Array(S * S), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0; for (let k = -rad; k <= rad; k++) s += ker[k + rad] * img[y * S + cl(x + k)]; tmp[y * S + x] = s / ks; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0; for (let k = -rad; k <= rad; k++) s += ker[k + rad] * tmp[cl(y + k) * S + x]; out[y * S + x] = s / ks; }
  const noise = 3 + r() * 20, data = new Uint8ClampedArray(S * S);
  for (let i = 0; i < S * S; i++) data[i] = out[i] + noise * (r() + r() + r() - 1.5) * 1.4;
  const h = 4 * cell, err = 0.5 + r() * st.err;
  const quad = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([dx, dy]) => ({ x: c + cos * dx - sin * dy + (r() - 0.5) * 2 * err, y: c + sin * dx + cos * dy + (r() - 0.5) * 2 * err }));
  return { img: { width: S, height: S, data }, quad };
}

describe('Weiches Lesen mit allen Kartenmarkern (Simulation, fester Seed)', () => {
  for (const st of STAGES) {
    it(`${st.name}: ${N} Marker, 0 falsche weiche Lesungen`, () => {
      const r = rng(st.seed);
      let ok = 0, none = 0, wrong = 0, wrongFirst = 0, maxWrongLead = 0;
      const nonePer: Record<number, number> = {};
      for (let n = 0; n < N; n++) {
        const id = IDS[Math.floor(r() * IDS.length)];
        const { img, quad } = sample(r, id, st);
        // Ohne Schwellen lesen; die Entscheidung des Scanners folgt daraus (gleiche Regel wie in decodeSoft)
        const raw = decodeSoft(img, quad, IDS, { ...SOFT_OPTS, minR2: 0, margin: 0 });
        const accepted = raw && raw.r2 >= SOFT_OPTS.minR2 && raw.r2 - raw.second >= SOFT_OPTS.margin ? raw.id : null;
        if (raw && raw.id !== id) { wrongFirst++; maxWrongLead = Math.max(maxWrongLead, raw.r2 - raw.second); }
        if (accepted === null) { none++; nonePer[id] = (nonePer[id] ?? 0) + 1; } else if (accepted === id) ok++; else wrong++;
      }
      process.stdout.write(`\n[weich ${st.name}] ${N} Marker (${IDS.join(', ')}): richtig ${ok}, nicht erkannt ${none} = ${((100 * none) / N).toFixed(1)} %`
        + ` (je Marker ${IDS.map((i) => `${i}: ${nonePer[i] ?? 0}`).join(', ')}), falsch ${wrong};`
        + ` falscher Marker auf Platz 1: ${wrongFirst}, grösster Vorsprung dabei ${maxWrongLead.toFixed(3)} (Schwelle ${SOFT_OPTS.margin})\n`);
      expect(wrong, 'falsche weiche Lesungen').toBe(0);
      expect(maxWrongLead, 'Vorsprung eines falschen Erstplatzierten').toBeLessThan(SOFT_OPTS.margin);
      expect(none / N, 'Anteil nicht erkannt').toBeLessThan(st.maxNone);
    }, 60_000);
  }
});
