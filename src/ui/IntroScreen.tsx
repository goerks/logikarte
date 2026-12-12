import { useMemo, useState } from 'preact/hooks';
import type { Intro, IntroArt } from '../content/tutorial';
import { fromCode } from '../core/cards';
import { parseLevel } from '../core/level';
import { saveIntroStep } from '../store/intro';
import type { CardKind } from '../core/types';
import { BoardArt, Splash } from './Board';
import { Card, CARD_COLOR, ICON } from './Card';
import { IconBack, IconPlay, IconSpeak } from './icons';
import { LevelScreen } from './LevelScreen';
import { Pip } from './Pip';
import { canSpeak, speak } from './speak';

const KINDS: CardKind[] = ['move', 'turnL', 'turnR', 'pick'];
const COLOR = CARD_COLOR;

/** Bild 1: Pip auf der Wiese, ein Feld Weg, dann der Stern. */
function ArtPip() {
  const level = useMemo(() => parseLevel({ id: 'bild', title: '', story: '', grid: ['S.G'], dir: 'E', cards: [], maxCards: 1, best: 0, solution: '' }), []);
  return (
    <svg viewBox="-12 -12 324 124" class="art wide" aria-hidden="true">
      <BoardArt level={level} pip={{ x: 0, y: 0, angle: 0 }} items={new Set()} mood="idle" hints={false} />
      <path d="M112 50h66m-14-14 14 14-14 14" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 14" />
    </svg>
  );
}

/** Bild 2: die vier Karten, genau wie im Spiel. */
function ArtCards() {
  return <div class="art cards4" aria-hidden="true">{KINDS.map((k) => <span key={k} class="bigcard"><Card kind={k} /></span>)}</div>;
}

/** Bild 3: eine Karte wandert in die Leiste, darunter «Los». Gerahmt und flach, damit es als Bild erkennbar ist (kein Finger). */
function ArtBar() {
  const shown: (CardKind | undefined)[] = ['move', 'move', undefined, undefined, undefined];
  return (
    <div class="art barart" aria-hidden="true">
      <div class="dropin">
        <span class="minicard"><Card kind="move" label={false} /></span>
        <svg viewBox="0 0 60 44" class="droparrow"><path d="M8 6c26 0 40 10 44 30m-10-6 10 8 6-11" fill="none" stroke="#5a5677" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </div>
      <div class="prog mock">
        <ol>
          {shown.map((c, i) => (
            <li key={i}><span class="num">{i + 1}</span>{c && <span class="slotcard"><Card kind={c} label={false} /></span>}</li>
          ))}
        </ol>
      </div>
      <span class="fakego"><IconPlay /> Los</span>
    </div>
  );
}

/** Bild 4: Legeblatt auf dem Tisch, Aufgabenkarte oben links, Karten in den Feldern, darüber das iPad mit Kamera. */
function ArtTable() {
  const cell = (x: number, y: number) => <rect key={`${x}-${y}`} x={60 + x * 12} y={78 + y * 12} width="12" height="12" fill={(x + y) % 2 ? '#86cc62' : '#93d56d'} />;
  const cells = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) cells.push(cell(x, y));
  const laid: CardKind[] = ['move', 'turnL', 'move', 'pick'];
  return (
    <svg viewBox="0 0 400 260" class="art wide" aria-hidden="true">
      <rect width="400" height="260" rx="24" fill="#e0b07a" />
      {[60, 130, 200].map((y) => <path key={y} d={`M0 ${y}H400`} stroke="#c9945c" stroke-width="3" />)}
      <g transform="rotate(-4 160 130)">
        <rect x="30" y="30" width="250" height="180" rx="6" fill="#fff" stroke="#cfc7ab" stroke-width="2" />
        <rect x="44" y="50" width="80" height="94" rx="6" fill="#fffbea" stroke="#8d88b8" stroke-width="2" stroke-dasharray="6 4" />
        <g transform="rotate(3 84 97)">
          <rect x="50" y="56" width="68" height="82" rx="4" fill="#fff" stroke="#1d1a3a" stroke-width="1.5" />
          <rect x="56" y="61" width="20" height="12" rx="3" fill="#ffd23f" stroke="#1d1a3a" stroke-width="1.2" />
          {cells}
          <polygon points="102,85 104,90 109,90 105,93 107,98 102,95 97,98 99,93 95,90 100,90" fill="#ffd23f" stroke="#1d1a3a" stroke-width="1" />
        </g>
        {/* 15 Felder wie auf dem echten Legeblatt */}
        {Array.from({ length: 15 }, (_, i) => (
          <rect key={i} x={138 + (i % 5) * 26} y={50 + Math.floor(i / 5) * 33} width="23" height="30" rx="4" fill="#f4f1ff" stroke="#8d88b8" stroke-width="1.5" stroke-dasharray="4 3" />
        ))}
        {laid.map((k, i) => (
          <g key={i} transform={`translate(${138 + i * 26} 50) rotate(${[-4, 3, -2, 5][i]} 11.5 15)`}>
            <rect width="23" height="30" rx="4" fill={COLOR[k]} />
            <svg x="3" y="4" width="17" height="17" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">{ICON[k]}</svg>
          </g>
        ))}
      </g>
      <g transform="rotate(8 330 140)">
        <rect x="270" y="70" width="120" height="164" rx="18" fill="#1d1a3a" />
        <rect x="280" y="82" width="100" height="140" rx="8" fill="#2f2b5a" />
        <circle cx="330" cy="152" r="30" fill="#fff" />
        <g transform="translate(312 134) scale(1.5)" fill="none" stroke="#1d1a3a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3L9 4.5h6L16.5 7h3A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" /><circle cx="12" cy="13.5" r="3.8" />
        </g>
      </g>
    </svg>
  );
}

