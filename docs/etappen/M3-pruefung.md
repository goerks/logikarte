# M3 – Prüfbericht Qualität

Geprüft am 11.12.2026 auf Branch `etappe/M3-foto-erkennung`, Stand **8967c74** («M3: Scanner mit Homographie,
eigenem Marker-Decoder und synthetischem Korpus»). Vorschau-Build von 23:16 (nach dem Commit) unter
http://localhost:4173/logikarte/. Prüfgegenstand: `git diff origin/etappe/M2-druckmaterial...HEAD`.

Neu von der Prüfung (nicht committet):
- `e2e/m3-pruefung.spec.ts`: 26 Tests × 2 Formate. Echte Erkennung über «Foto auswählen», **Fake-Kamera**
  (Chromium mit `--use-file-for-fake-video-capture`, Korpus-JPEG mit ffmpeg zu y4m umgewandelt) für die
  automatische Aufnahme, Netzwerk- und Speicher-Mitschnitt, Grenzfälle, Layout und Screenshots.
  Die Kamera-Tests werden übersprungen, wenn ffmpeg fehlt oder der Browser nicht Chromium ist (CI-WebKit).
- `src/scan/m3-pruefung.test.ts`: 12 Tests. Korpusbilder abgewandelt (180°, Hochformat, Spiegelbild,
  4000 px, halbes Blatt, Rauschen), Laufzeit über alle Bilder und Grenzfälle des Mehrheitsentscheids.
- Screenshots: `docs/etappen/M3-pruefung/*.jpg` (halbe Auflösung). Die Tests legen die Originale unter
  `test-results/m3-pruefung-bilder/` ab.

## Läufe

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | grün |
| `npx vitest run` | 10 Dateien, **71 Tests grün** (59 bisher + 12 neu). Korpus: 50 Bilder, 0 falsch, 0.88 % unerkannt |
| `npx playwright test` (iPad quer + hoch, Chromium) | **136 bestanden**. Darin 3 Tests mit `test.fail` als bekannte Fehler: F1 quer und hoch, F2 nur quer |
| WebKit | nicht lokal (nur CI), nicht geprüft |
| `npm run spieler` mit `foto:` | technisch geprüft: 1-1 per Korpusbild → «Ich sehe 3 Karten» → Los → «Geschafft!» |

## Kriterien

