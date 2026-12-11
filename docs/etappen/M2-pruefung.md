# M2 – Prüfbericht Qualität

Geprüft am 11.12.2026 auf Branch `etappe/M2-druckmaterial`, Stand **bb80115** («Befunde aus Review und
KI-Testspielerin behoben»), Vorschau-Build von 22:31 unter http://localhost:4173/logikarte/.
Hinweis: Während der Prüfung kamen Commit und Build bb80115 dazu. Alle Ergebnisse unten gelten für
bb80115. Die Screenshots wurden danach neu erstellt.

## Läufe

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | grün |
| `npx vitest run` | 4 Dateien, 38 Tests grün (inkl. neuem `detector.test.ts`) |
| `npx playwright test` (iPad quer + hoch, Chromium) | 62 grün, davon 1 als erwarteter Fehler markiert (F1, nur hoch) |
| WebKit | nicht lokal (nur CI), nicht geprüft |

## Kriterien

| | Ergebnis | Beleg |
|---|---|---|
| K1 Druckansicht, einzeln/alle, A4 quer | **bestanden** | `drucken.spec.ts` (Vorschau, «Alles drucken» = 6 PDF-Seiten 297 × 210 mm); neu `m2-pruefung.spec.ts › K1`: jedes Blatt einzeln ergibt genau 1 Seite mit dem richtigen Blatt und öffnet den Druckdialog; `@page` ergibt A4 quer (841.9 × 595 pt) auch im Hochformat-Viewport |
| K2 Kartenbogen 36 Karten 16/8/8/4, 28 × 36 mm, Farbe/Symbol/Wort/Marker, Schneidlinien, Lineal | **bestanden** | `drucken.spec.ts` (Anzahl + Marker je Art); neu: Wort und Symbol je Karte, 10 + 5 Schneidlinien im Raster 28.0 × 36.0 mm, Lineal 100 mm (±0.5) |
| K3 Rätselblatt | **bestanden** | neu: für alle 5 Blätter Code, Titel, Aufgabe, erlaubte Karten, Felder 1…maxCards, Pip mit `rotate(Startrichtung)`; Eck- und Rätselmarker in `drucken.spec.ts` |
| K4 gleicher Code auf Blatt, Weltkarte, Rätselkopf | **bestanden** | neu `K4/K5`: Knopf auf der Weltkarte zeigt «1-x», Kopf `.codebadge` «Rätsel 1-x»; Blatt `.pcode` in `K3` |
| K5 `#w1-03` öffnet Rätsel 1-3 | **bestanden** (mit F3) | `durchspielen.spec.ts`; neu für alle 5 Rätsel. Siehe F3: Hash-Wechsel direkt nach dem Laden geht manchmal verloren |
| K6 Marker eindeutig, alle Drehungen | **bestanden** | `codes.test.ts`, `detector.test.ts` (js-aruco2, Abstand 0); neu: alle 61 **gedruckten** Marker aus dem DOM als 8×8-Raster zurückgelesen, in 0/90/180/270° richtig dekodiert, Rätselmarker 32–36 eindeutig |
| K7 Masse ±0.5 mm | **bestanden** (Bildschirm-Druckmedium und PDF; echter Papierdruck offen) | neu: Schneidraster 28 × 36, Felder sichtbar 28 × 36 und Raster 29 × 37, Kartenmarker 8, Eckmarker 14, Rätselmarker 16, Lineal 100 mm. Gemessen in CSS-px bei `media=print`. **Manuell offen:** ein echter Ausdruck mit Lineal nachmessen (Druckertreiber-Skalierung kann nur auf Papier geprüft werden) |
| K8 offline | **bestanden** (Chromium) | `offline.spec.ts` (Neuladen offline, Schriften aus Cache, Rätsel gelöst, Druckansicht). iPad/WebKit manuell im Spieltest |
| K9 Igel in Vogelperspektive, schaut in Laufrichtung (Wortlaut seit bb80115) | **bestanden** | neu `K9`: nach R, R, L, L, L zeigt Pip 90°, 180°, 90°, 0°, −90°; Screenshots `pip-blick-S/W/N.png`. Hinweis: Der ursprüngliche Wortlaut «Ansicht von vorn, hinten und der Seite» war **nicht** erfüllt; die Produktverantwortung hat K9 in bb80115 auf Vogelperspektive geändert |
| K10 Welt 1 durchspielbar (automatischer Teil) | **bestanden** | `durchspielen.spec.ts` in quer und hoch (15/15 Sterne, Freischalten der Reihe nach). Der Teil der KI-Testspielerin wird getrennt bewertet (`M2-spielerin.md`) |

