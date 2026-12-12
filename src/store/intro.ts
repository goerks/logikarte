/** Merker, ob die Einführung gesehen (oder übersprungen) wurde. Ohne Speicher gilt sie als nicht gesehen. */
const KEY = 'logikarte.intro.v1';

export function introSeen(): boolean {
  try { return localStorage.getItem(KEY) !== null; } catch { return false; }
}

export function markIntroSeen() {
  try { localStorage.setItem(KEY, '1'); } catch { /* privater Modus: Einführung kommt beim nächsten Start wieder */ }
}
