# M3c – Laminierte Druckstücke (synthetische Fotos)

Frage der Produktverantwortung: Kann man Legeblatt, Aufgabenkarten und Karten laminieren, ohne dass die Erkennung leidet?

Erzeugt mit `LAMINIERT_BERICHT=1 npx vitest run src/scan/laminiert.test.ts`. Bilder: `node e2e/korpus/erzeuge.mjs --laminiert`
(Seed 20261214, 30 Bilder, je 10 leicht, mittel, stark; `test-fotos/laminiert/`). Der Satz wurde nie zum Einstellen verwendet.

## Was simuliert wird

- Spiegelungen von Fenster (Rechteck), Leuchtstoffröhre (Streifen) und Lampe (Ellipse) mit weichem Hof:
  **leicht** 1 Spiegelung, Deckkraft 25–45 %; **mittel** 1–2, 55–80 %, etwas grösser; **stark** 2–3, 90–100 %
  (Kern praktisch weiss, Marker darunter ausgelöscht), deutlich grösser.
- Folie: Grauschleier (2–12 %), leichte Farbverschiebung, Folienrand 4 mm mit Glanzkante, leichte Wellung (bis 1.5 mm Verschiebung).
- Karten und Aufgabenkarte laminiert: Folienrand, grösserer Schatten, eigene Glanzpunkte (10/25/40 % der Karten).
- Im JSON pro Bild: Stärke, Spiegelungen, welche Marker vom Glanz getroffen (Kern ≥ 50 % über dem Marker) und welche
  gesättigt sind (Markermitte im Kern, Deckkraft ≥ 90 %).
- Sonst wie der Legeblatt-Korpus: Drehung, Neigung bis 30°, Druckmassstab 90–100 %, Licht, Rauschen, Unschärfe, JPEG.

## Ergebnis

| Stärke | Bilder | Glanz auf Marker / gesättigt (Bilder) | Rätsel erkannt | falsche Karten/Rätsel | unerkannt | davon «?» | Laufzeit Median / Max |
|---|---|---|---|---|---|---|---|
| leicht | 10 | 7 / 0 | 10 von 10 | 0 | 3 von 64 Karten (4.69 %); bezogen auf alle 150 Felder 2.00 % | 3 | 229 / 378 ms |
| mittel | 10 | 9 / 0 | 10 von 10 | 0 | 5 von 65 Karten (7.69 %); bezogen auf alle 150 Felder 3.33 % | 5 | 239 / 423 ms |
| stark | 10 | 10 / 9 | 6 von 10 | 0 | 33 von 69 Karten (47.83 %); bezogen auf alle 150 Felder 22.00 % | 18 | 470 / 532 ms |

«Glanz auf Marker»: Bilder, in denen ein Spiegelungskern einen Marker mindestens teilweise überdeckt; «gesättigt»: Bilder,
in denen eine Markermitte unter einem praktisch weissen Kern liegt. Unerkannt = «?» oder Karte als leer gelesen bzw.
Feld nicht gelesen (Blatt nicht entzerrbar). Zum Vergleich ohne Laminat (Legeblatt-Korpus): 4 von 284 Karten = 1.41 %.

## Bewertung

- **Nie falsch:** In allen 30 Bildern, auch bei starker Spiegelung, keine falsche Karte und kein falsches Rätsel. Wo der
  Glanz einen Marker auslöscht, kommt «?» (das Kind wählt die Karte in der Bestätigung) oder eine Meldung: fehlende
  Ecke (`missingCorner`, «Ich sehe die Ecke … nicht») oder keine Aufgabe (`noTask`, «Lege die Aufgabenkarte in das
  Feld»). Bei genau einer verdeckten Ecke liest der Scanner die Felder trotzdem (Rückfall über drei Ecken).
