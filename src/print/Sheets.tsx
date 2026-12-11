import { CARD_MARKER, CORNER_MARKERS, levelMarker, puzzleCode } from '../core/codes';
import type { Level } from '../core/level';
import { key, type CardKind } from '../core/types';
import { BoardArt } from '../ui/Board';
import { CARD_LABEL, ICON } from '../ui/Card';
import { CARD, CARD_GRID, CARD_INSET, CARD_SHEET, CORNER, LEVEL_MARKER, PAGE, cornerCenters, puzzleLayout } from './layout';
import { Marker } from './Marker';

const COLOR: Record<CardKind, string> = { move: '#118ab2', turnL: '#ff8c42', turnR: '#7b5cd6', pick: '#ef476f' };
const INK = '#1d1a3a';

function Page({ children, label }: { children: preact.ComponentChildren; label: string }) {
  return (
    <svg class="sheet" xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} width={`${PAGE.w}mm`} height={`${PAGE.h}mm`}
      role="img" aria-label={label} font-family="Nunito, sans-serif">
      <rect width={PAGE.w} height={PAGE.h} fill="#fff" />
      {children}
    </svg>
  );
}

/** Eine Karte, wie sie ausgeschnitten wird. x/y = linke obere Ecke. */
export function PrintCard({ kind, x, y }: { kind: CardKind; x: number; y: number }) {
  const m = CARD.marker, mx = x + (CARD.w - m) / 2, my = y + CARD.panel + (CARD.h - CARD_INSET - CARD.panel - m) / 2;
  return (
    <g class="pcard" data-card={kind}>
      <rect x={x + 0.6} y={y + 0.6} width={CARD.w - 1.2} height={CARD.h - 1.2} rx="2.4" fill="#fff" />
      <path d={`M${x + 0.6} ${y + CARD.panel}V${y + 3}a2.4 2.4 0 0 1 2.4-2.4h${CARD.w - 6}a2.4 2.4 0 0 1 2.4 2.4V${y + CARD.panel}z`} fill={COLOR[kind]} />
      <svg x={x + 6} y={y + 2} width="16" height="16" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">{ICON[kind]}</svg>
      <text x={x + CARD.w / 2} y={y + 22.6} text-anchor="middle" font-size="4" font-weight="800" fill="#fff">{CARD_LABEL[kind]}</text>
      <Marker id={CARD_MARKER[kind]} x={mx} y={my} size={m} />
      <rect x={x + 0.6} y={y + 0.6} width={CARD.w - 1.2} height={CARD.h - 1.2} rx="2.4" fill="none" stroke={COLOR[kind]} stroke-width="0.6" />
      {/* Rand liegt bei 0.3–0.9 mm; der weisse Ruherand des Markers endet davor (layout.test.ts) */}
    </g>
  );
}

function Ruler({ x, y }: { x: number; y: number }) {
  return (
    <g class="ruler" stroke={INK} stroke-width="0.3">
      <line x1={x} y1={y} x2={x + 100} y2={y} />
      {Array.from({ length: 11 }, (_, i) => <line key={i} x1={x + i * 10} y1={y} x2={x + i * 10} y2={y - (i % 5 ? 2 : 4)} />)}
      <text x={x + 102} y={y + 1} font-size="3" stroke="none" fill={INK}>genau 10 cm? Dann stimmt der Druck.</text>
    </g>
  );
}

export function CardSheet() {
  const kinds = CARD_SHEET.flatMap((c) => Array(c.count).fill(c.kind) as CardKind[]);
  const gw = CARD_GRID.cols * CARD.w, gh = CARD_GRID.rows * CARD.h;
  const x0 = (PAGE.w - gw) / 2, y0 = 24;
  return (
    <Page label="Kartenbogen">
      <text x={x0} y="16" font-size="8" font-weight="800" font-family="Fredoka, Nunito, sans-serif" fill={INK}>Logikarte · Karten</text>
      <text x={x0 + gw} y="16" text-anchor="end" font-size="3.6" fill={INK}>Entlang der grauen Linien ausschneiden.</text>
      {kinds.map((k, i) => <PrintCard key={i} kind={k} x={x0 + (i % CARD_GRID.cols) * CARD.w} y={y0 + Math.floor(i / CARD_GRID.cols) * CARD.h} />)}
      <g stroke="#9a96b0" stroke-width="0.25" stroke-dasharray="1.5 1.2">
        {Array.from({ length: CARD_GRID.cols + 1 }, (_, i) => <line key={`v${i}`} x1={x0 + i * CARD.w} y1={y0 - 3} x2={x0 + i * CARD.w} y2={y0 + gh + 3} />)}
        {Array.from({ length: CARD_GRID.rows + 1 }, (_, i) => <line key={`h${i}`} x1={x0 - 3} y1={y0 + i * CARD.h} x2={x0 + gw + 3} y2={y0 + i * CARD.h} />)}
      </g>
      <Ruler x={x0} y={y0 + gh + 14} />
      <text x={x0} y={y0 + gh + 24} font-size="3.4" fill={INK}>Tipp: Auf dünnen Karton kleben, dann halten die Karten länger. Drucken mit 100 % («Tatsächliche Grösse»).</text>
    </Page>
  );
}

