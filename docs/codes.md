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
| 0–3 | Eckmarker des Blattes (oben links, oben rechts, unten rechts, unten links) |
| 8 | Karte «vor» |
| 9 | Karte «links» |
| 10 | Karte «rechts» |
| 11 | Karte «Apfel» |
| 12–31 | reserviert für weitere Karten und Puzzleteile |
| 32 + (Welt − 1) · 20 + (Rätsel − 1) | Rätsel, z.B. 1-3 → 34, 2-1 → 52 |

**Für den Scanner (M3):** js-aruco2 mit `dictionaryName: 'APRILTAG_36h11'` und `maxHammingDistance: 3`
(Standard 11 liefert Phantom-Marker). Nur Nummern mit Bedeutung annehmen (`markerMeaning(m).kind !== 'unknown'`).
`src/core/detector.test.ts` prüft, dass der Detector jeden gedruckten Marker in allen Drehungen erkennt.

Mehrere Karten derselben Art tragen denselben Marker; die Position auf dem Blatt ergibt die Reihenfolge.
Marker werden mit weissem Ruherand gedruckt (mindestens eine Zelle), Kartenmarker 8 mm, Rätselmarker 16 mm, Eckmarker 14 mm. Masse: `src/print/layout.ts`.

## Scanner (M3)

Code: `src/scan/` – `scan.ts` (Foto → `ScanResult`), `aruco.ts` (Markersuche), `geometry.ts` (Homographie),
`vote.ts` (Mehrheitsentscheid), `worker.ts` (läuft im Web Worker, Fotos bleiben auf dem Gerät).

**Ablauf `scanImage(img, levels)`**

1. RGBA oder Graustufen → Graustufen. Längere Kante über 2200 px: für Durchgang 1 ganzzahlig verkleinert.
2. **Durchgang 1, ganzes Bild:** Kandidaten (dunkle, konvexe Vierecke) mit js-aruco2 (`CV.adaptiveThreshold`,
   `findContours`, `findCandidates`). Die Bits liest ein eigener Decoder: 3×3 Stichproben in der Mitte jeder
   der 8×8 Zellen, Schwelle zwischen schwarzem Rand und weisser Ruhezone, höchstens 3 helle Randzellen,
   alle vier Drehungen, Hamming-Abstand ≤ 2 (wie `maxHammingDistance: 3`). Verglichen wird nur mit Nummern
   mit Bedeutung (`markerMeaning`). Fehlen Ecken oder Rätselmarker, wird mit anderem Fenster der adaptiven
   Schwelle (Radius 4, dann 2, dann 7 px) nochmals gesucht.
3. **Blatt:** Kein Eckmarker und kein Rätselmarker → `noSheet`. Rätselmarker → `levelId`; nicht lesbar → `noLevel`,
   unbekannt → `unknownLevel` (dann keine Felder).
4. **Homographie Bild → mm** aus den Mittelpunkten der vier Eckmarker (Schnittpunkt der Diagonalen) auf
   `cornerCenters()`. Der Druckmassstab (90–100 %, «An Seite anpassen») fällt dabei heraus.
   Fehlt genau eine Ecke: Rückfall über drei Ecken plus Rätselmarker mit je allen vier Markerecken
   (kleinste Quadrate); die Felder werden gelesen, `missingCorner` nennt die fehlende Ecke trotzdem.
   Fehlen mehr Ecken: `missingCorner` und keine Felder. Probe: Ecken und Rätselmarker müssen nach der
   Abbildung auf wenige mm genau an ihrem Platz liegen, sonst keine Felder (`missingCorner` mit leerer Liste).
5. **Karten:** Aus den vier Markerecken (in mm) folgt die Lage der Karte. Der Marker sitzt 12 mm unter der
   Kartenmitte; die Kartenmitte entscheidet das Feld aus `puzzleLayout(def).slots` (Toleranz 3 mm über den
   Feldrand). So bleibt eine nach unten verrutschte Karte in ihrem Feld, obwohl ihr Marker schon ins nächste
   ragt. Karten verkehrt herum gelegt zählen normal. Markergrösse muss 6–10 mm sein.
6. **Durchgang 2, Felder ohne Karte:** Feld plus 5 mm Rand wird mit 6 px/mm entzerrt (bilinear aus dem
   Originalbild) und nochmals abgesucht, mit fünf Einstellungen der Schwelle. Das holt kleine, unscharfe oder
   schräge Kartenmarker, die im ganzen Bild nicht lesbar waren.
7. **Felder:** eine Karte → Karte mit `confidence` (sinkt mit Hamming-Abstand und Abstand zur Feldmitte);
   zwei verschiedene Karten in einem Feld → «?»; nichts lesbar, aber das Feld ist sichtbar belegt (mehr als
   30 % deutlich dunkler als das hellste Zehntel des Feldes, z.B. Marker verdeckt) → «?»; sonst leer.
   Kartenmitte in keinem Feld → `outsideSlot` mit Anzahl.

**Mehrheitsentscheid `vote(results)`:** Es zählen die Bilder des häufigsten Rätsels mit gelesenen Feldern.
Pro Feld wird eine Karte oder «leer» nur mit absoluter Mehrheit übernommen und nur, wenn kein Bild eine
andere Karte sah; sonst «?».

**Testkorpus:** `test-fotos/` (synthetisch, `node e2e/korpus/erzeuge.mjs`, fester Seed), Prüfung mit
`npm run korpus` (Teil von `npx vitest run`). Bericht: `docs/etappen/M3-korpus.md`
(`KORPUS_BERICHT=1 npm run korpus` schreibt ihn neu). Grenzen: 0 falsche Karten, höchstens 2 % unerkannte
Felder, jedes Rätsel richtig, Bilder ohne Blatt abgewiesen, unter 600 ms pro Bild (Node).

**Einbindung von js-aruco2:** Die Bibliothek hängt `CV` und `AR` an `this` und exportiert nichts. Im
Worker-Build ist `this` undefiniert; darum lädt `aruco.ts` den Quelltext mit `?raw` und führt ihn mit eigenem
`this` aus. Das gilt gleich für Vite (App und Worker) und Vitest.
