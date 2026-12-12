# M3c – Korpus-Bericht Legeblatt (synthetische Fotos)

Erzeugt mit `KORPUS_BERICHT=M3c npm run korpus`. Generator: `e2e/korpus/erzeuge.mjs --blatt legeblatt` (fester Seed,
Lauf reproduzierbar). Legeblatt und Aufgabenkarten kommen aus dem echten Druck-Bildschirm (`#drucken`,
`data-doc="legeblatt"`, `svg.taskcard[data-task]`), Karten aus dem Kartenbogen.

- **Legeblatt** `test-fotos/legeblatt/` (Seed 20261212): daran wurde die Legeblatt-Erkennung entwickelt.
- **Legeblatt-Prüfsatz** `test-fotos/legeblatt-pruefsatz/` (Seed 7319, `--hart`): erst nach der Entwicklung erzeugt
  und genau einmal ausgewertet, nie zum Einstellen verwendet. Härter: Neigung bis 35°, Unschärfe bis 1.4 px,
  Blatt kleiner im Bild, mehr Rauschen, dunkleres Licht.
- Verlauf: Beide Sätze wurden ein zweites Mal erzeugt (gleiche Seeds), weil die Druck-Rolle danach den
  Rätselmarker auf der Aufgabenkarte 2 mm nach innen verschoben hat (`TASK_MARKER` 8 statt 6 mm vom Rand).
  Der Scanner wurde zwischen den Auswertungen nicht verändert; beide Stände: 0 falsche Karten oder Rätsel.
- Szenen: Aufgabenkarte im Aufgabenfeld um ±5 mm verschoben und ±8° gedreht, mit eigenem Druckmassstab;
  manchmal 1–2 weitere Aufgabenkarten neben dem Blatt (müssen ignoriert werden); einige Bilder ohne Aufgabenkarte
  im Feld (Erwartung `noTask`, kein Rätsel, 15 Felder gelesen); Karten schief, mit Lücken, verkehrt, selten eine Karte mehr als
  `maxCards` (wird normal gemeldet); verdeckte Ecke (Rückfall über drei Eckmarker).
- Grenzen wie M3: 0 falsche Karten oder Rätsel, höchstens 2 % unerkannte Felder (alle 15 Felder gezählt),
  Bilder ohne Aufgabenkarte geben `noTask`, Median der Laufzeit unter 600 ms (Maximum nur berichtet).
- Der alte Korpus und Prüfsatz (Rätselblatt, Ecken 0–3) laufen unverändert mit (Bericht `M3-korpus.md`).

## Ergebnis Legeblatt

- Bilder: 45 (42 Legeblätter mit Aufgabenkarte, 3 ohne Aufgabenkarte im Feld)
- Felder: 630, davon mit Karte: 284
- Falsche Karten/Rätsel: 0
- Unerkannte Felder («?» oder Karte übersehen): 4 = 0.63 %
- Trefferquote Felder: 99.37 %
- Unerkannt bezogen auf gelegte Karten: 4 von 284 = 1.41 %
- Ohne Aufgabenkarte im Feld richtig «noTask» (kein Rätsel, 15 Felder gelesen): ja
- Laufzeit pro Bild (Node, 1600×1200): Median 177 ms, Mittel 191 ms, Maximum 386 ms

## Ergebnis Legeblatt-Prüfsatz

- Bilder: 20 (17 Legeblätter mit Aufgabenkarte, 3 ohne Aufgabenkarte im Feld)
- Felder: 255, davon mit Karte: 104
- Falsche Karten/Rätsel: 0
- Unerkannte Felder («?» oder Karte übersehen): 0 = 0.00 %
- Trefferquote Felder: 100.00 %
- Unerkannt bezogen auf gelegte Karten: 0 von 104 = 0.00 %
- Ohne Aufgabenkarte im Feld richtig «noTask» (kein Rätsel, 15 Felder gelesen): ja
- Laufzeit pro Bild (Node, 1600×1200): Median 226 ms, Mittel 224 ms, Maximum 362 ms

## Zusammensetzung Legeblatt

- Rätsel: w1-01 8×, w1-02 8×, w1-03 9×, w1-04 9×, w1-05 8×; ohne Aufgabenkarte: 3
- Drehung 34–344°, Neigung 1–30°, Druckmassstab 91–100 %
- Auflösung des Blatts 2.7–4.2 px/mm (Kartenmarker 8 mm ≈ 22–33 px), Unschärfe 0.0–1.1 px, JPEG-Qualität 60–83
- Karten schief am Feldrand: 34, verkehrt herum: 19, Karten neben dem Blatt: 6
- Bilder mit verdeckter Ecke: 2 (Rückfall über drei Eckmarker)
- Aufgabenkarte im Feld: 42 Bilder, verschoben x -5.0 bis 5.0 mm, y -4.9 bis 4.9 mm, gedreht -7.5 bis 7.4°, Druckmassstab 90 bis 100 %
- Ohne Aufgabenkarte im Feld: 3 Bilder; weitere Aufgabenkarten neben dem Blatt: 29 (in 20 Bildern)
- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.

