# M3b – Einführung

## Lernziel
Ein Kind, das die App zum ersten Mal öffnet, weiss nach zwei Minuten, was Pip will, was die Karten tun und wie man ein Programm startet – ohne dass ein Erwachsener erklären muss.

## Neu in dieser Etappe
Eine geführte Einführung beim ersten Start: kurze Bildergeschichte und zwei geführte Übungen. Jederzeit überspringbar und später wieder aufrufbar.

## Spielregeln und Ablauf
1. Erster Start (noch kein Fortschritt, Einführung nie gesehen): Statt der Weltkarte erscheint die Einführung.
2. Bildergeschichte, 4 Seiten, je ein Bild, ein bis zwei kurze Sätze, Vorlese-Knopf, «Weiter» und «Überspringen»:
   1. «Das ist Pip, der Igel. Pip will zum Stern.»
   2. «Pip läuft nur, wenn du ihm Karten gibst.» – die vier Karten vor, links, rechts, Apfel mit Bild.
   3. «Lege Karten in die Leiste. Dann tippe auf Los.»
   4. «Am Tisch geht das auch: Karten aufs Blatt legen und mit Foto zeigen.»
3. Übung 1 (geführt): Pip zwei Felder vor dem Stern. Ein leuchtender Finger zeigt nacheinander auf «vor», «vor», «Los». Andere Knöpfe sind gedämpft. Nach dem Ziel: «Super! So einfach ist das.»
4. Übung 2 (geführt): Pip muss abbiegen. Hinweis: «Links und rechts sind aus Pips Sicht. Schau auf den orangen Punkt: Dort ist links.» Finger führt «vor», «links», «vor», «Los». Tippt das Kind etwas anderes, freundlicher Hinweis und die Karte lässt sich wegnehmen.
5. Abschluss: «Jetzt kannst du es alleine!» → Weltkarte, Rätsel 1-1 leuchtet als Nächstes.
6. Weltkarte: Knopf «Anleitung» startet die Einführung jederzeit neu.

## Akzeptanzkriterien
- [ ] K1: Gegeben ein frisches Gerät, wenn die App startet, dann erscheint die Einführung statt der Weltkarte.
- [ ] K2: Gegeben ein Gerät mit Fortschritt oder gesehener Einführung, dann startet die App wie bisher mit der Weltkarte.
- [ ] K3: Auf jeder Seite und in jeder Übung gibt es «Überspringen» (≥ 44 px); danach Weltkarte, und die Einführung kommt nicht mehr automatisch.
- [ ] K4: Die Bildergeschichte hat 4 Seiten mit Bild, kurzem Text, Vorlese-Knopf und «Weiter»; die vier Karten sehen aus wie im Spiel.
- [ ] K5: Übung 1 und 2 zeigen mit Finger und Hervorhebung den nächsten Schritt; mit den gezeigten Schritten erreicht Pip den Stern. Falsches Tippen führt zu einem freundlichen Hinweis, nicht zu einer Sackgasse.
- [ ] K6: Übungen geben keine Sterne der Welt und erscheinen nicht auf der Weltkarte und nicht im Druck.
- [ ] K7: Knopf «Anleitung» auf der Weltkarte startet die Einführung erneut; Fortschritt bleibt erhalten.
- [ ] K8: Quer und hoch ohne Scrollen, offline, `prefers-reduced-motion` beachtet; `npm run check` grün.
- [ ] K9: Die KI-Testspielerin startet frisch, kommt ohne Hilfe durch die Einführung und löst danach 1-1 und 1-2 ohne Fehlversuch wegen links/rechts.

## Ausdrücklich nicht enthalten
- Vertonung mit eigener Stimme (Vorlesen nutzt die Sprachausgabe des Geräts wie bisher).
- Einführung neuer Karten in späteren Welten (Muster wiederverwendbar halten).

## Annahmen
- Übungen sind eigene Rätsel (`t-01`, `t-02`) ausserhalb der Welten, ohne Rätselcode und Marker.
- Merker im localStorage `logikarte.intro.v1`; ohne Speicher (privater Modus) erscheint die Einführung bei jedem Start, kann aber übersprungen werden.

## Spieltest-Aufgaben
1. Tochter öffnet die App in einem frischen Browser (oder nach «Anleitung»): Kommt sie ohne Hilfe durch?
2. Versteht sie danach links/rechts aus Pips Sicht?
3. Wird «Überspringen» gefunden, wenn sie keine Lust hat?
