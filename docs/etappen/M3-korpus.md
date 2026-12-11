# M3 – Korpus-Bericht (synthetische Fotos)

Erzeugt mit `KORPUS_BERICHT=1 npm run korpus`. Bilder: `test-fotos/`, Generator: `e2e/korpus/erzeuge.mjs`.

## Ergebnis

- Bilder: 50 (47 Rätselblätter, 3 ohne Blatt)
- Felder: 454, davon mit Karte: 292
- Falsche Karten/Rätsel: 0
- Unerkannte Felder («?» oder Karte übersehen): 4 = 0.88 %
- Trefferquote Felder: 99.12 %
- Bilder ohne Blatt richtig abgewiesen: ja
- Laufzeit pro Bild (Node, 1600×1200): Mittel 109 ms, Maximum 265 ms

## Zusammensetzung

- Rätsel: w1-01 9×, w1-02 10×, w1-03 9×, w1-04 9×, w1-05 10×; ohne Blatt: 3 (leerer Tisch, Kartenbogen, lose Karten)
- Drehung 3–347°, Neigung 1–29°, Druckmassstab 91–100 %
- Auflösung des Blatts 2.7–4.9 px/mm (Kartenmarker 8 mm ≈ 21–39 px), Unschärfe 0.0–1.1 px, JPEG-Qualität 60–81
- Karten schief am Feldrand: 39, verkehrt herum: 23, Karten neben dem Blatt: 14
- Bilder mit verdeckter Ecke: 2 (Rückfall über Rätselmarker)
- Dazu: Tischmuster, Gegenstände unter dem Blatt, Lichtverlauf, warmes Kunstlicht, weiche Schatten, Rauschen.

## Bewertung

- Falsch = andere Karte als gelegt, Karte in leerem Feld oder falsches Rätsel. Unerkannt = «?» oder Karte als leer gelesen.
- Die verbleibenden «?» sind Karten, deren Marker teilweise unter der Nachbarkarte liegt oder sehr unscharf ist:
  Der Scanner sieht, dass das Feld belegt ist, rät aber nicht (K6).
- Synthetische Bilder ersetzen keine echten Fotos: echte Kamera-Unschärfe, Glanz, gewellte Blätter und
  Daumen im Bild fehlen. Echte Fotos der Familie kommen nach dem ersten Druck dazu (Spieltest-Auftrag).

## Pro Bild

Felder: V vor, L links, R rechts, A Apfel, · leer, ? unsicher.