## Zusammensetzung Legeblatt-Prüfsatz

- Rätsel: w1-01 3×, w1-02 3×, w1-03 4×, w1-04 4×, w1-05 3×; ohne Aufgabenkarte: 3
- Drehung 3–354°, Neigung 2–35°, Druckmassstab 90–100 %
- Auflösung des Blatts 2.6–4.6 px/mm (Kartenmarker 8 mm ≈ 21–36 px), Unschärfe 0.0–1.3 px, JPEG-Qualität 60–77
- Karten schief am Feldrand: 8, verkehrt herum: 6, Karten neben dem Blatt: 7
- Bilder mit verdeckter Ecke: 2 (Rückfall über drei Eckmarker)
- Aufgabenkarte im Feld: 17 Bilder, verschoben x -4.5 bis 4.6 mm, y -4.8 bis 4.5 mm, gedreht -7.3 bis 7.7°, Druckmassstab 92 bis 100 %
- Ohne Aufgabenkarte im Feld: 3 Bilder; weitere Aufgabenkarten neben dem Blatt: 11 (in 7 Bildern)
- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.

## Probe der Entzerrung beim Legeblatt

- Beim alten Rätselblatt prüft der Rätselmarker an fester Stelle die Homographie. Die Aufgabenkarte liegt lose,
  diese Probe gibt es hier nicht. Stattdessen müssen alle vier Ecken jedes Eckmarkers (16 Punkte) auf 2.5 mm an
  ihrer Sollage liegen. In die Rechnung gehen nur die vier Mittelpunkte ein; Grösse (14 mm), Form und Drehung
  jedes Eckmarkers prüfen sie unabhängig. Im Rückfall (eine Ecke fehlt) wird über die 12 Markerecken der drei
  übrigen Eckmarker ausgeglichen, und dieselbe Probe prüft deren Restfehler.
- Zusätzlich muss der Rätselmarker im Feld 16 mm × 0.8–1.25 gross und ungefähr quadratisch sein, Kartenmarker
  wie bisher 8 mm × 0.75–1.25.

## Pro Bild: Legeblatt

Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.

| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |
|---|---|---|---|---|---|
| ohne-aufgabe-1.jpg | – |  | LAVLVRRRV······ | noTask | 240 |
| ohne-aufgabe-2.jpg | – |  | ·R··L·V?V·V·V·· | noTask | 280 |
| ohne-aufgabe-3.jpg | – |  | LRRA··········· | noTask | 386 |
| w1-01-01.jpg | w1-01 | ·VV············ | ·VV············ |  | 216 |
| w1-01-02.jpg | w1-01 | VLV············ | VLV············ |  | 201 |
| w1-01-03.jpg | w1-01 | ·VR············ | ·VR············ |  | 199 |
| w1-01-04.jpg | w1-01 | VA·VV··V······· | VA·VV··V······· |  | 202 |
| w1-01-05.jpg | w1-01 | ·VVVV·VV······· | ·VVVV·VV······· |  | 158 |
| w1-01-06.jpg | w1-01 | VVAVV·········· | VVAVV·········· |  | 200 |
| w1-01-07.jpg | w1-01 | VVVVV·········· | VVVVV·········· |  | 190 |
| w1-01-08.jpg | w1-01 | RVVVVV········· | RVVVVV········· |  | 212 |
| w1-02-01.jpg | w1-02 | VVRLLRLRR······ | VVRLLRLRR······ |  | 149 |
| w1-02-02.jpg | w1-02 | ··AV·RRLLLVL··· | ··AV·RRLLLVL··· | outsideSlot 1 | 183 |
| w1-02-03.jpg | w1-02 | VARL··········· | VARL··········· | outsideSlot 1 | 228 |
| w1-02-04.jpg | w1-02 | LLRVARV········ | LLRVARV········ |  | 145 |
| w1-02-05.jpg | w1-02 | VVA·L·········· | VVA·L·········· |  | 175 |
| w1-02-06.jpg | w1-02 | RVRLRVVV······· | R?RLRVVV······· |  | 207 |
| w1-02-07.jpg | w1-02 | LLRVVRL·VV····· | LLR?VRL·VV····· |  | 150 |
| w1-02-08.jpg | w1-02 | R·VRLLL········ | R·VRLLL········ |  | 177 |
| w1-03-01.jpg | w1-03 | VRVVRVV········ | V?VVRVV········ |  | 166 |
| w1-03-02.jpg | w1-03 | VRLR··········· | VRLR··········· |  | 242 |
| w1-03-03.jpg | w1-03 | LRVRRALLRLL···· | LRVRRALLRLL···· |  | 140 |
| w1-03-04.jpg | w1-03 | RVRLRVLR······· | RVRLRVLR······· |  | 135 |
| w1-03-05.jpg | w1-03 | VRLLVLVLL······ | VRLLVLVLL······ |  | 153 |
| w1-03-06.jpg | w1-03 | VRRRRV········· | VRRRRV········· |  | 209 |
| w1-03-07.jpg | w1-03 | RVVVLVVVVL····· | RVVVLVVVVL····· |  | 158 |
| w1-03-08.jpg | w1-03 | RRRLVRRV······· | RRRLVRRV······· | outsideSlot 1 | 135 |
| w1-03-ecke.jpg | w1-03 | LVA·VV·L······· | LVA·VV·L······· | missingCorner 1 | 355 |
| w1-04-01.jpg | w1-04 | AVL·VV·LLL····· | AVL·VV·LLL····· |  | 191 |
| w1-04-02.jpg | w1-04 | LA·RRLV·V·V··R· | LA·RRLV·V·V··R· |  | 149 |
| w1-04-03.jpg | w1-04 | RRLL·VA········ | RRLL·VA········ |  | 197 |
| w1-04-04.jpg | w1-04 | LALLV·········· | LALLV·········· |  | 171 |
| w1-04-05.jpg | w1-04 | VAARL·········· | VAARL·········· |  | 218 |
| w1-04-06.jpg | w1-04 | ·LRLA·········· | ·LRLA·········· |  | 246 |
| w1-04-07.jpg | w1-04 | VRVAAAA········ | VRVAAAA········ |  | 149 |
| w1-04-08.jpg | w1-04 | ARRA··········· | ARRA··········· |  | 176 |
| w1-04-ecke.jpg | w1-04 | VVA·RV·LL······ | VVA·RV·LL······ | missingCorner 0 | 270 |
| w1-05-01.jpg | w1-05 | VAAAVVLAL······ | VAAAVVLAL······ |  | 125 |
| w1-05-02.jpg | w1-05 | A·VVALRLVLL···· | A·VVALRLVLL···· |  | 134 |
| w1-05-03.jpg | w1-05 | LAAARAAAARAV·L· | ?AAARAAAARAV·L· |  | 128 |
| w1-05-04.jpg | w1-05 | ARVRV··RRA····· | ARVRV··RRA····· |  | 160 |
| w1-05-05.jpg | w1-05 | LLRRV··LRR····· | LLRRV··LRR····· |  | 165 |
| w1-05-06.jpg | w1-05 | ·R·V·LLAAV·L·V· | ·R·V·LLAAV·L·V· |  | 165 |
| w1-05-07.jpg | w1-05 | VRALVRV········ | VRALVRV········ | outsideSlot 1 | 168 |
| w1-05-08.jpg | w1-05 | LALALL········· | LALALL········· |  | 201 |

