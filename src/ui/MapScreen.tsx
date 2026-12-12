import { puzzleCode } from '../core/codes';
import type { LevelDef } from '../core/level';
import type { Progress } from '../store/progress';
import { IconCamera, IconGuide, Stars } from './icons';
import { Pip } from './Pip';

export function MapScreen({ levels, progress, onOpen, onPrint, onPhoto, onGuide }: { levels: LevelDef[]; progress: Progress; onOpen(i: number): void; onPrint(): void; onPhoto(): void; onGuide(): void }) {
  // Alle Rätsel sind offen (gedruckte Blätter können in beliebiger Reihenfolge gelöst werden);
  // das erste ungelöste ist als nächstes empfohlen.
  const next = levels.findIndex((l) => !(progress[l.id] ?? 0));
  const total = levels.reduce((s, l) => s + (progress[l.id] ?? 0), 0);
  return (
    <div class="map">
      <header class="hero">
        <div>
          <h1>Logikarte</h1>
          <p>Lege Karten, und Pip läuft dein Programm ab.</p>
          <div class="herobtns">
            <button class="go photo" onClick={onPhoto}><IconCamera /> Foto</button>
            <button class="guidelink" onClick={onGuide}><IconGuide /> Anleitung</button>
            <button class="printlink" onClick={onPrint}>Karten und Rätsel ausdrucken</button>
          </div>
        </div>
        <svg viewBox="-58 -58 116 116" class="heropip" aria-hidden="true"><g transform="rotate(-30)"><Pip apples={1} /></g></svg>
      </header>
      <section class="world">
        <div class="wtitle">
          <h2>Welt 1 · Die Wiese</h2>
          <span class="count">{total} von {levels.length * 3} Sternen</span>
        </div>
        <ol class="path">
          {levels.map((l, i) => {
            const isNext = i === next;
            return (
              <li key={l.id} style={{ '--o': i % 2 ? '1' : '0' }}>
                <button class={`node ${isNext ? 'next' : ''} ${progress[l.id] ? 'solved' : ''}`}
                  onClick={() => onOpen(i)} aria-label={`Rätsel ${puzzleCode(l.id)}: ${l.title}${isNext ? ', als Nächstes' : ''}`}>
                  {puzzleCode(l.id)}
                </button>
                <span class="ntitle">{l.title}</span>
                <Stars n={progress[l.id] ?? 0} size="s" />
              </li>
            );
          })}
        </ol>
      </section>
      <p class="stand">Stand {__STAND__}</p>
    </div>
  );
}