## Fehler nach Schwere

### Blockiert
Keine.

### Sollte

**F1 – Im Hochformat liegt «Los» unter dem Bildschirmrand.**
iPad Pro 11 hoch (834 × 1194): Unterkante von «Los» bei 1254 px (1-1, 1-2), 1274 px (1-3, 1-5), nur 1-4 passt (1178 px).
Das Kind muss scrollen, um das Programm zu starten. Im Sieg-Zustand ist der untere Knopf ebenfalls angeschnitten (`hoch-4b-sieg-viewport.png`).
Nachstellen: iPad hochkant, Rätsel 1-1 öffnen, eine Karte legen: «Los» ist nicht zu sehen, erst nach Scrollen.
Test: `m2-pruefung.spec.ts › «Los» ist … ohne Scrollen erreichbar`, im Hochformat mit `test.fail` als bekannter Fehler markiert. Nach dem Fix wird der Test rot, dann `test.fail` entfernen.
Quer passt es knapp (1-3: Seite 2 px höher als der Bildschirm).

**F2 – Das am Tisch gelöste Rätsel ist in der App oft gesperrt.**
Ablauf M2 (Schritt 3) und Spieltest-Aufgabe 2: Das Kind löst 1-2 und 1-3 am Tisch und sucht dann in der App «1-3». Bei einem neuen Kind ist 1-3 auf der Weltkarte gesperrt (`Rätsel 1-3: …, noch gesperrt`). Nur der Direktlink `#w1-03` öffnet es.
Nachstellen: Speicher leeren, App öffnen, auf «1-3» tippen: der Knopf reagiert nicht.
Entscheid für Lerndesign/Produkt: Rätsel mit Blatt freigeben oder im Spieltest zuerst 1-1 in der App spielen lassen. Für den Spieltest in die Vorbereitung aufgenommen (unten).

### Kleinigkeit

**F3 – Hash-Wechsel direkt nach dem Laden wird verpasst.**
Der `hashchange`-Listener wird erst im `useEffect` gesetzt. Kommt der Wechsel davor, bleibt die Weltkarte stehen, obwohl die Adresse `#w1-01` zeigt. Reproduzierbar in etwa 3 von 12 Läufen: Seite laden, sofort `location.hash = 'w1-01'` setzen.
Für Kinder kaum relevant. In Tests führt es zu zufälligen Fehlschlägen; deshalb öffnet `m2-pruefung.spec.ts` Rätsel mit `goto` + `reload`.
Möglicher Fix: im Effekt nach dem Anmelden einmal `setRoute(readHash())` aufrufen.

**F4 – Text unter der Leiste passt nicht zum Knopf.** Wenn die Leiste voll ist, steht weiter «Fertig? Dann drücke auf «Los».». Es gibt keinen Hinweis, dass keine Karte mehr passt; die Kartenknöpfe sind nur ausgegraut (`quer-3-raetsel-voll.png`).

**F5 – Drehpfeile auf den Rätselblättern.** Die neuen orange/violetten Pfeile an Pip werden auch auf Papier gedruckt. In der obersten Reihe (1-3) ragt der orange Punkt in den grünen Rand. Er ist lesbar, aber die Frage ist offen, ob die Pfeile auf Papier gewollt sind (Sheets.tsx übergibt kein `hints={false}`).

**F6 – Hochformat-Weltkarte.** Unter den Rätseln bleibt rund die Hälfte des Bildschirms leer (`hoch-1-weltkarte.png`). Das ist kein Fehler, aber Platz, den man nutzen könnte.

## Grenzfälle (alle in `e2e/m2-pruefung.spec.ts`, quer und hoch)

