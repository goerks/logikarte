import { useEffect, useRef, useState } from 'preact/hooks';
import { INTRO_BASICS, type Intro } from '../content/tutorial';
import type { World } from '../content/worlds';
import { puzzleCode } from '../core/codes';
import type { CardKind } from '../core/types';
import type { Progress } from '../store/progress';
import { Card } from './Card';
import { IconCamera, IconGuide, Stars } from './icons';
import { Pip } from './Pip';

interface Props {
  worlds: World[];
  progress: Progress;
  /** Rätsel öffnen (ID, z.B. «w2-03»). */
  onOpen(id: string): void;
  onPrint(): void;
  onPhoto(): void;
  onGuide(intro: Intro): void;
}

/** Karten, die eine Welt neu bringt (z.B. Welt 2: hüpfen). */
function newCards(worlds: World[], i: number): CardKind[] {
  const before = new Set(worlds.slice(0, i).flatMap((w) => w.levels.flatMap((l) => l.cards)));
  return [...new Set(worlds[i].levels.flatMap((l) => l.cards))].filter((k) => !before.has(k));
}

export function MapScreen({ worlds, progress, onOpen, onPrint, onPhoto, onGuide }: Props) {
  // Alle Rätsel sind offen (gedruckte Blätter können in beliebiger Reihenfolge gelöst werden);
  // das erste ungelöste über alle Welten ist als nächstes empfohlen.
  const all = worlds.flatMap((w) => w.levels);
  const nextId = all.find((l) => !(progress[l.id] ?? 0))?.id;
  const [choose, setChoose] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Liegt das empfohlene Rätsel weiter unten (Welt 2), dorthin scrollen, damit es ohne Suchen sichtbar ist.
  useEffect(() => {
    const el = nextRef.current, r = el?.getBoundingClientRect();
    // mit Titel und Sternen darunter ganz sichtbar? Sonst in die Mitte holen
    if (el && r && (r.bottom + 90 > innerHeight || r.top < 0)) el.scrollIntoView?.({ block: 'center' });
  }, []);

  // Anleitungen: Grundlagen und die Einführung jeder Welt, die eine hat (Bild = neue Karte der Welt)
  const guides = [
    { intro: INTRO_BASICS, title: 'Pip und die Karten', sub: 'Wie spielt man?', cards: [] as CardKind[] },
    ...worlds.flatMap((w, i) => (w.intro ? [{ intro: w.intro, title: w.intro.pages[0].title, sub: `Welt ${w.n} · ${w.title}`, cards: newCards(worlds, i) }] : []))
  ];
  const guide = () => (guides.length === 1 ? onGuide(guides[0].intro) : setChoose(true));

  return (
    <div class="map">
      <header class="hero">
        <div>
          <h1>Logikarte</h1>
          <p>Lege Karten, und Pip läuft dein Programm ab.</p>
          <div class="herobtns">
            <button class="go photo" onClick={onPhoto}><IconCamera /> Foto</button>
            <button class="guidelink" onClick={guide}><IconGuide /> Anleitung</button>
            <button class="printlink" onClick={onPrint}>Karten und Rätsel ausdrucken</button>
          </div>
        </div>
        <svg viewBox="-58 -58 116 116" class="heropip" aria-hidden="true"><g transform="rotate(-30)"><Pip apples={1} /></g></svg>
      </header>
      {worlds.map((w, wi) => {
        const stars = w.levels.reduce((s, l) => s + (progress[l.id] ?? 0), 0);
        const fresh = newCards(worlds, wi);
        return (
          <section key={w.n} class={`world w${w.n}`} aria-labelledby={`welt-${w.n}`}>
            <div class="wtitle">
              <h2 id={`welt-${w.n}`}>Welt {w.n} · {w.title}</h2>
              {wi > 0 && fresh.length > 0 && (
                <span class="newcard">Neu: {fresh.map((k) => <span key={k} class="newmini"><Card kind={k} label={false} /></span>)}</span>
              )}
              <span class="count">{stars} von {w.levels.length * 3} Sternen</span>
              {wi > 0 && fresh.length > 0 && <p class="bogenhint">Am Tisch brauchst du dafür den neuen Kartenbogen (Erwachsene: «Karten und Rätsel ausdrucken»).</p>}
            </div>
            <ol class="path">
              {w.levels.map((l, i) => {
                const isNext = l.id === nextId;
                return (
                  <li key={l.id} style={{ '--o': i % 2 ? '1' : '0' }}>
                    <button ref={isNext ? nextRef : undefined} class={`node ${isNext ? 'next' : ''} ${progress[l.id] ? 'solved' : ''}`}
                      onClick={() => onOpen(l.id)} aria-label={`Rätsel ${puzzleCode(l.id)}: ${l.title}${isNext ? ', als Nächstes' : ''}`}>
                      {puzzleCode(l.id)}
                    </button>
                    <span class="ntitle">{l.title}</span>
                    <Stars n={progress[l.id] ?? 0} size="s" />
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      <p class="stand">Stand {__STAND__}</p>

      {choose && (
        <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="guidetitle" onClick={(e) => { if (e.target === e.currentTarget) setChoose(false); }}>
          <div class="win guidepick">
            <h2 id="guidetitle">Was möchtest du anschauen?</h2>
            <div class="guidetiles">
              {guides.map((g) => (
                <button key={g.intro.id} class="guidetile" onClick={() => onGuide(g.intro)} aria-label={g.title}>
                  <span class="gart" aria-hidden="true">
                    {g.cards.length
                      ? g.cards.map((k) => <span key={k} class="gcard"><Card kind={k} label={false} /></span>)
                      : <svg viewBox="-58 -58 116 116"><g transform="rotate(-30)"><Pip /></g></svg>}
                  </span>
                  <strong>{g.title}</strong>
                  <small>{g.sub}</small>
                </button>
              ))}
            </div>
            <button class="maplink" onClick={() => setChoose(false)}>Schliessen</button>
          </div>
        </div>
      )}
    </div>
  );
}
