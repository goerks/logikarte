import { CARD_MARKER, CORNER_MARKERS, LAY_CORNER_MARKERS, levelMarker, puzzleCode } from '../core/codes';
import type { Level } from '../core/level';
import { supplyOf } from '../core/supply';
import { key, type CardKind } from '../core/types';
import { BoardArt } from '../ui/Board';
import { CARD_COLOR, CARD_LABEL, ICON } from '../ui/Card';
import { CARD, CARD_GRID, CARD_INSET, CARD_SHEET, CORNER, LEVEL_MARKER, PAGE, TASK_CARD, TASK_MARKER, cornerCenters, layBoardLayout, puzzleLayout, taskCardSlots } from './layout';
import { Marker } from './Marker';

const COLOR = CARD_COLOR;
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
      <g class="cutlines" stroke="#9a96b0" stroke-width="0.25" stroke-dasharray="1.5 1.2">
        {Array.from({ length: CARD_GRID.cols + 1 }, (_, i) => <line key={`v${i}`} x1={x0 + i * CARD.w} y1={y0 - 3} x2={x0 + i * CARD.w} y2={y0 + gh + 3} />)}
        {Array.from({ length: CARD_GRID.rows + 1 }, (_, i) => <line key={`h${i}`} x1={x0 - 3} y1={y0 + i * CARD.h} x2={x0 + gw + 3} y2={y0 + i * CARD.h} />)}
      </g>
      <Ruler x={x0} y={y0 + gh + 14} />
      <text x={x0} y={y0 + gh + 24} font-size="3.4" fill={INK}>Tipp: Auf dünnen Karton kleben, dann halten die Karten länger. Drucken mit 100 % («Tatsächliche Grösse»).</text>
    </Page>
  );
}

