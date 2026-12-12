import { useEffect, useRef, useState } from 'preact/hooks';
import { puzzleCode } from '../core/codes';
import type { Level } from '../core/level';
import type { CardKind } from '../core/types';
import { createScanner, type Scanner } from '../scan/client';
import type { ScanImage, ScanResult } from '../scan/types';
import { vote } from '../scan/vote';
import { IconBack, IconImage } from './icons';
import { SeenScreen } from './SeenScreen';

declare global {
  interface Window {
    /** Nur für End-to-End-Tests: Ist das gesetzt, liefert der Sucher dieses Ergebnis statt der echten Erkennung. */
    __logikarteScanResult?: ScanResult;
  }
}

/** Bilder für die Erkennung höchstens so gross (K8: 1600 px breit). */
const MAX_W = 1600, MAX_H = 2000;
const FRAME_MS = 300;
const SCAN_TIMEOUT_MS = 8000;
const NEED = 3; // Mehrheitsentscheid über so viele Bilder
const CORNER_NAME = ['oben links', 'oben rechts', 'unten rechts', 'unten links'];

export const HOLD_HINT = 'Halte das iPad ruhig über das ganze Blatt.';

/**
 * Was das Kind über ein Bild hören soll (Warnungen kindgerecht).
 * `live`: im Kamera-Sucher (dort darf «Halte noch kurz still» kommen), sonst ein gewähltes Foto.
 */
export function scanMessage(r: ScanResult, known: (id: string) => boolean, live = true): string {
  const w = r.warnings;
  if (w.some((x) => x.kind === 'cardSheet')) return 'Das ist der Kartenbogen. Fotografiere das Legeblatt mit deinen Karten.';
  if (w.some((x) => x.kind === 'noSheet')) return 'Ich finde kein Legeblatt. Ist das ganze Blatt im Bild?';
  const miss = w.find((x) => x.kind === 'missingCorner');
  if (miss && miss.kind === 'missingCorner') {
    // leere Liste: Ecken gefunden, passen aber nicht zusammen (zu schräg, unscharf)
    if (!miss.corners.length) return 'Das Blatt ist zu schräg oder unscharf. Probiere es nochmal von oben.';
    const names = miss.corners.map((c) => CORNER_NAME[c]);
    return names.length === 1
      ? `Ich sehe die Ecke ${names[0]} nicht.`
      : `Ich sehe die Ecken ${names.slice(0, -1).join(', ')} und ${names[names.length - 1]} nicht.`;
  }
  if (w.some((x) => x.kind === 'noTask')) return 'Lege die Aufgabenkarte in das Feld oben links.';
  if (w.some((x) => x.kind === 'noLevel') || !r.levelId) {
    // altes Rätselblatt (schon gedruckt): Rätselmarker unten in der Mitte
    if (r.sheet === 'puzzle') return 'Ich sehe nicht, welches Rätsel das ist. Ist das Quadrat unten in der Mitte frei?';
    return 'Ich sehe nicht, welche Aufgabe das ist. Liegt genau eine Aufgabenkarte im Feld oben links?';
  }
  if (w.some((x) => x.kind === 'unknownLevel') || !known(r.levelId)) return 'Diese Aufgabenkarte kenne ich nicht. Ist sie aus dieser App gedruckt?';
  if (live) return 'Gut so! Halte noch kurz still …';
  return 'Ich kann die Felder nicht lesen. Probiere es nochmal von oben.';
}

/** Ein gewähltes Foto reicht für die Bestätigung: bekanntes Rätsel und gelesene Felder. */
const usable = (r: ScanResult, known: (id: string) => boolean) =>
  !!r.levelId && known(r.levelId) && r.slots.length > 0 &&
  !r.warnings.some((w) => w.kind === 'noSheet' || w.kind === 'cardSheet' || w.kind === 'unknownLevel');

