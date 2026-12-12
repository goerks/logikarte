# M3c – Aufgabenkarten, Legeblatt und Druck-Bildschirm

## Ziel
Aufgabe und Programm sind getrennt druckbar: viele Aufgaben auf wenig Papier, ein wiederverwendbares Legeblatt, und die Kamera erkennt trotzdem eindeutig, welche Aufgabe gelöst wird.

## Druckstücke (A4 quer)
1. **Aufgabenbogen**: bis 6 Aufgabenkarten (99 × 105 mm, `TASK_CARD`, `taskCardSlots()`), Schneidlinien. Jede Karte: Code gross («1-3»), Titel, kurze Aufgabe, Spielfeld mit Pip in Startrichtung, erlaubte Karten, höchstens N Karten, Rätselmarker unten rechts (`TASK_MARKER`, 16 mm, mit Ruherand) mit Code darunter.
2. **Legeblatt**: Eckmarker 4–7 (`LAY_CORNER_MARKERS`, Lage `cornerCenters()`), gestricheltes Feld «Aufgabe hier hinlegen» (`layBoardLayout().taskField`), Programmleiste mit 15 nummerierten Feldern (`slots`), kurze Bildanleitung (Aufgabe hinlegen → Karten legen → Foto). Immer gleich, für alle Aufgaben.
3. **Kartenbogen**: wie bisher.
Das alte Rätselblatt (Ecken 0–3) entfällt im Druck, bleibt aber für den Scanner lesbar (schon gedruckte Blätter).

## Druck-Bildschirm
- Eigener Bildschirm `#drucken` (für Erwachsene): drei Bereiche «Aufgaben», «Legeblatt», «Kartenbogen» mit Vorschau.
- Aufgaben auswählen (Kacheln pro Welt, «alle», «keine»; Vorgabe: alle ungelösten bzw. alle), daraus entstehen so viele Aufgabenbogen wie nötig (6 pro Blatt). Anzeige «3 Blätter».
- Je ein Knopf «drucken» pro Bereich, plus «Alles drucken». Hinweis A4 quer, 100 % empfohlen, «An Seite anpassen» geht.

## Erkennung
- Legeblatt: Ecken 4–7 → Homographie auf `layBoardLayout()`. Rätselmarker wird gesucht, dessen Mitte im Aufgabenfeld liegt (Toleranz ±10 mm); weitere Rätselmarker ausserhalb werden ignoriert. Kein Marker im Feld → Warnung `noTask` («Lege die Aufgabenkarte in das Feld oben links»). Zwei verschiedene im Feld → `noLevel`.
- Programmleiste: 15 Felder; mehr Karten als `maxCards` des Rätsels → Warnung, Bestätigung zeigt es, kein Raten.
- Altes Rätselblatt (Ecken 0–3) wird weiter erkannt.
- Korpus und Prüfsatz für das Legeblatt (neue Bilder), alter Korpus bleibt.

## Akzeptanzkriterien
- [ ] K1: Aufgabenbogen mit 1–6 Aufgabenkarten, jede mit Code, Spielfeld, erlaubten Karten und eindeutigem Rätselmarker; Schneidlinien; Masse ±0.5 mm.
- [ ] K2: Legeblatt mit Ecken 4–7, Aufgabenfeld und 15 Feldern in Kartengrösse.
- [ ] K3: Druck-Bildschirm: Aufgaben auswählbar, jeder Bereich einzeln druckbar, eine A4-Seite pro Blatt.
- [ ] K4: Foto vom Legeblatt mit Aufgabenkarte im Feld und Karten in der Leiste öffnet das richtige Rätsel mit den Karten; Lösung wird mit Pip geprüft.
- [ ] K5: Liegen weitere Aufgabenkarten neben dem Blatt, zählt nur die im Feld. Fehlt sie, kindgerechter Hinweis.
- [ ] K6: Korpus Legeblatt (≥ 40 Bilder, alle Rätsel, Drehung, Neigung, Licht, Massstab 90–100 %, Aufgabenkarte leicht verschoben/gedreht im Feld) und unabhängiger Prüfsatz: 0 falsche Karten, ≤ 2 % unerkannt. Alter Korpus weiter grün.
- [ ] K7: Kamera-Erkennung im Safari (Webseite) und in der installierten App gleich; `npm run check` grün quer und hoch.
- [ ] K8: Testspielerin druckt (Vorschau), «legt» per Korpusbild und löst ein Rätsel über das Legeblatt.

## Annahmen
- 6 Aufgaben pro Blatt (99 × 105 mm) ist gross genug für Spielfelder bis 6 × 4; Zellgrösse wird auf der Karte berechnet.
- Rätselmarker 16 mm auf der Aufgabenkarte, Kartenmarker unverändert.
