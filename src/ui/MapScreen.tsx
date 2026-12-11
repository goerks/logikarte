import { puzzleCode } from '../core/codes';
import type { LevelDef } from '../core/level';
import type { Progress } from '../store/progress';
import { Stars } from './icons';
import { Pip } from './Pip';

export function MapScreen({ levels, progress, onOpen, onPrint }: { levels: LevelDef[]; progress: Progress; onOpen(i: number): void; onPrint(): void }) {
  const unlocked = (i: number) => i === 0 || (progress[levels[i - 1].id] ?? 0) > 0;
  const total = levels.reduce((s, l) => s + (progress[l.id] ?? 0), 0);
  return (
    <div class="map">
      <header class="hero">
        <div>
          <h1>Logikarte</h1>
          <p>Lege Karten, und Pip läuft dein Programm ab.</p>
          <button class="printlink" onClick={onPrint}>Karten und Rätsel ausdrucken</button>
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
            const open = unlocked(i);
            return (
              <li key={l.id} style={{ '--o': i % 2 ? '1' : '0' }}>
                <button class={`node ${open ? '' : 'locked'} ${progress[l.id] ? 'solved' : ''}`} disabled={!open}
                  onClick={() => onOpen(i)} aria-label={`Rätsel ${puzzleCode(l.id)}: ${l.title}${open ? '' : ', noch gesperrt'}`}>
                  {puzzleCode(l.id)}
                </button>
                <span class="ntitle">{l.title}</span>
                <Stars n={progress[l.id] ?? 0} size="s" />
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
