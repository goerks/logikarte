# M2 – Bericht der Testspielerin (Lina, 8)

Gespielt am 11.12.2026 mit `npm run spieler -- --sitzung test-results/spielerin …`, App unter http://localhost:4173/logikarte/.
Ergebnis: Welt 1 «Die Wiese» ganz durchgespielt, 15 von 15 Sternen, 9 Versuche für 5 Rätsel.

Hinweis zu den Bildpfaden: Der Ordner `test-results/` wurde während des Spielens einmal von aussen geleert
(vermutlich durch einen parallelen Testlauf). Die Bilder unten sind deshalb auch als Kopie unter
`/tmp/claude-0/s/374656375977/scratchpad/bilder/` abgelegt (gleiche Nummern).

## Erster Eindruck

> «Ein Igel! Der heisst Pip. Er hat einen Apfel auf dem Rücken. Oben ist er gelb, unten ist eine Wiese mit Kreisen. Nur der 1-1 ist offen, die anderen haben so gestrichelte Ränder.»

- **Was für ein Tier ist Pip?** Sofort klar: ein Igel (Stacheln, spitze Nase). Auf der Startseite trägt er einen Apfel auf dem Rücken, das ist süss.
- **Wohin schaut Pip?** Auf dem Spielfeld klar erkennbar: Die spitze Nase zeigt in die Laufrichtung (am Anfang nach rechts). Wenn Pip sich dreht, dreht sich das ganze Bild, nach oben schauend sieht man das Gesicht von vorne mit der Nase oben (017.png). Gut lesbar.
- Startseite: Pips Kopf schaut nach rechts oben, das ist nur Deko, verwirrt nicht.

## 1. Pro Rätsel

### 1-1 · Los geht’s
- Verstanden: **ja**. «Ich zähle: eins, zwei, drei Felder bis zum Stern.»
- Neu: Vor-Karte, Leiste, Los. Erklärt durch Aufgabentext und «Tippe unten auf eine Karte. Sie kommt in die Leiste.»
- Versuche: 1 · Sterne: 3
- Verwirrt: «Der Pfeil auf der Karte zeigt nach oben, aber Pip schaut nach rechts. Hm, geht trotzdem.» (kurz, nicht schlimm)
- Spass: 4

### 1-2 · Um die Ecke
- Verstanden: **ja**. Der Text sagt genau, dass Pip nach links drehen muss.
- Neu: Karten «links» und «rechts». Erklärt nur indirekt über den Satz «einmal nach links drehen». Dass Drehen keinen Schritt macht, wird nicht gesagt; ich hab es geraten.
- Versuche: 1 · Sterne: 3
- Verwirrt: «Läuft Pip bei ‹links› schon ein Feld? Oder dreht er sich nur?»
- Spass: 4

### 1-3 · Steine im Weg
- Verstanden: **ja**
- Neu: Steine. Gut erklärt («kann Pip nicht übersteigen»).
- Versuche: 2 · Sterne: 3
- Verwirrt: Beim ersten Versuch habe ich «links» genommen, weil ich dachte, nach unten geht man links herum. Pip hat nach oben geschaut und ist aus dem Feld gelaufen. «Autsch! Bei Karte 2 läuft Pip aus dem Feld. Tippe auf die Karte, um sie wegzunehmen.» → «Aber Karte 2 ist doch richtig, vor ist vor! Der Fehler war die Karte 1.» Am Bild (Pip schaut nach oben) habe ich es dann doch verstanden und «rechts» genommen. Unten angekommen musste ich nach links drehen, um nach rechts zum Stern zu laufen – da habe ich lange überlegt.
- Spass: 4

### 1-4 · Ein Apfel für Pip
- Verstanden: **ja**
- Neu: Apfel-Karte. Gut erklärt («wenn er genau darauf steht»).
- Versuche: 2 · Sterne: 3
- Verwirrt: Ich habe die Felder mit Pips Feld gezählt und die Apfel-Karte einen Schritt zu spät gelegt. Meldung: «Pip ist beim Stern, aber ein Apfel fehlt noch.» Keine Karte war rot markiert. «Welche Karte ist denn falsch? Pip ist einfach über den Apfel gelaufen.» Beim zweiten Mal genauer gezählt.
- Spass: 4

### 1-5 · Apfel hinter dem Stein
- Verstanden: **ja**
- Neu: nichts Neues, alles zusammen. Gut so.
- Versuche: 3 (1 Fehler, 1× 2 Sterne mit 11 Karten, 1× 3 Sterne mit 10 Karten) · Sterne: 3
- Verwirrt: Pip lief nach unten, ich wollte nach rechts zum Stern und habe «rechts» gelegt. Pip hat sich aber zum Stein gedreht und ist dagegen gelaufen (030.png). «Wieso schaut er jetzt nach links?? Ich hab doch rechts gesagt!» Wieder hiess es «Bei Karte 11 … wegnehmen», obwohl Karte 10 falsch war. Dann «links» genommen, und es ging. Toll: Pip trägt den Apfel danach auf dem Rücken!
  «Es geht auch mit 10. Probierst du es?» – das hat mich angespornt, und ich habe es geschafft.
