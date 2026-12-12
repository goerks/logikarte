# M3d – Korpus-Bericht Hüpfkarte und Welt 2 (synthetische Fotos)

Erzeugt mit `KORPUS_BERICHT=M3d npm run korpus`. Generator: `e2e/korpus/erzeuge.mjs --huepfen` (fester Seed, Lauf
reproduzierbar). Legeblatt, Aufgabenkarten von Welt 2 (`svg.taskcard[data-task="w2-0x"]`) und Karten kommen aus dem
echten Druck-Bildschirm (`#drucken`), die Hüpfkarte aus dem Kartenbogen (`.pcard[data-card="jump"]`, Kartenmarker 12).

- **Hüpfen** `test-fotos/huepfen/` (Seed 20261216, 5 Bilder pro Rätsel 2-1 … 2-5, 2 mit verdeckter Ecke, 3 ohne
  Aufgabenkarte im Feld): Entwicklungssatz. Am Scanner musste nichts eingestellt werden.
- **Hüpfen-Prüfsatz** `test-fotos/huepfen-pruefsatz/` (Seed 8821, `--hart`, 2 Bilder pro Rätsel, 2 Ecke, 3 ohne
  Aufgabe): erst erzeugt, als der Scanner fertig war, und genau einmal ausgewertet. Härter: Neigung bis 35°,
  Unschärfe bis 1.4 px, Blatt kleiner im Bild, mehr Rauschen, dunkleres Licht.
- Szenen wie beim Legeblatt-Korpus (M3c): Aufgabenkarte verschoben und gedreht, weitere Aufgabenkarten neben dem
  Blatt, Karten schief, mit Lücken, verkehrt, selten eine Karte mehr als `maxCards`, lose Karten neben dem Blatt,
  verdeckte Ecke. Neu: Hüpfkarten in den Feldern (erlaubt in allen Rätseln von Welt 2) und als falsch gelegte
  oder lose Karte; Rätsel aus Welt 2 mit bis zu 13 Karten (2-5).
- Gescannt wird mit allen Rätseln aller Welten (`ALL_LEVELS`), wie im Worker der App.
- Grenzen wie M3/M3c: 0 falsche Karten oder Rätsel, höchstens 2 % unerkannte Felder, Bilder ohne Aufgabenkarte
  geben `noTask`, Median der Laufzeit unter 600 ms.
- **Die 2-%-Grenze gilt pro Feld:** gezählt werden alle 15 Felder des Legeblatts, auch die leeren (wie M3c).
  Zusätzlich steht «unerkannt pro gelegte Karte» da (nur Felder mit Karte im Nenner). Diese Zahl ist strenger und
  wird berichtet, aber nicht begrenzt; im Hüpfen-Prüfsatz liegt sie über 2 % (siehe Bewertung).

## Alle Sätze (gleicher Lauf, Scanner mit fünf Kartenmarkern)

| Satz | Bilder | Felder | gelegte Karten | falsch | unerkannt pro Feld (Grenze 2 %) | unerkannt pro gelegte Karte (nur berichtet) | Median ms |
|---|---|---|---|---|---|---|---|
| Korpus | 50 | 454 | 292 | 0 | 4 = 0.88 % | 1.37 % | 116 |
| Prüfsatz | 25 | 214 | 132 | 0 | 1 = 0.47 % | 0.76 % | 133 |
| Legeblatt | 45 | 630 | 284 | 0 | 4 = 0.63 % | 1.41 % | 172 |
| Legeblatt-Prüfsatz | 20 | 255 | 104 | 0 | 0 = 0.00 % | 0.00 % | 200 |
| Hüpfen | 30 | 405 | 171 | 0 | 1 = 0.25 % | 0.58 % | 168 |
| Hüpfen-Prüfsatz | 15 | 180 | 73 | 0 | 3 = 1.67 % | 4.11 % | 218 |

Die alten Sätze (Korpus, Prüfsatz, Legeblatt, Legeblatt-Prüfsatz) sind nicht neu erzeugt (bytegleich) und ergeben
dieselben Zahlen wie vor M3d (`M3-korpus.md`, `M3c-korpus.md`).

