import { useEffect, useState } from 'preact/hooks';
import { puzzleCode } from '../core/codes';
import type { Level } from '../core/level';
import { IconBack } from '../ui/icons';
import { CardSheet, PuzzleSheet } from './Sheets';

type Doc = { id: string; title: string; note: string; render: () => preact.JSX.Element };

export function PrintScreen({ levels, onBack }: { levels: Level[]; onBack(): void }) {
  const docs: Doc[] = [
    { id: 'karten', title: 'Kartenbogen', note: '36 Karten zum Ausschneiden', render: () => <CardSheet /> },
    ...levels.map((l) => ({
      id: l.def.id, title: `Rätsel ${puzzleCode(l.def.id)} · ${l.def.title}`, note: 'Rätselblatt mit Programmleiste',
      render: () => <PuzzleSheet level={l} />
    }))
  ];
  const [printing, setPrinting] = useState<string[] | null>(null);

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done);
    const t = window.setTimeout(() => window.print(), 80);
    return () => { clearTimeout(t); window.removeEventListener('afterprint', done); };
  }, [printing]);

  return (
    <div class="print">
      <header class="bar">
        <button class="round ghost" onClick={onBack} aria-label="Zur Weltkarte"><IconBack /></button>
        <div class="title"><small>Für Erwachsene</small><h1>Zum Ausdrucken</h1></div>
        <button class="go small" onClick={() => setPrinting(docs.map((d) => d.id))}>Alles drucken</button>
      </header>
      <section class="printhelp">
        <p><strong>So klappt es:</strong> A4 quer drucken, am besten in Originalgrösse (100 %). «An Seite anpassen» geht auch. Das Lineal auf dem Kartenbogen ist bei 100 % genau 10 cm lang. Die schwarz-weissen Quadrate liest die Kamera: Das Kind legt die Karten in die Felder und tippt in der App auf «Foto».</p>
        <p><strong>Fotos bleiben auf dem iPad:</strong> Die App erkennt die Karten direkt auf dem Gerät. Fotos werden weder gespeichert noch verschickt.</p>
      </section>
      <ul class="docs">
        {docs.map((d) => (
          <li key={d.id} data-doc={d.id}>
            <div class="thumb">{d.render()}</div>
            <div class="docinfo">
              <b>{d.title}</b><span>{d.note}</span>
              <button class="go alt small" onClick={() => setPrinting([d.id])} aria-label={`${d.title} drucken`}>Drucken</button>
            </div>
          </li>
        ))}
      </ul>
      {printing && <div class="printroot">{docs.filter((d) => printing.includes(d.id)).map((d) => <div key={d.id} class="page">{d.render()}</div>)}</div>}
    </div>
  );
}
