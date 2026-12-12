import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { cardsToProgram } from '../core/cards';
import { puzzleCode } from '../core/codes';
import { simulate, type Ev } from '../core/interpreter';
import { inside, type Level } from '../core/level';
import { remaining } from '../core/supply';
import { DX, DY, key, type CardKind, type Pos } from '../core/types';
import { Board, type BoardFx, type Mood, type PipView } from './Board';
import { Card, CARD_LABEL, CARD_NAME } from './Card';
import { IconBack, IconCamera, IconClear, IconPlay, IconRetry, IconSpeak, IconUndo, Stars } from './icons';
import { Finger } from './Finger';
import { Pip } from './Pip';
import { canSpeak, speak } from './speak';

type Phase = 'edit' | 'running' | 'bump' | 'end' | 'limit' | 'win';
/** Was beim Anhalten passiert ist (für den Hinweis): Laufen gegen Rand/Stein/Wasser oder misslungener Sprung. */
type Stop = 'edge' | 'rock' | 'water' | 'jumpEdge' | 'jumpRock' | 'splash';
type Done = Extract<Ev, { t: 'done' }>;

const STEP_MS = 620;
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Geführter Ablauf (Einführung): Finger und Leuchten zeigen den nächsten Knopf, andere Knöpfe sind gedämpft. */
export interface Guide {
  /** Erwartete Kartenfolge; danach kommt «Los». */
  steps: CardKind[];
  /** Zusätzlicher Satz vor einem Schritt (Index in steps), z.B. zu links und rechts. */
  notes?: Partial<Record<number, string>>;
  /** Jubel nach dem Ziel: Überschrift und Satz. */
  winTitle: string;
  winText: string;
  onSkip(): void;
}

type Target = { t: 'card'; k: CardKind } | { t: 'slot'; i: number } | { t: 'go' } | null;

interface Props {
  level: Level; index: number; total: number; best: number;
  /** Karten von aussen (z.B. aus dem Foto); ersetzen die Leiste beim Öffnen. */
  initialCards?: CardKind[];
  /** Mit initialCards: Pip läuft sofort los. */
  autoRun?: boolean;
  onBack(): void; onNext?: () => void; onWin(stars: number): void; onPhoto?: () => void;
  /** Letztes Rätsel einer Welt: Überschrift und Satz im Sieg-Fenster (z.B. «Welt 2 geschafft!»), von der App je nach Fortschritt. */
  ending?: { title: string; text: string };
  /** Weg zurück zur Erklärung der neuen Karte dieser Welt (Welt 2: hüpfen). */
  help?: { label: string; card: CardKind; onOpen(): void };
  /** Nur in der Einführung: geführte Übung statt freies Rätsel (ohne Code, ohne Sterne). */
  guide?: Guide;
}

