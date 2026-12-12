# Prüfung M3e – Kartenvorrat und Spielfeld in der Bestätigung

Rollen: review + qualitaet-test. Prüfgegenstand: `git diff f1fa9e7..HEAD` auf `etappe/M3e-kartenvorrat` (Stand 6a617c0).
Produktcode unverändert. Neu: `e2e/m3e-pruefung.spec.ts` (10 Tests × 2 Formate) und Bildschirmfotos in `docs/etappen/M3e-pruefung/`.

## Ergebnis der Läufe

| Lauf | Ergebnis |
|---|---|
| `npx tsc --noEmit` | grün |
| `npx vitest run` | 15 Dateien, 221 bestanden, 1 übersprungen (wie vorher) |
| `npx playwright test` (iPad quer + hoch, Chromium) | 404 bestanden (davon 18 aus `m3e-pruefung.spec.ts`); danach der nachgereichte Test «Übung 2» 2/2 bestanden |
| Scanner-Korpus | unverändert gegenüber M3d: 0 falsch, Hüpfen-Prüfsatz 3 unerkannt = 1.67 % pro Feld (wie M3d) |

Hinweis zum Lauf: Ein schlichtes `npx playwright test` bricht ab, solange die Vorschau der Testspielerin auf 4174 läuft
(Vite 8 «command-lock»: *Found another Vite preview process … Pass --bypass-lock*). Gelaufen ist die Suite deshalb mit einer
Wegwerf-Konfiguration, die nur `--bypass-lock` an den `webServer`-Befehl hängt (danach gelöscht). Kein Produktfehler, siehe Befund 7.

## Kriterien

| Kriterium | Status | Beleg |
|---|---|---|
| K1 `supply` optional; Kern, Löser, Prüfungen | bestanden | `src/core/supply.ts`, `level.ts:22` + `checkSupply` beim Laden; Interpreter nicht im Diff. Löser `solver.ts:12-63`: Breitensuche mit Zählern je begrenzter Art im Zustand und im `seen`-Schlüssel (`id` inkl. `u`), Abbruch bei aufgebrauchter Art. Damit korrekt (ein Zustand mit anderem Verbrauch wird nicht fälschlich als «gesehen» verworfen). Unit-Tests `supply.test.ts` (Hilfsfunktionen, Ladeprüfung, Löser mit knappen Drehungen/Vorwärts, `null` = ohne Vorrat). |
| K2 alle Rätsel mit Vorrat, best = Löserwert, Lernkurve | bestanden | `core.test.ts`: jedes Rätsel und jede Übung hat für jede erlaubte Karte eine Zahl, Bestlösung passt hinein; `BEST_BEFORE` (feste Werte vor M3e) = `best` = `minCards` mit und ohne Vorrat → Sterne bleiben gültig. 2-5-Umweg mit 9× vor möglich, mit 8× nicht (Test). Werte in `world1/2.ts`, `tutorial.ts` stimmen mit der Tabelle in M3e.md überein. Begründung steht in M3e.md. |
| K3 Restzahl, Sperre mit Hinweis, Zurückgeben | bestanden | `m3e-vorrat.spec.ts` K3; zusätzlich `m3e-pruefung.spec.ts`: Vorrat < maxCards (2-1) ohne Sackgasse, «Nochmal» ändert die Restzahl nicht, Foto-Übernahme setzt die Restzahl richtig, volle Leiste sperrt in der Übung weiterhin alle Knöpfe. Bild `rest-quer.png`/`rest-hoch.png`. |
| K4 Druck zeigt Vorrat; A4-Rand grün | bestanden | `m3e-vorrat.spec.ts` (jede Aufgabenkarte «n×», altes Rätselblatt), `m3c-blatt`/`m3c-druck` grün. Nachgerechnet: Schild der 5. Karte endet bei x = 74 mm, Ruherand des Rätselmarkers beginnt bei x = 73 mm, aber erst ab y = 79 mm; Schild endet bei y = 78.3 mm → keine Überlappung (knapp, siehe Befund 5). |
| K5 Bestätigung: Vorrat überzogen, Spielfeld, quer/hoch ohne Scrollen | bestanden | `m3e-vorrat.spec.ts` K5 + Layout 13/15 Felder; `m3e-pruefung.spec.ts`: Reihenfolge «gibt es nicht» → «Vorrat» → «unsicher», zwei Arten zugleich in einem Satz, Auswahl nur mit Rest. Bilder `bestaetigung-quer.png` (Spielfeld links), `bestaetigung-hoch.png` (Spielfeld oben, «Los» sichtbar). |
| K6 Fortschritt bleibt; check grün; Testspielerin | teilweise (Testspielerin offen) | Sterne hängen nur an `best` (`LevelScreen.tsx:79`), `best` unverändert (K2); Speicher nicht im Diff. tsc/vitest/playwright grün. Verständnis der Restzahlen: Ergebnis der parallelen Testspielerin abwarten. |