## Pro Bild: Legeblatt-Prüfsatz

| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |
|---|---|---|---|---|---|
| ohne-aufgabe-1.jpg | – |  | LRVRV·········· | noTask | 347 |
| ohne-aufgabe-2.jpg | – |  | LLRVR·········· | noTask | 323 |
| ohne-aufgabe-3.jpg | – |  | ··L·LAR··RRRLR· | noTask | 257 |
| w1-01-01.jpg | w1-01 | VLVVV·········· | VLVVV·········· | outsideSlot 1 | 161 |
| w1-01-02.jpg | w1-01 | VVVV··········· | VVVV··········· |  | 233 |
| w1-01-03.jpg | w1-01 | VV·VV·········· | VV·VV·········· |  | 191 |
| w1-02-01.jpg | w1-02 | LLRV··········· | LLRV··········· |  | 226 |
| w1-02-02.jpg | w1-02 | VR··LL··R·R···· | VR··LL··R·R···· |  | 209 |
| w1-02-03.jpg | w1-02 | RVVR·V··R······ | RVVR·V··R······ | outsideSlot 1 | 230 |
| w1-03-01.jpg | w1-03 | VR·RL·RRVRL···· | VR·RL·RRVRL···· | outsideSlot 1 | 155 |
| w1-03-02.jpg | w1-03 | LLLL··········· | LLLL··········· |  | 205 |
| w1-03-03.jpg | w1-03 | R·LVR·········· | R·LVR·········· |  | 243 |
| w1-03-ecke.jpg | w1-03 | RLRL··LALV····· | RLRL··LALV····· | missingCorner 1 | 278 |
| w1-04-01.jpg | w1-04 | VARAAR········· | VARAAR········· | outsideSlot 1 | 240 |
| w1-04-02.jpg | w1-04 | ALRA··········· | ALRA··········· | outsideSlot 1 | 179 |
| w1-04-03.jpg | w1-04 | RVALVAL········ | RVALVAL········ |  | 157 |
| w1-04-ecke.jpg | w1-04 | VVARALAA······· | VVARALAA······· | missingCorner 0; outsideSlot 1 | 362 |
| w1-05-01.jpg | w1-05 | LV·RA·LLR·AALA· | LV·RA·LLR·AALA· |  | 147 |
| w1-05-02.jpg | w1-05 | RR·VVLR········ | RR·VVLR········ |  | 187 |
| w1-05-03.jpg | w1-05 | LVVLLVRA······· | LVVLLVRA······· |  | 142 |
