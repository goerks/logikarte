# Codes und Marker

Eine Quelle: `src/core/codes.ts`. Druck und Scanner verwenden nur diese Datei.

## Für Menschen

Jedes Rätsel hat einen kurzen Code **Welt-Rätsel**, z.B. **1-3**. Er steht gross auf dem Rätselblatt,
auf der Weltkarte der App und im Kopf des Rätsels. So findet ein Kind zu einem ausgedruckten Blatt
das passende Rätsel in der App, auch Tage später.

Technische ID: `w1-03`. Direktaufruf: `https://goerks.github.io/logikarte/#w1-03`.

## Für die Kamera (AprilTag 36h11)

| Nummer | Bedeutung |
|---|---|
| 0–3 | Eckmarker des Blattes (oben links, oben rechts, unten rechts, unten links) |
| 8 | Karte «vor» |
| 9 | Karte «links» |
| 10 | Karte «rechts» |
| 11 | Karte «Apfel» |
| 12–31 | reserviert für weitere Karten und Puzzleteile |
| 32 + (Welt − 1) · 20 + (Rätsel − 1) | Rätsel, z.B. 1-3 → 34, 2-1 → 52 |

**Für den Scanner (M3):** js-aruco2 mit `dictionaryName: 'APRILTAG_36h11'` und `maxHammingDistance: 3`
(Standard 11 liefert Phantom-Marker). Nur Nummern mit Bedeutung annehmen (`markerMeaning(m).kind !== 'unknown'`).
`src/core/detector.test.ts` prüft, dass der Detector jeden gedruckten Marker in allen Drehungen erkennt.

Mehrere Karten derselben Art tragen denselben Marker; die Position auf dem Blatt ergibt die Reihenfolge.
Marker werden mit weissem Ruherand gedruckt (mindestens eine Zelle), Kartenmarker 8 mm, Rätselmarker 16 mm, Eckmarker 14 mm. Masse: `src/print/layout.ts`.
