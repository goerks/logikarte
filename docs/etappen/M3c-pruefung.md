# M3c – Prüfung (Review und Qualität/Test)

Prüfgegenstand: `git diff b4ffe92..HEAD` auf `etappe/M3c-druck-neu` (Commits dfed16c, 1d23b28).
Rollen: review + qualitaet-test. Produktcode unverändert, nichts committet. Neu: `e2e/m3c-pruefung.spec.ts`.
K8 (Testspielerin) wird parallel geprüft und ist hier nicht bewertet.

## Ergebnis der Testläufe

- `npx vitest run`: **11 Dateien, 107 bestanden, 1 übersprungen** (Korpus alt 0 falsch / 0.88 % unerkannt,
  Prüfsatz alt 0 / 0.47 %, Legeblatt 0 / 0.63 %, Legeblatt-Prüfsatz 0 / 0.00 %).
- `npx playwright test` (ipad-quer-chromium und ipad-hoch-chromium, mit der neuen Datei): **256 bestanden**, davon
  6 als «erwarteter Fehler» (`test.fail`, Befund 1, je 3 pro Format). Ohne die neue Datei lief der Satz einmal mit
  1 Fehler (m3-pruefung «K3 Kamera … Frage nach dem Wechsel», hoch, Zeitüberschreitung, als parallel eine zweite
  Playwright-Sitzung lief); im vollen Lauf danach grün. Wohl lastabhängig, siehe Befund 9.
- `npx tsc --noEmit`: grün.
- WebKit (Safari-Engine) läuft nur in CI, hier nicht geprüft.

## Kriterien

| Kriterium | Status | Beleg |
|---|---|---|
| K1 Aufgabenbogen 1–6 Karten, Code, Spielfeld, erlaubte Karten, eindeutiger Rätselmarker, Schneidlinien, ±0.5 mm | **bestanden** | PDF via `page.pdf({ preferCSSPageSize })`, gerastert mit pdftoppm (10 px/mm): Rätselmarker 16 mm an `TASK_MARKER` ±0.5 mm, Ruherand weiss, aus dem Raster gelesene Nummern 32–36 eindeutig; Schneidlinien bei x = 99/198, y = 105 ±0.5 mm. Inhalte in `m3c-druck.spec.ts`. Randabstand siehe Befund 3. |
| K2 Legeblatt Ecken 4–7, Aufgabenfeld, 15 Felder in Kartengrösse | **bestanden** | PDF: Eckmarker 4–7 14 mm ±0.5 mm an `cornerCenters()`, lesbar, Ruherand 8.25 mm vom Blattrand (≥ 8 mm); Felder in `m3c-druck.spec.ts`. |
| K3 Aufgaben wählbar, Bereiche einzeln druckbar, eine A4-Seite pro Blatt | **bestanden** (iPad-Druck manuell offen) | PDF je Bereich 1 Seite, 841.9 × 595 pt (A4 quer); «Alles drucken» 3 Seiten, mit «Keine» 2 Seiten, «Aufgabenbogen drucken» dann gesperrt. 7 Aufgaben → 2 Blätter nur per Code prüfbar (5 Rätsel vorhanden): Aufteilung in `PrintScreen.tsx:40-47` korrekt. Echter Druck aus iPad-Safari (Hochformat, @page) nicht automatisierbar, Befund 4. |
| K4 Foto Legeblatt → richtiges Rätsel mit Karten, Lösung mit Pip | **nicht bestanden** | Grundweg grün (Korpusbild über «Foto auswählen» bis «Los»; Szene 1-1 vor/vor/vor → «Geschafft!»). Aber Karten in Feldern jenseits von `maxCards` gehen in der Bestätigung ohne Hinweis verloren (Befund 1). |
| K5 nur die Aufgabenkarte im Feld zählt; fehlt sie, kindgerechter Hinweis | **bestanden** | Korpusbild `ohne-aufgabe-2` und Szenen: Karte daneben ignoriert, keine Karte → «Lege die Aufgabenkarte in das Feld oben links.», zwei im Feld → «… Liegt genau eine Aufgabenkarte im Feld oben links?». Aufgabenkarte 180° und 90° gedreht: richtig erkannt. |
| K6 Korpus ≥ 40, Prüfsatz, 0 falsch, ≤ 2 % unerkannt, alter Korpus grün | **bestanden** | 45 + 20 Bilder, Werte oben; alter Korpus unverändert grün. Einschränkung: das Korpus legt Karten jenseits von maxCards, prüft aber nur den Scanner, nicht die Bestätigung (deshalb blieb Befund 1 unentdeckt). |
| K7 Kamera im Safari und in der installierten App gleich; `npm run check` grün quer und hoch | **bestanden im Code, auf dem Gerät offen** | Der Code hat nur einen Kamera-Weg (Bewertung unten). check: grün. Auf einem iPad nicht geprüft. |

