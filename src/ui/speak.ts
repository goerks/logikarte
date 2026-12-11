/** Vorlesen über die Sprachausgabe des Geräts (funktioniert offline auf dem iPad). */
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.rate = 0.92;
  speechSynthesis.speak(u);
}