| Fall | Ergebnis |
|---|---|
| Volle Leiste (1-5, 13 + 3 Karten) | bleibt bei 13, alle Kartenknöpfe gesperrt, «Letzte Karte weg» gibt sie frei ✔ |
| Schnelles Mehrfachtippen auf «Los» (4 Klicks; zusätzlich 3× `click()` im selben Task per Skript) | nur ein Ablauf, Pip endet bei (3,0) mit −90°, ein Dialog ✔ |
| Mitten im Ablauf «Zur Weltkarte» | kein Stern gutgeschrieben, kein Dialog, Rätsel startet danach leer am Start ✔ |
| Mitten im Ablauf anderes Rätsel per Adresse / Browser zurück-vor | alter Ablauf stoppt, neues Rätsel startet sauber ✔ |
| Kein Speicher (localStorage wirft) | App startet, Rätsel lösbar, keine JS-Fehler ✔ |
| Reduzierte Bewegung | Rätsel lösbar ✔ |
| Unbekannte Adresse `#w1-99` | Weltkarte ✔ |
| Sieg-Dialog Touch-Ziele | Nochmal/Weiter 64 px hoch, «Weltkarte ansehen» 44 px ✔ |
| Druck im Hochformat | Seiten bleiben 297 × 210 mm, PDF mit CSS-Seitengrösse A4 quer, 6 Seiten ✔ |
| Offline, Neustart | siehe K8 ✔ |

## Screenshots

Unter `test-results/pruefung/`. **Achtung:** `playwright test` leert `test-results/` bei jedem Lauf. Eine Kopie samt Skripten liegt deshalb unter
`/tmp/claude-0/s/374656375977/scratchpad/pruefung-kopie/`.

- `quer-/hoch-1-weltkarte.png`: lesbar, Codes gross, keine Überlappung. Hoch mit viel Leerraum (F6).
- `quer-/hoch-2-raetsel.png`, `-3-raetsel-voll.png`: 13 Felder passen, Karten gut lesbar, Drehpfeile an Pip sichtbar. Hoch: «Los» unter dem Rand (F1).
- `quer-/hoch-4-sieg.png`, `-4b-sieg-viewport.png`: Dialog mittig und gut lesbar. Hoch: unterer Hauptknopf angeschnitten.
- `quer-/hoch-5-druckansicht.png`: Vorschaubilder klar, Knöpfe gross. Hoch zweispaltig.
- `*-6-druckseite-0…5.png`, `alles.pdf`, `*-css-seitengroesse.pdf`: Kartenbogen und 5 Blätter. Nichts abgeschnitten, Marker mit Ruherand, Felder kartengross, Text ab etwa 3 mm lesbar.
- `pip-blick-S/W/N.png`: Schnauze zeigt eindeutig die Richtung.

## Ergänzte Tests

`e2e/m2-pruefung.spec.ts` (17 Tests je Format):
- K1: jedes Blatt einzeln druckbar; A4 quer aus `@page`
- K2/K7: Wort und Symbol je Karte, Schneidraster 28 × 36 mm, Lineal 100 mm, Kartenmarker 8 mm
- K3/K6/K7: alle Blätter (Code, Titel, Aufgabe, Karten, Felder, Pip-Startrichtung), Feld- und Markermasse ±0.5 mm, alle gedruckten Marker in 4 Drehungen zurückgelesen
- K4/K5: Code auf Weltkarte und im Kopf, Direktlink für alle Rätsel
- K9: Drehungen
- Grenzfälle wie in der Tabelle oben, dazu F1 als bekannter Fehler (`test.fail` nur hoch)

## Spieltest-Vorbereitung (aus `docs/spieltest-vorlage.md`)

- Material: Kartenbogen und Blätter 1-1 bis 1-3 mit 100 % drucken, **Lineal nachmessen und notieren (K7 auf Papier)**, Karten ausschneiden lassen.
- App: einmal online öffnen, warten, schliessen; dann **Flugmodus**, App vom Home-Bildschirm neu öffnen (K8 auf dem iPad/WebKit).
- Wegen F2 zuerst 1-1 in der App spielen lassen, sonst sind 1-2 und 1-3 gesperrt. Oder bewusst beobachten, was das Kind bei einem gesperrten Rätsel tut.
- iPad hochkant halten lassen und beobachten, ob das Kind «Los» findet (F1).
- Fragen: «Was für ein Tier ist Pip?», «Wohin schaut er gerade?», «Was zeigen die kleinen Pfeile an Pip?»
- Zeit fürs Ausschneiden messen. Wo sind die Schneidlinien schwer zu treffen (gestrichelt, 0.25 mm grau)?