## Befunde

1. **blockiert** – Karten jenseits von `maxCards` verschwinden ohne Hinweis.
   `src/ui/SeenScreen.tsx:50` baut die Felder mit `Array.from({ length: def.maxCards }, …)` und schneidet
   `result.slots` (beim Legeblatt immer 15) ab. Die Spezifikation verlangt «mehr Karten als maxCards → Warnung,
   Bestätigung zeigt es, kein Raten». Das Legeblatt zeigt 15 Felder, `maxCards` steht nur klein auf der Aufgabenkarte.
   Nachgestellt mit echter Erkennung:
   - 1-1 (höchstens 6) mit 8 × «vor» → «Ich sehe 6 Karten», 6 Felder, kein Hinweis.
   - 1-1 mit 5 Karten in den Feldern 1, 2, 4, 5, 7 (Lücke) → «Ich sehe 4 Karten»: Die Karte in Feld 7 fehlt, obwohl nur 5 Karten liegen.
   - Korpusbild `legeblatt/w1-02-02.jpg` (Karten bis Feld 12, 1-2 erlaubt 9) → «Ich sehe 6 Karten», Felder 10–12 fehlen.
   Danach startet «Los» mit dem gekürzten Programm. Das ist für das Kind ein falsches Ergebnis.
   Tests: `e2e/m3c-pruefung.spec.ts`, drei Tests mit `test.fail` (mit `ZEIGE_BEFUND=1` sieht man den Fehler).
   Vorschlag: In der Bestätigung beim Legeblatt alle belegten Felder zeigen (bis 15) oder zuerst die Lücken schliessen und
   dann zählen. Bei mehr als `maxCards` Karten «Los» sperren und kindgerecht sagen: «Das sind 8 Karten. Bei 1-1 darfst du
   höchstens 6 legen. Nimm 2 weg.» Nach der Korrektur `test.fail` entfernen.
2. **sollte** – Unbekannte Aufgabenkarte auf dem Legeblatt bekommt die falsche Meldung. `scanLayBoard` gibt bei
   `unknownLevel` `levelId: null` zurück (`src/scan/scan.ts`, `fail()`), `scanMessage` prüft aber `!r.levelId` vor
   `unknownLevel` (`src/ui/FotoScreen.tsx:45-50`). Das Kind hört «Liegt genau eine Aufgabenkarte im Feld?» statt «Diese
   Aufgabenkarte kenne ich nicht» (z. B. eine Karte aus einer neueren Version). `e2e/foto.spec.ts` hält diesen Zustand
   sogar fest. Vorschlag: `unknownLevel` vor dem `noLevel`/`!levelId`-Zweig prüfen.
