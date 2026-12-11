import type { Level } from '../core/level';
import { key } from '../core/types';
import { Pip } from './Pip';

export interface PipView { x: number; y: number; angle: number }
export type Mood = 'idle' | 'bump' | 'win' | 'puzzled';

const S = 100;

function Rock({ x, y }: { x: number; y: number }) {
  const cx = x * S + 50, cy = y * S + 54;
  return (
    <g>
      <ellipse cx={cx} cy={cy + 26} rx="34" ry="9" fill="rgba(0,0,0,.18)" />
      <path d={`M${cx - 36} ${cy + 22}c-4-26 10-44 30-46 22-2 40 12 40 34 0 8-4 12-10 12z`} fill="#8d89a6" />
      <path d={`M${cx - 36} ${cy + 22}c8 6 52 6 70 0 0 0-4 4-10 4H${cx - 30}z`} fill="#6c6888" />
      <path d={`M${cx - 14} ${cy - 16}c8-6 20-6 26 0`} stroke="#c9c6dc" stroke-width="6" fill="none" stroke-linecap="round" />
    </g>
  );
}

function Apple({ x, y }: { x: number; y: number }) {
  const cx = x * S + 50, cy = y * S + 54;
  return (
    <g class="apple">
      <ellipse cx={cx} cy={cy + 22} rx="18" ry="5" fill="rgba(0,0,0,.18)" />
      <path d={`M${cx} ${cy - 12}c-6-5-22-3-22 11 0 14 11 25 22 20 11 5 22-6 22-20 0-14-16-16-22-11z`} fill="#ef476f" />
      <path d={`M${cx - 12} ${cy - 4}c2-4 6-6 9-6`} stroke="#ffb3c4" stroke-width="4" fill="none" stroke-linecap="round" />
      <path d={`M${cx} ${cy - 12}c0-6 3-10 8-12`} stroke="#6b3e1f" stroke-width="4" fill="none" stroke-linecap="round" />
      <path d={`M${cx + 4} ${cy - 18}c6-8 16-6 18-2-6 6-14 6-18 2z`} fill="#3fa34d" />
    </g>
  );
}

function Star({ x, y }: { x: number; y: number }) {
  const cx = x * S + 50, cy = y * S + 50;
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 15 : 34, a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <g>
      <circle cx={cx} cy={cy} r="40" fill="#fff5c2" opacity=".75" />
      <polygon points={pts} fill="#ffd23f" stroke="#1d1a3a" stroke-width="4" stroke-linejoin="round" />
    </g>
  );
}

export interface BoardProps { level: Level; pip: PipView; items: Set<string>; mood: Mood; hints?: boolean }

/**
 * Kleine Pfeile links und rechts von Pip, in den Farben der Karten «links» (orange) und «rechts» (violett).
 * Sie drehen sich mit ihm, damit Kinder links und rechts aus Pips Sicht sehen.
 */
function TurnHints() {
  const chip = (y: number, color: string, label: string) => (
    <g class="turnhint" aria-label={label}>
      <circle cx="-2" cy={y} r="12" fill={color} stroke="#fff" stroke-width="3" />
      <path d={`M-2 ${y - Math.sign(y) * 4}v${Math.sign(y) * 8}m-4.5 ${-Math.sign(y) * 4.5}l4.5 ${Math.sign(y) * 4.5}l4.5 ${-Math.sign(y) * 4.5}`}
        stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </g>
  );
  return <g>{chip(-40, '#ff8c42', 'links')}{chip(40, '#7b5cd6', 'rechts')}</g>;
}

/** Spielfeld-Inhalt ohne äusseres SVG, damit es auch auf Druckblättern verwendet werden kann. */
export function BoardArt({ level, pip, items, mood, hints = true }: BoardProps) {
  const cells = [];
  for (let y = 0; y < level.h; y++)
    for (let x = 0; x < level.w; x++)
      cells.push(<rect key={`${x}-${y}`} x={x * S} y={y * S} width={S} height={S} fill={(x + y) % 2 ? '#86cc62' : '#93d56d'} />);
  return (
    <g>
      <rect x="-12" y="-12" width={level.w * S + 24} height={level.h * S + 24} rx="26" fill="#5fae45" />
      <g>{cells}</g>
      <circle cx={level.start.x * S + 50} cy={level.start.y * S + 50} r="38" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="4 10" stroke-linecap="round" opacity=".8" />
      <Star {...level.goal} />
      {[...level.rocks].map((k) => { const [x, y] = k.split(',').map(Number); return <Rock key={k} x={x} y={y} />; })}
      {level.items.filter((p) => items.has(key(p))).map((p) => <Apple key={key(p)} {...p} />)}
      <g class="pip" style={{ transform: `translate(${pip.x * S + 50}px, ${pip.y * S + 50}px) rotate(${pip.angle}deg)` }}>
        {hints && <TurnHints />}
        <g class={`mood ${mood}`}><Pip apples={level.items.length - items.size} /></g>
      </g>
    </g>
  );
}

export function Board(props: BoardProps) {
  const { level } = props;
  return (
    <svg class="board" viewBox={`-12 -12 ${level.w * S + 24} ${level.h * S + 24}`} role="img"
      aria-label={`Spielfeld ${level.w} mal ${level.h} Felder`}>
      <BoardArt {...props} />
    </svg>
  );
}