| Bild | Rätsel | erwartet | erkannt | Hinweise | ms |
|---|---|---|---|---|---|
| leer-karten.jpg | – |  |  | noSheet | 195 |
| leer-kartenbogen.jpg | – |  |  | noSheet | 188 |
| leer-tisch.jpg | – |  |  | noSheet | 139 |
| w1-01-01.jpg | w1-01 | VVV··· | VVV··· |  | 107 |
| w1-01-02.jpg | w1-01 | RVALVV | RVALVV |  | 58 |
| w1-01-03.jpg | w1-01 | VV···· | VV···· |  | 117 |
| w1-01-04.jpg | w1-01 | VVVVVV | VVVVVV | outsideSlot 1 | 81 |
| w1-01-05.jpg | w1-01 | VRVVV· | VRVVV· |  | 72 |
| w1-01-06.jpg | w1-01 | VV···· | VV···· |  | 126 |
| w1-01-07.jpg | w1-01 | VVVV·· | VVVV·· |  | 66 |
| w1-01-08.jpg | w1-01 | VVVVV· | VVVVV· | outsideSlot 1 | 95 |
| w1-01-09.jpg | w1-01 | VVAV·· | VVAV·· | outsideSlot 1 | 82 |
| w1-02-01.jpg | w1-02 | RL·RR·LV· | RL·RR·LV· |  | 79 |
| w1-02-02.jpg | w1-02 | RRLRLLRLL | RRLRLLRLL |  | 76 |
| w1-02-03.jpg | w1-02 | V···LVVLL | V···LVVLL |  | 105 |
| w1-02-04.jpg | w1-02 | LVRR····· | LVRR····· | outsideSlot 1 | 114 |
| w1-02-05.jpg | w1-02 | V·LRRR··R | V·LRRR··R |  | 87 |
| w1-02-06.jpg | w1-02 | ·LVRVV·VV | ·LVRVV·VV |  | 96 |
| w1-02-07.jpg | w1-02 | RVVRVAVVR | RVVRVAVVR |  | 85 |
| w1-02-08.jpg | w1-02 | RLLLR···· | RLLLR···· |  | 100 |
| w1-02-09.jpg | w1-02 | V·LRLR·L· | V·?RLR·L· |  | 99 |
| w1-02-ecke.jpg | w1-02 | V·V·VARVR | V·V·VARVR | missingCorner 1 | 171 |
| w1-03-01.jpg | w1-03 | RR·LLV····· | RR·LLV····· |  | 112 |
| w1-03-02.jpg | w1-03 | LRARR······ | LRARR······ |  | 102 |
| w1-03-03.jpg | w1-03 | VRLRLRRR·V· | VRLRLRRR·V· |  | 88 |
| w1-03-04.jpg | w1-03 | VRVR·RA···· | VRVR·RA···· |  | 97 |
| w1-03-05.jpg | w1-03 | V·LLV······ | V·LLV······ |  | 143 |
| w1-03-06.jpg | w1-03 | ·RV·LA·RLRV | ·RV·L?·RLRV | outsideSlot 1 | 108 |
| w1-03-07.jpg | w1-03 | LLRRVL····· | LLRRVL····· |  | 95 |
| w1-03-08.jpg | w1-03 | RLVVVVLAVL· | RLVVVVLAVL· |  | 79 |
| w1-03-09.jpg | w1-03 | RRVL······· | RRVL······· |  | 112 |
| w1-04-01.jpg | w1-04 | VARRAR··· | VARRAR··· | outsideSlot 1 | 88 |
| w1-04-02.jpg | w1-04 | VALAA···· | VALAA···· |  | 106 |
| w1-04-03.jpg | w1-04 | AR·VV·L·· | AR·VV·L·· |  | 84 |
| w1-04-04.jpg | w1-04 | RLA······ | RLA······ |  | 126 |
| w1-04-05.jpg | w1-04 | RRRL····· | RRRL····· |  | 99 |
| w1-04-06.jpg | w1-04 | VR·LA·A·· | VR·LA·A·· |  | 129 |
| w1-04-07.jpg | w1-04 | ·LR·AA··· | ·LR·AA··· |  | 98 |
| w1-04-08.jpg | w1-04 | ····L··RL | ····L··RL |  | 122 |
| w1-04-09.jpg | w1-04 | ·RV··AVVA | ·RV··AVVA |  | 78 |
| w1-05-01.jpg | w1-05 | AARALALLVRRV· | AARALALLVRRV· | outsideSlot 1 | 73 |
| w1-05-02.jpg | w1-05 | LLLLVVA······ | LLLLVVA······ |  | 115 |
| w1-05-03.jpg | w1-05 | LLVAVRR······ | LLVAVRR······ |  | 130 |
| w1-05-04.jpg | w1-05 | RLVA·A·VVLV·· | RLVA·A·VVLV·· |  | 119 |
| w1-05-05.jpg | w1-05 | RLVAARALRALV· | RLVAARALRALV· |  | 85 |
| w1-05-06.jpg | w1-05 | VLAAAVLRVVLVA | VLAAAVLRVVLVA |  | 53 |
| w1-05-07.jpg | w1-05 | LRARVA······· | LRARVA······· | outsideSlot 1 | 143 |
| w1-05-08.jpg | w1-05 | VVALV········ | VVALV········ |  | 142 |
| w1-05-09.jpg | w1-05 | VRV·RLR·VAVVA | VRV·RLR·VAV?A |  | 101 |
| w1-05-ecke.jpg | w1-05 | VLLRLALALR··· | V?LRLALALR··· | missingCorner 2 | 265 |