3. **sollte** – Rätselmarker am Blattrand: Ruherand nur 6 mm vom Blattrand. `TASK_MARKER` (`src/print/layout.ts:67`)
   hält das schwarze Quadrat 8 mm vom Kartenrand; die Karten füllen A4 ohne Rand (`taskCardSlots`). Bei Karte 3 und 4–6 liegt
   der Ruherand (2 mm) darum bei 6.00 mm vom Blattrand (im PDF gemessen). Die Vorgabe «mindestens 8 mm inklusive
   Ruherand» ist damit nicht erfüllt. Für die meisten Drucker reicht es (unbedruckbarer Rand 3–5 mm), knapp wird es bei
   Druckern mit grossem unterem Rand. Vorschlag: Marker 2 mm weiter nach innen (10 mm vom Kartenrand) oder die Regel für
   Aufgabenkarten ausdrücklich auf 6 mm festlegen (layout.test.ts prüft heute nur den Ruherand auf der Karte).
4. **sollte** (manuelle Prüfung) – Druck aus iPad-Safari: Die App verlässt sich auf `@page { size: A4 landscape; margin: 0 }`
   (`src/styles.css:155`). Chromium hält sich daran (PDF 1 Seite A4 quer pro Blatt, in beiden Formaten). Ob Safari auf iOS
   die Ausrichtung übernimmt oder ob man im Druckdialog «Quer» wählen muss, und ob es mit eigenem Rand verkleinert, ist hier
   nicht prüfbar. Steht das iPad im Hochformat, ändert das am Druck nichts (die Druckregeln hängen nicht von der
   Bildschirmlage ab). Vorschlag: beim Spieltest einmal echt drucken und das Lineal nachmessen; falls Safari hoch druckt,
   im Hinweis «Im Druckdialog Quer wählen» ergänzen.
5. **Kleinigkeit** – Kommentar am falschen Ort: `src/scan/scan.ts:30/34`. Der Kommentar «so viele Kartenmarker ohne Blatt:
   wohl der Kartenbogen» steht jetzt bei `LAY_PROBE`, `CARD_SHEET_MIN` hat keinen mehr. Zurückschieben.
6. **Kleinigkeit** – Nicht erlaubte Karten gehen durch: Das Korpusbild `w1-02-02` zeigt bei 1-2 (ohne Apfel) ein «Apfel»
   in Feld 3; die Bestätigung zeigt es, «Los» übernimmt es. Die Auswahl im Feld bietet nur erlaubte Karten
   (`SeenScreen.tsx:88`). Mit dem gemeinsamen Kartenbogen wird das häufiger. Schon seit M3, nicht Teil des Diffs.
   Vorschlag: nicht erlaubte Karten in der Bestätigung markieren («Diese Karte gibt es bei 1-2 nicht»).
7. **Kleinigkeit** – Vorgabe der Auswahl: Die Spezifikation sagt «alle ungelösten bzw. alle», umgesetzt ist «alle»
   (`PrintScreen.tsx:35`). Zulässig, aber bei grösseren Welten wären ungelöste sinnvoller.
8. **Kleinigkeit** – Schere oben bei 4–9 mm vom Blattrand (`Sheets.tsx:185`). Sie liegt teils im unbedruckbaren Rand
   und wird dann abgeschnitten. Schadet nicht, wirkt aber unsauber. Die äusseren Kartenkanten sind die Blattkanten:
   Druckt der Drucker mit Rand oder «An Seite anpassen», wird eine Aufgabenkarte am Blattrand etwas grösser als
   99 × 105 mm. Das Aufgabenfeld hat nur 2 mm Spiel, die Erkennung toleriert es (±10 mm).
9. **Kleinigkeit** (Test) – `e2e/m3-pruefung.spec.ts:191` ist unter Last zeitkritisch (20 s). Einmal beobachtet, nicht
   reproduziert.

Ohne Befund geprüft: Schichten (`src/core` nur um `LAY_CORNER_MARKERS`/`layCorner` ergänzt, ohne UI), eine Quelle für
Marker und Masse (`codes.ts`, `layout.ts`; der Generator wiederholt die Masse bewusst, kommentiert), keine Timer- oder
Stream-Lecks neu (Druck: `afterprint` und Timeout werden aufgeräumt). Gemischte Ecken (mehr Ecken eines Blatts gilt,
Gleichstand → nicht raten) und Doppel-Lesung an derselben Stelle sind in `legeblatt.test.ts` abgedeckt.