| | Ergebnis | Beleg |
|---|---|---|
| K1 «Foto» öffnet den Sucher mit Rückkamera und Hinweis; ohne Kamera «Foto auswählen» | **bestanden** | `foto.spec.ts` (Weltkarte, Rätsel, Zurück). Neu, Fake-Kamera: `getUserMedia` wird mit `facingMode: 'environment'` aufgerufen, Sucherbild läuft (`cam-on`), Hinweis «Halte das iPad ruhig über das ganze Blatt.» (`quer/hoch-sucher-kamera.jpg`). Kamera verweigert (`NotAllowedError`): Meldung «Die Kamera ist hier nicht offen.», «Foto auswählen» wird Hauptknopf, `accept="image/*"` (`*-sucher-ohne-kamera.jpg`) |
| K2 Automatische Aufnahme bei vier Ecken (mehrere Bilder, Mehrheit); fehlende Ecke wird genannt | **bestanden** (Kamera); **Lücke über «Foto auswählen»**, siehe F1 | Neu, Fake-Kamera mit `w1-03-02`: Die Bestätigung kommt ohne Knopfdruck nach 3 Erkennungen im Worker (130/89/76 ms), alle 11 Felder richtig. Mit `w1-02-ecke` als Kamerabild: «Ich sehe die Ecke oben rechts nicht.», auch nach 3 s keine Aufnahme (`*-sucher-ecke-fehlt.jpg`). Mehrheitsentscheid: `vote.test.ts` + 4 neue Fälle (2:1 mit Gegenkarte → «?», 2× leer + 1× Karte → «?», gemischte Rätsel). Einschränkung: Die Fake-Kamera liefert immer dasselbe Standbild. Ob der Mehrheitsentscheid echte Wackler ausgleicht, zeigt erst der Spieltest |
| K3 Rätsel aus dem Rätselmarker; anderes Rätsel → Frage | **bestanden** (mit F2) | `foto.spec.ts` (mit vorgegebenem Ergebnis). Neu mit echter Erkennung: Blatt 1-4 im Sucher von 1-1 → «Das ist Rätsel 1-4. Dorthin wechseln?» → Ja → richtige Felder. Mit Fake-Kamera (Blatt 1-3 im Sucher von 1-1): Frage erscheint, Kamera ist dabei aus. «Nein, nochmal» startet sie neu (`*-frage-wechsel.jpg`) |
| K4 «Ich sehe N Karten», Feldreihenfolge, Lücken sichtbar, Antippen schaltet, «Los» übernimmt und startet | **bestanden** | `foto.spec.ts` (ganzer Zyklus vor→links→rechts→Apfel→leer, Los → Sieg). Neu: echtes Korpusbild 1-1 → Los → «Geschafft!» 3 Sterne. Nur leere Felder → «Ich sehe keine Karte», «Los» erklärt, statt zu starten. Rätsel 1-5 mit 13 Feldern und zwei «?» passt quer und hoch ohne Scrollen (`*-bestaetigung-13-fehler.jpg`) |
| K5 Korpus ≥ 40 Bilder, 0 falsch, ≤ 2 % unerkannt, Bericht bei jedem Lauf | **bestanden** | `korpus.test.ts`: 50 Bilder (47 Blätter, alle 5 Rätsel, 3 ohne Blatt), Drehung 3–347°, Neigung 1–29°, Druck 91–100 %, Unschärfe, Rauschen, JPEG 60–81. **0 falsch, 4 von 454 Feldern unerkannt = 0.88 %**. Der Bericht erscheint bei jedem `vitest run`. Erster Korpus, daher kein Vergleich mit einer früheren Etappe. Zusätzlich neu: jedes 6. Bild um 180° gedreht ergibt genau dasselbe Ergebnis. Hochformat (90°): > 95 % exakt, nichts falsch. Spiegelbild: nichts falsch |
| K6 Lieber «?» als falsch; Foto ohne Blatt → Meldung | **bestanden** (mit F1) | Neu: alle 3 Bilder ohne Blatt über «Foto auswählen» ergeben eine Meldung und kein Rätsel. Zufallsrauschen ergibt kein Rätsel. Abwandlungen (gespiegelt, gedreht, halbes Blatt) lieferten nie eine falsche Karte. F1: Ein halbes Blatt ergibt «Ich sehe keine Karte» statt der Meldung zu den Ecken. Das ist nicht falsch, aber irreführend |
| K7 Originalgrösse und «An Seite anpassen»; Druckansicht erklärt es | **bestanden** (Bildschirm); Papier manuell offen | Neu: `.printhelp` enthält «A4 quer», «Originalgrösse» und «An Seite anpassen». Massstab 91–100 % ist im Korpus abgedeckt (der Scanner arbeitet ohne Massstab). **Manuell offen:** echter Ausdruck mit «An Seite anpassen» (Spieltest-Aufgabe 1) |
| K8 Fotos verlassen das Gerät nicht, nicht gespeichert, offline im Worker, 1600 px < 600 ms | **bestanden** | Neu: Alle Requests während Kamera-Scan und Datei-Scan mitgeschnitten: nur `GET` auf localhost:4173. Das sind Precache-Dateien des Service Workers, kein Upload, kein fremder Host. Nach Scan und «Los»: localStorage hat nur `logikarte.progress.v1`, sessionStorage und IndexedDB sind unverändert, im Cache liegen nur App-Dateien (kein Bild, kein `blob:`). Offline (Service Worker, `setOffline`) wird richtig erkannt. **Laufzeit im Browser-Worker (1600×1200): 58–131 ms** (6 Bilder), Kamera 71–130 ms. Node, alle 50 Bilder: Median 94–129 ms, Maximum 266–316 ms (je nach Last). 4000×3000 wird in der App auf 1600 verkleinert: Worker 123 ms, Bestätigung nach ca. 0.5 s. Direkt in Node 253 ms. Hinweis: Die iPad-Zeit (< 300 ms) ist nicht messbar und gehört in den Spieltest |
| K9 Bisheriges bleibt, `npm run check` grün quer und hoch | **bestanden** (Chromium) | Alle M1/M2-Tests grün, Antippen in der App funktioniert (`foto.spec.ts` und `spielen.spec.ts`). Der M2-Befund F1 («Los» im Hochformat unter dem Rand) ist inzwischen grün. WebKit nur in CI |
| K10 KI-Testspielerin löst ein Rätsel über «Foto auswählen» | **offen** (nicht Teil dieser Rolle) | Es gibt noch kein `M3-spielerin.md`. Technisch geprüft: `npm run spieler -- "tippe:Foto" "foto:test-fotos/w1-01-01.jpg" schaue "tippe:Los"` zeigt «Ich sehe 3 Karten» mit verständlichen Feldnamen und danach «Geschafft!» |

## Befunde

### Blockiert
Keine.

### Sollte

