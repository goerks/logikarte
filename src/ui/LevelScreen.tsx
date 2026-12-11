import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { cardsToProgram } from '../core/cards';
import { puzzleCode } from '../core/codes';
import { simulate, type Ev } from '../core/interpreter';
import { inside, type Level } from '../core/level';
import { DX, DY, key, type CardKind } from '../core/types';
import { Board, type Mood, type PipView } from './Board';
import { Card, CARD_LABEL } from './Card';
import { IconBack, IconCamera, IconClear, IconPlay, IconRetry, IconSpeak, IconUndo, Stars } from './icons';
import { canSpeak, speak } from './speak';

type Phase = 'edit' | 'running' | 'bump' | 'end' | 'limit' | 'win';
type Done = Extract<Ev, { t: 'done' }>;

const STEP_MS = 620;
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  level: Level; index: number; total: number; best: number;
  /** Karten von aussen (z.B. aus dem Foto); ersetzen die Leiste beim Öffnen. */
  initialCards?: CardKind[];
  /** Mit initialCards: Pip läuft sofort los. */
  autoRun?: boolean;
  onBack(): void; onNext?: () => void; onWin(stars: number): void; onPhoto?: () => void;
}

export function LevelScreen({ level, index, total, best, initialCards, autoRun, onBack, onNext, onWin, onPhoto }: Props) {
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
  const [bumpEdge, setBumpEdge] = useState(false);
  const [missPick, setMissPick] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pipRef = useRef(pip);
  pipRef.current = pip;

  const stars = cards.length <= def.best ? 3 : 2;

  const reset = () => {
    clearTimeout(timer.current);
    setPip(startPip()); setItems(new Set(level.items.map(key)));
    setActive(null); setErrAt(null); setMissPick(null); setMood('idle'); setDone(null); setPhase('edit');
  };

  // Level wechselt: alles zurück auf Anfang (oder auf die Karten aus dem Foto).
  useEffect(() => {
    const given = (initialCards ?? []).slice(0, def.maxCards);
    setCards(given);
    reset();
    if (autoRun && given.length) play(given);
    return () => clearTimeout(timer.current);
  }, [level, initialCards]);

  const edit = (next: CardKind[]) => { if (phase !== 'edit') reset(); setCards(next); };
  const add = (k: CardKind) => { if (phase === 'running' || cards.length >= def.maxCards) return; edit([...cards, k]); };
  const removeAt = (i: number) => { if (phase === 'running') return; edit(cards.filter((_, j) => j !== i)); };

  const play = (list: CardKind[] = cards) => {
    if (!list.length || phase === 'running') return;
    reset();
    const { events } = simulate(level, cardsToProgram(list));
    setPhase('running');
    const ms = reduced() ? 260 : STEP_MS;
    let i = 0, miss: number | null = null;
    const tick = () => {
      const ev = events[i++];
      if (!ev) return;
      if (ev.t !== 'done') setActive(ev.src ?? null);
      switch (ev.t) {
        case 'move': setPip((p) => ({ ...p, x: ev.to.x, y: ev.to.y })); setMood('idle'); break;
        case 'turn': setPip((p) => ({ ...p, angle: p.angle + ev.delta * 90 })); break;
        case 'pick':
          if (ev.ok) setItems((s) => { const n = new Set(s); n.delete(key(ev.at)); return n; });
          setMood(ev.ok ? 'idle' : 'puzzled');
          if (!ev.ok && miss === null && ev.src !== undefined) { miss = ev.src; setMissPick(miss); }
          break;
        case 'bump': {
          const p = pipRef.current, d = (((p.angle / 90) % 4) + 4) % 4;
          setBumpEdge(!inside(level, { x: p.x + DX[d], y: p.y + DY[d] }));
          setMood('bump'); setErrAt(ev.src ?? null);
          break;
        }
        case 'done':
          setActive(null); setDone(ev); setPhase(ev.outcome);
          if (ev.outcome === 'end' && ev.itemsLeft && miss !== null) setErrAt(miss);
          if (ev.outcome === 'win') { setMood('win'); onWin(list.length <= def.best ? 3 : 2); }
          return;
      }
      timer.current = window.setTimeout(tick, ms);
    };
    timer.current = window.setTimeout(tick, 250);
  };

  const hint = useMemo(() => {
    switch (phase) {
      case 'running': return 'Pip läuft …';
      case 'bump': return `Autsch! Bei Karte ${(errAt ?? 0) + 1} stösst Pip ${bumpEdge ? 'an den Rand' : 'an einen Stein'}. Schau, wohin seine Nase vorher gezeigt hat. Vielleicht ist schon eine Karte davor falsch.`;
      case 'end':
        if (done?.itemsLeft && missPick !== null) return `Bei Karte ${missPick + 1} lag unter Pip kein Apfel. Die Apfel-Karte wirkt nur, wenn Pip genau auf dem Apfel steht.`;
        if (done?.itemsLeft) return 'Ein Apfel fehlt noch. Lege die Apfel-Karte, wenn Pip auf dem Apfel steht.';
        return 'Die Karten sind fertig, aber Pip ist noch nicht beim Stern.';
      case 'limit': return 'Das Programm hört nicht mehr auf. Pip macht eine Pause.';
      default:
        if (cards.length >= def.maxCards) return 'Die Leiste ist voll. Fertig? Dann drücke auf «Los». Oder tippe eine Karte in der Leiste an, um sie wegzunehmen.';
        return cards.length ? 'Fertig? Dann drücke auf «Los».' : 'Tippe unten auf eine Karte. Sie kommt in die Leiste.';
    }
  }, [phase, errAt, bumpEdge, done, missPick, cards.length, def.maxCards]);

  const slots = Array.from({ length: def.maxCards }, (_, i) => cards[i]);
  const running = phase === 'running';

  return (
    <div class="level">
      <header class="bar">
        <button class="round ghost" onClick={onBack} aria-label="Zur Weltkarte"><IconBack /></button>
        <span class="codebadge"><span class="sr">Rätsel </span>{puzzleCode(def.id)}</span>
        <div class="title">
          <small>Rätsel {index + 1} von {total}</small>
          <h1>{def.title}</h1>
        </div>
        <Stars n={best} size="s" />
      </header>

      <div class="stage">
        <div class="boardwrap">
          <Board level={level} pip={pip} items={items} mood={mood} />
        </div>

        <div class="panel">
          <div class="story">
            <p>{def.story}</p>
            {canSpeak && <button class="round soft" onClick={() => speak(def.story)} aria-label="Vorlesen"><IconSpeak /></button>}
          </div>

          <section class="prog" aria-label="Programmleiste">
            <ol>
              {slots.map((c, i) => (
                <li key={i} class={`${i === active ? 'on' : ''} ${i === errAt ? 'err' : ''}`}>
                  <span class="num">{i + 1}</span>
                  {c && (
                    <button class="slotcard" onClick={() => removeAt(i)} disabled={running}
                      aria-label={`Karte ${i + 1}: ${CARD_LABEL[c]}. Antippen zum Wegnehmen`}>
                      <Card kind={c} label={false} />
                    </button>
                  )}
                </li>
              ))}
            </ol>
            <p class={`hint ${phase}`} role="status">{hint}</p>
          </section>

          <section class="palette" aria-label="Karten">
            {def.cards.map((k) => (
              <button key={k} class="pick" onClick={() => add(k)} disabled={running || cards.length >= def.maxCards}
                aria-label={`Karte ${CARD_LABEL[k]} legen`}>
                <Card kind={k} />
              </button>
            ))}
          </section>

          <div class="controls">
            {onPhoto && <button class="photo small" onClick={onPhoto} disabled={running} aria-label="Foto"><IconCamera /><span aria-hidden="true">Foto</span></button>}
            <button class="round soft" onClick={() => edit(cards.slice(0, -1))} disabled={running || !cards.length} aria-label="Letzte Karte weg"><IconUndo /></button>
            <button class="round soft" onClick={() => edit([])} disabled={running || !cards.length} aria-label="Alle Karten weg"><IconClear /></button>
            {phase === 'edit' || phase === 'running'
              ? <button class="go" onClick={() => play()} disabled={running || !cards.length}><IconPlay /> Los</button>
              : <button class="go" onClick={phase === 'win' ? () => play() : reset}><IconRetry /> {phase === 'win' ? 'Nochmal' : 'Pip zurück'}</button>}
          </div>
        </div>
      </div>

      {phase === 'win' && (
        <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="wintitle">
          <div class="win">
            <Stars n={stars} size="l" />
            <h2 id="wintitle">{onNext ? 'Geschafft!' : `Welt ${puzzleCode(def.id).split('-')[0]} geschafft!`}</h2>
            <p>{stars === 3
              ? `Mit nur ${cards.length} Karten. Besser geht es nicht.`
              : `Mit ${cards.length} Karten. Es geht auch mit ${def.best}. Probierst du es?`}</p>
            <div class="row">
              <button class="go alt" onClick={reset}><IconRetry /> Nochmal</button>
              {onNext && <button class="go" onClick={onNext}>Weiter <IconPlay /></button>}
            </div>
            {!onNext && <p class="worlddone">Du hast alle Rätsel gelöst. Pip ist satt und glücklich.</p>}
            <button class="maplink" onClick={onBack}>Weltkarte ansehen</button>
          </div>
        </div>
      )}
    </div>
  );
}