- Spass: 5

## 2. Lernkurve

- Schritt für Schritt: ja, sehr sauber. Jedes Rätsel bringt genau eine neue Sache (vor → drehen → Steine → Apfel → alles zusammen).
- Sprung: Kein grosser Sprung bei den Dingen, aber beim **Drehen aus Pips Sicht**. In 1-2 und 1-3 (erste Hälfte) ist links/rechts noch wie auf dem Bildschirm. Sobald Pip nach unten schaut, ist «links» plötzlich Bildschirm-rechts. Darauf bereitet kein Rätsel vor und es wird nirgends erklärt. Hier bin ich zweimal hängen geblieben.
- Langweilig: nein. 1-1 ist sehr leicht, aber als Einstieg gut.
- Am Ende der Welt passiert nichts Besonderes: Nach dem letzten Rätsel gibt es kein «Weiter» und kein «Welt geschafft!». Auf der Karte steht nur «15 von 15 Sternen». «Und jetzt? Gibt es noch eine Welt?»

## 3. Die 3 wichtigsten Stolpersteine

1. **Links/rechts aus Pips Sicht wird nie erklärt** – Schwere: **stört** (fast blockierend für jüngere Kinder).
   Wenn Pip nach unten läuft, dreht «rechts» ihn zum Bildschirm-links. Ich habe das nur durch Ausprobieren gemerkt. Hilfreich wäre z. B. eine Vorschau (Pfeil an Pip, wohin er nach der Karte schaut) oder ein Satz wie «Links und rechts sind von Pip aus gesehen» in 1-2/1-3.
   Bild: `test-results/spielerin/030.png` (Kopie: `/tmp/claude-0/s/374656375977/scratchpad/bilder/030.png`), auch `017.png`.

2. **Fehlermeldung zeigt auf die falsche Karte** – Schwere: **stört**.
   «Bei Karte 11 läuft Pip gegen einen Stein. Tippe auf die Karte, um sie wegzunehmen.» Markiert wird die Vor-Karte, an der der Unfall passiert, aber der Fehler war die Dreh-Karte davor. Ein Kind nimmt dann die richtige Karte weg. Gleich in 1-3 («Karte 2», Fehler war Karte 1). Bei der Apfel-Karte am falschen Ort (1-4) wird gar keine Karte markiert, nur «ein Apfel fehlt noch».
   Bilder: `test-results/spielerin/017.png`, `030.png`, `024.png`.

3. **Kein Abschluss am Ende der Welt** – Schwere: **Kleinigkeit**.
   Nach 1-5 fehlt eine Belohnung oder ein Hinweis, wie es weitergeht. Ausserdem gibt es im Erfolgsfenster «Zur Karte» und oben den Zurück-Knopf mit dem gleichen Namen «Zur Karte» (für das Spielwerkzeug zweideutig, der obere ist vom Fenster verdeckt).
   Bild: `test-results/spielerin/033.png`, `035.png`.

Weitere kleine Dinge:
- Der Vor-Pfeil auf der Karte zeigt immer nach oben, Pip läuft am Anfang aber nach rechts (Kleinigkeit, man gewöhnt sich).
- Hinter dem dunklen Erfolgsfenster sind die drei Sterne oben rechts noch leer, nur im Fenster gelb (Kleinigkeit, 008.png).

## «Karten und Rätsel ausdrucken»

> «Da steht ‹Für Erwachsene›. Da sind ganz viele Karten zum Ausschneiden und die Rätsel auf Papier. Mama könnte das drucken, dann kann ich die Karten auf den Tisch legen. Aber was ist das mit der Kamera und den schwarz-weissen Quadraten?»

Bewertung: Ich verstehe als Kind, dass man die Rätsel und Karten auf Papier machen kann. Wofür die Kamera und das 10-cm-Lineal sind, verstehe ich nicht, und in der App gibt es (noch) keinen Kamera-Knopf. Die Seite ist klar als «Für Erwachsene» beschriftet, das passt. Pip ist auf den kleinen Vorschaubildern sehr klein; ob man auf dem Papier seine Blickrichtung gut sieht, konnte ich nicht prüfen. Bild: `test-results/spielerin/037.png`.

## 4. Was mir am besten gefallen hat

- Pip der Igel ist herzig, und er trägt den Apfel auf dem Rücken, wenn er ihn aufgehoben hat!
- Wenn Pip gegen etwas läuft, sieht man genau, wo er steht und wohin er schaut.
- «Es geht auch mit 10. Probierst du es?» – da wollte ich unbedingt die drei Sterne.
- Die Karten sind gross und bunt, jede Farbe hat ihre Bedeutung.