## Prüfung der umgestellten Tests (Testinhalt gleich geblieben?)

| Test | alt → neu | Urteil |
|---|---|---|
| m2 K9 Pip-Richtung | 1-2 `RRLLL` → 1-5 `LLRRR` | gleichwertig (gespiegelt, alle Winkel geprüft) |
| m2 volle Leiste | Lösung+`FFF` → Lösung+`FFR` | gleichwertig, plus Restzahl-Prüfung |
| m3b Mehrfachtippen Übung 1 | volle Leiste 5, alle gesperrt → 3 Karten, Vorrat-Hinweis | **Inhalt verschoben**: «volle Leiste in der Übung sperrt» war nicht mehr abgedeckt. Ersatz ergänzt: `m3e-pruefung.spec.ts` «Übung 2 … volle Leiste» |
| m3d über den Stern hüpfen | 2-1 `FJJ` → 2-5 `FRFPFFLFFFFLJ` | gleichwertig (Apfel geholt, Sprung über den Stern) |
| m3d Hüpfen am Rand | 2-1 `FJJJ` → 2-5 `RFFFLFFFFFJ` | gleichwertig (übersprungenes Feld schon draussen) |
| m3d Touch-Ziele volle Leiste | 2-4 und 2-5 mit maxCards → ganzer Vorrat | gleichwertig für 2-5 (13 Karten); für 2-4 sind 10 Karten nicht mehr legbar |
| welt2 Rand-Hüpfen | 2-2 `RJJ` → `RFFJ` | gleichwertig (Landung draussen) |
| welt2 über den Apfel hüpfen | 2-4 `JJFRF` (Pip **auf dem Stern** ohne Apfel) → 2-5 `RFLJ` (Pip mitten im Feld) | **geschwächt**: der Fall «auf dem Stern, aber Apfel fehlt → kein Sieg» fehlte. Ersatz ergänzt: 2-5 `FRJFLFFFFLF` |
| foto Befund 1 | 6× vor in 1-1 → zusätzlich Vorrat-Hinweis | erweitert |
| m3c Korpus K4 | Filter auf Bilder ohne überzogenen Vorrat | gleichwertig (Sperre selbst separat geprüft) |
| core.test 2-5 Umweg | ergänzt um 8×-vor-Gegenprobe | erweitert |

Keine Assertion wurde ersatzlos gestrichen; die zwei verlorenen Fälle sind jetzt in `e2e/m3e-pruefung.spec.ts` wieder abgedeckt.

## Befunde

1. **sollte** – Leiste und Aufgabenkarte versprechen mehr Karten, als es gibt. `src/content/world2.ts:13,19,25,31`, `world1.ts:9`, `tutorial.ts:56`:
   In 6 von 14 Rätseln/Übungen ist die Summe des Vorrats kleiner als `maxCards` (t-01 3/5, 1-1 5/6, 2-1 4/6, 2-2 6/7, 2-3 7/9, 2-4 8/10).
   Die App zeigt trotzdem `maxCards` leere Felder (Bild `rest-quer.png`: 2-2 mit 7 Feldern, nur 6 Karten), und die Aufgabenkarte druckt
   «höchstens 10 Karten» neben einem Vorrat von 8 (`Sheets.tsx:185`). Für Kinder unter 10 ein Widerspruch («da passen noch Karten hin»).
   Kein Fehler, keine Sackgasse (geprüft). Vorschlag: `maxCards` auf `min(maxCards, Summe Vorrat)` setzen (Sterne hängen nur an `best`,
   unkritisch) oder in der Leiste nur so viele Felder wie Karten im Vorrat zeigen; Entscheid in M3e.md festhalten.
