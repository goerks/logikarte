# Codes und Marker

Eine Quelle: `src/core/codes.ts`. Druck und Scanner verwenden nur diese Datei.

## Für Menschen

Jedes Rätsel hat einen kurzen Code **Welt-Rätsel**, z.B. **1-3**. Er steht gross auf dem Rätselblatt,
auf der Weltkarte der App und im Kopf des Rätsels. So findet ein Kind zu einem ausgedruckten Blatt
das passende Rätsel in der App, auch Tage später.

Technische ID: `w1-03`. Direktaufruf: `https://goerks.github.io/logikarte/#w1-03`.

## Für die Kamera (AprilTag 36h11)

| Nummer | Bedeutung |
|---|---|
| 0–3 | Eckmarker des alten Rätselblatts (oben links, oben rechts, unten rechts, unten links) |
| 4–7 | Eckmarker des Legeblatts (ab M3c), gleiche Reihenfolge und Lage (`cornerCenters()`) |
| 8 | Karte «vor» |
| 9 | Karte «links» |
| 10 | Karte «rechts» |
| 11 | Karte «Apfel» |
| 12 | Karte «hüpfen» (ab M3d, Kartencode `J`) |
| 13–31 | reserviert für weitere Karten und Puzzleteile |
| 32 + (Welt − 1) · 20 + (Rätsel − 1) | Rätsel, z.B. 1-3 → 34, 2-1 → 52 |

**Für den Scanner (M3):** js-aruco2 mit `dictionaryName: 'APRILTAG_36h11'` und `maxHammingDistance: 3`
(Standard 11 liefert Phantom-Marker). Nur Nummern mit Bedeutung annehmen (`markerMeaning(m).kind !== 'unknown'`).
`src/core/detector.test.ts` prüft, dass der Detector jeden gedruckten Marker in allen Drehungen erkennt.

Mehrere Karten derselben Art tragen denselben Marker; die Position auf dem Blatt ergibt die Reihenfolge.
Marker werden mit weissem Ruherand gedruckt (mindestens eine Zelle), Kartenmarker 8 mm, Rätselmarker 16 mm, Eckmarker 14 mm. Masse: `src/print/layout.ts`.
Ab M3c steht der Rätselmarker auf der Aufgabenkarte (`TASK_MARKER`), nicht mehr auf dem Blatt.

## Scanner (M3)

Code: `src/scan/` – `scan.ts` (Foto → `ScanResult`), `aruco.ts` (Markersuche), `geometry.ts` (Homographie),
`vote.ts` (Mehrheitsentscheid), `worker.ts` (läuft im Web Worker, Fotos bleiben auf dem Gerät).

**Ablauf `scanImage(img, levels)`**

1. RGBA oder Graustufen → Graustufen. Ist die längere Kante über 2400 px, arbeitet Durchgang 1 mit einem
   ganzzahlig verkleinerten Bild (Faktor = aufgerundet längere Kante / 2400, z.B. 4000 px → halbe Grösse).
   Durchgang 2 liest immer aus dem Originalbild.
2. **Durchgang 1, ganzes Bild:** Kandidaten (dunkle, konvexe Vierecke) mit js-aruco2 (`CV.adaptiveThreshold`,
   `findContours`, `findCandidates`). Die Bits liest ein eigener Decoder: 3×3 Stichproben in der Mitte jeder
   der 8×8 Zellen, Schwelle zwischen schwarzem Rand und weisser Ruhezone (gemessen in der Mitte der Ruhezone,
   eine halbe Zelle ausserhalb), höchstens 3 helle Randzellen, alle vier Drehungen, Hamming-Abstand ≤ 2
   (wie `maxHammingDistance: 3`). Verglichen wird nur mit Nummern mit Bedeutung (`markerMeaning`). Fehlen
   Ecken oder Rätselmarker, wird mit anderem Fenster der adaptiven Schwelle (Radius 4, dann 2, dann 7 px)
   nochmals gesucht.
3. **Welches Blatt:** Eckmarker 0–3 = altes Rätselblatt, 4–7 = Legeblatt (M3c, eigener Abschnitt unten). Es gilt
   das Blatt mit mehr gefundenen Ecken; gleich viele (mindestens eine) von beiden → keine Felder,
   `missingCorner` mit leerer Liste (Ecken unstimmig). `ScanResult.sheet` sagt `'puzzle'` oder `'lay'`.
   Die Schritte 3–5 unten gelten für das alte Rätselblatt.
   **Blatt:** Kein Eckmarker und kein Rätselmarker → `noSheet`; sind dabei mindestens 8 Kartenmarker zu sehen,
   zusätzlich `cardSheet` (wohl der Kartenbogen statt des Rätselblatts). Rätselmarker → `levelId`; nicht lesbar
   → `noLevel`, unbekannt → `unknownLevel` (dann keine Felder). Bei mehreren Eckmarkern derselben Nummer gilt
   der mit kleinerem Hamming-Abstand, bei Gleichstand der grössere.
