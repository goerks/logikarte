/// <reference lib="webworker" />
import { WORLD1 } from '../content/world1';
import { scanImage } from './scan';
import type { ScanImage } from './types';

// Die Erkennung läuft hier, damit der Sucher flüssig bleibt. Bilder bleiben im Speicher des Geräts.
self.onmessage = (e: MessageEvent<{ id: number; img: ScanImage }>) => {
  const { id, img } = e.data;
  try {
    self.postMessage({ id, result: scanImage(img, WORLD1) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
