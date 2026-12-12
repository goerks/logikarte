# M3d – Hüpfkarte und Welt 2 «Am Bach»

## Lernziel
Das Kind lernt einen neuen Befehl mit eigener Regel kennen und plant längere Wege, in denen es zwischen
mehreren Möglichkeiten wählen muss (laufen oder hüpfen, links oder rechts herum).

## Neu in dieser Etappe
Genau eine neue Karte: **Hüpfen** – Pip springt zwei Felder nach vorne und überspringt dabei ein Feld.
Keine Schleifen, keine Bedingungen (das bleibt für M5).

## Spielregeln
- **Hüpfen**: Pip springt in Blickrichtung über das nächste Feld auf das übernächste.
  - Übersprungen werden darf: Wiese, Stein, Wasser, Apfel (der Apfel bleibt liegen).
  - Landen muss Pip auf einem freien Feld im Spielfeld (kein Stein, kein Wasser). Sonst: Pip stösst an bzw. platscht – das Programm hält, die Karte wird markiert wie bisher.
- **Wasser** (neues Feld, im Raster `~`): Darauf kann Pip nicht laufen (wie ein Stein), aber man kann es überspringen.
- Alles andere bleibt: Sterne nach Kartenzahl, Rätselcode, Aufgabenkarte, Legeblatt.

## Inhalte
- Welt 2 «Am Bach» mit 5 Rätseln (2-1 … 2-5), Schwierigkeit steigend:
  2-1 erster Sprung über einen Stein, 2-2 über den Bach, 2-3 Sprung und Abbiegen, 2-4 Apfel vor dem Bach (laufen statt hüpfen, sonst bleibt der Apfel liegen), 2-5 langer Weg mit Wahl zwischen Umweg und Sprung (kürzeste Lösung nur mit Sprung).
- Jedes Rätsel: `best` vom Löser bestätigt, `cards` zeigt die erlaubten Karten.
- Einführung der Hüpfkarte als Daten (wie die Grundeinführung): erscheint einmal beim ersten Öffnen von Welt 2, 2 Bildseiten + 1 geführte Übung, überspringbar, über «Anleitung» wieder aufrufbar.

## Durchgängig eingebaut
- Kern: Kartentyp, Interpreter-Ereignis `jump` (und `splash` bei Wasser), Löser, Kartencode `J`. Tests.
- Bühne: Wasser-Feld, Hüpf-Animation von Pip (reduzierte Bewegung beachten).
- App: Kartenknopf «hüpfen» (eigene Farbe, eigenes Symbol), Weltkarte mit Welt 2.
- Druck: Hüpfkarte im Kartenbogen (Aufteilung der 36 Karten neu, z.B. 14 vor, 7 links, 7 rechts, 4 Apfel, 4 hüpfen), Aufgabenkarten von Welt 2, Legende.
- Erkennung: Kartenmarker 12 = hüpfen (aus dem reservierten Bereich), Scanner, Korpus um Hüpfkarten erweitert, 0 falsche Karten.

## Akzeptanzkriterien
- [ ] K1: Interpreter und Löser kennen «hüpfen» und Wasser; Unit-Tests für alle Regelfälle (über Stein, über Wasser, über Apfel, Landung auf Stein/Wasser/Rand).
- [ ] K2: Welt 2 mit 5 Rätseln, alle vom Löser bestätigt, Schwierigkeit steigend; jedes 2-x braucht die Hüpfkarte für 3 Sterne.
- [ ] K3: Einführung der Hüpfkarte beim ersten Öffnen von Welt 2, überspringbar, wieder aufrufbar.
- [ ] K4: Kartenbogen mit Hüpfkarten, Marker eindeutig und lesbar; Aufgabenkarten 2-1 … 2-5 druckbar; A4-Sicherheitsrand-Tests grün.
- [ ] K5: Foto-Erkennung liest Hüpfkarten; Korpus mit Hüpfkarten: 0 falsche Karten, ≤ 2 % unerkannt.
- [ ] K6: Bühne zeigt Wasser und Hüpfen verständlich (quer und hoch), `npm run check` grün.
- [ ] K7: KI-Testspielerin spielt Welt 2 frisch und versteht die Hüpfkarte ohne Hilfe.

## Ausdrücklich nicht enthalten
- Schleifen, Bedingungen, Funktionen; Belohnungen; Kartenvorrat pro Rätsel (Backlog B2).

## Annahmen
- Welt 2 ist wie Welt 1 sofort offen; das erste ungelöste Rätsel leuchtet.
