/// <reference lib="webworker" />
import { ALL_LEVELS } from '../content/worlds';
import { scanImage } from './scan';
import type { ScanImage } from './types';

// Die Erkennung läuft hier, damit der Sucher flüssig bleibt. Bilder bleiben im Speicher des Geräts.
self.onmessage = (e: MessageEvent<{ id: number; img: ScanImage }>) => {
  const { id, img } = e.data;
  try {
    self.postMessage({ id, result: scanImage(img, ALL_LEVELS) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
