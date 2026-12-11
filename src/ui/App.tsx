import { useMemo, useState } from 'preact/hooks';
import { WORLD1 } from '../content/world1';
import { parseLevel } from '../core/level';
import { loadProgress, saveProgress, type Progress } from '../store/progress';
import { LevelScreen } from './LevelScreen';
import { MapScreen } from './MapScreen';

export function App() {
  const levels = useMemo(() => WORLD1.map(parseLevel), []);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [open, setOpen] = useState<number | null>(null);

  const win = (id: string, stars: number) => setProgress((p) => {
    const n = { ...p, [id]: Math.max(p[id] ?? 0, stars) };
    saveProgress(n);
    return n;
  });

  if (open === null) return <MapScreen levels={WORLD1} progress={progress} onOpen={setOpen} />;
  const level = levels[open];
  return (
    <LevelScreen level={level} index={open} total={levels.length} best={progress[level.def.id] ?? 0}
      onBack={() => setOpen(null)} onWin={(s) => win(level.def.id, s)}
      onNext={open + 1 < levels.length ? () => setOpen(open + 1) : undefined} />
  );
}
