import type { ScanImage, ScanResult } from './types';

export interface Scanner {
  /** Erkennt ein Bild im Web Worker. Das Bild wird übertragen, nicht kopiert. */
  scan(img: ScanImage): Promise<ScanResult>;
  dispose(): void;
}

export function createScanner(): Scanner {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  let next = 0;
  const waiting = new Map<number, { ok(r: ScanResult): void; fail(e: Error): void }>();
  worker.onmessage = (e: MessageEvent<{ id: number; result?: ScanResult; error?: string }>) => {
    const w = waiting.get(e.data.id);
    if (!w) return;
    waiting.delete(e.data.id);
    if (e.data.result) w.ok(e.data.result); else w.fail(new Error(e.data.error ?? 'Erkennung fehlgeschlagen'));
  };
  return {
    scan(img) {
      const id = next++;
      return new Promise((ok, fail) => {
        waiting.set(id, { ok, fail });
        worker.postMessage({ id, img }, [img.data.buffer]);
      });
    },
    dispose() {
      worker.terminate();
      for (const w of waiting.values()) w.fail(new Error('Scanner beendet'));
      waiting.clear();
    }
  };
}