## Ergebnis Hüpfen

- Bilder: 30 (27 Legeblätter mit Aufgabenkarte, 3 ohne Aufgabenkarte im Feld)
- Felder: 405, davon mit Karte: 171
- Falsche Karten/Rätsel: 0
- Unerkannte Felder («?» oder Karte übersehen): 1 = 0.25 %
- Trefferquote Felder: 99.75 %
- Unerkannt bezogen auf gelegte Karten: 1 von 171 = 0.58 %
- Hüpfkarten: 47 gelegt, 46 richtig gelesen, 1 unerkannt, 0 als andere Karte gelesen; andere Karte oder leeres Feld als «hüpfen» gelesen: 0
- Ohne Aufgabenkarte im Feld richtig «noTask» (kein Rätsel, 15 Felder gelesen): ja
- Laufzeit pro Bild (Node, 1600×1200): Median 168 ms, Mittel 190 ms, Maximum 477 ms

## Ergebnis Hüpfen-Prüfsatz

- Bilder: 15 (12 Legeblätter mit Aufgabenkarte, 3 ohne Aufgabenkarte im Feld)
- Felder: 180, davon mit Karte: 73
- Falsche Karten/Rätsel: 0
- Unerkannte Felder («?» oder Karte übersehen): 3 = 1.67 %
- Trefferquote Felder: 98.33 %
- Unerkannt bezogen auf gelegte Karten: 3 von 73 = 4.11 %
- Hüpfkarten: 16 gelegt, 16 richtig gelesen, 0 unerkannt, 0 als andere Karte gelesen; andere Karte oder leeres Feld als «hüpfen» gelesen: 0
- Ohne Aufgabenkarte im Feld richtig «noTask» (kein Rätsel, 15 Felder gelesen): ja
- Laufzeit pro Bild (Node, 1600×1200): Median 218 ms, Mittel 231 ms, Maximum 390 ms

## Zusammensetzung Hüpfen

- Rätsel: w2-01 5×, w2-02 5×, w2-03 6×, w2-04 6×, w2-05 5×; ohne Aufgabenkarte: 3
- Drehung 25–359°, Neigung 2–27°, Druckmassstab 90–100 %
- Auflösung des Blatts 2.6–5.0 px/mm (Kartenmarker 8 mm ≈ 21–40 px), Unschärfe 0.0–1.0 px, JPEG-Qualität 60–80
- Karten schief am Feldrand: 25, verkehrt herum: 14, Karten neben dem Blatt: 2
- Bilder mit verdeckter Ecke: 2 (Rückfall über drei Eckmarker)
- Aufgabenkarte im Feld: 27 Bilder, verschoben x -4.9 bis 5.0 mm, y -4.2 bis 4.8 mm, gedreht -7.8 bis 7.5°, Druckmassstab 92 bis 100 %
- Ohne Aufgabenkarte im Feld: 3 Bilder; weitere Aufgabenkarten neben dem Blatt: 19 (in 13 Bildern)
- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.

## Zusammensetzung Hüpfen-Prüfsatz

- Rätsel: w2-01 2×, w2-02 2×, w2-03 3×, w2-04 3×, w2-05 2×; ohne Aufgabenkarte: 3
- Drehung 57–349°, Neigung 1–31°, Druckmassstab 91–100 %
- Auflösung des Blatts 2.3–4.9 px/mm (Kartenmarker 8 mm ≈ 19–39 px), Unschärfe 0.0–1.3 px, JPEG-Qualität 60–85
- Karten schief am Feldrand: 7, verkehrt herum: 8, Karten neben dem Blatt: 2
- Bilder mit verdeckter Ecke: 2 (Rückfall über drei Eckmarker)
- Aufgabenkarte im Feld: 12 Bilder, verschoben x -4.6 bis 4.7 mm, y -4.4 bis 4.8 mm, gedreht -7.6 bis 7.8°, Druckmassstab 92 bis 100 %
- Ohne Aufgabenkarte im Feld: 3 Bilder; weitere Aufgabenkarten neben dem Blatt: 9 (in 8 Bildern)
- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.

