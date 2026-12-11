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

/** Was das Kind über ein Bild hören soll (Warnungen kindgerecht). */
export function scanMessage(r: ScanResult, known: (id: string) => boolean): string {
  const w = r.warnings;
  if (w.some((x) => x.kind === 'noSheet')) return 'Ich finde kein Rätselblatt. Ist das ganze Blatt im Bild?';
  const miss = w.find((x) => x.kind === 'missingCorner');
  if (miss && miss.kind === 'missingCorner' && miss.corners.length) {
    const names = miss.corners.map((c) => CORNER_NAME[c]);
    return names.length === 1
      ? `Ich sehe die Ecke ${names[0]} nicht.`
      : `Ich sehe die Ecken ${names.slice(0, -1).join(', ')} und ${names[names.length - 1]} nicht.`;
  }
  if (w.some((x) => x.kind === 'noLevel') || !r.levelId) return 'Ich sehe nicht, welches Rätsel das ist. Ist das Quadrat unten in der Mitte frei?';
  if (w.some((x) => x.kind === 'unknownLevel') || !known(r.levelId)) return 'Dieses Rätselblatt kenne ich nicht. Ist es aus dieser App gedruckt?';
  return 'Gut so! Halte noch kurz still …';
}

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

  const known = (id: string) => levels.some((l) => l.def.id === id);
  const getCanvas = () => (canvas.current ??= document.createElement('canvas'));
  const scan = (img: ScanImage): Promise<ScanResult> => {
    const fake = window.__logikarteScanResult;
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

  // Erkennung nur so lange wie der Sucher offen ist.
  useEffect(() => () => { scanner.current?.dispose(); scanner.current = null; }, []);

  const finish = (r: ScanResult) => {
    setMsg(HOLD_HINT);
    if (current && r.levelId !== current.def.id) setView({ v: 'ask', result: r });
    else setView({ v: 'seen', result: r });
  };

  // Kamera: läuft nur im Sucher, wird beim Verlassen und nach dem Erkennen immer gestoppt.
  useEffect(() => {
    if (view.v !== 'live') return;
    let stopped = false, timer: number | undefined, stream: MediaStream | null = null;
    const good: ScanResult[] = [];
    const el = video.current;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (el) el.srcObject = null;
    };

    const loop = async () => {
      if (stopped || !el) return;
      const img = toScanImage(el, el.videoWidth, el.videoHeight, getCanvas());
      if (img) {
        const size = { w: img.width, h: img.height };
        try {
          const r = await scan(img);
          if (stopped) return;
          setOverlay({ ...size, corners: r.corners });
          setMsg(scanMessage(r, known));
          if (complete(r, known)) {
            if (good.length && good[0].levelId !== r.levelId) good.length = 0;
            good.push(r);
            if (good.length >= NEED) { stop(); finish(vote(good)); return; }
          }
        } catch { /* einzelnes Bild verloren: einfach weiter */ }
      }
      timer = window.setTimeout(loop, FRAME_MS);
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
      el.srcObject = stream;
      await el.play().catch(() => undefined);
      if (stopped) return;
      setCam('on');
      timer = window.setTimeout(loop, FRAME_MS);
    })();

    // App in den Hintergrund: Kamera sofort frei geben.
    const onHide = () => { if (document.visibilityState === 'hidden') { stop(); setCam('none'); } };
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); stop(); };
  }, [view.v]);

  const onFile = async () => {
    const input = fileInput.current;
    const file = input?.files?.[0];
    if (!input || !file) return;
    input.value = ''; // dasselbe Foto darf nochmals gewählt werden
    setBusy(true);
    setMsg('Ich schaue mir das Foto an …');
    try {
      const img = await loadFile(file, getCanvas());
      if (!img) throw new Error('leer');
      const r = await scan(img);
      setOverlay(null);
      if (r.levelId && known(r.levelId) && !r.warnings.some((w) => w.kind === 'noSheet')) finish(vote([r]));
      else setMsg(scanMessage(r, known));
    } catch {
      setMsg('Mit diesem Foto hat es nicht geklappt. Probiere es nochmal.');
    } finally {
      setBusy(false);
    }
  };

  const retry = () => { setMsg(HOLD_HINT); setOverlay(null); setView({ v: 'live' }); };

  if (view.v === 'seen') {
    const level = levels.find((l) => l.def.id === view.result.levelId)!;
    return <SeenScreen level={level} result={view.result} onBack={onBack} onRetry={retry}
      onRun={(cards) => onRun(level.def.id, cards)} />;
  }

  const code = current ? puzzleCode(current.def.id) : null;
  const other = view.v === 'ask' ? puzzleCode(view.result.levelId!) : '';

  return (
    <div class={`foto cam-${cam}`}>
      <video ref={video} class="feed" muted playsInline autoPlay aria-hidden="true" />
      {cam === 'on' && overlay && (
        <svg class="dots" viewBox={`0 0 ${overlay.w} ${overlay.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {overlay.corners.map((c, i) => c && <circle key={i} cx={c[0]} cy={c[1]} r={Math.max(overlay.w, overlay.h) / 70} />)}
        </svg>
      )}
      {cam === 'on' && <div class="guide" aria-hidden="true"><span /><span /><span /><span /></div>}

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
          <p>Die Kamera ist hier nicht offen. Mach ein Foto vom ganzen Blatt und wähle es aus.</p>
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