/** Bild ist brauchbar für den Mehrheitsentscheid: alle Ecken und ein bekanntes Rätsel. */
const complete = (r: ScanResult, known: (id: string) => boolean) =>
  !!r.levelId && known(r.levelId) && r.corners.length === 4 && r.corners.every(Boolean) &&
  !r.warnings.some((w) => w.kind === 'missingCorner' || w.kind === 'noSheet' || w.kind === 'noLevel' || w.kind === 'unknownLevel');

function toScanImage(src: CanvasImageSource, w: number, h: number, canvas: HTMLCanvasElement): ScanImage | null {
  if (!w || !h) return null;
  const s = Math.min(1, MAX_W / w, MAX_H / h);
  canvas.width = Math.round(w * s); canvas.height = Math.round(h * s);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: d.width, height: d.height, data: d.data };
}

/** Lädt ein gewähltes Foto (nur im Speicher, wird nirgends abgelegt) und verkleinert es. */
async function loadFile(file: File, canvas: HTMLCanvasElement): Promise<ScanImage | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return toScanImage(img, img.naturalWidth, img.naturalHeight, canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

type View = { v: 'live' } | { v: 'ask'; result: ScanResult } | { v: 'seen'; result: ScanResult };
type Cam = 'starting' | 'on' | 'none';
interface Overlay { w: number; h: number; corners: ([number, number] | null)[] }
interface Size { w: number; h: number }

interface Props {
  levels: Level[];
  /** Rätsel, aus dem der Sucher geöffnet wurde (sonst Weltkarte). */
  current?: Level;
  onBack(): void;
  onRun(levelId: string, cards: CardKind[]): void;
}

export function FotoScreen({ levels, current, onBack, onRun }: Props) {
  const [view, setView] = useState<View>({ v: 'live' });
  const [cam, setCam] = useState<Cam>('starting');
  const [msg, setMsg] = useState(HOLD_HINT);
  const [busy, setBusy] = useState(false);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const scanner = useRef<Scanner | null>(null);
  const [vsize, setVsize] = useState<Size | null>(null); // Grösse des Kamerabilds (für Rahmen und Eckpunkte)
  const [restart, setRestart] = useState(0);              // erhöhen = Kamera neu starten
  const busyRef = useRef(false);                          // gewähltes Foto in Arbeit: Kamera-Schleife pausiert
  const doneRef = useRef(false);                          // Ergebnis schon gezeigt: kein zweites finish
  const alive = useRef(true);

  const known = (id: string) => levels.some((l) => l.def.id === id);
  const getCanvas = () => (canvas.current ??= document.createElement('canvas'));
  const scan = (img: ScanImage): Promise<ScanResult> => {
    // Test-Haken: wirkt nur in automatisierten Browsern (Playwright setzt navigator.webdriver), nie auf dem iPad.
    const fake = navigator.webdriver ? window.__logikarteScanResult : undefined;
    if (fake) return Promise.resolve(structuredClone(fake));
    const sc = (scanner.current ??= createScanner());
    // Antwortet die Erkennung nicht (z.B. Worker abgestürzt), nicht ewig warten: neu starten.
    return new Promise<ScanResult>((ok, fail) => {
      const t = window.setTimeout(() => {
        if (scanner.current === sc) { sc.dispose(); scanner.current = null; }
        fail(new Error('Zeit abgelaufen'));
      }, SCAN_TIMEOUT_MS);
      sc.scan(img).then(ok, fail).finally(() => clearTimeout(t));
    });
  };

  // Erkennung nur so lange wie der Sucher offen ist; Bildspeicher sofort frei geben.
  useEffect(() => () => {
    alive.current = false;
    scanner.current?.dispose(); scanner.current = null;
    if (canvas.current) { canvas.current.width = 0; canvas.current.height = 0; canvas.current = null; }
  }, []);

  const finish = (r: ScanResult) => {
    if (doneRef.current || !alive.current) return;
    doneRef.current = true;
    setMsg(HOLD_HINT);
    setOverlay(null);
    if (current && r.levelId !== current.def.id) setView({ v: 'ask', result: r });
    else setView({ v: 'seen', result: r });
  };

  // Kamera: läuft nur im Sucher, wird beim Verlassen, nach dem Erkennen und im Hintergrund immer gestoppt.
  useEffect(() => {
    if (view.v !== 'live') return;
    let stopped = false, timer: number | undefined, stream: MediaStream | null = null;
    const good: ScanResult[] = [];
    const el = video.current;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
      if (el) el.srcObject = null;
    };

    const loop = async () => {
      if (stopped || !el) return;
      // Während ein gewähltes Foto geprüft wird, keine Kamerabilder (ein Bild gleichzeitig).
      const img = busyRef.current ? null : toScanImage(el, el.videoWidth, el.videoHeight, getCanvas());
      if (img) {
        const size = { w: img.width, h: img.height };
        try {
          const r = await scan(img);
          if (stopped || busyRef.current || doneRef.current) return void (timer = window.setTimeout(loop, FRAME_MS));
          setOverlay({ ...size, corners: r.corners });
          setMsg(scanMessage(r, known));
          if (complete(r, known)) {
            if (good.length && good[0].levelId !== r.levelId) good.length = 0;
            good.push(r);
            if (good.length >= NEED) { stop(); finish(vote(good)); return; }
          }
        } catch { /* einzelnes Bild verloren: einfach weiter */ }
      }
      if (!stopped) timer = window.setTimeout(loop, FRAME_MS);
    };

    (async () => {
      setCam('starting');
      if (!navigator.mediaDevices?.getUserMedia || !el) { setCam('none'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
        });
      } catch {
        if (!stopped) setCam('none');
        return;
      }
      if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
      // Kamera bricht ab (z.B. andere App braucht sie): ehrlich zeigen, beim Zurückkommen neu versuchen.
      stream.getVideoTracks().forEach((t) => { t.onended = () => { if (!stopped) { stop(); setCam('none'); setOverlay(null); } }; });
      el.srcObject = stream;
      await el.play().catch(() => undefined);
      if (stopped) return;
      setVsize({ w: el.videoWidth, h: el.videoHeight });
      el.onresize = () => setVsize({ w: el.videoWidth, h: el.videoHeight }); // iPad gedreht
      setCam('on');
      timer = window.setTimeout(loop, FRAME_MS);
    })();

    // App in den Hintergrund: Kamera sofort frei geben. Wieder sichtbar: neu starten.
    const onVis = () => {
      if (document.visibilityState === 'hidden') { if (!stopped) { stop(); setCam('none'); setOverlay(null); } }
      else if (stopped && !doneRef.current) setRestart((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); if (el) el.onresize = null; stop(); };
  }, [view.v, restart]);

  const onFile = async () => {
    const input = fileInput.current;
    const file = input?.files?.[0];
    if (!input || !file) return;
    input.value = ''; // dasselbe Foto darf nochmals gewählt werden
    busyRef.current = true;
    setBusy(true);
    setMsg('Ich schaue mir das Foto an …');
    try {
      const img = await loadFile(file, getCanvas());
      if (!img) throw new Error('leer');
      const r = await scan(img);
      if (!alive.current || doneRef.current) return;
      setOverlay(null);
      if (usable(r, known)) finish(vote([r]));
      else setMsg(scanMessage(r, known, false));
    } catch {
      if (alive.current && !doneRef.current) setMsg('Mit diesem Foto hat es nicht geklappt. Probiere es nochmal.');
    } finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const retry = () => { doneRef.current = false; setMsg(HOLD_HINT); setOverlay(null); setView({ v: 'live' }); };

  if (view.v === 'seen') {
    const level = levels.find((l) => l.def.id === view.result.levelId)!;
    return <SeenScreen key={view.result.levelId} level={level} result={view.result} onBack={onBack} onRetry={retry}
      onRun={(cards) => onRun(level.def.id, cards)} />;
  }

  const code = current ? puzzleCode(current.def.id) : null;
  const other = view.v === 'ask' ? puzzleCode(view.result.levelId!) : '';

  return (
    <div class={`foto cam-${cam}`}>
      <video ref={video} class="feed" muted playsInline autoPlay aria-hidden="true" />
      {cam === 'on' && view.v === 'live' && vsize && (
        <svg class="dots" viewBox={`0 0 ${vsize.w} ${vsize.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <Guide w={vsize.w} h={vsize.h} />
          {overlay && overlay.corners.map((c, i) => c && (
            <circle key={i} cx={(c[0] * vsize.w) / overlay.w} cy={(c[1] * vsize.h) / overlay.h} r={Math.max(vsize.w, vsize.h) / 70} />
          ))}
        </svg>
      )}

      <header class="fbar">
        <button class="round ghost" onClick={onBack} aria-label={current ? 'Zurück zum Rätsel' : 'Zur Weltkarte'}><IconBack /></button>
        <div class="title">
          {code && <small>Rätsel {code}</small>}
          <h1>Foto</h1>
        </div>
      </header>

      {cam === 'none' && (
        <div class="nocam">
          <svg viewBox="0 0 120 90" aria-hidden="true" class="nocamart">
            <rect x="6" y="14" width="108" height="70" rx="8" fill="#fff" stroke="#1d1a3a" stroke-width="4" />
            {[[16, 24], [92, 24], [92, 62], [16, 62]].map(([x, y], i) => <rect key={i} x={x} y={y} width="12" height="12" fill="#1d1a3a" />)}
            <rect x="40" y="34" width="14" height="18" rx="3" fill="#118ab2" />
            <rect x="58" y="34" width="14" height="18" rx="3" fill="#ff8c42" />
            <rect x="76" y="34" width="14" height="18" rx="3" fill="#7b5cd6" opacity=".35" />
          </svg>
          <p>Hier gibt es keine Kamera. Du kannst ein Foto auswählen.</p>
        </div>
      )}

      <div class="fbottom">
        <p class="fmsg" role="status">{cam === 'starting' && msg === HOLD_HINT ? 'Kamera startet …' : msg}</p>
        {cam === 'on' && msg !== HOLD_HINT && <p class="fhold">{HOLD_HINT}</p>}
        <button class={`go ${cam === 'none' ? '' : 'alt'} pickfoto`} onClick={() => fileInput.current?.click()} disabled={busy}>
          <IconImage /> Foto auswählen
        </button>
        <input ref={fileInput} type="file" accept="image/*" class="sr" tabIndex={-1} aria-hidden="true" onChange={onFile} />
      </div>

      {view.v === 'ask' && (
        <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="asktitle">
          <div class="win ask">
            <span class="codebadge big">{other}</span>
            <h2 id="asktitle">Das ist Rätsel {other}. Dorthin wechseln?</h2>
            <p>Offen ist gerade Rätsel {code}.</p>
            <div class="row">
              <button class="go alt" onClick={retry}>Nein, nochmal</button>
              <button class="go" onClick={() => setView({ v: 'seen', result: view.result })}>Ja, zu {other}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Rahmen-Hilfe im Kamerabild: Ecken eines A4-Blatts quer, mittig, 80 % des Bildes. */
function Guide({ w, h }: Size) {
  const gw = Math.min(w * 0.8, h * 0.8 * (297 / 210)), gh = gw * (210 / 297);
  const x = (w - gw) / 2, y = (h - gh) / 2, a = gw * 0.16, sw = Math.max(w, h) / 160;
  const d = [
    `M${x} ${y + a}V${y}H${x + a}`, `M${x + gw - a} ${y}H${x + gw}V${y + a}`,
    `M${x + gw} ${y + gh - a}V${y + gh}H${x + gw - a}`, `M${x + a} ${y + gh}H${x}V${y + gh - a}`
  ].join('');
  return <path class="guide" d={d} stroke-width={sw} />;
}
