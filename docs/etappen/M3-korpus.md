# M3 – Korpus-Bericht (synthetische Fotos)

Erzeugt mit `KORPUS_BERICHT=1 npm run korpus`. Generator: `e2e/korpus/erzeuge.mjs` (fester Seed, Lauf reproduzierbar).

- **Korpus** `test-fotos/` (Seed 20261211): daran wurde der Scanner entwickelt und eingestellt.
- **Prüfsatz** `test-fotos/pruefsatz/` (Seed 2412, `--hart`): unabhängig, erst nach dem Einstellen erzeugt und
  nie zum Einstellen verwendet. Etwas härter: Neigung bis 35°, Unschärfe bis 1.4 px, Blatt kleiner im Bild,
  mehr Rauschen, dunkleres Licht.
- Verlauf: Ein erster Prüfsatz (Seed 4711) ergab 0 falsche Karten, aber 3.27 % unerkannte Felder. Verbessert
  wurde danach nur an eigenen, harten Entwicklungsbildern (Seeds 999 und 1234, nicht eingecheckt); Seed 4711
  wurde dabei zweimal nachgemessen (2.34 %, 1.40 %) und gilt seither als gesehen. Darum ist der jetzige Prüfsatz
  neu (Seed 2412) und wurde genau einmal ausgewertet.
- Grenzen für beide: 0 falsche Karten oder Rätsel, höchstens 2 % unerkannte Felder, Bilder ohne Blatt abgewiesen,
  Median der Laufzeit unter 600 ms (Maximum nur berichtet).

## Ergebnis Korpus

- Bilder: 50 (47 Rätselblätter, 3 ohne Blatt)
- Felder: 454, davon mit Karte: 292
- Falsche Karten/Rätsel: 0
- Unerkannte Felder («?» oder Karte übersehen): 4 = 0.88 %
- Trefferquote Felder: 99.12 %
- Bilder ohne Blatt richtig abgewiesen: ja
- Laufzeit pro Bild (Node, 1600×1200): Median 121 ms, Mittel 128 ms, Maximum 306 ms

## Ergebnis Prüfsatz

- Bilder: 25 (22 Rätselblätter, 3 ohne Blatt)
- Felder: 214, davon mit Karte: 132
- Falsche Karten/Rätsel: 0
- Unerkannte Felder («?» oder Karte übersehen): 1 = 0.47 %
- Trefferquote Felder: 99.53 %
- Bilder ohne Blatt richtig abgewiesen: ja
- Laufzeit pro Bild (Node, 1600×1200): Median 143 ms, Mittel 145 ms, Maximum 326 ms

## Zusammensetzung Korpus

- Rätsel: w1-01 9×, w1-02 10×, w1-03 9×, w1-04 9×, w1-05 10×; ohne Blatt: 3 (leerer Tisch, Kartenbogen, lose Karten)
- Drehung 3–347°, Neigung 1–29°, Druckmassstab 91–100 %
- Auflösung des Blatts 2.7–4.9 px/mm (Kartenmarker 8 mm ≈ 21–39 px), Unschärfe 0.0–1.1 px, JPEG-Qualität 60–81
- Karten schief am Feldrand: 39, verkehrt herum: 23, Karten neben dem Blatt: 14
- Bilder mit verdeckter Ecke: 2 (Rückfall über Rätselmarker)
- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.

## Zusammensetzung Prüfsatz

- Rätsel: w1-01 4×, w1-02 5×, w1-03 4×, w1-04 4×, w1-05 5×; ohne Blatt: 3 (leerer Tisch, Kartenbogen, lose Karten)
- Drehung 17–357°, Neigung 1–33°, Druckmassstab 91–100 %
- Auflösung des Blatts 2.7–5.0 px/mm (Kartenmarker 8 mm ≈ 21–40 px), Unschärfe 0.0–1.3 px, JPEG-Qualität 60–83
- Karten schief am Feldrand: 19, verkehrt herum: 14, Karten neben dem Blatt: 7
- Bilder mit verdeckter Ecke: 2 (Rückfall über Rätselmarker)
- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.

## Bewertung

- Falsch = andere Karte als gelegt, Karte in leerem Feld oder falsches Rätsel. Unerkannt = «?» oder Karte als leer gelesen.
- Die verbleibenden «?» sind Karten, deren Marker teilweise unter der Nachbarkarte liegt oder sehr unscharf ist:
  Der Scanner sieht, dass das Feld belegt ist, rät aber nicht (K6).