/** Abschluss: Pip auf dem Stern. */
function ArtDone() {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 26 : 58, a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox="-70 -70 140 140" class="art donepip" aria-hidden="true">
      <circle r="66" fill="#fff5c2" />
      <polygon points={pts} fill="#ffd23f" stroke="#1d1a3a" stroke-width="4" stroke-linejoin="round" />
      <g transform="rotate(-90) scale(.8)"><g class="mood win"><Pip apples={1} /></g></g>
    </svg>
  );
}

/** Kleines Bild-Spielfeld (eine Reihe) aus einem Raster, Pip blickt nach Osten. */
function useRow(row: string) {
  return useMemo(() => parseLevel({ id: 'bild', title: '', story: '', grid: [row], dir: 'E', cards: [], maxCards: 1, best: 0, solution: '' }), [row]);
}

/** Gestrichelter Bogenpfeil von Feld 0 nach Feld 2 (über Feld 1). */
function Arc() {
  return (
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M62 22Q150-62 236 18" stroke="#fff" stroke-width="14" />
      <path d="M228-7l8 25-25-6" stroke="#fff" stroke-width="14" />
      <path d="M62 22Q150-62 236 18" stroke="#1d1a3a" stroke-width="6" stroke-dasharray="10 9" />
      <path d="M228-7l8 25-25-6" stroke="#1d1a3a" stroke-width="6" />
    </g>
  );
}

/** Pip als «Geist» dort, wo er landet. */
const Ghost = ({ x }: { x: number }) => <g transform={`translate(${x * 100 + 50} 50)`} opacity=".6"><Pip /></g>;

/** Hüpfen 1: Hüpf-Karte, daneben springt Pip im Bogen über einen Stein und über Wasser auf die Wiese. */
function ArtJump() {
  const rock = useRow('S#.G'), water = useRow('S~.G');
  const row = (level: typeof rock, y: number) => (
    <g transform={`translate(0 ${y})`}>
      <BoardArt level={level} pip={{ x: 0, y: 0, angle: 0 }} items={new Set()} mood="idle" hints={false} />
      <Ghost x={2} />
      <Arc />
    </g>
  );
  return (
    <div class="art jumpart" aria-hidden="true">
      <span class="bigcard"><Card kind="jump" /></span>
      <svg viewBox="-12 -40 424 302" class="jumprows">{row(rock, 0)}{row(water, 150)}</svg>
    </div>
  );
}

