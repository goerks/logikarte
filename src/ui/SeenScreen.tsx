import { useEffect, useState } from 'preact/hooks';
import { puzzleCode } from '../core/codes';
import type { Level } from '../core/level';
import type { CardKind } from '../core/types';
import type { ScanResult } from '../scan/types';
import { Card, CARD_LABEL } from './Card';
import { IconBack, IconCamera, IconPlay } from './icons';

/** Feldinhalt in der Bestätigung: Karte, unsicher ('?') oder leer. */
export type Field = CardKind | '?' | null;

/** So lange nach dem Erscheinen ist «Los» gesperrt (Doppeltippen aus dem Dialog davor). */
const LOCK_MS = 400;

const fieldName = (f: Field) => (f === null ? 'leer' : f === '?' ? 'unsicher, Fragezeichen' : CARD_LABEL[f]);
const list = (nums: number[]) => (nums.length === 1 ? `${nums[0]}` : `${nums.slice(0, -1).join(', ')} und ${nums[nums.length - 1]}`);
const karten = (n: number) => (n === 1 ? '1 Karte' : `${n} Karten`);
/** Kartenname im Satz: «Die Apfel-Karte gibt es …» */
const CARD_NAME: Record<CardKind, string> = { move: 'Vorwärts-Karte', turnL: 'Links-Karte', turnR: 'Rechts-Karte', pick: 'Apfel-Karte', jump: 'Hüpf-Karte' /* M3d-Platzhalter (Kern): App-Rolle ersetzt */ };

/** Zu viele Karten für die Aufgabe (Legeblatt hat 15 Felder, die Aufgabe erlaubt weniger)? Zählt Karten und «?». */
export function tooManyHint(fields: Field[], max: number): string | null {
  const n = fields.filter((f) => f !== null).length;
  if (n <= max) return null;
  return `Das sind ${n} Karten. Bei dieser Aufgabe darfst du höchstens ${max} Karten legen. Nimm ${n - max} weg.`;
}

/** Karten, die es in der Aufgabe nicht gibt: wie «?» behandeln, bis das Kind sie ändert. */
export function notAllowedHint(fields: Field[], allowed: CardKind[]): string | null {
  const bad = fields.flatMap((f, i) => (f !== null && f !== '?' && !allowed.includes(f) ? [{ f, n: i + 1 }] : []));
  if (!bad.length) return null;
  const kinds = [...new Set(bad.map((b) => b.f))];
  const what = kinds.length === 1 ? `Die ${CARD_NAME[kinds[0]]} gibt` : `Die ${kinds.map((k) => CARD_NAME[k]).join(' und die ')} gibt`;
  return `${what} es bei dieser Aufgabe nicht. Tippe ${bad.length === 1 ? `Feld ${bad[0].n}` : `die Felder ${list(bad.map((b) => b.n))}`} an und wähle eine andere Karte.`;
}

/** Überschrift: zählt nur Karten; unsichere Felder extra. Nach einer Änderung sind es «deine» Karten. */
export function seenTitle(fields: Field[], changed: boolean): string {
  const n = fields.filter((f) => f !== null && f !== '?').length;
  const q = fields.filter((f) => f === '?').length;
  if (changed) return `Deine Karten: ${n}`;
  const head = n === 0 ? 'Ich sehe keine Karte' : `Ich sehe ${karten(n)}`;
  if (!q) return head;
  return `${head} und ${q === 1 ? '1 Feld, bei dem' : `${q} Felder, bei denen`} ich unsicher bin`;
}

/** Leere Felder zwischen Karten: Die Karten danach rücken beim Übernehmen nach vorne. */
export function gapHint(fields: Field[]): string | null {
  const last = fields.reduce((m, f, i) => (f !== null ? i : m), -1);
  const gaps = fields.flatMap((f, i) => (f === null && i < last ? [i + 1] : []));
  if (!gaps.length) return null;
  return gaps.length === 1
    ? `Feld ${gaps[0]} ist leer. Die Karten danach rücken nach vorne.`
    : `Die Felder ${list(gaps)} sind leer. Die Karten danach rücken nach vorne.`;
}

interface Props {
  level: Level;
  result: ScanResult;
  onBack(): void;
  onRetry(): void;
  onRun(cards: CardKind[]): void;
}