- **Leicht** (matte Folie, indirektes Licht): Rätsel immer erkannt, 3 «?» bei 64 Karten. Der Grenzwert «höchstens 2 %
  unerkannte Felder» ist genau erreicht (3 von 150). Die «?» liegen dort, wo die etwas grösseren laminierten Karten
  (Folienrand 0.5–2 mm, Karte dann 29–32 mm breit bei 29 mm Feld) mit ihrem Rand oder Schatten den Marker der
  Nachbarkarte streifen, oder ein kleiner Glanzpunkt auf einer Karte liegt.
- **Mittel** (glänzende Folie, Lampe nicht direkt im Bild): Rätsel immer erkannt, 5 «?» bei 65 Karten (7.7 %).
  Brauchbar, das Kind muss öfter eine Karte antippen.
- **Stark** (glänzende Folie, Deckenlampe oder Fenster spiegelt sich voll): nur 6 von 10 Rätseln erkannt, knapp die
  Hälfte der Karten unerkannt. Kein falsches Ergebnis, aber für das Kind mühsam: Es muss den Winkel ändern.
- Scanner-Änderung dafür (am getrennten Entwicklungssatz, Seed 999, nicht eingecheckt): Findet sich im Aufgabenfeld
  kein Rätselmarker, wird das Feld entzerrt und vergrössert nochmals abgesucht (mehrere Schwellen, nur hart gelesen,
  Hamming-Abstand ≤ 2). Am Entwicklungssatz: bei «mittel» 1 Rätsel mehr erkannt. Alte Sätze unverändert grün.

## Empfehlung für Eltern

1. **Laminieren geht.** Am besten mit **matter Folie** (matte Laminierfolien oder «Anti-Glare»). Glänzende Folie geht
   auch, dann aber auf das Licht achten.
2. **Licht von der Seite**, nicht direkt von oben: Deckenlampe oder helles Fenster sollen sich nicht im Blatt spiegeln.
   Am Tisch beim Fenster sitzen, das Fenster seitlich, nicht hinter dem Kind.
3. **iPad etwas schräg halten** (10–20°), statt genau senkrecht von oben. Dann fällt die Spiegelung der Deckenlampe
   neben das Blatt. Sieht man im Sucher einen weissen Fleck auf einem schwarzen Quadrat: Winkel ändern.
4. **Karten knapp ausschneiden** (Folienrand höchstens 1 mm) oder die kleinen Karten gar nicht laminieren, sondern auf
   Karton kleben. Laminierte Karten mit breitem Rand sind breiter als die Felder und legen sich über den Marker der
   Nachbarkarte.
5. Kommt ein «?», nicht schlimm: Die App rät nie, das Kind tippt die Karte an. Bei vielen «?» die Lampe oder den Winkel ändern.
6. Eine Klarsichthülle wirkt wie glänzende Folie (dazu Falten): lieber nicht.

## Grenzen

- Synthetische Bilder: Spiegelungen sind weiche, flache Flecken. Echte Folie spiegelt je nach Winkel anders, dazu
  Luftblasen, Kratzer, Wellen vom Laminiergerät, das iPad selbst oder der Kopf des Kindes als Spiegelbild.
- 30 Bilder (10 pro Stärke) zeigen die Richtung, nicht die genaue Rate. Ein Test mit echten laminierten Blättern
  (matt und glänzend, Deckenlicht) beim nächsten Spieltest wäre sinnvoll.

## Pro Bild

Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.

