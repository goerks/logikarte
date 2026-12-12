import { useEffect, useMemo, useState } from 'preact/hooks';
import { INTRO_BASICS, INTROS, type Intro } from '../content/tutorial';
import { ALL_LEVELS, WORLDS } from '../content/worlds';
import { parseLevel } from '../core/level';
import { LegacyPrintScreen, PrintScreen } from '../print/PrintScreen';
import { introSeen, loadIntroStep, markIntroSeen, saveIntroStep } from '../store/intro';
import { loadProgress, saveProgress, type Progress } from '../store/progress';
import type { CardKind } from '../core/types';
import { FotoScreen } from './FotoScreen';
import { IntroScreen } from './IntroScreen';
import { LevelScreen } from './LevelScreen';
import { MapScreen } from './MapScreen';

/**
 * Ansichten über die Adresse: #anleitung (Grundlagen), #anleitung/huepfen (weitere Einführungen nach `Intro.id`),
 * #drucken (#drucken/alt: alte Rätselblätter für den Korpus), #foto oder #foto/w1-03 (Sucher),
 * #w1-03 oder #w2-03 (Rätsel), sonst die Weltkarte.
 */
const readHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
const introRoute = (i: Intro) => (i === INTRO_BASICS ? 'anleitung' : `anleitung/${i.id}`);
const introOf = (route: string) => INTROS.find((i) => introRoute(i) === route);

/** Zu jedem Rätsel: seine Welt, Stelle in der Welt. */
const PLACES = WORLDS.flatMap((w) => w.levels.map((l, i) => ({ id: l.id, world: w, i })));

export function App() {
  const levels = useMemo(() => ALL_LEVELS.map(parseLevel), []);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  // Einführungen einer Welt, die in dieser Sitzung fertig oder übersprungen wurden (auch ohne Speicher, privater Modus)
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [route, setRoute] = useState(() => {
    // Erster Start (kein Fortschritt, Einführung nie gesehen): Einführung statt Weltkarte.
    // Gilt ohne Adresse und bei unbekannter Adresse; Direktlinks wie #w1-03 oder #foto gehen weiterhin direkt.
    const h = readHash();
    const known = !!introOf(h) || h === 'drucken' || h === 'drucken/alt' || h === 'foto' || h.startsWith('foto/') || levels.some((l) => l.def.id === h);
    if (!known && !Object.keys(progress).length && !introSeen(INTRO_BASICS.id)) {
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
  // Einführung fertig oder übersprungen: Adresse ersetzen, damit «Zurück» im Browser nicht wieder hineinführt.
  const leaveIntro = (intro: Intro) => {
    markIntroSeen(intro.id);
    history.replaceState(null, '', location.pathname + location.search);
    setRoute('');
  };
  const openIntro = (intro: Intro) => { saveIntroStep(intro.id, 0); go(introRoute(intro)); };
  const win = (id: string, stars: number) => setProgress((p) => {
    const n = { ...p, [id]: Math.max(p[id] ?? 0, stars) };
    saveProgress(n);
    return n;
  });

  const intro = introOf(route);
  if (intro) return <IntroScreen key={intro.id} intro={intro} start={loadIntroStep(intro.id)} onDone={() => leaveIntro(intro)} />;
  if (route === 'drucken') return <PrintScreen levels={levels} onBack={() => go('')} />;
  if (route === 'drucken/alt') return <LegacyPrintScreen levels={levels} onBack={() => go('')} />;
  if (route === 'foto' || route.startsWith('foto/')) {
    const from = levels.find((l) => l.def.id === route.slice(5));
    return (
      <FotoScreen levels={levels} current={from} onBack={() => go(from ? from.def.id : '')}
        onRun={(levelId, cards) => { setIncoming({ levelId, cards }); go(levelId); }} />
    );
  }
  const idx = levels.findIndex((l) => l.def.id === route);
  if (idx < 0) return <MapScreen worlds={WORLDS} progress={progress} onOpen={go} onPrint={() => go('drucken')} onPhoto={() => go('foto')} onGuide={openIntro} />;
  const level = levels[idx], place = PLACES[idx], world = place.world;

  // Erstes Öffnen eines Rätsels einer Welt mit eigener Einführung (Welt 2: Hüpfen): erst die Einführung,
  // danach geht es direkt in dieses Rätsel. Die Adresse bleibt das Rätsel (Neuladen macht dort weiter).
  if (world.intro && !dismissed.includes(world.intro.id) && !introSeen(world.intro.id)) {
    const wi = world.intro;
    return <IntroScreen key={wi.id} intro={wi} start={loadIntroStep(wi.id)} doneLabel={`Zu Rätsel ${world.n}-${place.i + 1}`}
      onDone={() => { markIntroSeen(wi.id); setDismissed((d) => [...d, wi.id]); }} />;
  }

  const given = incoming?.levelId === level.def.id ? incoming.cards : undefined;
  const last = place.i === world.levels.length - 1;
  const nextWorld = WORLDS[WORLDS.indexOf(world) + 1];
  return (
    <LevelScreen level={level} index={place.i} total={world.levels.length} best={progress[level.def.id] ?? 0}
      initialCards={given} autoRun={!!given} onPhoto={() => go(`foto/${level.def.id}`)}
      onBack={() => go('')} onWin={(s) => win(level.def.id, s)}
      worldEnd={last ? { n: world.n, next: nextWorld ? `«${nextWorld.title}»` : undefined } : undefined}
      onNext={idx + 1 < levels.length ? () => go(levels[idx + 1].def.id) : undefined} />
  );
}