4. **Homographie Bild → mm** aus den Mittelpunkten der vier Eckmarker (Schnittpunkt der Diagonalen) auf
   `cornerCenters()`. Der Druckmassstab (90–100 %, «An Seite anpassen») fällt dabei heraus.
   Fehlt genau eine Ecke: Rückfall über drei Ecken plus Rätselmarker mit je allen vier Markerecken
   (kleinste Quadrate); die Felder werden gelesen, `missingCorner` nennt die fehlende Ecke trotzdem.
   Fehlen mehr Ecken: `missingCorner` und keine Felder.
   **Probe:** Bei vier Ecken gehen deren Mittelpunkte exakt in die Rechnung ein und prüfen nichts; die
   eigentliche Probe ist der Rätselmarker, dessen Mitte auf 8 mm genau bei `puzzleLayout(def).levelMarker`
   liegen muss. Im Rückfall prüft sie zusätzlich, ob die drei Ecken auf 4 mm zur Ausgleichsrechnung passen.
   Fällt die Probe durch oder ist die Homographie nicht umkehrbar: keine Felder, `missingCorner` mit leerer Liste.
5. **Karten:** Aus den vier Markerecken (in mm) folgt die Lage der Karte. Der Marker sitzt 12 mm unter der
   Kartenmitte; die Kartenmitte entscheidet das Feld aus `puzzleLayout(def).slots` (Toleranz 3 mm über den
   Feldrand). So bleibt eine nach unten verrutschte Karte in ihrem Feld, obwohl ihr Marker schon ins nächste
   ragt. Karten verkehrt herum gelegt zählen normal. Markergrösse muss 6–10 mm sein.
6. **Durchgang 2, Felder ohne Karte:** Feld plus 5 mm Rand wird mit 6 px/mm entzerrt (bilinear aus dem
   Originalbild) und nochmals abgesucht, mit fünf Einstellungen der Schwelle. Bleibt ein Viereck in
   Markergrösse mitten im Feld unlesbar, wird es
   - leicht verschoben und skaliert nochmals hart gelesen (75 Varianten, nur eindeutige Ergebnisse), dann
   - **weich gelesen:** Das gemessene 10×10-Raster (mit Ruhezone) wird mit dem erwarteten, gleich unscharf
     gemachten Muster der fünf Kartenmarker (8–12, ab M3d mit «hüpfen») verglichen (lineare Anpassung, Bestimmtheitsmass R²). Angenommen
     nur bei R² ≥ 0.75 und mindestens 0.15 Vorsprung vor dem zweitbesten Kartenmarker. Kalibriert an
     Entwicklungsbildern: richtige Lesungen R² 0.82–0.96, Vorsprung ≥ 0.21; dort keine falsche Lesung.
     **Fünf statt vier Kartenmarker (M3d):** Schwellen unverändert, nachgeprüft:
     - Hamming-Abstand (kleinster über alle Drehungen) von 12 zu 8/9/10/11: 12/16/14/15; vorher kleinster
       Abstand unter Kartenmarkern ebenfalls 12 (8/10). Das harte Lesen (≤ 2) bleibt damit gleich sicher.
     - Weiche Muster, ideal und gleich unscharf: R² eines fremden Kartenmarkers höchstens 0.72 (engstes Paar 9/12,
       vorher 8/10 mit 0.69), Vorsprung des richtigen also mindestens 0.28 (vorher 0.31) – gut über 0.15.
     - Simulation, eingecheckt als Test `src/scan/weich.test.ts` (fester Seed, je Stufe 1600 Marker, 5–7 px pro
       Zelle, Rauschen, Lichtverlauf, Kontrast; «normal» Gauss-Unschärfe σ bis 4 px und Viereck bis ±3 px verfehlt,
       «hart» σ bis 5.8 px und bis ±5.5 px): 0 falsche weiche Lesungen. Lag ein fremder Marker vorne (normal 1-mal,
       hart 20-mal), war sein Vorsprung höchstens 0.05 bzw. 0.03, also weit unter 0.15. «Nicht erkannt»: normal
       9.1 %, hart 43.4 % (der Test begrenzt nur grob, 20 % bzw. 60 %). Vorab-Vergleich derselben Simulation mit
       vier Markern (8–11, nicht eingecheckt): ebenfalls 0 falsch, «nicht erkannt» normal etwa 8 % statt 9 %, weil
       der Vorsprung im Mittel etwas kleiner wird (Median 0.29 statt 0.31).
     - Test: `src/scan/aruco.test.ts` liest alle fünf Kartenmarker in allen Drehungen weich, mit Vorsprung > 0.25.
