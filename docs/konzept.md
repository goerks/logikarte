# Konzept Logikarte

## Ziel

Ein Kind lernt Programmieren spielerisch, mit dem Fokus auf dem Tisch statt auf dem Bildschirm.
Gelegte Karten werden mit einem Foto digitalisiert und als Animation abgespielt.

## Entscheide

- Start mit Pfeilkarten auf Papier (A), Ausbau zum Puzzle-Stecksystem aus Karton (B).
- PWA für iPad, offline. Ein Webservice ist optional und wird nicht vorausgesetzt.
- Erkennung über gedruckte Marker (ArUco) auf jeder Karte und vier Eckmarker auf der Unterlage.
  Auf dem Gerät, ohne Internet und ohne KI. Fotos verlassen das Gerät nie.
- Figur: Pip, ein Igel, in Vogelperspektive wie das Spielfeld. Die Schnauze zeigt die Laufrichtung.
- Jedes Rätsel hat einen Code für Menschen («1-3») und einen Marker für die Kamera, siehe [codes.md](codes.md).
  Gedruckte Blätter lassen sich so jederzeit dem Rätsel in der App zuordnen.
- Ein Programmbaum für A und B: Bei A gibt die Leiste die Reihenfolge vor, bei B die Lage
  (von oben nach unten, Einrückung = gehört in die Schleife).

## Spielsprache

Siehe `src/core/types.ts`. Befehle: `move`, `turn L/R`, `act pick`, `repeat`, `if`, `call`.
Der Interpreter (`src/core/interpreter.ts`) liefert ein Ereignis pro Schritt; Bühne und Tests nutzen dieselben Ereignisse.
Endlosschleifen werden nach 500 Schritten gestoppt.

## Regeln

- Pip gewinnt, sobald er auf dem Stern steht und alle Äpfel gesammelt hat.
- Läuft Pip gegen einen Stein oder aus dem Feld, hält das Programm an. Die Karte wird markiert.
- 3 Sterne bei der kleinsten möglichen Kartenzahl, sonst 2.

## Lernpfad

1. Abfolge 2. Debugging 3. Wiederholung 4. Aktionen 5. Bedingung 6. Funktion 7. Variable 8. Parameter

## Meilensteine

| | Inhalt |
|---|---|
| M0 | Gerüst, PWA, Deployment |
| M1 | Spielkern zum Antippen, 5 Rätsel |
| M2 | Druckmaterial Stufe 1, Druckansicht in der App |
| M3 | Live-Sucher, Marker, Entzerrung, Bestätigung, Testsammlung mit echten Fotos |
| M3b | Einführung beim ersten Start: Bildergeschichte und zwei geführte Übungen, überspringbar |
| M4 | Design, Geschichte, Klang, Vorlesen |
| M5 | Debugging-Modus, Schleifenkarte, Rätsel 11–25 |
| M6 | Puzzle-Stecksystem, Parser mit Einrückung, Bedingungen |
| M7 | Funktionen, Variablen (Rucksack), Parameter, Welt 2 |

## Offene Punkte

- Alter und Lesefähigkeit des Kindes (Annahme: nur Symbole, Texte werden vorgelesen)
- Figur und Welt: Pip der Igel auf der Wiese (entschieden in M2)
- iPad-Modell und Drucker
- Herstellung des Kartons für B (Hand oder Laser)
