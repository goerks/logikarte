import { useEffect, useMemo, useState } from 'preact/hooks';
import { parseLevelId, puzzleCode } from '../core/codes';
import type { Level } from '../core/level';
import { IconBack, IconPrint } from '../ui/icons';
import { WORLDS } from '../content/worlds';
import { CARD_LABEL } from '../ui/Card';
import { CARD_SHEET, TASK_CARD } from './layout';
import { CardSheet, LayBoardSheet, PuzzleSheet, TaskSheet } from './Sheets';

type Doc = { id: string; title: string; render: () => preact.JSX.Element };

const PER_SHEET = TASK_CARD.cols * TASK_CARD.rows;
const TITLE: Record<number, string> = Object.fromEntries(WORLDS.map((w) => [w.n, w.title]));
/** Karten, die erst mit einer späteren Welt kommen (z.B. hüpfen mit Welt 2): Hinweis, den Kartenbogen neu zu drucken. */
const LATER = WORLDS.slice(1).flatMap((w) => {
  const before = new Set(WORLDS.filter((x) => x.n < w.n).flatMap((x) => x.levels.flatMap((l) => l.cards)));
  return [...new Set(w.levels.flatMap((l) => l.cards))].filter((k) => !before.has(k)).map((kind) => ({ world: w.n, kind, count: CARD_SHEET.find((c) => c.kind === kind)?.count ?? 0 }));
});
const sheets = (n: number) => (n === 1 ? '1 Blatt' : `${n} Blätter`);

/** Auswahl merken: gespeichert werden die abgewählten Aufgaben, damit neue Aufgaben gewählt erscheinen. */
const STORE_KEY = 'logikarte.druck.v1';
function loadOff(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as { off?: unknown } | null;
    return new Set(Array.isArray(v?.off) ? v.off.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}
function saveOff(off: string[]) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ off })); } catch { /* privater Modus: Auswahl gilt nur jetzt */ }
}

/**
 * Druck auslösen: Blätter in .printroot rendern, dann window.print().
 * Der Druckinhalt bleibt stehen, bis etwas anderes gewählt wird: iOS meldet «afterprint» schon, während
 * der Druckdialog noch offen ist; wer dann z.B. die Ausrichtung wechselt, bekäme sonst eine leere Seite.
 */
function usePrint() {
  const [job, setJob] = useState<{ ids: string[]; n: number } | null>(null);
  useEffect(() => {
    if (!job) return;
    const t = window.setTimeout(() => window.print(), 80);
    return () => clearTimeout(t);
  }, [job]);
  const start = (ids: string[]) => setJob((j) => ({ ids, n: (j?.n ?? 0) + 1 }));
  return [job?.ids ?? null, start] as const;
}

function PrintRoot({ docs, ids }: { docs: Doc[]; ids: string[] }) {
  return <div class="printroot">{docs.filter((d) => ids.includes(d.id)).map((d) => <div key={d.id} class="page" data-page={d.id}>{d.render()}</div>)}</div>;
}

/**
 * Druck-Bildschirm (#drucken, für Erwachsene): Aufgabenbogen (Auswahl), Legeblatt, Kartenbogen.
 * Jedes Blatt ist eine A4-Seite quer.
 */