/** Altes Rätselblatt (bis M3, Ecken 0–3). Wird nicht mehr angeboten, nur noch unter #drucken/alt für den Korpus. */
export function PuzzleSheet({ level }: { level: Level }) {
  const def = level.def, L = puzzleLayout(def), code = puzzleCode(def.id);
  const cs = CORNER.size;
  const corners = cornerCenters().map(([x, y]) => [x - cs / 2, y - cs / 2]);
  const sup = supplyOf(def);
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
      {def.cards.map((k, i) => {
        // Bis 4 Karten 18 mm Abstand; mit 5 Karten (ab Welt 2) enger, damit nichts in den Rätselmarker ragt
        const step = Math.min(18, (L.legend.w - 1) / def.cards.length), s = Math.min(15, step - 2.6), x = L.legend.x + i * step;
        return (
          <g key={k}>
            <rect x={x} y={L.legend.y + 3} width={s} height={s} rx="2" fill={COLOR[k]} />
            <svg x={x + s / 6} y={L.legend.y + 3 + s / 6} width={(s * 2) / 3} height={(s * 2) / 3} viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">{ICON[k]}</svg>
            <text x={x + s / 2} y={L.legend.y + 22} text-anchor="middle" font-size="3.2" fill={INK}>{CARD_LABEL[k]}</text>
            {/* Vorrat (M3e) in eigener Zeile unter dem Wort: neben dem Kärtchen ist bei 5 Karten kein Platz */}
            {Number.isFinite(sup[k]) && <text x={x + s / 2} y={L.legend.y + 26.6} text-anchor="middle" font-size="3.6" font-weight="800" fill={INK} class="psupply">{sup[k]}×</text>}
          </g>
        );
      })}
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

const FREDOKA = 'Fredoka, Nunito, sans-serif';
const SOFT = '#77738f';

/** Kurze Aufgabe für das Kind, aus dem Rätsel abgeleitet (die Geschichte ist für die Karte zu lang). */
export function taskGoal(level: Level): string {
  const n = level.items.length;
  if (!n) return 'Bringe Pip zum Stern.';
  return n === 1 ? 'Hole den Apfel und bringe Pip zum Stern.' : 'Hole die Äpfel und bringe Pip zum Stern.';
}

/**
 * Erlaubte Karten als kleine farbige Kärtchen mit Symbol und Wort.
 * Vorrat (M3e): weisses Schild «4×» an der oberen rechten Ecke, wie die Zahl auf dem Kartenknopf in der App.
 */
function AllowedCards({ cards, supply, x, y, size, gap }: { cards: CardKind[]; supply: Record<CardKind, number>; x: number; y: number; size: number; gap: number }) {
  const s = size, icon = s * 0.68, pw = 6.4, ph = 4.4;
  return (
    <g class="allowed">
      {cards.map((k, i) => {
        const cx = x + i * (s + gap), n = supply[k];
        return (
          <g key={k} data-card={k}>
            <rect x={cx} y={y} width={s} height={s} rx={s * 0.16} fill={COLOR[k]} />
            <svg x={cx + (s - icon) / 2} y={y + (s - icon) / 2} width={icon} height={icon} viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">{ICON[k]}</svg>
            <text x={cx + s / 2} y={y + s + 3.4} text-anchor="middle" font-size="2.9" font-weight="700" fill={INK}>{CARD_LABEL[k]}</text>
            {Number.isFinite(n) && (
              <g class="psupply">
                <rect x={cx + s + 0.2 - pw / 2} y={y + 0.6 - ph / 2} width={pw} height={ph} rx={ph / 2} fill="#fff" stroke={INK} stroke-width="0.45" />
                <text x={cx + s + 0.2} y={y + 0.6 + 1.1} text-anchor="middle" font-size="3.1" font-weight="800" fill={INK}>{n}×</text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

/**
 * Aufgabenkarte (99 × 105 mm) in eigenen Koordinaten (0/0 = linke obere Ecke der Karte).
 * Inhalt hält 8 mm Abstand zu den Kartenkanten, damit am Blattrand nichts abgeschnitten wird;
 * nur der Rätselmarker sitzt an TASK_MARKER (layout.ts).
 */
export function TaskCard({ level, x, y }: { level: Level; x: number; y: number }) {
  const def = level.def, code = puzzleCode(def.id);
  const m = 8, inner = TASK_CARD.w - 2 * m;
  // Spielfeld: Fläche y 31–67 mm, Rahmen 12 % einer Zelle pro Seite
  const area = { y: 31, h: 36 };
  const cell = Math.min(inner / (level.w + 0.24), area.h / (level.h + 0.24), 12);
  const bw = cell * (level.w + 0.24), bh = cell * (level.h + 0.24);
  const titleSize = Math.min(6, 52 / (def.title.length * 0.52));
  const mk = TASK_MARKER;
  return (
    <svg class="taskcard" data-task={def.id} x={x} y={y} width={TASK_CARD.w} height={TASK_CARD.h} viewBox={`0 0 ${TASK_CARD.w} ${TASK_CARD.h}`} overflow="visible">
      <rect x={m} y={m} width="25" height="15" rx="4" fill="#ffd23f" stroke={INK} stroke-width="0.7" />
      <text x={m + 12.5} y={m + 11.4} text-anchor="middle" font-size="11.5" font-weight="600" font-family={FREDOKA} fill={INK} class="pcode">{code}</text>
      <text x={m + 29} y={m + 6.4} font-size="3" font-weight="700" fill={SOFT}>Aufgabe {code}</text>
      <text x={m + 29} y={m + 13.2} font-size={titleSize.toFixed(2)} font-weight="600" font-family={FREDOKA} fill={INK} class="ptitle">{def.title}</text>
      <text x={m} y={28} font-size="3.8" font-weight="700" fill={INK} class="pgoal">{taskGoal(level)}</text>

      <svg x={(TASK_CARD.w - bw) / 2} y={area.y + (area.h - bh) / 2} width={bw} height={bh} viewBox={`-12 -12 ${level.w * 100 + 24} ${level.h * 100 + 24}`}>
        <BoardArt level={level} pip={{ x: level.start.x, y: level.start.y, angle: level.dir * 90 }} items={new Set(level.items.map(key))} mood="idle" hints={false} />
      </svg>

      <text x={m} y={72.6} font-size="3.3" font-weight="800" fill={INK}>Diese Karten darfst du legen:</text>
      <AllowedCards cards={def.cards} supply={supplyOf(def)} x={m} y={75.5} size={9} gap={4.4} />
      <text x={m} y={95} font-size="3.9" font-weight="800" fill={INK} class="pmax">höchstens {def.maxCards} Karten</text>

      {/* Code über dem Marker statt darunter: unter dem Marker wäre er in der unteren Reihe am Blattrand abgeschnitten */}
      <text x={mk.x + mk.w / 2} y={mk.y - 2.6} text-anchor="middle" font-size="3" font-weight="700" fill={SOFT} class="pmarkcode">{code}</text>
      <Marker id={levelMarker(def.id)} x={mk.x} y={mk.y} size={mk.w} />
    </svg>
  );
}

/** Aufgabenbogen: bis 6 Aufgabenkarten (3 × 2) mit Schneidlinien. */
export function TaskSheet({ levels, n }: { levels: Level[]; n: number }) {
  if (levels.length > TASK_CARD.cols * TASK_CARD.rows) throw new Error('Höchstens 6 Aufgaben pro Blatt');
  const slots = taskCardSlots();
  return (
    <Page label={`Aufgabenbogen ${n}`}>
      {levels.map((l, i) => <TaskCard key={l.def.id} level={l} x={slots[i].x} y={slots[i].y} />)}
      <g class="cutlines" stroke="#9a96b0" stroke-width="0.3" stroke-dasharray="2 1.4">
        {Array.from({ length: TASK_CARD.cols - 1 }, (_, i) => <line key={`v${i}`} x1={(i + 1) * TASK_CARD.w} y1="0" x2={(i + 1) * TASK_CARD.w} y2={PAGE.h} />)}
        {Array.from({ length: TASK_CARD.rows - 1 }, (_, i) => <line key={`h${i}`} x1="0" y1={(i + 1) * TASK_CARD.h} x2={PAGE.w} y2={(i + 1) * TASK_CARD.h} />)}
      </g>
      {/* Scheren mindestens 8 mm vom Blattrand (sonst im unbedruckbaren Rand) */}
      <Scissors x={TASK_CARD.w - 2.6} y={8} />
      <Scissors x={8} y={TASK_CARD.h - 2.6} rot={-90} />
    </Page>
  );
}

/** Kleine Schere auf der Schneidlinie. */
function Scissors({ x, y, rot = 90 }: { x: number; y: number; rot?: number }) {
  return (
    <g class="scissors" transform={`translate(${x + 2.6} ${y + 2.6}) rotate(${rot}) scale(0.22)`} fill="none" stroke="#9a96b0" stroke-width="2.4" stroke-linecap="round">
      <rect x="-12" y="-12" width="24" height="24" fill="#fff" stroke="none" />
      <circle cx="-6" cy="7" r="4" /><circle cx="6" cy="7" r="4" />
      <path d="M-3.5 4 7-10M3.5 4-7-10" />
    </g>
  );
}

/** Kleine Bildanleitung auf dem Legeblatt: drei Schritte. Keine Marker-ähnlichen Flächen (Kamera). */
function LayGuide({ x, y }: { x: number; y: number }) {
  const step = (i: number, title: string, art: preact.JSX.Element) => (
    <g key={i} transform={`translate(${x + i * 80} ${y})`}>
      <rect width="70" height="30" rx="5" fill="#fff8db" stroke="#ece5cf" stroke-width="0.5" />
      <circle cx="7" cy="7" r="4.4" fill="#ffd23f" stroke={INK} stroke-width="0.5" />
      <text x="7" y="8.6" text-anchor="middle" font-size="4.6" font-weight="600" font-family={FREDOKA} fill={INK}>{i + 1}</text>
      <text x="14" y="8.6" font-size="4" font-weight="800" fill={INK}>{title}</text>
      <g transform="translate(14 12)">{art}</g>
      {i < 2 && <path d="M73 15h5m-2.2-2.4 2.4 2.4-2.4 2.4" stroke={SOFT} stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round" />}
    </g>
  );
  const mini = (k: CardKind, cx: number, cy: number, r = 0) => (
    <g transform={`translate(${cx} ${cy}) rotate(${r})`}>
      <rect x="-3.6" y="-4.6" width="7.2" height="9.2" rx="1" fill={COLOR[k]} />
      <svg x="-2.6" y="-3.4" width="5.2" height="5.2" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">{ICON[k]}</svg>
    </g>
  );
  const miniSheet = <rect x="0" y="0" width="42" height="15" rx="1.2" fill="#fff" stroke="#cfc7ab" stroke-width="0.4" />;
  const miniSlots = [0, 1, 2, 3].map((i) => <rect key={i} x={17 + i * 6} y="2.5" width="5.2" height="6.6" rx="0.6" fill="#f4f1ff" stroke="#8d88b8" stroke-width="0.3" stroke-dasharray="0.8 0.5" />);
  const miniTask = (
    <g>
      <rect x="2" y="2" width="13" height="11.6" rx="1" fill="none" stroke="#8d88b8" stroke-width="0.4" stroke-dasharray="1 0.7" />
      <rect x="3.6" y="3" width="10" height="10.6" rx="0.8" fill="#fff" stroke={INK} stroke-width="0.35" />
      <rect x="4.6" y="4" width="3.6" height="2.4" rx="0.5" fill="#ffd23f" />
      <rect x="4.6" y="7.4" width="8" height="4.6" fill="#93d56d" />
    </g>
  );
  return (
    <g class="layguide">
      {step(0, 'Aufgabe hinlegen', (
        <g>
          {miniSheet}
          <g transform="rotate(-8 8.6 8.3)">{miniTask}</g>
          {miniSlots}
        </g>
      ))}
      {step(1, 'Karten legen', (
        <g>
          {miniSheet}
          {miniTask}
          {miniSlots}
          <g transform="translate(19.6 5.8) scale(0.66)">{mini('move', 0, 0)}</g>
          <g transform="translate(25.6 5.8) scale(0.66)">{mini('turnL', 0, 0)}</g>
          {mini('move', 33, 10.5, -12)}
        </g>
      ))}
      {step(2, 'Foto machen', (
        <g>
          <rect x="6" y="-1" width="30" height="17" rx="2.4" fill={INK} />
          <rect x="8" y="1" width="26" height="13" rx="1" fill="#2f2b5a" />
          <circle cx="21" cy="7.5" r="4.6" fill="#fff" />
          <g transform="translate(17.4 3.9) scale(0.3)" fill="none" stroke={INK} stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3L9 4.5h6L16.5 7h3A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" /><circle cx="12" cy="13.5" r="3.8" />
          </g>
        </g>
      ))}
    </g>
  );
}

/** Legeblatt (A4 quer): Eckmarker 4–7, Aufgabenfeld, 15 Felder, Bildanleitung. Für alle Aufgaben gleich. */
export function LayBoardSheet() {
  const L = layBoardLayout(), cs = CORNER.size, t = L.taskField;
  const corners = cornerCenters().map(([x, y]) => [x - cs / 2, y - cs / 2]);
  return (
    <Page label="Legeblatt">
      {corners.map(([x, y], i) => <Marker key={i} id={LAY_CORNER_MARKERS[i]} x={x} y={y} size={cs} />)}
      <text x="32" y="21" font-size="10" font-weight="600" font-family={FREDOKA} fill={INK}>Legeblatt</text>
      <text x="32" y="29" font-size="4" fill={SOFT}>Für jede Aufgabe dasselbe Blatt. Aufgabenkarte oben links, deine Karten rechts der Reihe nach.</text>

      <text x={t.x} y={t.y - 3.4} font-size="4.4" font-weight="800" fill={INK}>Hier liegt die Aufgabe</text>
      <g class="ptask">
        <rect x={t.x} y={t.y} width={t.w} height={t.h} rx="4" fill="#fffbea" stroke="#8d88b8" stroke-width="0.6" stroke-dasharray="3 2" />
        <text x={t.x + t.w / 2} y={t.y + t.h / 2 - 2} text-anchor="middle" font-size="7" font-weight="600" font-family={FREDOKA} fill="#c9c5e2">Aufgabe</text>
        <text x={t.x + t.w / 2} y={t.y + t.h / 2 + 6} text-anchor="middle" font-size="7" font-weight="600" font-family={FREDOKA} fill="#c9c5e2">hier hinlegen</text>
      </g>

      <text x={L.slots[0].x} y={L.slots[0].y - 4} font-size="4.4" font-weight="800" fill={INK}>Dein Programm: lege die Karten der Reihe nach</text>
      {L.slots.map((s, i) => (
        <g key={i} class="pslot" data-slot={i}>
          <rect x={s.x + 0.5} y={s.y + 0.5} width={s.w - 1} height={s.h - 1} rx="2.4" fill="#f4f1ff" stroke="#8d88b8" stroke-width="0.4" stroke-dasharray="1.6 1" />
          <text x={s.x + s.w / 2} y={s.y + s.h / 2 + 3} text-anchor="middle" font-size="9" font-weight="800" fill="#c9c5e2">{i + 1}</text>
        </g>
      ))}

      <LayGuide x={38} y={164} />
    </Page>
  );
}