- Synthetische Bilder ersetzen keine echten Fotos: echte Kamera-Unschärfe, Glanz, gewellte Blätter und
  Daumen im Bild fehlen. Echte Fotos der Familie kommen nach dem ersten Druck dazu (Spieltest-Auftrag).

## Pro Bild: Korpus

Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.

| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |
|---|---|---|---|---|---|
| leer-karten.jpg | – |  |  | noSheet | 267 |
| leer-kartenbogen.jpg | – |  |  | noSheet; cardSheet | 245 |
| leer-tisch.jpg | – |  |  | noSheet | 157 |
| w1-01-01.jpg | w1-01 | VVV··· | VVV··· |  | 124 |
| w1-01-02.jpg | w1-01 | RVALVV | RVALVV |  | 53 |
| w1-01-03.jpg | w1-01 | VV···· | VV···· |  | 150 |
| w1-01-04.jpg | w1-01 | VVVVVV | VVVVVV | outsideSlot 1 | 89 |
| w1-01-05.jpg | w1-01 | VRVVV· | VRVVV· |  | 78 |
| w1-01-06.jpg | w1-01 | VV···· | VV···· |  | 135 |
| w1-01-07.jpg | w1-01 | VVVV·· | VVVV·· |  | 90 |
| w1-01-08.jpg | w1-01 | VVVVV· | VVVVV· | outsideSlot 1 | 121 |
| w1-01-09.jpg | w1-01 | VVAV·· | VVAV·· | outsideSlot 1 | 87 |
| w1-02-01.jpg | w1-02 | RL·RR·LV· | RL·RR·LV· |  | 116 |
| w1-02-02.jpg | w1-02 | RRLRLLRLL | RRLRLLRLL |  | 68 |
| w1-02-03.jpg | w1-02 | V···LVVLL | V···LVVLL |  | 120 |
| w1-02-04.jpg | w1-02 | LVRR····· | LVRR····· | outsideSlot 1 | 161 |
| w1-02-05.jpg | w1-02 | V·LRRR··R | V·LRRR··R |  | 95 |
| w1-02-06.jpg | w1-02 | ·LVRVV·VV | ·LVRVV·VV |  | 97 |
| w1-02-07.jpg | w1-02 | RVVRVAVVR | RVVRVAVVR |  | 88 |
| w1-02-08.jpg | w1-02 | RLLLR···· | RLLLR···· |  | 142 |
| w1-02-09.jpg | w1-02 | V·LRLR·L· | V·?RLR·L· |  | 109 |
| w1-02-ecke.jpg | w1-02 | V·V·VARVR | V·V·VARVR | missingCorner 1 | 190 |
| w1-03-01.jpg | w1-03 | RR·LLV····· | RR·LLV····· |  | 117 |
| w1-03-02.jpg | w1-03 | LRARR······ | LRARR······ |  | 159 |
| w1-03-03.jpg | w1-03 | VRLRLRRR·V· | VRLRLRRR·V· |  | 91 |
| w1-03-04.jpg | w1-03 | VRVR·RA···· | VRVR·RA···· |  | 140 |
| w1-03-05.jpg | w1-03 | V·LLV······ | V·LLV······ |  | 183 |
| w1-03-06.jpg | w1-03 | ·RV·LA·RLRV | ·RV·L?·RLRV | outsideSlot 1 | 191 |
| w1-03-07.jpg | w1-03 | LLRRVL····· | LLRRVL····· |  | 107 |
| w1-03-08.jpg | w1-03 | RLVVVVLAVL· | RLVVVVLAVL· |  | 97 |
| w1-03-09.jpg | w1-03 | RRVL······· | RRVL······· |  | 134 |
| w1-04-01.jpg | w1-04 | VARRAR··· | VARRAR··· | outsideSlot 1 | 89 |
| w1-04-02.jpg | w1-04 | VALAA···· | VALAA···· |  | 122 |
| w1-04-03.jpg | w1-04 | AR·VV·L·· | AR·VV·L·· |  | 102 |
| w1-04-04.jpg | w1-04 | RLA······ | RLA······ |  | 130 |
| w1-04-05.jpg | w1-04 | RRRL····· | RRRL····· |  | 127 |
| w1-04-06.jpg | w1-04 | VR·LA·A·· | VR·LA·A·· |  | 143 |
| w1-04-07.jpg | w1-04 | ·LR·AA··· | ·LR·AA··· |  | 112 |
| w1-04-08.jpg | w1-04 | ····L··RL | ····L··RL |  | 131 |
| w1-04-09.jpg | w1-04 | ·RV··AVVA | ·RV··AVVA |  | 86 |
| w1-05-01.jpg | w1-05 | AARALALLVRRV· | AARALALLVRRV· | outsideSlot 1 | 69 |
| w1-05-02.jpg | w1-05 | LLLLVVA······ | LLLLVVA······ |  | 155 |
| w1-05-03.jpg | w1-05 | LLVAVRR······ | LLVAVRR······ |  | 119 |
| w1-05-04.jpg | w1-05 | RLVA·A·VVLV·· | RLVA·A·VVLV·· |  | 123 |
| w1-05-05.jpg | w1-05 | RLVAARALRALV· | RLVAARALRALV· |  | 91 |
| w1-05-06.jpg | w1-05 | VLAAAVLRVVLVA | VLAAAVLRVVLVA |  | 56 |
| w1-05-07.jpg | w1-05 | LRARVA······· | LRARVA······· | outsideSlot 1 | 172 |
| w1-05-08.jpg | w1-05 | VVALV········ | VVALV········ |  | 169 |
| w1-05-09.jpg | w1-05 | VRV·RLR·VAVVA | VRV·RLR·VAV?A |  | 108 |
| w1-05-ecke.jpg | w1-05 | VLLRLALALR··· | V?LRLALALR··· | missingCorner 2 | 306 |