**F1 – «Foto auswählen» mit unvollständigem Blatt zeigt «Ich sehe keine Karte» statt der fehlenden Ecken.**
Der Scanner meldet `levelId` mit leeren `slots` und `missingCorner`, wenn der Rätselmarker sichtbar ist, aber
zwei oder mehr Ecken fehlen (oder die Ecken nicht zusammenpassen). `FotoScreen.onFile` prüft nur `levelId`
und `noSheet` und geht deshalb in die Bestätigung. Dort sieht das Kind 9 leere Felder und «Ich sehe keine
Karte», obwohl Karten liegen (`quer-halbes-blatt.jpg`). Im Kamera-Sucher passiert das nicht, weil `complete()`
alle vier Ecken verlangt.
Nachstellen: `#foto` öffnen, rechte Hälfte von `test-fotos/w1-02-04.jpg` wählen (800×1200 ab x=800). Ebenso bei
der oberen Hälfte, bei der Mitte usw. (5 von 25 Ausschnitten, gemessen in `m3-pruefung.test.ts` › halbes Blatt).
Test: `m3-pruefung.spec.ts › F1` mit `test.fail` (quer und hoch).
Vorschlag: In `onFile` nur weitergehen, wenn `r.slots.length > 0`. Sonst `scanMessage(r)` anzeigen. Das
nennt die fehlenden Ecken schon richtig. Für `missingCorner` mit `corners: []` (Ecken unstimmig) braucht es
einen eigenen Text, z.B. «Halte das iPad gerader über das Blatt.». Im Moment fällt dieser Fall auf «Ich sehe
nicht, welches Rätsel …» durch.

**F2 – Doppeltippen auf «Ja, zu 1-x» überspringt die Bestätigung (nur quer).**
Im Querformat liegt «Los» der Bestätigung genau unter «Ja, zu …» im Wechsel-Dialog (`quer-frage-wechsel.jpg`
und `quer-bestaetigung-*.jpg`). Ein zweites Tippen 250 ms später trifft «Los». Pip läuft dann mit den Karten
los, ohne dass das Kind «Ich sehe …» gesehen hat. Bei «?»-Feldern passiert nichts Schlimmes, weil «Los»
dann erklärt. Bei vollständig erkannten Feldern wird aber sofort gestartet. Im Hochformat liegt kein Knopf
unter dem Finger.
Nachstellen: iPad quer, Rätsel 1-3 öffnen, «Foto», Bild `test-fotos/w1-04-01.jpg` wählen, «Ja, zu 1-4»
doppelt antippen.
Test: `m3-pruefung.spec.ts › F2` (`test.fail` nur quer).
Vorschlag: «Los» in der Bestätigung erst nach ca. 400 ms freigeben, oder die Knöpfe im Dialog an eine andere
Stelle setzen als «Los».

### Kleinigkeit

**F3 – Wechsel-Dialog über schwarzem Sucher mit alten Eckpunkten.** Bei der Frage ist die Kamera schon aus.
Das Bild ist schwarz, aber die grünen Eckpunkte des letzten Bildes und der gelbe Rahmen bleiben stehen
(`quer-frage-wechsel.jpg`). Das wirkt wie ein eingefrorenes Bild. Vorschlag: `overlay` beim Wechsel nach `ask`
leeren, Rahmen ausblenden.

**F4 – Sucher im Hochformat schneidet das Kamerabild stark zu.** `object-fit: cover` zeigt von einem
Querformat-Stream nur die Mitte. Die Eckpunkte liegen dann am Rand oder ausserhalb des sichtbaren Bildes
(`hoch-sucher-ecke-fehlt.jpg`, Punkt oben rechts halb abgeschnitten). Der Scanner sieht aber das ganze Bild.
Das Kind sieht also nicht, was die Kamera sieht, und der gelbe Rahmen entspricht nicht dem Erkennungsbereich.
Auf dem iPad liefert die Kamera hochkant vermutlich einen Hochformat-Stream. Im Spieltest prüfen
(Aufgabe 2, schräg und hochkant gehalten). Vorschlag: `contain` statt `cover`, oder den Ausschnitt für die
Erkennung an den sichtbaren Bereich anpassen.

**F5 – «Ich sehe 13 Karten» zählt die «?» mit.** Bei 11 erkannten Karten und 2 unsicheren Feldern steht
«Ich sehe 13 Karten» (`*-bestaetigung-13-fehler.jpg`). Das ist vertretbar («da liegt etwas»). Für Kinder wäre
«Ich sehe 13 Karten, bei 2 bin ich unsicher» klarer. Entscheid Lerndesign/UX.