/** Hüpfen 2: links Platsch im Wasser (falsch), rechts Sprung über den Apfel, der Apfel bleibt liegen (geht). */
function ArtLand() {
  const wet = useRow('S.~G'), apple = useRow('Sa.G');
  const mark = (ok: boolean) => ok
    ? <g transform="translate(200 150)"><circle r="26" fill="#06a77d" /><path d="M-12 0l8 9 15-17" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round" /></g>
    : <g transform="translate(200 150)"><circle r="26" fill="#e23b3b" /><path d="M-9-9 9 9M9-9-9 9" stroke="#fff" stroke-width="7" stroke-linecap="round" /></g>;
  return (
    <div class="art landart" aria-hidden="true">
      <svg viewBox="-12 -64 424 244">
        <BoardArt level={wet} pip={{ x: 0, y: 0, angle: 0 }} items={new Set()} mood="idle" hints={false} />
        <Arc />
        <Splash at={{ x: 2, y: 0 }} />
        <circle cx="250" cy="50" r="46" fill="none" stroke="#e23b3b" stroke-width="7" />
        <text x="330" y="-28" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-weight="600" font-size="30" fill="#1d1a3a" stroke="#fff" stroke-width="6" paint-order="stroke">platsch!</text>
        {mark(false)}
      </svg>
      <svg viewBox="-12 -64 424 244">
        <BoardArt level={apple} pip={{ x: 0, y: 0, angle: 0 }} items={new Set(['1,0'])} mood="idle" hints={false} />
        <Ghost x={2} />
        <Arc />
        {mark(true)}
      </svg>
    </div>
  );
}

const ART: Record<IntroArt, () => preact.JSX.Element> = { pip: ArtPip, cards: ArtCards, bar: ArtBar, table: ArtTable, jump: ArtJump, land: ArtLand };

interface Props {
  intro: Intro;
  /** Schritt beim Öffnen (z.B. nach Neuladen aus der Sitzung). */
  start?: number;
  /** Knopf am Ende (Vorgabe «Zur Weltkarte»; bei der Einführung einer Welt geht es ins Rätsel). */
  doneLabel?: string;
  onDone(): void;
}

/**
 * Einführung (beim ersten Start und über «Anleitung» auf der Weltkarte):
 * Bilderseiten, geführte Übungen, Abschluss. Jederzeit «Überspringen». Inhalt kommt als Daten (src/content/tutorial.ts).
 */
export function IntroScreen({ intro, start = 0, doneLabel = 'Zur Weltkarte', onDone }: Props) {
  const { pages, exercises } = intro;
  const levels = useMemo(() => exercises.map((e) => parseLevel(e.level)), [intro]);
  const total = pages.length + exercises.length + 1;
  const [step, setStepState] = useState(() => Math.min(start, total - 1));
  // Schritt sofort für die laufende Sitzung merken (nicht erst im Effekt): Neuladen beginnt nicht wieder bei Seite 1.
  const setStep = (n: number) => { const to = Math.max(0, Math.min(n, total - 1)); saveIntroStep(intro.id, to); setStepState(to); };
  const next = () => setStep(step + 1);

  const dots = (
    <span class="introdots" aria-label={`Schritt ${step + 1} von ${total}`}>
      {Array.from({ length: total }, (_, i) => <i key={i} class={i === step ? 'on' : i < step ? 'done' : ''} />)}
    </span>
  );

  if (step >= pages.length && step < pages.length + exercises.length) {
    const n = step - pages.length, ex = exercises[n];
    return (
      <LevelScreen key={n} level={levels[n]} index={n} total={exercises.length} best={0}
        guide={{ steps: fromCode(ex.level.solution), notes: ex.notes, winTitle: ex.winTitle, winText: ex.winText, onSkip: onDone }}
        onBack={onDone} onWin={() => {}} onNext={next} />
    );
  }

  const done = step === total - 1;
  const page = pages[step];
  const text = done ? intro.doneText : page.text;
  const Art = done ? ArtDone : ART[page.art];
  return (
    <div class="intro">
      <header class="bar">
        {step > 0 && !done
          ? <button class="round ghost" onClick={() => setStep(step - 1)} aria-label="Zurück"><IconBack /></button>
          : <span class="barspace" />}
        <div class="title">
          <small>Anleitung</small>
          <h1>{done ? 'Geschafft!' : page.title}</h1>
        </div>
        {dots}
        {!done && <button class="skip" onClick={onDone}>Überspringen</button>}
      </header>
      <main class={`introbody${done ? ' done' : ''}`}>
        <div class="artwrap"><Art /></div>
        <div class="introtext">
          <div class="story bubble big">
            <p>{text}</p>
            {canSpeak && <button class="round soft" onClick={() => speak(text)} aria-label="Vorlesen"><IconSpeak /></button>}
          </div>
          {done
            ? <button class="go" onClick={onDone}>{doneLabel} <IconPlay /></button>
            : <button class="go" onClick={next}>Weiter <IconPlay /></button>}
        </div>
      </main>
    </div>
  );
}