export function PrintScreen({ levels, onBack }: { levels: Level[]; onBack(): void }) {
  // Vorgabe: alle Aufgaben; die letzte Auswahl bleibt gespeichert
  const [sel, setSelState] = useState<Set<string>>(() => { const off = loadOff(); return new Set(levels.map((l) => l.def.id).filter((id) => !off.has(id))); });
  const setSel = (f: Set<string> | ((s: Set<string>) => Set<string>)) => setSelState((s) => {
    const n = typeof f === 'function' ? f(s) : f;
    saveOff(levels.map((l) => l.def.id).filter((id) => !n.has(id)));
    return n;
  });
  const chosen = levels.filter((l) => sel.has(l.def.id));
  const taskDocs: Doc[] = useMemo(() => {
    const out: Doc[] = [];
    for (let i = 0; i < chosen.length; i += PER_SHEET) {
      const n = out.length + 1, part = chosen.slice(i, i + PER_SHEET);
      out.push({ id: `aufgaben-${n}`, title: `Aufgabenbogen ${n}`, render: () => <TaskSheet levels={part} n={n} /> });
    }
    return out;
  }, [chosen.map((l) => l.def.id).join()]);
  const lay: Doc = { id: 'legeblatt', title: 'Legeblatt', render: () => <LayBoardSheet /> };
  const cards: Doc = { id: 'karten', title: 'Kartenbogen', render: () => <CardSheet /> };
  const docs = [...taskDocs, lay, cards];
  const [printing, setPrinting] = usePrint();
  // Eine einzelne Aufgabe direkt drucken (1 Blatt), unabhängig von der Auswahl
  const [single, setSingle] = useState<Level | null>(null);
  const singleDoc: Doc | null = single && { id: 'einzeln', title: `Aufgabe ${puzzleCode(single.def.id)}`, render: () => <TaskSheet levels={[single]} n={1} /> };

  const worlds = [...new Set(levels.map((l) => parseLevelId(l.def.id).world))];
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const thumb = (d: Doc) => (
    <li key={d.id} data-doc={d.id}>
      <div class="thumb">{d.render()}</div>
      <span class="thumbname">{d.title}</span>
    </li>
  );

  return (
    <div class="print">
      <header class="bar">
        <button class="round ghost" onClick={onBack} aria-label="Zur Weltkarte"><IconBack /></button>
        <div class="title"><small>Für Erwachsene</small><h1>Zum Ausdrucken</h1></div>
        <button class="go small" onClick={() => setPrinting(docs.map((d) => d.id))}>Alles drucken · {sheets(docs.length)}</button>
      </header>
      <section class="printhelp">
        <ol class="steps">
          <li><strong>Kartenbogen und Legeblatt</strong> einmal drucken und die Karten ausschneiden.</li>
          <li><strong>Aufgaben drucken ist freiwillig</strong> – jede Aufgabe lässt sich auch am iPad anzeigen (Rätsel öffnen). Eine einzelne Aufgabe druckt der kleine Drucker-Knopf neben der Kachel.</li>
          <li><strong>Am Tisch lösen:</strong> Aufgabenkarte ins Feld oben links, Karten der Reihe nach in die Felder des Legeblatts.</li>
          <li><strong>Prüfen:</strong> In der App «Foto» tippen und das Legeblatt fotografieren. Ist die Aufgabe am iPad offen, braucht es keine Aufgabenkarte.</li>
        </ol>
        <p><strong>So klappt es:</strong> A4, Hochformat (Standard), Originalgrösse 100 %. Die Blätter sind quer gestaltet und liegen gedreht auf der Seite. Im Druckdialog muss nichts umgestellt werden. Das Lineal auf dem Kartenbogen ist bei 100 % genau 10 cm lang.</p>
        <p><strong>Kartenbogen und Legeblatt gleich drucken (beide 100 %),</strong> sonst passen die Karten nicht in die Felder. «An Seite anpassen» geht auch, wenn beide Blätter so gedruckt werden.</p>
        <p><strong>«Alles drucken»</strong> druckt die gewählten Aufgaben, das Legeblatt und den Kartenbogen: {sheets(docs.length)}.</p>
        <p><strong>Fotos bleiben auf dem iPad:</strong> Die App erkennt die Karten direkt auf dem Gerät. Fotos werden weder gespeichert noch verschickt.</p>
      </section>

      <section class="psec" aria-labelledby="h-aufgaben">
        <div class="psechead">
          <div>
            <h2 id="h-aufgaben">Aufgaben</h2>
            <p class="pnote">Aufgabenkarten zum Ausschneiden, 6 pro Blatt. <b class="pcount" role="status">{chosen.length ? `${chosen.length} ${chosen.length === 1 ? 'Aufgabe' : 'Aufgaben'} · ${sheets(taskDocs.length)}` : 'Keine Aufgabe gewählt'}</b></p>
          </div>
          <button class="go alt small" disabled={!taskDocs.length} onClick={() => setPrinting(taskDocs.map((d) => d.id))} aria-label="Aufgabenbogen drucken">Drucken</button>
        </div>
        <div class="pickrow">
          <button class="chip" onClick={() => setSel(new Set(levels.map((l) => l.def.id)))}>Alle</button>
          <button class="chip" onClick={() => setSel(new Set())}>Keine</button>
        </div>
        {worlds.map((w) => (
          <div key={w} class="tasktiles" role="group" aria-label={`Welt ${w}`}>
            <h3>Welt {w}{TITLE[w] ? ` · ${TITLE[w]}` : ''}</h3>
            <ul>
              {levels.filter((l) => parseLevelId(l.def.id).world === w).map((l) => {
                const on = sel.has(l.def.id), code = puzzleCode(l.def.id);
                return (
                  <li key={l.def.id}>
                    <button class={`tasktile${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggle(l.def.id)} aria-label={`Aufgabe ${code} · ${l.def.title}`}>
                      <span class="tick" aria-hidden="true">{on ? '✓' : ''}</span>
                      <span class="codebadge">{code}</span>
                      <span class="tname">{l.def.title}</span>
                    </button>
                    <button class="printone" onClick={() => { setSingle(l); setPrinting(['einzeln']); }} aria-label={`Nur Aufgabe ${code} drucken`}><IconPrint /></button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {taskDocs.length > 0 && <ul class="docs">{taskDocs.map(thumb)}</ul>}
      </section>

      <div class="psecs">
        <section class="psec" aria-labelledby="h-lege">
          <div class="psechead">
            <div><h2 id="h-lege">Legeblatt</h2><p class="pnote">Einmal drucken, passt zu allen Aufgaben.</p></div>
            <button class="go alt small" onClick={() => setPrinting([lay.id])} aria-label="Legeblatt drucken">Drucken</button>
          </div>
          <ul class="docs one">{thumb(lay)}</ul>
        </section>
        <section class="psec" aria-labelledby="h-karten">
          <div class="psechead">
            <div>
              <h2 id="h-karten">Kartenbogen</h2><p class="pnote">36 Karten zum Ausschneiden.</p>
              {LATER.map((n) => (
                <p key={n.kind} class="pnew">Neu mit Welt {n.world}: {n.count} {CARD_LABEL[n.kind] === 'hüpfen' ? 'Hüpfkarten' : `Karten «${CARD_LABEL[n.kind]}»`}. Wer den Kartenbogen schon hat, druckt ihn für Welt {n.world} neu.</p>
              ))}
            </div>
            <button class="go alt small" onClick={() => setPrinting([cards.id])} aria-label="Kartenbogen drucken">Drucken</button>
          </div>
          <ul class="docs one">{thumb(cards)}</ul>
        </section>
      </div>
      {printing && <PrintRoot docs={singleDoc ? [...docs, singleDoc] : docs} ids={printing} />}
    </div>
  );
}

/**
 * Altes Rätselblatt (Ecken 0–3) und Kartenbogen, nur unter #drucken/alt (nicht verlinkt):
 * Quelle für den alten Korpus des Scanners. Gleiche Struktur wie früher (.docs > li[data-doc]).
 */
export function LegacyPrintScreen({ levels, onBack }: { levels: Level[]; onBack(): void }) {
  const docs: Doc[] = [
    { id: 'karten', title: 'Kartenbogen', render: () => <CardSheet /> },
    ...levels.map((l) => ({ id: l.def.id, title: `Rätselblatt ${puzzleCode(l.def.id)}`, render: () => <PuzzleSheet level={l} /> }))
  ];
  const [printing, setPrinting] = usePrint();
  return (
    <div class="print">
      <header class="bar">
        <button class="round ghost" onClick={onBack} aria-label="Zur Weltkarte"><IconBack /></button>
        <div class="title"><small>Für Erwachsene</small><h1>Alte Rätselblätter</h1></div>
        <button class="go small" onClick={() => setPrinting(docs.map((d) => d.id))}>Alles drucken</button>
      </header>
      <ul class="docs">
        {docs.map((d) => (
          <li key={d.id} data-doc={d.id}>
            <div class="thumb">{d.render()}</div>
            <span class="thumbname">{d.title}</span>
          </li>
        ))}
      </ul>
      {printing && <PrintRoot docs={docs} ids={printing} />}
    </div>
  );
}