export function SeenScreen({ level, result, onBack, onRetry, onRun }: Props) {
  const def = level.def;
  // Alle belegten Felder zeigen (Legeblatt: bis 15), mindestens so viele wie die Aufgabe erlaubt.
  const [fields, setFields] = useState<Field[]>(() => {
    const last = result.slots.reduce((m, s, i) => (s ? i : m), -1);
    return Array.from({ length: Math.max(def.maxCards, last + 1) }, (_, i) => result.slots[i]?.card ?? null);
  });
  const [changed, setChanged] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [marked, setMarked] = useState<number[]>([]);
  const [picking, setPicking] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => { const t = window.setTimeout(() => setReady(true), LOCK_MS); return () => clearTimeout(t); }, []);

  const unsure = fields.flatMap((f, i) => (f === '?' ? [i + 1] : []));
  const outside = result.warnings.reduce((s, w) => s + (w.kind === 'outsideSlot' ? w.count : 0), 0);
  const gaps = gapHint(fields);
  const tooMany = tooManyHint(fields, def.maxCards);
  const notAllowed = notAllowedHint(fields, def.cards);
  const badFields = fields.flatMap((f, i) => (f !== null && f !== '?' && !def.cards.includes(f) ? [i] : []));
  // Felder nach der höchstens erlaubten Anzahl Karten
  const extraFields = fields.flatMap((f, i) => (f !== null && fields.slice(0, i + 1).filter((g) => g !== null).length > def.maxCards ? [i] : []));
  const locked = !!(tooMany || notAllowed || unsure.length);
  // Foto ohne Aufgabenkarte, aber aus einem offenen Rätsel heraus: dieses Rätsel wird genommen
  const adopted = result.warnings.some((w) => w.kind === 'noTask');

  const choose = (i: number, f: Field) => {
    if (f !== fields[i]) { setFields(fields.map((g, j) => (j === i ? f : g))); setChanged(true); }
    setPicking(null); setProblem(null); setMarked([]);
  };

  const run = () => {
    if (!ready) return;
    if (tooMany) { setMarked(extraFields); setProblem(tooMany); return; }
    if (notAllowed) { setMarked(badFields); setProblem(notAllowed); return; }
    if (unsure.length) {
      setMarked(unsure.map((n) => n - 1));
      setProblem(unsure.length === 1
        ? `Bei Feld ${unsure[0]} bin ich unsicher. Tippe das Fragezeichen an und wähle die richtige Karte.`
        : `Bei ${unsure.length} Feldern bin ich unsicher: Feld ${list(unsure)}. Tippe die Fragezeichen an und wähle die richtigen Karten.`);
      return;
    }
    const cards = fields.filter((f): f is CardKind => f !== null && f !== '?');
    if (!cards.length) { setProblem('Ich sehe keine Karte. Lege Karten in die Felder und fotografiere nochmal.'); return; }
    onRun(cards);
  };

  const hint = problem ?? tooMany ?? notAllowed
    ?? (unsure.length === 1 ? 'Bei einem Feld bin ich unsicher (?). Tippe es an und wähle die richtige Karte.'
      : unsure.length ? `Bei ${unsure.length} Feldern bin ich unsicher (?). Tippe sie an und wähle die richtigen Karten.`
        : 'Stimmt alles? Dann drücke auf «Los». Sonst tippe eine Karte an, um sie zu ändern.');

  // Auswahl: nur Karten, die es in diesem Rätsel gibt, plus «leer».
  const options: (CardKind | null)[] = [...def.cards, null];

  return (
    <div class="seen">
      <header class="bar">
        <button class="round ghost" onClick={onBack} aria-label="Zurück"><IconBack /></button>
        <span class="codebadge"><span class="sr">Rätsel </span>{puzzleCode(def.id)}</span>
        <div class="title">
          <small>Rätsel {puzzleCode(def.id)}</small>
          <h1>{def.title}</h1>
        </div>
      </header>

      <main class="seenbody">
        <h2>{seenTitle(fields, changed)}</h2>
        {adopted && <p class="adopted">Aufgabe {puzzleCode(def.id)} vom iPad</p>}

        <section class="prog seenprog" aria-label="Erkannte Karten">
          <ol>
            {fields.map((f, i) => (
              <li key={i} class={`${f === null ? 'empty' : ''} ${marked.includes(i) ? 'err' : ''} ${picking === i ? 'on' : ''} ${badFields.includes(i) ? 'bad' : ''} ${i >= def.maxCards ? 'over' : ''}`}>
                <span class="num">{i + 1}</span>
                <button class={`slotcard ${f === null ? 'none' : ''}`} onClick={() => setPicking(i)}
                  aria-label={`Feld ${i + 1}: ${fieldName(f)}${badFields.includes(i) ? ', gibt es bei dieser Aufgabe nicht' : ''}. Antippen zum Ändern`}>
                  {f === '?' ? <span class="card qcard" aria-hidden="true">?</span>
                    : f ? <Card kind={f} label={false} /> : null}
                </button>
              </li>
            ))}
          </ol>
          <p class={`hint ${problem || locked ? 'end' : ''}`} role="status">{hint}</p>
          {gaps && <p class="hint info">{gaps}</p>}
          {outside > 0 && <p class="hint warn">{outside === 1 ? '1 Karte liegt' : `${outside} Karten liegen`} neben den Feldern.</p>}
        </section>

        <div class="controls">
          <button class="go alt" onClick={onRetry} disabled={!ready}><IconCamera /> Nochmal fotografieren</button>
          <button class={`go ${ready ? '' : 'wait'} ${locked ? 'locked' : ''}`} onClick={run} disabled={!ready}><IconPlay /> Los</button>
        </div>
      </main>

      {picking !== null && (
        <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="picktitle" onClick={(e) => { if (e.target === e.currentTarget) setPicking(null); }}>
          <div class="win picker">
            <h2 id="picktitle">Was liegt auf Feld {picking + 1}?</h2>
            <div class="choices">
              {options.map((o) => (
                <button key={o ?? 'leer'} class={`choice ${o === fields[picking] ? 'cur' : ''}`} onClick={() => choose(picking, o)}
                  aria-label={o ? CARD_LABEL[o] : 'leer'}>
                  {o ? <Card kind={o} /> : <span class="card emptycard"><span class="lbl">leer</span></span>}
                </button>
              ))}
            </div>
            <button class="maplink" onClick={() => setPicking(null)}>Doch nicht ändern</button>
          </div>
        </div>
      )}
    </div>
  );
}