7. **Felder:** eine Karte → Karte mit `confidence` (sinkt mit Hamming-Abstand und Abstand zur Feldmitte);
   zwei verschiedene Karten in einem Feld → «?»; nichts lesbar, aber das Feld ist sichtbar belegt → «?»;
   sonst leer. «Sichtbar belegt» heisst: ein unlesbares Viereck in Markergrösse liegt mitten im Feld, oder mehr
   als 30 % des Feldes sind deutlich dunkler als sein hellstes Zehntel (unter 72 %) oder deutlich farbiger als
   das Papier (Farbigkeit max − min der RGB-Kanäle mehr als 40 über dem Papier). Die Farbe fängt helle Karten
   (orange) auch bei Überbelichtung; warmes Licht färbt das Papier mit und stört darum nicht.
   Kartenmitte in keinem Feld → `outsideSlot` mit Anzahl.

**Legeblatt (M3c, Ecken 4–7)**

- Durchgang 1 gilt als vollständig, wenn vier Ecken 4–7 und ein Rätselmarker im Aufgabenfeld gefunden sind;
  sonst wie oben mit weiteren Fenstergrössen.
- **Homographie** aus den Mittelpunkten der Ecken 4–7 auf dieselben `cornerCenters()`. Fehlt genau eine Ecke:
  Ausgleich über die je vier Markerecken der drei übrigen Eckmarker (12 Punkte); `missingCorner` nennt sie.
  Fehlen mehr: `missingCorner`, kein Rätsel, keine Felder (ohne Entzerrung ist nicht zu sagen, welche
  Aufgabenkarte im Feld liegt).
- **Probe:** Die Aufgabenkarte liegt lose, der Rätselmarker taugt nicht als Probe. Stattdessen müssen alle vier
  Ecken jedes gefundenen Eckmarkers (16 Punkte) auf 2.5 mm an ihrer Sollage liegen (`layPlausible`). In die
  Rechnung gehen nur die Mittelpunkte ein, die Markerecken prüfen also unabhängig Grösse (14 mm), Form und
  Drehung jedes Eckmarkers; im Rückfall prüfen sie die Restfehler der Ausgleichsrechnung. Gemessen am Einstellsatz:
  grösste Abweichung 0.85 mm (95 % unter 0.6 mm). Fällt die Probe durch: keine Felder, `missingCorner` mit leerer Liste.
- **Aufgabe:** Es zählen nur Rätselmarker, deren Mitte (in mm) im Aufgabenfeld `layBoardLayout().taskField` liegt,
  mit 10 mm Toleranz, und deren Grösse 16 mm × 0.8–1.25 ist (Aufgabenkarte und Legeblatt können mit verschiedenem
  Massstab gedruckt sein). Rätselmarker ausserhalb (Aufgabenkarten neben dem Blatt) werden ignoriert. Zwei
  verschieden gelesene Marker an derselben Stelle (unter 5 mm) gelten als einer (der mit kleinerem Hamming-Abstand).
  Findet Durchgang 1 keinen, wird das Aufgabenfeld (mit Toleranz) mit 4 px/mm entzerrt und nochmals abgesucht
  (fünf Schwellen, dann leicht verschobene Vierecke in Markergrösse), nur hart gelesen (Hamming-Abstand ≤ 2);
  das hilft bei Glanz auf laminierten Aufgabenkarten.
  Keiner → `noTask`, zwei verschiedene → `noLevel`, unbekannt → `unknownLevel`; in allen drei Fällen `levelId` null.
  Die Felder hängen beim Legeblatt nicht vom Rätsel ab und werden trotzdem gelesen (15); die App kann sie dem
  gerade offenen Rätsel zuordnen (`#foto/w1-04`).
- **Felder:** immer die 15 Felder aus `layBoardLayout().slots`, gelesen wie beim Rätselblatt (Schritte 5–7).
  `slots` hat Länge 15; Karten jenseits von `maxCards` werden normal gemeldet, die App entscheidet.

**Mehrheitsentscheid `vote(results)`:** Es zählen die Bilder des häufigsten Rätsels mit gelesenen Feldern.
Pro Feld wird eine Karte oder «leer» nur mit absoluter Mehrheit übernommen und nur, wenn kein Bild eine
andere Karte sah; sonst «?». Kommen zwei Rätsel gleich oft vor: kein Rätsel, keine Felder, `noLevel`.