## Pro Bild: Prüfsatz

| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |
|---|---|---|---|---|---|
| leer-karten.jpg | – |  |  | noSheet | 202 |
| leer-kartenbogen.jpg | – |  |  | noSheet; cardSheet | 240 |
| leer-tisch.jpg | – |  |  | noSheet | 154 |
| w1-01-01.jpg | w1-01 | VAVV·· | VAVV·· |  | 101 |
| w1-01-02.jpg | w1-01 | VVV··· | VVV··· |  | 104 |
| w1-01-03.jpg | w1-01 | VVVV·· | VVVV·· |  | 95 |
| w1-01-04.jpg | w1-01 | V·VV·V | V·VV·V |  | 113 |
| w1-02-01.jpg | w1-02 | ALLRRL··· | ALLRRL··· |  | 95 |
| w1-02-02.jpg | w1-02 | VVAVRL··· | VVAVRL··· |  | 123 |
| w1-02-03.jpg | w1-02 | LV·RRLVVL | LV·RRLVVL |  | 104 |
| w1-02-04.jpg | w1-02 | RLVVVRVRV | RLVVVRVRV | outsideSlot 1 | 61 |
| w1-02-ecke.jpg | w1-02 | LVL······ | LVL······ | missingCorner 3 | 326 |
| w1-03-01.jpg | w1-03 | RLRRR······ | RLRRR······ |  | 158 |
| w1-03-02.jpg | w1-03 | LRLR······· | LRLR······· |  | 178 |
| w1-03-03.jpg | w1-03 | RRVLL·R···· | RRVLL·R···· |  | 147 |
| w1-03-04.jpg | w1-03 | ·VVRVRL···· | ·VVRVRL···· |  | 178 |
| w1-04-01.jpg | w1-04 | L····AA·· | L····AA·· |  | 137 |
| w1-04-02.jpg | w1-04 | AARAL···· | AARAL···· |  | 143 |
| w1-04-03.jpg | w1-04 | ARV······ | ARV······ |  | 150 |
| w1-04-04.jpg | w1-04 | RRALVALR· | RRALVALR· | outsideSlot 1 | 106 |
| w1-05-01.jpg | w1-05 | LRVRAALR··AR· | LRVRA?LR··AR· |  | 161 |
| w1-05-02.jpg | w1-05 | VRLVAVRA····· | VRLVAVRA····· |  | 144 |
| w1-05-03.jpg | w1-05 | RAVRALVLLAALL | RAVRALVLLAALL |  | 71 |
| w1-05-04.jpg | w1-05 | VLL··L·ARA··· | VLL··L·ARA··· |  | 121 |
| w1-05-ecke.jpg | w1-05 | AALRL·A·L···· | AALRL·A·L···· | missingCorner 1 | 220 |