2. **sollte** – Umbenennung «Apfel» → «sammeln» ist nicht spezifiziert. `docs/etappen/M3e.md` nennt sie weder unter «Neu» noch in den Kriterien,
   die Tabelle (Zeile 28–43) und die Begründung (Zeile 50) sagen weiter «Apfel/Apfel-Karte». Die Etappe sollte «genau ein neues Spielelement» bringen.
   Vorschlag: Umbenennung (neues Symbol Korb, Marker 11 bleibt, alte Bögen gültig) in M3e.md als eigenen Punkt mit Begründung aufnehmen und Tabellenkopf auf «sammeln» ändern.
   Inhaltlich geprüft: alle Oberflächentexte und aria-Namen sagen «sammeln»/«Sammel-Karte»; alte Korpusbilder mit Apfel-Karte werden als «sammeln» erkannt (Test).
3. **Kleinigkeit** – Restliche «Apfel-Karte» in Kommentar/Testnamen: `src/styles.css:94` («.card.pick» ist die Apfel-Karte), `src/core/core.test.ts:175`. Vorschlag: «Sammel-Karte».
4. **Kleinigkeit** – Welt 2 ohne Reserve bei Vorwärts-Karten in 2-3 (3/3) und 2-4 (4/4). Entspricht der Spezifikation («höchstens 1 mehr»), heisst aber:
   jeder Umweg-Versuch endet im Hinweis «Keine Vorwärts-Karte mehr übrig». Bei der Testspielerin beobachten, ob das als Planungsaufgabe oder als Hürde erlebt wird.
5. **Kleinigkeit** – Vorrat-Schild der 5. erlaubten Karte liegt nur 0.7 mm über dem Ruherand des Rätselmarkers (`Sheets.tsx:144-147`, `layout.ts:74`).
   Heute ohne Überlappung, aber kein Test prüft Abstand Schild ↔ Marker. Vorschlag: im Druck-Test Begrenzungsrechteck `.psupply` gegen `TASK_MARKER` ± 2 mm prüfen.
6. **Kleinigkeit** – Bestätigung quer: unter dem Spielfeld bleibt viel Leerraum (Bild `bestaetigung-quer.png`), das Feld könnte grösser sein. Kosmetisch.
7. **Kleinigkeit (Umgebung)** – `playwright.config.ts:13`: Mit Vite 8 verweigert `vite preview` den Start, wenn eine zweite Vorschau desselben Projekts läuft.
   Parallelbetrieb Testspielerin + Prüfung schlägt so fehl. Vorschlag: `--bypass-lock` im `webServer`-Befehl ergänzen.

Keine blockierenden Befunde. Architektur: `src/core/supply.ts` frei von UI; `CARD_NAME` jetzt eine Quelle in `ui/Card.tsx`; kein Netzaufruf neu.

## Grenzfälle (geprüft)
- Aufgebrauchte Art antippen nach dem Abspielen: Pip zurück, Hinweis (bestehender Test); während Pip läuft: keine Wirkung (`add` prüft `running`).
- Undo, «Alle Karten weg», Antippen in der Leiste geben Karten zurück; «Nochmal»/«Pip zurück» ändern nichts.
- Geführte Übung: Finger zeigt bei aufgebrauchter Art auf die überzählige Karte bzw. den nächsten Schritt (`LevelScreen.tsx:214-219`).
- Bestätigung: Auswahl zählt das angetippte Feld nicht mit; überzogene Art wird nicht mehr angeboten; Vorrat-Felder erst markiert, wenn «zu viele» und «gibt es nicht» erledigt sind.
- Kein ß in neuen Texten.

## Bildschirmfotos
`docs/etappen/M3e-pruefung/rest-quer.png`, `rest-hoch.png` (2-2, links aufgebraucht, Hinweis),
`bestaetigung-quer.png`, `bestaetigung-hoch.png` (2-5, 2× hüpfen gelegt, Spielfeld mit Pip in Startrichtung).