export function PuzzleSheet({ level }: { level: Level }) {
  const def = level.def, L = puzzleLayout(def), code = puzzleCode(def.id);
  const cs = CORNER.size;
  const corners = cornerCenters().map(([x, y]) => [x - cs / 2, y - cs / 2]);
  const b = L.board, pad = b.cell * 0.12; // Rahmen des Spielfelds: 12 von 100 Einheiten pro Zelle
  return (
    <Page label={`Rätselblatt ${code}`}>
      {corners.map(([x, y], i) => <Marker key={i} id={CORNER_MARKERS[i]} x={x} y={y} size={cs} />)}
      <rect x="30" y="12" width="34" height="24" rx="6" fill="#ffd23f" stroke={INK} stroke-width="0.8" />
      <text x="47" y="30" text-anchor="middle" font-size="15" font-weight="600" font-family="Fredoka, Nunito, sans-serif" fill={INK} class="pcode">{code}</text>
      <text x="70" y="21" font-size="8" font-weight="600" font-family="Fredoka, Nunito, sans-serif" fill={INK}>{def.title}</text>
      <foreignObject x="70" y="23" width="196" height="16">
        <p style="margin:0;font:4px/1.35 Nunito,sans-serif;color:#1d1a3a">{def.story}</p>
      </foreignObject>

      <svg x={b.x - pad} y={b.y - pad} width={b.w + 2 * pad} height={b.h + 2 * pad} viewBox={`-12 -12 ${level.w * 100 + 24} ${level.h * 100 + 24}`}>
        <BoardArt level={level} pip={{ x: level.start.x, y: level.start.y, angle: level.dir * 90 }} items={new Set(level.items.map(key))} mood="idle" hints={false} />
      </svg>

      <text x={L.legend.x} y={L.legend.y} font-size="4" font-weight="800" fill={INK}>Diese Karten darfst du legen:</text>
      {def.cards.map((k, i) => (
        <g key={k}>
          <rect x={L.legend.x + i * 18} y={L.legend.y + 3} width="15" height="15" rx="2" fill={COLOR[k]} />
          <svg x={L.legend.x + i * 18 + 2.5} y={L.legend.y + 5.5} width="10" height="10" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">{ICON[k]}</svg>
          <text x={L.legend.x + i * 18 + 7.5} y={L.legend.y + 22} text-anchor="middle" font-size="3.2" fill={INK}>{CARD_LABEL[k]}</text>
        </g>
      ))}
      <text x={L.legend.x} y={L.legend.y + 32} font-size="3.6" fill={INK}>Beste Lösung: {def.best} Karten. Schaffst du das?</text>
      <Marker id={levelMarker(def.id)} x={L.levelMarker.x} y={L.levelMarker.y} size={LEVEL_MARKER} />
      <text x={L.levelMarker.x + LEVEL_MARKER / 2} y={L.levelMarker.y + LEVEL_MARKER + 5} text-anchor="middle" font-size="3" fill="#77738f">Rätsel {code}</text>

      <text x={L.slots[0].x} y={L.slots[0].y - 4} font-size="4.4" font-weight="800" fill={INK}>Dein Programm: lege die Karten der Reihe nach</text>
      {L.slots.map((s, i) => (
        <g key={i} class="pslot">
          <rect x={s.x + 0.5} y={s.y + 0.5} width={s.w - 1} height={s.h - 1} rx="2.4" fill="#f4f1ff" stroke="#8d88b8" stroke-width="0.4" stroke-dasharray="1.6 1" />
          <text x={s.x + s.w / 2} y={s.y + s.h / 2 + 3} text-anchor="middle" font-size="9" font-weight="800" fill="#c9c5e2">{i + 1}</text>
        </g>
      ))}
      <text x={PAGE.w / 2} y={PAGE.h - 13} text-anchor="middle" font-size="3.2" fill="#77738f">Logikarte · Welt {code.split('-')[0]} · In der App das Rätsel {code} öffnen</text>
    </Page>
  );
}