**F6 – Kamera geht beim Verlassen erst kurz danach aus.** Nach «Zurück» ist die Spur noch bis zu ca. 200 ms
`live` (Effekt-Aufräumen von Preact läuft verzögert). Danach ist sie zuverlässig `ended`: Zurück, Erkennung
fertig, «Nochmal fotografieren», Wechsel-Frage und App im Hintergrund sind alle geprüft. Nur zur Info, kein
Handlungsbedarf.

## Grenzfälle (in `e2e/m3-pruefung.spec.ts` und `src/scan/m3-pruefung.test.ts`)

| Fall | Ergebnis |
|---|---|
| Kamera verweigert (`NotAllowedError`) | freundliche Meldung, «Foto auswählen» als Hauptknopf ✔ |
| Foto ohne Blatt (Tisch, Kartenbogen, lose Karten, Zufallsrauschen) | Meldung, kein Rätsel ✔ |
| Foto eines anderen Rätsels (Datei und Kamera) | Frage nach dem Wechsel ✔ (F2 quer) |
| Blatt verkehrt herum (180°) | gleiches Ergebnis wie das Original, 9/9 exakt ✔ |
| Sehr grosses Bild 4000×3000 und 3000×4000 | erkannt, 11/11 bzw. 9/9 exakt, Bestätigung nach ca. 0.5 s ✔ |
| PNG statt JPEG | erkannt, 9/9 ✔ |
| Hochformat-Foto (1200×1600) | erkannt, 13/13 ✔ |
| Spiegelbild (Frontkamera) | nie falsche Karten oder falsches Rätsel ✔ |
| Halbes Blatt | keine falschen Karten ✔, aber F1 |
| Bestätigung nur mit leeren Feldern | «Ich sehe keine Karte», Los erklärt ✔ |
| Schnelles Doppeltippen auf «Los» (2× im selben Task + echtes zweites Tippen) | ein Ablauf, 3 Karten, ein Sieg-Dialog, Fortschritt gespeichert ✔ |
| Doppeltippen auf «Ja, zu …» | F2 (quer) |
| Zurück während der Erkennung (4000-px-Foto) | bleibt auf der Weltkarte, kein Sprung in die Bestätigung, keine JS-Fehler, Sucher danach normal ✔ |
| Kamera stoppen: Zurück, nach Erkennung, «Nochmal fotografieren», Wechsel-Frage, App im Hintergrund | alle Spuren `ended` ✔ (F6) |
| Netzwerk während Scan (Kamera und Datei) | nur `GET` auf den eigenen Host (Precache), keine Uploads ✔ |
| Offline | Erkennung funktioniert ✔ |
| Speicher nach Scan | kein Bild in localStorage, sessionStorage, IndexedDB oder Cache ✔ |
| Unbekannte Adresse `#foto/w1-99` | Sucher wie von der Weltkarte, Zurück zur Weltkarte ✔ |
| Layout quer und hoch ohne Scrollen, alle Knöpfe ≥ 44 px und im Bild | Weltkarte, Rätsel 1-5 mit Foto-Knopf, Sucher, Bestätigung mit 13 Feldern und Fehlerzustand, Wechsel-Dialog ✔ |
| JavaScript-Fehler | in keinem der neuen Tests ✔ |

## Screenshots (`docs/etappen/M3-pruefung/`)

Jeweils `quer-` und `hoch-`: `weltkarte`, `raetsel-foto-knopf`, `sucher-ohne-kamera`, `sucher-kamera`,
`sucher-ecke-fehlt`, `frage-wechsel`, `bestaetigung-kamera`, `bestaetigung-1-1`, `bestaetigung-13-fehler`,
`halbes-blatt` (F1).
Durchgesehen: Text lesbar, nichts abgeschnitten, nichts überlappt (ausser F3 und F4). Im Kamerabild hat
der Hinweistext einen Schatten und bleibt auf hellem Papier lesbar.

## Für den Spieltest (zusätzlich zu den Aufgaben in M3.md)

- Auf dem iPad hochkant und quer: Zeigt der Sucher das ganze Blatt, und passen die Eckpunkte zum Blatt? (F4)
- Wie lange dauert es vom Hinhalten bis «Ich sehe …»? Ziel unter 2 s. Pro Bild auf dem iPad unter 300 ms (K8).
- Ein Blatt mit «An Seite anpassen» drucken und fotografieren (K7, Papier).
- Erlaubnisdialog der Kamera in der installierten PWA: Was sieht das Kind, wenn es «Nicht erlauben» tippt?
- Rätsel 1-3 offen, Blatt 1-4 fotografieren, «Ja» doppelt tippen (F2).
