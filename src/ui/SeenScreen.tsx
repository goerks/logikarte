import { useState } from 'preact/hooks';
import { puzzleCode } from '../core/codes';
import type { Level } from '../core/level';
import type { CardKind } from '../core/types';
import type { ScanResult } from '../scan/types';
import { Card, CARD_LABEL } from './Card';
import { IconBack, IconCamera, IconPlay } from './icons';

/** Feldinhalt in der Bestätigung: Karte, unsicher ('?') oder leer. */
export type Field = CardKind | '?' | null;

/** Antippen schaltet weiter: vor → links → rechts → Apfel → leer → vor. '?' wird zu «vor». */
const CYCLE: Field[] = ['move', 'turnL', 'turnR', 'pick', null];
export const nextField = (f: Field): Field => (f === '?' ? 'move' : CYCLE[(CYCLE.indexOf(f) + 1) % CYCLE.length]);

const fieldName = (f: Field) => (f === null ? 'leer' : f === '?' ? 'unsicher, Fragezeichen' : CARD_LABEL[f]);

interface Props {
  level: Level;
  result: ScanResult;
  onBack(): void;
  onRetry(): void;
  onRun(cards: CardKind[]): void;
}

export function SeenScreen({ level, result, onBack, onRetry, onRun }: Props) {
  const def = level.def;
  const [fields, setFields] = useState<Field[]>(() =>
    Array.from({ length: def.maxCards }, (_, i) => result.slots[i]?.card ?? null));
  const [problem, setProblem] = useState<string | null>(null);
  const [marked, setMarked] = useState<number[]>([]);

  const n = fields.filter((f) => f !== null).length;
  const unsure = fields.some((f) => f === '?');
  const outside = result.warnings.reduce((s, w) => s + (w.kind === 'outsideSlot' ? w.count : 0), 0);

  const tap = (i: number) => {
    setFields(fields.map((f, j) => (j === i ? nextField(f) : f)));
    setProblem(null); setMarked([]);
  };

  const run = () => {
    const q = fields.flatMap((f, i) => (f === '?' ? [i] : []));
    if (q.length) {
      setMarked(q);
      setProblem(q.length === 1
        ? `Bei Feld ${q[0] + 1} bin ich unsicher. Tippe das Fragezeichen an, bis die richtige Karte da ist.`
        : `Bei den Feldern ${q.map((i) => i + 1).join(', ')} bin ich unsicher. Tippe die Fragezeichen an, bis die richtigen Karten da sind.`);
      return;
    }
    const cards = fields.filter((f): f is CardKind => f !== null);
    if (!cards.length) { setProblem('Ich sehe keine Karte. Lege Karten in die Felder und fotografiere nochmal.'); return; }
    onRun(cards);
  };

  const hint = problem
    ?? (unsure ? 'Bei einem Feld bin ich unsicher (?). Tippe es an und wähle die richtige Karte.'
      : 'Stimmt alles? Dann drücke auf «Los». Sonst tippe eine Karte an, um sie zu ändern.');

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
        <h2>{n === 0 ? 'Ich sehe keine Karte' : n === 1 ? 'Ich sehe 1 Karte' : `Ich sehe ${n} Karten`}</h2>

        <section class="prog seenprog" aria-label="Erkannte Karten">
          <ol>
            {fields.map((f, i) => (
              <li key={i} class={`${f === null ? 'empty' : ''} ${marked.includes(i) ? 'err' : ''}`}>
                <span class="num">{i + 1}</span>
                <button class={`slotcard ${f === null ? 'none' : ''}`} onClick={() => tap(i)}
                  aria-label={`Feld ${i + 1}: ${fieldName(f)}. Antippen zum Ändern`}>
                  {f === '?' ? <span class="card qcard" aria-hidden="true">?</span>
                    : f ? <Card kind={f} label={false} /> : null}
                </button>
              </li>
            ))}
          </ol>
          <p class={`hint ${problem || unsure ? 'end' : ''}`} role="status">{hint}</p>
          {outside > 0 && <p class="hint warn">{outside === 1 ? '1 Karte liegt' : `${outside} Karten liegen`} neben den Feldern.</p>}
        </section>

        <div class="controls">
          <button class="go alt" onClick={onRetry}><IconCamera /> Nochmal fotografieren</button>
          <button class="go" onClick={run}><IconPlay /> Los</button>
        </div>
      </main>
    </div>
  );
}