| Bild | Rätsel | erwartet | erkannt | Hinweise | gesättigt | ms |
|---|---|---|---|---|---|---|
| w1-01-01-leicht.jpg | w1-01 | ·V·RV·V········ | ·V·RV·V········ |  | – | 292 |
| w1-01-02-mittel.jpg | w1-01 | VVVVVV········· | VVVVVV········· |  | – | 200 |
| w1-01-03-stark.jpg | w1-01 | RRVVV·········· | R?VVV?·?··?···· | missingCorner 2 | – | 490 |
| w1-01-04-leicht.jpg | w1-01 | V·VV·V········· | V·VV·V········· |  | – | 272 |
| w1-01-05-mittel.jpg | w1-01 | VVV············ | ?VV············ |  | – | 292 |
| w1-01-06-stark.jpg | – | VVVVV·V········ | (keine Felder) | missingCorner 1,2 | Ecke 1, Ecke 2, Aufgabe | 336 |
| w1-02-01-leicht.jpg | w1-02 | LL·LVRLR······· | LL·LVRLR······· | missingCorner 3 | – | 378 |
| w1-02-02-mittel.jpg | w1-02 | VARV··········· | VARV··········· |  | – | 231 |
| w1-02-03-stark.jpg | w1-02 | ·LVVLV··LAVR··· | ·LVVLV··LAVR··· | missingCorner 2 | Ecke 2 | 416 |
| w1-02-04-leicht.jpg | w1-02 | V·L·R·V·R·L···· | V·L·R·V·R·L···· |  | – | 229 |
| w1-02-05-mittel.jpg | w1-02 | LLRLRA········· | ?LRLRA········· | outsideSlot 1 | – | 307 |
| w1-02-06-stark.jpg | – | VVRRLRLR······· | VVRRL·?R······· | noTask | Aufgabe, Feld 6, Feld 7 | 532 |
| w1-03-01-leicht.jpg | w1-03 | RVLRVLV········ | ?VLRVLV········ |  | – | 193 |
| w1-03-02-mittel.jpg | w1-03 | RVLLRLVRLV····· | RVLLRLVR?V····· |  | – | 265 |
| w1-03-03-stark.jpg | w1-03 | RRLV··········· | ?·LV··?········ | missingCorner 2 | Ecke 2, Feld 1, Feld 2 | 470 |
| w1-03-04-leicht.jpg | w1-03 | RRVVVV········· | RRVVVV········· |  | – | 194 |
| w1-03-05-mittel.jpg | w1-03 | VRRVVVRR······· | VRRVVVRR······· |  | – | 215 |
| w1-03-06-stark.jpg | – | ARVVV·R········ | (keine Felder) | missingCorner 0,1 | Ecke 0 | 428 |
| w1-04-01-leicht.jpg | w1-04 | ARLRL·········· | ARLRL·········· |  | – | 184 |
| w1-04-02-mittel.jpg | w1-04 | VLV············ | VL?············ |  | – | 239 |
| w1-04-03-stark.jpg | w1-04 | LALRRV·A·V····· | ??LRR?·A·V····· |  | Feld 6 | 242 |
| w1-04-04-leicht.jpg | w1-04 | AALAVA········· | ?ALAVA········· |  | – | 243 |
| w1-04-05-mittel.jpg | w1-04 | AVVAVVLV······· | A?VAVVLV······· |  | – | 226 |
| w1-04-06-stark.jpg | w1-04 | ·LL·ARL········ | ·L?·A?L········ |  | Feld 3, Feld 6 | 278 |
| w1-05-01-leicht.jpg | w1-05 | ·AL··RVAAR·RRAA | ·AL··RVAAR·RRAA |  | – | 142 |
| w1-05-02-mittel.jpg | w1-05 | ·VR·VR··VALR··· | ·VR·VR··VALR··· |  | – | 423 |
| w1-05-03-stark.jpg | – | V·AA·R·LRAAVRA· | V·AA·R·LRA·???· | noTask | Aufgabe, Feld 11, Feld 12, Feld 13, Feld 14 | 476 |
| w1-05-04-leicht.jpg | w1-05 | AARRRLLV······· | A?RRRLLV······· |  | – | 189 |
| w1-05-05-mittel.jpg | w1-05 | RRA·LVRAVV····· | RRA·LVRAVV····· |  | – | 231 |
| w1-05-06-stark.jpg | w1-05 | R·VV·R·AR·L···· | ?·VV·?·AR·?···· | missingCorner 0 | Ecke 0, Feld 1, Feld 11 | 487 |