## Scanner-Grenzfälle (echte Erkennung im Worker, `e2e/m3c-pruefung.spec.ts`)

Szenen aus den echten Druck-SVGs (flach, ≈ 5 px/mm, JPEG), über «Foto auswählen»:

| Fall | Ergebnis |
|---|---|
| Aufgabenkarte im Feld, eine andere daneben | richtiges Rätsel (1-2) |
| Aufgabenkarte 180° / 90° gedreht im Feld | erkannt (1-3) |
| zwei verschiedene Aufgabenkarten im Feld | «Ich sehe nicht, welche Aufgabe das ist. Liegt genau eine Aufgabenkarte im Feld oben links?» |
| keine Aufgabenkarte, nur Karten | «Lege die Aufgabenkarte in das Feld oben links.» |
| leere Leiste | «Ich sehe keine Karte»; «Los» sagt «Lege Karten in die Felder …» |
| eine Ecke verdeckt | Felder gelesen («Ich sehe 2 Karten») |
| zwei Ecken verdeckt | «Ich sehe die Ecken oben rechts und unten rechts nicht.» |
| gemischte Ecken (Rätselblatt + Legeblatt) | Unit-Test `legeblatt.test.ts` |
| mehr Karten als maxCards / Lücke vor maxCards | **Befund 1** |

## Kamera: Safari gegenüber installierter App (K7)

Im Code gibt es einen einzigen Weg (`src/ui/FotoScreen.tsx:185-207`): `navigator.mediaDevices.getUserMedia({ video:
{ facingMode: 'environment', … } })`. Es gibt keine Prüfung auf `display-mode: standalone` und keine
Sonderbehandlung. Der Rückweg «Foto auswählen» (`<input type=file accept="image/*">`) ist ebenfalls gleich. Im Code ist
also nichts unterschiedlich. Unterschiede kommen nur von iOS:
- `getUserMedia` braucht einen sicheren Kontext (https; GitHub Pages ist https, localhost auch). Unter http fehlt
  `navigator.mediaDevices`, die App zeigt dann «Hier gibt es keine Kamera».
- Die Kamera-Erlaubnis gilt in Safari pro Website, in der installierten App eigenständig und wird dort je nach iOS-Version
  bei jedem Start neu erfragt.
- Ist die Erlaubnis abgelehnt, landet das ebenfalls in `setCam('none')` (`FotoScreen.tsx:194`), und das Kind liest
  «Hier gibt es keine Kamera». Das ist für Erwachsene irreführend (Kleinigkeit, schon seit M3).
Auf dem Gerät bleibt K7 eine manuelle Prüfung: einmal in Safari, einmal in der installierten App, je Erlaubnis erteilen
und ablehnen.

## Datenschutz

Unverändert: kein `fetch`/`XMLHttpRequest`/`sendBeacon` in `src/`. Fotos bleiben im Speicher (Object-URL wird
freigegeben, Canvas geleert), die Erkennung läuft im Worker. Der Druck-Bildschirm nennt das ausdrücklich.

## Neue Tests (`e2e/m3c-pruefung.spec.ts`, 17 pro Format)

- Druck im PDF: Aufgabenbogen, Legeblatt, Kartenbogen je 1 Seite A4 quer; Marker gemessen (±0.5 mm), gelesen,
  eindeutig, Ruherand weiss, Randabstand; Schneidlinien; «Alles drucken» 3 bzw. 2 Seiten.
- Korpusbild Legeblatt über «Foto auswählen» → Bestätigung (Code, Felder) → «Los» → Rätsel offen.
- Szene 1-1 Lösung → Pip löst («Geschafft!»).
- Grenzfälle wie in der Tabelle oben; Befund 1 als `test.fail`.
- Braucht `pdftoppm`/`pdfinfo` (poppler), sonst werden die PDF-Tests übersprungen. In CI nachinstallieren
  (`apt-get install poppler-utils`), sonst laufen sie dort nicht.