export function LevelScreen({ level, index, total, best, initialCards, autoRun, onBack, onNext, onWin, onPhoto, guide, ending, help }: Props) {
  const def = level.def;
  const startPip = (): PipView => ({ x: level.start.x, y: level.start.y, angle: level.dir * 90 });
  const [cards, setCards] = useState<CardKind[]>([]);
  const [phase, setPhase] = useState<Phase>('edit');
  const [pip, setPip] = useState<PipView>(startPip);
  const [items, setItems] = useState(() => new Set(level.items.map(key)));
  const [active, setActive] = useState<number | null>(null);
  const [errAt, setErrAt] = useState<number | null>(null);
  const [mood, setMood] = useState<Mood>('idle');
  const [done, setDone] = useState<Done | null>(null);
  const [stop, setStop] = useState<Stop>('rock');
  const [missPick, setMissPick] = useState<number | null>(null);
  // Pip ist über einen Apfel gehüpft (der Apfel bleibt liegen): Hinweis, falls am Ende ein Apfel fehlt
  const [hopApple, setHopApple] = useState<number | null>(null);
  const [fx, setFx] = useState<BoardFx>(null);
  // Übung geschafft: das Jubel-Fenster kommt kurz nach der Landung, damit man Pip auf dem Stern sieht
  const [cheer, setCheer] = useState(false);
  // Aufgebrauchte Kartenart angetippt (M3e): Hinweis, bis die Leiste sich ändert
  const [empty, setEmpty] = useState<CardKind | null>(null);
  const timer = useRef<number | undefined>(undefined);
  // Zwischenschritte eines Sprungs (Flug, Platsch, zurück); werden mit reset abgebrochen
  const subs = useRef<number[]>([]);
  const later = (ms: number, f: () => void) => { subs.current.push(window.setTimeout(f, ms)); };
  const pipRef = useRef(pip);
  pipRef.current = pip;

  const stars = cards.length <= def.best ? 3 : 2;

  const reset = () => {
    clearTimeout(timer.current);
    subs.current.forEach(clearTimeout); subs.current = [];
    setPip(startPip()); setItems(new Set(level.items.map(key)));
    setActive(null); setErrAt(null); setMissPick(null); setHopApple(null); setFx(null); setCheer(false); setEmpty(null); setMood('idle'); setDone(null); setPhase('edit');
  };

  // Level wechselt: alles zurück auf Anfang (oder auf die Karten aus dem Foto).
  useEffect(() => {
    const given = (initialCards ?? []).slice(0, def.maxCards);
    setCards(given);
    reset();
    if (autoRun && given.length) play(given);
    return () => { clearTimeout(timer.current); subs.current.forEach(clearTimeout); };
  }, [level, initialCards]);

  useEffect(() => {
    if (!(guide && phase === 'win')) return;
    const t = window.setTimeout(() => setCheer(true), reduced() ? 300 : 900);
    return () => clearTimeout(t);
  }, [guide, phase]);

  // Restzahl je Kartenart (M3e): Infinity bei unbegrenzt (dann ohne Zahl)
  const rest = useMemo(() => remaining(def, cards), [def, cards]);
  const edit = (next: CardKind[]) => { if (phase !== 'edit') reset(); setEmpty(null); setCards(next); };
  const add = (k: CardKind) => {
    if (phase === 'running' || cards.length >= def.maxCards) return;
    if (rest[k] <= 0) { if (phase !== 'edit') reset(); setEmpty(k); return; }
    edit([...cards, k]);
  };
  const removeAt = (i: number) => { if (phase === 'running') return; edit(cards.filter((_, j) => j !== i)); };

  const play = (list: CardKind[] = cards) => {
    if (!list.length || phase === 'running') return;
    reset();
    const { events } = simulate(level, cardsToProgram(list));
    setPhase('running');
    const calm = reduced(), ms = calm ? 260 : STEP_MS;
    // Sprungdauer passt zu .pip.jumping in styles.css
    const fly = calm ? 200 : 700;
    let i = 0, miss: number | null = null, hops = 0, hopMiss: number | null = null;
    const left = new Set(level.items.map(key));
    let wait = ms;
    const at = (p: Pos) => setPip((v) => ({ ...v, x: p.x, y: p.y, hop: undefined }));
    const hopTo = (p: Pos) => { hops++; setPip((v) => ({ ...v, x: p.x, y: p.y, hop: hops })); };
    const tick = () => {
      const ev = events[i++];
      if (!ev) return;
      if (ev.t !== 'done') setActive(ev.src ?? null);
      wait = ms;
      switch (ev.t) {
        case 'move': at(ev.to); setMood('idle'); break;
        case 'turn': setPip((p) => ({ ...p, angle: p.angle + ev.delta * 90, hop: undefined })); break;
        case 'jump':
          hopTo(ev.to); setMood('idle');
          if (left.has(key(ev.over)) && hopMiss === null && ev.src !== undefined) { hopMiss = ev.src; setHopApple(hopMiss); }
          wait = fly + 150;
          break;
        case 'splash':
          // Flug ins Wasser, Platsch: Pip bleibt nass im Wasser stehen (Ringe um ihn), bis «Pip zurück».
          // Für das Programm steht er wieder auf dem Feld davor; die Bühne zeigt bis dahin, wo er gelandet ist.
          hopTo(ev.to); setErrAt(ev.src ?? null); setStop('splash');
          later(fly, () => { setFx({ kind: 'splash', at: ev.to, n: hops }); setMood('wet'); });
          wait = fly + (calm ? 100 : 500);
          break;
        case 'pick':
          if (ev.ok) { left.delete(key(ev.at)); setItems((s) => { const n = new Set(s); n.delete(key(ev.at)); return n; }); }
          setMood(ev.ok ? 'idle' : 'puzzled');
          if (!ev.ok && miss === null && ev.src !== undefined) { miss = ev.src; setMissPick(miss); }
          break;
        case 'bump': {
          setErrAt(ev.src ?? null);
          if (ev.jump) {
            // Sprung auf einen Stein oder über den Rand: Pip hebt ab, prallt zurück und bleibt, wo er war
            const { from, over, to, edge } = ev.jump;
            setStop(edge ? 'jumpEdge' : 'jumpRock');
            hopTo(inside(level, over) && !edge ? over : { x: from.x + (to.x - from.x) * 0.2, y: from.y + (to.y - from.y) * 0.2 });
            later(fly * 0.55, () => { at(from); setMood('bump'); });
            wait = fly + 300;
          } else {
            const p = pipRef.current, d = (((p.angle / 90) % 4) + 4) % 4, n = { x: p.x + DX[d], y: p.y + DY[d] };
            setStop(!inside(level, n) ? 'edge' : level.water.has(key(n)) ? 'water' : 'rock');
            setMood('bump');
          }
          break;
        }
        case 'done':
          // Zwischenschritte der Sprünge sind hier alle gelaufen (wait wartet auf sie): Liste leeren
          subs.current.forEach(clearTimeout); subs.current = [];
          setActive(null); setDone(ev); setPhase(ev.outcome);
          if (ev.outcome === 'end' && ev.itemsLeft && (miss ?? hopMiss) !== null) setErrAt(miss ?? hopMiss);
          if (ev.outcome === 'win') { setMood('win'); onWin(list.length <= def.best ? 3 : 2); }
          return;
      }
      timer.current = window.setTimeout(tick, wait);
    };
    timer.current = window.setTimeout(tick, 250);
  };

  const emptyText = empty && `Keine ${CARD_NAME[empty]} mehr übrig. Nimm eine aus der Leiste weg, wenn du sie woanders brauchst.`;

  const hint = useMemo(() => {
    if (emptyText && phase === 'edit') return emptyText;
    switch (phase) {
      case 'running': return 'Pip läuft …';
      case 'bump': {
        const n = (errAt ?? 0) + 1;
        switch (stop) {
          case 'splash': return `Platsch! Bei Karte ${n} ist Pip ins Wasser gehüpft. Beim Hüpfen braucht er ein freies Feld zum Landen. Hüpfe erst, wenn das Wasser direkt vor Pip ist.`;
          case 'jumpRock': return `Autsch! Bei Karte ${n} will Pip auf einen Stein hüpfen. Beim Hüpfen braucht er ein freies Feld zum Landen.`;
          case 'jumpEdge': return `Hoppla! Bei Karte ${n} würde Pip über den Rand hüpfen. Beim Hüpfen braucht er ein freies Feld zum Landen.`;
          case 'water': return `Halt! Bei Karte ${n} steht Pip am Wasser. Pip kann nicht schwimmen. Über Wasser kommt er nur mit Hüpfen.`;
          default: return `Autsch! Bei Karte ${n} stösst Pip ${stop === 'edge' ? 'an den Rand' : 'an einen Stein'}. Schau, wohin seine Nase vorher gezeigt hat. Vielleicht ist schon eine Karte davor falsch.`;
        }
      }
      case 'end':
        if (done?.itemsLeft && missPick !== null) return `Bei Karte ${missPick + 1} lag unter Pip kein Apfel. Die Sammel-Karte wirkt nur, wenn Pip genau auf dem Apfel steht.`;
        if (done?.itemsLeft && hopApple !== null) return `Ein Apfel fehlt noch. Bei Karte ${hopApple + 1} ist Pip über den Apfel gehüpft. Dabei bleibt der Apfel liegen. Pip muss auf dem Apfel stehen, dann die Sammel-Karte.`;
        if (done?.itemsLeft) return 'Ein Apfel fehlt noch. Lege die Sammel-Karte, wenn Pip auf dem Apfel steht.';
        return 'Die Karten sind fertig, aber Pip ist noch nicht beim Stern.';
      case 'limit': return 'Das Programm hört nicht mehr auf. Pip macht eine Pause.';
      default:
        if (cards.length >= def.maxCards) return 'Die Leiste ist voll. Fertig? Dann drücke auf «Los». Oder tippe eine Karte in der Leiste an, um sie wegzunehmen.';
        return cards.length ? 'Fertig? Dann drücke auf «Los».' : 'Tippe unten auf eine Karte. Sie kommt in die Leiste.';
    }
  }, [phase, errAt, stop, done, missPick, hopApple, cards.length, def.maxCards, emptyText]);

  // Geführt: Was ist der nächste Schritt, und was sagt die Sprechblase dazu?
  const lead = useMemo((): { target: Target; text: string } | null => {
    if (!guide) return null;
    if (phase === 'running') return { target: null, text: 'Pip läuft …' };
    if (phase === 'win') return { target: null, text: `${guide.winTitle} ${guide.winText}` };
    const { steps } = guide;
    if (emptyText) {
      // Aufgebrauchte Art angetippt: Hinweis, der Finger zeigt weiter auf den richtigen nächsten Schritt
      const fit = cards.length < steps.length && cards.every((c, i) => c === steps[i]);
      const i = fit ? -1 : cards.findIndex((c, j) => c !== steps[j]);
      return { target: fit ? { t: 'card', k: steps[cards.length] } : i >= 0 ? { t: 'slot', i } : { t: 'go' }, text: emptyText };
    }
    const fits = cards.length <= steps.length && cards.every((c, i) => c === steps[i]);
    if (!fits) {
      // Auf die erste falsche Karte zeigen; jedes Wegnehmen macht die Leiste kürzer, also endet es immer richtig.
      const i = cards.findIndex((c, j) => c !== steps[j]), want = steps[i];
      const why = want && want !== cards[i] ? `Hoppla, das ist «${CARD_LABEL[cards[i]]}». Hier braucht Pip «${CARD_LABEL[want]}».` : 'Hoppla, diese Karte braucht Pip nicht.';
      return { target: { t: 'slot', i }, text: `${why} Tippe die Karte in der Leiste an, dann ist sie weg.` };
    }
    const again = phase === 'edit' ? '' : 'Pip braucht noch mehr Karten. ';
    const i = cards.length;
    if (i >= steps.length) return { target: { t: 'go' }, text: 'Fertig! Jetzt tippe auf «Los».' };
    const k = steps[i];
    const ask = i > 0 && steps[i - 1] === k ? `Tippe noch einmal auf «${CARD_LABEL[k]}».` : `Tippe auf «${CARD_LABEL[k]}».`;
    const note = guide.notes?.[i];
    const praise = i > 0 && phase === 'edit' ? 'Gut! ' : '';
    return { target: { t: 'card', k }, text: again + praise + (note ? `${note} ${ask}` : ask) };
  }, [guide, phase, cards, emptyText]);
  const target = lead?.target ?? null;
  // Klasse für Knöpfe: geführt leuchtet das Ziel, alles andere ist gedämpft (aber bedienbar).
  const mark = (is: boolean) => (guide ? (is ? ' target' : ' dim') : '');
  const isCard = (k: CardKind) => target?.t === 'card' && target.k === k;
  // Beim Abbiegen leuchtet der passende Punkt neben Pip: orange für links, violett für rechts.
  const turnHint = target?.t === 'card' ? ({ turnL: ' showturn-left', turnR: ' showturn-right' } as Partial<Record<CardKind, string>>)[target.k] ?? '' : '';

  const slots = Array.from({ length: def.maxCards }, (_, i) => cards[i]);
  const running = phase === 'running';

  return (
    <div class={`level${guide ? ' guided' : ''}`}>
      <header class="bar">
        {!guide && <button class="round ghost" onClick={onBack} aria-label="Zur Weltkarte"><IconBack /></button>}
        {!guide && <span class="codebadge"><span class="sr">Rätsel </span>{puzzleCode(def.id)}</span>}
        <div class="title">
          <small>{guide ? 'Übung' : 'Rätsel'} {index + 1} von {total}</small>
          <h1>{def.title}</h1>
        </div>
        {help && !guide && (
          <button class="helpcard" onClick={help.onOpen} aria-label={help.label}>
            <Card kind={help.card} label={false} /><span class="q" aria-hidden="true">?</span>
          </button>
        )}
        {guide ? <button class="skip" onClick={guide.onSkip}>Überspringen</button> : <Stars n={best} size="s" />}
      </header>

      <div class="stage">
        <div class={`boardwrap${turnHint}`}>
          <Board level={level} pip={pip} items={items} mood={mood} fx={fx} />
          {/* Am Tisch ohne gedruckte Aufgabenkarte: Aufgabe hier ansehen, Karten aufs Legeblatt, «Foto» prüft */}
          {onPhoto && !guide && <p class="tablehint"><IconCamera /> Am Tisch: Karten aufs Legeblatt legen, dann «Foto». Die Aufgabe siehst du hier.</p>}
        </div>

        <div class="panel">
          {lead
            ? (
              <div class="story bubble">
                {/* Im Sieg spricht der Dialog; die Blase dahinter schweigt (keine doppelte Ansage). */}
                <p role={phase === 'win' ? undefined : 'status'} aria-hidden={phase === 'win' ? 'true' : undefined}>{lead.text}</p>
                {canSpeak && <button class="round soft" onClick={() => speak(lead.text)} aria-label="Vorlesen"><IconSpeak /></button>}
              </div>
            )
            : (
              <div class="story">
                <p>{def.story}</p>
                {canSpeak && <button class="round soft" onClick={() => speak(def.story)} aria-label="Vorlesen"><IconSpeak /></button>}
              </div>
            )}

          <section class="prog" aria-label="Programmleiste">
            <ol>
              {slots.map((c, i) => (
                <li key={i} class={`${i === active ? 'on' : ''} ${i === errAt ? 'err' : ''}`}>
                  <span class="num">{i + 1}</span>
                  {c && (
                    <button class={`slotcard${target?.t === 'slot' && target.i === i ? ' target' : ''}`} onClick={() => removeAt(i)} disabled={running}
                      aria-label={`Karte ${i + 1}: ${CARD_LABEL[c]}. Antippen zum Wegnehmen`}>
                      <Card kind={c} label={false} />
                      {target?.t === 'slot' && target.i === i && <Finger />}
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {!guide && <p class={`hint ${phase}`} role="status">{hint}</p>}
          </section>

          <section class={`palette${def.cards.length > 4 ? ' many' : ''}`} aria-label="Karten">
            {def.cards.map((k) => {
              // Restzahl als Plakette; aufgebraucht: grau, aber antippbar (Hinweis statt stummer Sperre)
              const n = rest[k], limited = Number.isFinite(n);
              return (
                <button key={k} class={`pick${mark(isCard(k))}${limited && n <= 0 ? ' used' : ''}`} onClick={() => add(k)} disabled={running || cards.length >= def.maxCards}
                  aria-label={`Karte ${CARD_LABEL[k]} legen`} aria-describedby={limited ? `rest-${k}` : undefined}>
                  <Card kind={k} />
                  {limited && <span class="rest" aria-hidden="true">{n}</span>}
                  {limited && <span class="sr" id={`rest-${k}`}>{n > 0 ? `noch ${n} übrig` : 'keine mehr übrig'}</span>}
                  {isCard(k) && <Finger />}
                </button>
              );
            })}
          </section>

          <div class="controls">
            {onPhoto && <button class="photo small" onClick={onPhoto} disabled={running} aria-label="Foto"><IconCamera /><span aria-hidden="true">Foto</span></button>}
            <button class={`round soft${mark(false)}`} onClick={() => edit(cards.slice(0, -1))} disabled={running || !cards.length} aria-label="Letzte Karte weg"><IconUndo /></button>
            <button class={`round soft${mark(false)}`} onClick={() => edit([])} disabled={running || !cards.length} aria-label="Alle Karten weg"><IconClear /></button>
            {phase === 'edit' || phase === 'running'
              ? <button class={`go${mark(target?.t === 'go')}`} onClick={() => play()} disabled={running || !cards.length}><IconPlay /> Los{target?.t === 'go' && <Finger />}</button>
              : <button class={`go${mark(false)}`} onClick={phase === 'win' ? () => play() : reset}><IconRetry /> {phase === 'win' ? 'Nochmal' : 'Pip zurück'}</button>}
          </div>

        </div>
      </div>

      {phase === 'win' && guide && cheer && (
        <div class="overlay side" role="dialog" aria-modal="true" aria-labelledby="wintitle">
          <div class="win cheer">
            <svg viewBox="-60 -60 120 120" class="cheerpip" aria-hidden="true"><g transform="rotate(-90)"><g class="mood win"><Pip /></g></g></svg>
            <h2 id="wintitle">{guide.winTitle}</h2>
            <p>{guide.winText}</p>
            <div class="row">
              {canSpeak && <button class="round soft" onClick={() => speak(`${guide.winTitle} ${guide.winText}`)} aria-label="Vorlesen"><IconSpeak /></button>}
              <button class="go target" onClick={onNext}>Weiter <IconPlay /><Finger /></button>
            </div>
          </div>
        </div>
      )}

      {phase === 'win' && !guide && (
        <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="wintitle">
          <div class="win">
            <Stars n={stars} size="l" />
            <h2 id="wintitle">{ending?.title ?? 'Geschafft!'}</h2>
            <p>{stars === 3
              ? `Mit nur ${cards.length} Karten. Besser geht es nicht.`
              : `Mit ${cards.length} Karten. Es geht auch mit ${def.best}. Probierst du es?`}</p>
            <div class="row">
              <button class="go alt" onClick={reset}><IconRetry /> Nochmal</button>
              {onNext && <button class="go" onClick={onNext}>Weiter <IconPlay /></button>}
            </div>
            {ending && <p class="worlddone">{ending.text}</p>}
            <button class="maplink" onClick={onBack}>Weltkarte ansehen</button>
          </div>
        </div>
      )}
    </div>
  );
}
