/**
 * Merker je Einführung: gesehen (oder übersprungen). Ohne Speicher gilt eine Einführung als nicht gesehen.
 * Dazu der aktuelle Schritt für die laufende Sitzung, damit ein Neuladen nicht wieder bei Seite 1 beginnt.
 */
const LEGACY: Record<string, string> = { grundlagen: 'logikarte.intro.v1' }; // Schlüssel seit M3b, muss weiter gelten

export const introKey = (id: string) => LEGACY[id] ?? `logikarte.intro.${id}.v1`;
const stepKey = (id: string) => `${introKey(id)}.schritt`;

export function introSeen(id: string): boolean {
  try { return localStorage.getItem(introKey(id)) !== null; } catch { return false; }
}

export function markIntroSeen(id: string) {
  try { localStorage.setItem(introKey(id), '1'); } catch { /* privater Modus: Einführung kommt beim nächsten Start wieder */ }
  saveIntroStep(id, 0);
}

export function loadIntroStep(id: string): number {
  try { return Math.max(0, Number(sessionStorage.getItem(stepKey(id))) || 0); } catch { return 0; }
}

export function saveIntroStep(id: string, step: number) {
  try {
    if (step > 0) sessionStorage.setItem(stepKey(id), String(step));
    else sessionStorage.removeItem(stepKey(id));
  } catch { /* ohne Speicher: beim Neuladen wieder von vorne */ }
}
