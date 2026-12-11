# M3 – Testspielerin (Lina, 8 Jahre)

Frisch gestartet (`--neu`), App unter http://localhost:4173/logikarte/.
Bilder liegen in `.spielerin/` (Bildschirm) und `test-fotos/` (Fotos vom Erwachsenen).

## Was ich gemacht habe

| Schritt | Foto / Aktion | Was passiert ist | Bild |
|---|---|---|---|
| 1 | Weltkarte, grosser Knopf «Foto» | Fotoseite mit Bildchen vom Blatt, «Foto auswählen» | 002, 004 |
| 2 | Foto w1-01-01 (3 × vor) von der Weltkarte aus | App weiss selbst: Rätsel 1-1. «Ich sehe 3 Karten», 3 Pfeile | 008 |
| 3 | «Los» | Pip läuft, 3 Sterne, «Geschafft!» | 010 |
| 4 | Rätsel 1-2 öffnen, kleiner Foto-Knopf, Foto w1-02-06 | «Ich sehe 7 Karten», Lücken bei 1 und 7, falsche Karten | 014 |
| 5 | Karten antippen und ändern bis vor, vor, vor, links, vor, vor | Überschrift zählt mit («Ich sehe 8 …», dann «6 Karten») | 016, 024 |
| 6 | «Los» | 3 Sterne, «Mit nur 6 Karten» | 026 |
| 7 | Rätsel 1-3 offen, Foto w1-05-01 (von 1-5) | «Das ist Rätsel 1-5. Dorthin wechseln? Offen ist gerade Rätsel 1-3.» | 029 |
| 8 | «Ja, zu 1-5» | «Ich sehe 12 Karten» + gelb «1 Karte liegt neben den Feldern» | 031 |
| 9 | Fotos leer-tisch, leer-karten, leer-kartenbogen | «Ich finde kein Rätselblatt. Ist das ganze Blatt im Bild?» | 033, 035, 037 |
| 10 | Rätsel 1-3 normal mit Kartenknöpfen | wie vorher, 3 Sterne mit 8 Karten | 041 |
| 11 | Weltkarte | 9 von 15 Sternen, Foto-Sterne sind gespeichert, 1-4 ist «als Nächstes» | 043 |
| 12 | Foto mit Lücken direkt «Los» | Lücken werden zusammengeschoben, «Pip ist noch nicht beim Stern» | 045 |

## Pro Rätsel

**1-1 Los geht’s** · verstanden: ja · neu: Foto, nicht erklärt, aber das Bild auf der Fotoseite zeigt ein Blatt mit Karten · 1 Versuch · 3 Sterne · Spass 5.
> «Ich hab gar nicht gesagt, welches Rätsel, und es weiss es trotzdem! Cool.»

**1-2 Um die Ecke** · verstanden: ja · neu: Karten im Foto ändern durch Antippen · 1 Versuch (nach dem Ändern) · 3 Sterne · Spass 4.
> «Bei den Fotos lagen alle Karten durcheinander. Ich hab die mit vielen Blauen genommen und dann umgetippt. Nach rechts kommt ein Apfel?! Den gibts hier doch gar nicht.»
> «Ich muss viermal tippen, bis aus links wieder vor wird.»
> «Wo ist Pip? Ich seh das Feld nicht mehr, nur die Karten.»

**1-3 Steine im Weg** (ohne Foto) · verstanden: ja · nichts Neues · 1 Versuch · 3 Sterne · Spass 4. Geht wie vorher.

**1-5 Apfel hinter dem Stein** (nur Foto angeschaut, nicht gelöst) · Wechsel-Frage verstanden: ja.
> «Stimmt, da liegt wirklich eine Karte neben dem Blatt! Die App hat gut geschaut.»

**Leere Fotos**
> «Beim Kartenbogen ist doch das ganze Blatt drauf. Warum fragt es, ob das ganze Blatt im Bild ist?»
> «Die Kamera ist hier nicht offen – hab ich was kaputt gemacht?»

## Bewertung (sachlich)

**Versteht ein Kind «Ich sehe N Karten»?** Ja. Die Zahl steht gross oben, darunter die Karten als Bilder in gleicher Form wie im Spiel. Mit den echten Karten auf dem Blatt kann man vergleichen. Dass die Zahl beim Antippen mitläuft, hilft («jetzt sind es 6»). Kleiner Widerspruch: Es heisst «Ich sehe», auch wenn das Kind die Karte selbst geändert hat.

**Versteht ein Kind, wie man korrigiert?** Teilweise. Der Satz «Sonst tippe eine Karte an, um sie zu ändern» ist klar, Antippen funktioniert. Aber:
- Man weiss nicht, was nach dem Antippen kommt; die Reihe leer → vor → links → rechts → Apfel → leer muss man ausprobieren. Bis zur gewünschten Karte sind bis zu 4 Tipps nötig.
- Der Apfel kommt auch in Rätseln vor, wo er nicht erlaubt ist (1-2).
- Während der Bestätigung ist das Spielfeld nicht zu sehen; das Kind kann nicht prüfen, ob die Karten zum Weg passen (muss das Blatt anschauen).
- Lücken (leere Felder mitten drin) werden beim «Los» still zusammengeschoben. Auf dem Papier lag eine Karte auf Feld 2, im Spiel heisst sie dann Karte 1.

## Lernkurve
Foto-Weg ist leicht zu finden: grosser Knopf auf der Weltkarte und kleiner «Foto»-Knopf im Rätsel. Erstes Foto-Erlebnis (1-1) ist sofort ein Erfolg. Der Sprung kommt beim Korrigieren (1-2): Das ist das erste Mal, dass das Foto nicht passt, und Ändern ist Ausprobieren. Normales Spiel unverändert.

## Die 3 wichtigsten Stolpersteine

1. **stört** – Karte ändern geht nur im Kreis, mit Apfel auch dort, wo er nicht erlaubt ist; bis zu 4 Tipps. `.spielerin/016.png`, `.spielerin/024.png`
   Idee: Beim Antippen eine kleine Auswahl der erlaubten Karten zeigen (plus «weg»).
2. **stört** – «Ich finde kein Rätselblatt. Ist das ganze Blatt im Bild?» beim Kartenbogen, obwohl das ganze Blatt drauf ist; und «Die Kamera ist hier nicht offen» klingt nach Fehler. `.spielerin/037.png`, `.spielerin/004.png`
   Idee: «Das ist kein Rätselblatt. Leg die Karten auf ein Rätselblatt mit Pip.» Den Kamera-Satz weglassen oder freundlicher.
3. **Idee** – In der Bestätigung fehlt das Spielfeld; Lücken werden still zusammengeschoben. `.spielerin/014.png`, `.spielerin/045.png`
   Idee: kleines Feld mit Pip daneben zeigen; Lücken kurz erwähnen («Ich schiebe die Karten zusammen»).

Keine Stelle «blockiert».

## Was mir am besten gefallen hat
Dass die App von alleine weiss, welches Rätsel es ist, und fragt «Das ist Rätsel 1-5. Dorthin wechseln?» (`.spielerin/029.png`). Und dass sie sogar die Karte neben dem Blatt gesehen hat (`.spielerin/031.png`).
