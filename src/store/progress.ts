/** Fortschritt lokal auf dem Gerät: Sterne pro Level. Später gegen einen Webservice austauschbar. */
export type Progress = Record<string, number>;
const KEY = 'logikarte.progress.v1';

export function loadProgress(): Progress {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Progress; } catch { return {}; }
}

export function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* privater Modus: dann eben ohne Speichern */ }
}