**Testkorpus und Prüfsatz:** Synthetisch, Generator `e2e/korpus/erzeuge.mjs` (fester Seed, Lauf
bytegleich reproduzierbar; Optionen `--seed`, `--out`, `--pro-raetsel`, `--hart`).
- Korpus `test-fotos/` (Seed 20261211, 50 Bilder): daran wird entwickelt und eingestellt.
- Prüfsatz `test-fotos/pruefsatz/` (Seed 2412, `--hart`, 25 Bilder): nur zum Prüfen, nie zum Einstellen.
  Wird er doch einmal zum Einstellen gebraucht, gilt er als verbraucht und wird mit neuem Seed ersetzt.

Prüfung mit `npm run korpus` (Teil von `npx vitest run`), beide Sätze getrennt mit denselben Grenzen:
0 falsche Karten oder Rätsel, höchstens 2 % unerkannte Felder, Bilder ohne Blatt abgewiesen, Median der
Laufzeit unter 600 ms (Node; das Maximum wird nur berichtet, damit langsame CI-Rechner nicht scheitern).
Bericht: `docs/etappen/M3-korpus.md` (`KORPUS_BERICHT=1 npm run korpus` schreibt ihn neu).
- Legeblatt (M3c): `node e2e/korpus/erzeuge.mjs --blatt legeblatt` nimmt Legeblatt und Aufgabenkarten aus dem
  Druck-Bildschirm `#drucken` (das alte Rätselblatt kommt aus `#drucken/alt`).
  Korpus `test-fotos/legeblatt/` (Seed 20261212, 45 Bilder) zum Einstellen; Prüfsatz
  `test-fotos/legeblatt-pruefsatz/` (Seed 7319, `--hart`, 20 Bilder) nur zum Prüfen. Gleiche Grenzen, im selben
  Test (`npm run korpus`). Bericht `docs/etappen/M3c-korpus.md` (`KORPUS_BERICHT=M3c npm run korpus`).
- Laminiert (M3c): `node e2e/korpus/erzeuge.mjs --laminiert` (Seed 20261214, 30 Legeblatt-Bilder mit Spiegelungen
  leicht/mittel/stark) nach `test-fotos/laminiert/`, nie zum Einstellen. Test `src/scan/laminiert.test.ts`: 0 falsche
  Karten oder Rätsel, bei «leicht» höchstens 2 % unerkannt, sonst nur berichtet. Bericht `docs/etappen/M3c-laminiert.md`
  (`LAMINIERT_BERICHT=1 npx vitest run src/scan/laminiert.test.ts`).

- Hüpfen (M3d): `node e2e/korpus/erzeuge.mjs --huepfen` nimmt Legeblatt, Aufgabenkarten von Welt 2 und den Kartenbogen
  mit Hüpfkarten (`.pcard[data-card="jump"]`) aus `#drucken`. Korpus `test-fotos/huepfen/` (Seed 20261216, 30 Bilder)
  zum Einstellen; Prüfsatz `test-fotos/huepfen-pruefsatz/` (Seed 8821, `--hart`, `--pro-raetsel 2`, 15 Bilder) nur zum
  Prüfen. Gleiche Grenzen, im selben Test. Bericht `docs/etappen/M3d-korpus.md` (`KORPUS_BERICHT=M3d npm run korpus`).
  Ohne `--huepfen` zieht der Generator dieselben Zufallszahlen wie vorher (Kartenarten ohne Hüpfen); weil sich der
  Druck geändert hat, wären die Bilder trotzdem nicht mehr bytegleich. Die alten Sätze werden darum nicht neu erzeugt.
- Scanner und alle Korpus-Tests lesen mit allen Rätseln aller Welten (`ALL_LEVELS` aus `src/content/worlds.ts`),
  der Worker ebenso.

**Einbindung von js-aruco2:** Die Bibliothek hängt `CV` und `AR` an `this` und exportiert nichts. Im
Worker-Build ist `this` undefiniert; darum lädt `aruco.ts` den Quelltext mit `?raw` (als Text ins Bundle)
und führt ihn mit `new Function` und eigenem `this` aus. Das gilt gleich für Vite (App und Worker) und Vitest.
**Folge für die Sicherheitsrichtlinie (CSP):** `new Function` braucht `script-src 'unsafe-eval'` (im Worker
gilt die CSP des Worker-Skripts). Heute setzt die App keine CSP; wer eine einführt, muss entweder
`'unsafe-eval'` erlauben oder js-aruco2 durch eine ESM-Kopie der benötigten Funktionen ersetzen (nur
`CV.adaptiveThreshold`, `CV.findContours` und die Kandidatensuche von `AR.Detector`). Ausgeführt wird nur
der mitgelieferte Quelltext der Bibliothek, nie Daten aus dem Foto.
