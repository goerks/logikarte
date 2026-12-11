import { useEffect, useMemo, useState } from 'preact/hooks';
import { WORLD1 } from '../content/world1';
import { parseLevel } from '../core/level';
import { PrintScreen } from '../print/PrintScreen';
import { loadProgress, saveProgress, type Progress } from '../store/progress';
import { LevelScreen } from './LevelScreen';
import { MapScreen } from './MapScreen';

/** Ansichten über die Adresse: #drucken, #w1-03 (Rätsel), sonst die Weltkarte. */
const readHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };

export function App() {
  const levels = useMemo(() => WORLD1.map(parseLevel), []);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [route, setRoute] = useState(readHash);

  useEffect(() => {
    const on = () => setRoute(readHash());
    window.addEventListener('hashchange', on);
    on(); // Adresse kann sich vor dem Anmelden geändert haben
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const go = (r: string) => { location.hash = r; setRoute(r); };
  const win = (id: string, stars: number) => setProgress((p) => {
    const n = { ...p, [id]: Math.max(p[id] ?? 0, stars) };
    saveProgress(n);
    return n;
  });

  if (route === 'drucken') return <PrintScreen levels={levels} onBack={() => go('')} />;
  const idx = levels.findIndex((l) => l.def.id === route);
  if (idx < 0) return <MapScreen levels={WORLD1} progress={progress} onOpen={(i) => go(levels[i].def.id)} onPrint={() => go('drucken')} />;
  const level = levels[idx];
  return (
    <LevelScreen level={level} index={idx} total={levels.length} best={progress[level.def.id] ?? 0}
      onBack={() => go('')} onWin={(s) => win(level.def.id, s)}
      onNext={idx + 1 < levels.length ? () => go(levels[idx + 1].def.id) : undefined} />
  );
}