## Bewertung

- Falsch = andere Karte als gelegt, Karte in leerem Feld oder falsches Rätsel. Unerkannt = «?» oder Karte als leer gelesen.
- Keine Hüpfkarte wurde als andere Karte gelesen, keine andere Karte als Hüpfkarte. Alle Rätsel 2-1 … 2-5 wurden
  über die Aufgabenkarte richtig erkannt, auch neben Aufgabenkarten anderer Rätsel und mit verdeckter Ecke.
- Die drei «?» im Prüfsatz liegen alle in einem Bild (w2-04-ecke, 10 Karten, Ecke verdeckt): Die Karten der
  zweiten Reihe liegen auf den Markern der ersten Reihe. Der Scanner sieht die Felder belegt und meldet «?» statt
  zu raten. Pro Feld 3 von 180 = 1.67 % (Grenze 2 %, erfüllt); pro gelegte Karte 3 von 73 = 4.11 % (nicht begrenzt,
  über 2 %). Die Datenbasis für Hüpfkarten ist klein (63 über beide Sätze); vor M4 sollten echte Fotos mit
  Hüpfkarten oder mehr Prüfsatz-Bilder dazukommen.
- Gegenprobe Druck: Der Legeblatt-Korpus wurde mit dem neuen Kartenbogen (mit Hüpfkarten) und gleichem Seed
  probeweise neu erzeugt (nicht eingecheckt): gleiche Lösungen (JSON bytegleich), 39 von 45 Bildern anders, weil
  sich der Druck geändert hat; Ergebnis wie mit den alten Bildern (0 falsch, 4 von 630 Feldern unerkannt).
- Synthetische Bilder ersetzen keine echten Fotos (siehe M3-korpus.md).

## Fünf Kartenmarker beim weichen Lesen

- Das weiche Lesen vergleicht unscharfe Marker mit den Mustern aller Kartenmarker; mit der Hüpfkarte sind es fünf
  statt vier. Schwellen unverändert (R² ≥ 0.75, Vorsprung ≥ 0.15). Begründung und Messung in `docs/codes.md`:
  engstes Paar 9/12 (ideales Muster: Vorsprung 0.28, vorher 8/10 mit 0.31); in der Simulation `src/scan/weich.test.ts`
  (fester Seed, 2 × 1600 Marker, auch sehr unscharf und mit verfehltem Viereck) 0 falsche weiche Lesungen, falsche Erstplatzierte höchstens 0.05
  Vorsprung. Hamming-Abstand von 12 zu den anderen Kartenmarkern mindestens 12 (wie 8/10 bisher).

## Pro Bild: Hüpfen

Felder: V vor, L links, R rechts, A Apfel, H hüpfen, · leer, ? unsicher.

| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |
|---|---|---|---|---|---|
| ohne-aufgabe-1.jpg | – |  | VR············· | noTask | 477 |
| ohne-aufgabe-2.jpg | – |  | LLHHH·········· | noTask | 298 |
| ohne-aufgabe-3.jpg | – |  | RLALAHRR·L····· | noTask | 290 |
| w2-01-01.jpg | w2-01 | VVHV··········· | VVHV··········· |  | 161 |
| w2-01-02.jpg | w2-01 | VVLHV·········· | VVLHV·········· |  | 157 |
| w2-01-03.jpg | w2-01 | VVVHV·········· | VVVHV·········· |  | 214 |
| w2-01-04.jpg | w2-01 | ·VVH··········· | ·VVH··········· |  | 172 |
| w2-01-05.jpg | w2-01 | VHV············ | VHV············ |  | 245 |
| w2-02-01.jpg | w2-02 | ······H·R·HRLLV | ······H·R·HRLLV |  | 138 |
| w2-02-02.jpg | w2-02 | LVVHLH········· | LVVHLH········· |  | 168 |
| w2-02-03.jpg | w2-02 | VRR············ | VRR············ |  | 172 |
| w2-02-04.jpg | w2-02 | VLL·H·········· | VLL·H·········· |  | 153 |
| w2-02-05.jpg | w2-02 | HV············· | HV············· |  | 188 |
| w2-03-01.jpg | w2-03 | LVHVHVVHL······ | LVHVHVVHL······ |  | 120 |
| w2-03-02.jpg | w2-03 | HLH············ | HLH············ |  | 180 |
| w2-03-03.jpg | w2-03 | LRARRRHVL······ | LRARRRHVL······ |  | 116 |
| w2-03-04.jpg | w2-03 | HRR·V··H·VRVL·· | HRR·V··H·VRVL·· |  | 151 |
| w2-03-05.jpg | w2-03 | V·LHVRH·HR··H·· | V·LHVRH·HR··H·· |  | 145 |
| w2-03-ecke.jpg | w2-03 | HHVR··········· | HHVR··········· | missingCorner 3 | 353 |
| w2-04-01.jpg | w2-04 | VAV·R·········· | VAV·R·········· |  | 209 |
| w2-04-02.jpg | w2-04 | RVHVLRHR······· | RVHVLRHR······· |  | 177 |
| w2-04-03.jpg | w2-04 | HRAARVHL······· | HRAARVHL······· |  | 136 |
| w2-04-04.jpg | w2-04 | V·H·L·AAH·H···· | V·H·L·AAH·H···· |  | 178 |
| w2-04-05.jpg | w2-04 | VHRLH·········· | VHRLH·········· |  | 153 |
| w2-04-ecke.jpg | w2-04 | HVLVHV········· | HVLVHV········· | missingCorner 1 | 263 |
| w2-05-01.jpg | w2-05 | AHALHVRHRRAV··· | AHALHVRHRRAV··· |  | 116 |
| w2-05-02.jpg | w2-05 | LVRRRRRRVLH···· | LVRRRRRRVLH···· |  | 109 |
| w2-05-03.jpg | w2-05 | RVHHL·········· | RVHHL·········· | outsideSlot 1 | 161 |
| w2-05-04.jpg | w2-05 | ARHHAHVARRHR··· | ARH?AHVARRHR··· |  | 153 |
| w2-05-05.jpg | w2-05 | HRVLAVA·V······ | HRVLAVA·V······ |  | 134 |

## Pro Bild: Hüpfen-Prüfsatz

| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |
|---|---|---|---|---|---|
| ohne-aufgabe-1.jpg | – |  | HH············· | noTask | 390 |
| ohne-aufgabe-2.jpg | – |  | V?··A·LL·VLR·R· | noTask | 319 |
| ohne-aufgabe-3.jpg | – |  | RLRRA·········· | noTask; outsideSlot 1 | 375 |
| w2-01-01.jpg | w2-01 | HHH···HV······· | HHH···HV······· |  | 164 |
| w2-01-02.jpg | w2-01 | VR·VH·········· | VR·VH·········· |  | 263 |
| w2-02-01.jpg | w2-02 | VV·R·LR········ | VV·R·LR········ | outsideSlot 1 | 161 |
| w2-02-02.jpg | w2-02 | VRV············ | VRV············ |  | 182 |
| w2-03-01.jpg | w2-03 | VR·A··········· | VR·A··········· |  | 170 |
| w2-03-02.jpg | w2-03 | RLVV··········· | RLVV··········· |  | 196 |
| w2-03-ecke.jpg | w2-03 | VRHHLRHV······· | VRHHLRHV······· | missingCorner 2 | 237 |
| w2-04-01.jpg | w2-04 | AHRVLLVA······· | AHRVLLVA······· |  | 140 |
| w2-04-02.jpg | w2-04 | LAAV··········· | LAAV··········· |  | 218 |
| w2-04-ecke.jpg | w2-04 | VRHVVAVVHH····· | ?RH??AVVHH····· | missingCorner 3 | 303 |
| w2-05-01.jpg | w2-05 | LARALAH········ | LARALAH········ |  | 226 |
| w2-05-02.jpg | w2-05 | HAVHVVLAHLLL··· | HAVHVVLAHLLL··· |  | 114 |
