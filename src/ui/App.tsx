import { useEffect, useMemo, useState } from 'preact/hooks';
import { WORLD1 } from '../content/world1';
import { parseLevel } from '../core/level';
import { PrintScreen } from '../print/PrintScreen';
import { introSeen, markIntroSeen } from '../store/intro';
import { loadProgress, saveProgress, type Progress } from '../store/progress';
import type { CardKind } from '../core/types';
import { FotoScreen } from './FotoScreen';
import { IntroScreen } from './IntroScreen';
import { LevelScreen } from './LevelScreen';
import { MapScreen } from './MapScreen';

/** Ansichten über die Adresse: #anleitung, #drucken, #foto oder #foto/w1-03 (Sucher), #w1-03 (Rätsel), sonst die Weltkarte. */
const readHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };

export function App() {
  const levels = useMemo(() => WORLD1.map(parseLevel), []);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [route, setRoute] = useState(() => {
    // Erster Start (kein Fortschritt, Einführung nie gesehen): Einführung statt Weltkarte.
    // Nur beim Öffnen ohne Adresse; Direktlinks wie #w1-03 oder #foto gehen weiterhin direkt.
    const h = readHash();
    if (h === '' && !Object.keys(progress).length && !introSeen()) {
      history.replaceState(null, '', '#anleitung');
      return 'anleitung';
    }
    return h;
  });
  // Karten aus dem Foto, die das Rätsel übernehmen und sofort abspielen soll.
  const [incoming, setIncoming] = useState<{ levelId: string; cards: CardKind[] } | null>(null);

  useEffect(() => {
    const on = () => setRoute(readHash());
    window.addEventListener('hashchange', on);
    on(); // Adresse kann sich vor dem Anmelden geändert haben
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Wer das Rätsel verlässt, bekommt beim nächsten Öffnen wieder eine leere Leiste.
  useEffect(() => { if (incoming && route !== incoming.levelId) setIncoming(null); }, [route]);

  const go = (r: string) => { location.hash = r; setRoute(r); };
  const win = (id: string, stars: number) => setProgress((p) => {
    const n = { ...p, [id]: Math.max(p[id] ?? 0, stars) };
    saveProgress(n);
    return n;
  });

  if (route === 'anleitung') return <IntroScreen onDone={() => { markIntroSeen(); go(''); }} />;
  if (route === 'drucken') return <PrintScreen levels={levels} onBack={() => go('')} />;
  if (route === 'foto' || route.startsWith('foto/')) {
    const from = levels.find((l) => l.def.id === route.slice(5));
    return (
      <FotoScreen levels={levels} current={from} onBack={() => go(from ? from.def.id : '')}
        onRun={(levelId, cards) => { setIncoming({ levelId, cards }); go(levelId); }} />
    );
  }
  const idx = levels.findIndex((l) => l.def.id === route);
  if (idx < 0) return <MapScreen levels={WORLD1} progress={progress} onOpen={(i) => go(levels[i].def.id)} onPrint={() => go('drucken')} onPhoto={() => go('foto')} onGuide={() => go('anleitung')} />;
  const level = levels[idx];
  const given = incoming?.levelId === level.def.id ? incoming.cards : undefined;
  return (
    <LevelScreen level={level} index={idx} total={levels.length} best={progress[level.def.id] ?? 0}
      initialCards={given} autoRun={!!given} onPhoto={() => go(`foto/${level.def.id}`)}
      onBack={() => go('')} onWin={(s) => win(level.def.id, s)}
      onNext={idx + 1 < levels.length ? () => go(levels[idx + 1].def.id) : undefined} />
  );
}
