import type { CardKind } from '../core/types';

/**
 * Schnittstelle Scanner ↔ App. Der Scanner kennt keine Spielregeln: Er liefert,
 * was auf welchem Feld liegt; der Kern macht daraus das Programm.
 */

/** Graustufen- oder RGBA-Bild wie ImageData. */
export interface ScanImage { width: number; height: number; data: Uint8ClampedArray }

/** Feldinhalt: erkannte Karte, «?» (unsicher, z.B. zwei Karten im Feld) oder leer (null). */
export type SlotRead = { card: CardKind; confidence: number } | { card: '?'; confidence: number } | null;

export type ScanWarning =
  | { kind: 'missingCorner'; corners: number[] } // 0 oben links, 1 oben rechts, 2 unten rechts, 3 unten links; [] = Ecken unstimmig
  | { kind: 'noSheet' }                          // kein Eckmarker und kein Rätselmarker
  | { kind: 'cardSheet' }                        // zusätzlich zu noSheet: viele Kartenmarker, also wohl der Kartenbogen
  | { kind: 'noLevel' }                          // Ecken ja, Rätselmarker nicht lesbar (Legeblatt: zwei verschiedene Aufgabenkarten im Feld)
  | { kind: 'noTask' }                           // Legeblatt erkannt, aber keine Aufgabenkarte im Aufgabenfeld (Felder trotzdem gelesen)
  | { kind: 'unknownLevel'; id: string }          // Rätselmarker gelesen, Rätsel gibt es nicht
  | { kind: 'outsideSlot'; count: number };       // Karten ausserhalb der Felder

export interface ScanResult {
  levelId: string | null;
  /**
   * Altes Rätselblatt (Ecken 0–3): Länge = maxCards des Rätsels.
   * Legeblatt (Ecken 4–7): immer Länge 15 (`layBoardLayout().slots`); Karten jenseits von maxCards werden
   * normal gemeldet, die App entscheidet.
   * Beim Legeblatt hängen die Felder nicht vom Rätsel ab: Sie werden auch bei `noTask`, `noLevel` und
   * `unknownLevel` geliefert (Länge 15, `levelId` null); die App kann das gerade offene Rätsel verwenden.
   * Leer, wenn beim alten Rätselblatt kein Rätsel erkannt wurde oder das Blatt nicht entzerrt werden konnte
   * (mehr als eine Ecke fehlt, Probe durchgefallen). Fehlt genau eine Ecke, liest der Scanner die Felder trotzdem (Rückfall)
   * und meldet zusätzlich `missingCorner`.
   */
  slots: SlotRead[];
  warnings: ScanWarning[];
  /**
   * Erkannte Ecken (Bildkoordinaten) für die Anzeige im Sucher; Index = Ecke 0 oben links … 3 unten links
   * (beim Legeblatt also Marker 4–7).
   */
  corners: ([number, number] | null)[];
  /** Welches Blatt erkannt wurde: altes Rätselblatt (Ecken 0–3) oder Legeblatt (Ecken 4–7). Fehlt ohne Blatt. */
  sheet?: 'puzzle' | 'lay';
  ms: number;
}
