# M3b – Prüfung (Rollen review und qualitaet-test)

Gegenstand: `git diff 7280020..HEAD -- . ':!docs/etappen/M3b-spielerin.md'` auf `etappe/M3b-einfuehrung`
(IntroScreen, Finger, LevelScreen mit `guide`, Erststart in App, «Anleitung» auf der Weltkarte,
`src/content/tutorial.ts`, `src/store/intro.ts`, Styles, `e2e/einfuehrung.spec.ts`, angepasste Helfer).
Produktcode wurde nicht geändert. Ergänzte Tests: `e2e/m3b-pruefung.spec.ts` (14 Tests × 2 Formate).

## Ergebnis der Läufe

| Lauf | Ergebnis |
|---|---|
| `npx vitest run` | 10 Dateien, 87 bestanden, 1 übersprungen |
| `npx playwright test` (iPad quer + hoch, Chromium) | 192 bestanden, 0 fehlgeschlagen (164 bestehende + 28 neue) |
| `tsc --noEmit` | ohne Fehler |

## Kriterien

| | Status | Beleg |
|---|---|---|
| K1 Frisches Gerät → Einführung | bestanden | `App.tsx:19-28`; `einfuehrung.spec.ts` K1; neu: leere Adresse `#`, Abbruch mitten drin (Merker bleibt leer, Einführung kommt wieder), offline-Erststart |
| K2 Fortschritt oder Merker → Weltkarte | bestanden | `einfuehrung.spec.ts` K2; neu: Direktlink `#w1-01` auf frischem Gerät lösen → nächster Start ohne Adresse zeigt Weltkarte (Fortschritt allein genügt) |
| K3 «Überspringen» überall, ≥ 44 px, kommt nicht wieder | bestanden | `.skip` min-height 52 px (`styles.css:209`); Tests K3 und K8 (`passt()` misst alle sichtbaren Knöpfe); neu: Überspringen während Pip läuft (keine Fehler, kein Dialog danach). Abschlussseite hat statt Überspringen «Zur Weltkarte» – sinnvoll. Siehe Befund 1 (Browser-Zurück) |
| K4 4 Bilderseiten, Bild, Text, Vorlesen, Weiter; Karten wie im Spiel | bestanden | `IntroScreen.tsx:96-101`, Karten über `<Card>`; Test K4; Screenshots |
| K5 Finger + Hervorhebung, Lösung erreicht Stern, falsches Tippen ohne Sackgasse | bestanden | `LevelScreen.tsx:135-155`; Test K5/K6; neu: falsche Karte trotzdem abspielen (Anstossen → Hinweis zeigt auf Karte → nachgerückte Karte wird ebenfalls erkannt → überzählige Karte → gelöst), schnelles Mehrfachtippen bis volle Leiste |
| K6 Keine Sterne, nicht auf Weltkarte, nicht im Druck | bestanden | `onWin={() => {}}` (`IntroScreen.tsx:134`), Unit-Test «liegen ausserhalb der Welten» (`core.test.ts`), e2e Druck; neu: `#t-01`/`#t-02` öffnen die Weltkarte, `#foto/t-01` kennt keine Übung, Übungen ändern bestehenden Fortschritt nicht (Byte-gleich) |
| K7 «Anleitung» startet neu, Fortschritt bleibt | bestanden | `MapScreen.tsx:20`; Test K7; neu: Browser-Zurück aus der Anleitung → Weltkarte, Sterne unverändert |
| K8 Quer/hoch ohne Scrollen, offline, reduzierte Bewegung, check grün | bestanden | Test K8 (alle Seiten und Übungen, längster Hinweis); reduzierte Bewegung `styles.css:251-253` + Test; neu: offline-Erststart mit Übung; Screenshots unten |
| K9 KI-Testspielerin | nicht Teil dieser Prüfung | parallel durch die Rolle Testspielerin |

Weitere Schwerpunkte:
- **Wettlauf mit hashchange:** keiner. `history.replaceState` im Initialisierer löst kein `hashchange` aus, und der Effekt liest danach `#anleitung` (`App.tsx:24, 35`).
- **Privater Modus:** `introSeen()` liefert ohne Speicher `false`, `markIntroSeen()` schluckt den Fehler; die Einführung kommt bei jedem Start, innerhalb der Sitzung aber nicht erneut (Initialisierer läuft nur einmal). Entspricht der Annahme in M3b.md. Tests in `einfuehrung.spec.ts` und `m2-pruefung.spec.ts`.
- **Normales Spiel unverändert:** ohne `guide` liefert `mark()` immer `''`, `lead` ist `null`, Hinweis, Code, Sterne, Zurück und Sieg-Dialog bleiben wie vorher. Neuer Test prüft: keine `.target/.dim/.finger/.bubble/.cheer` im normalen Rätsel, Hinweiszeile, Codebadge und Sterne-Dialog da.
- **Datenschutz:** kein Netz, nur ein zusätzlicher Schlüssel `logikarte.intro.v1` mit Wert `1`, keine Daten über das Kind.
- **Deutsch ohne ß:** im ganzen Diff kein ß gefunden.
- **Schichten:** `src/core` unberührt ausser Test; Inhalte in `src/content`, Speicher in `src/store`.

## Befunde

### blockiert
keine

### sollte

1. **Browser-Zurück nach der Einführung führt wieder in die Einführung.** `App.tsx:42` und `:49`: `onDone` ruft `go('')`, das mit `location.hash = ''` einen neuen Verlaufseintrag anlegt; `#anleitung` bleibt davor im Verlauf. Nachgestellt (Chromium): frisches Gerät → «Überspringen» → Weltkarte → Zurück → Seite 1 der Einführung (`m3b-pruefung.spec.ts`, Test «Browser-Zurück nach Überspringen», dokumentiert den Ist-Zustand). In der installierten PWA ohne Zurück-Geste kaum relevant, im Spieltest im Safari-Tab (M3b-Spieltest-Aufgabe 1) aber per Wischgeste leicht erreichbar.
   Vorschlag: in `onDone` die Adresse ersetzen statt neu setzen, z.B. `history.replaceState(null, '', location.pathname); setRoute('')`. Den Test danach auf «Zurück verlässt die App bzw. führt zur vorherigen Seite» umstellen.

2. **Ebene 5 des Testkonzepts deckt den echten Erststart nicht mehr ab.** `e2e/helfer/spiel.ts:25` – `frisch()` setzt seit M3b den Merker; `e2e/durchspielen.spec.ts:12` («Ein neues Kind … vom ersten Öffnen bis zum letzten Stern») läuft damit an der Einführung vorbei. Kein bestehender Test ist sonst unbemerkt schwächer geworden (die übrigen `frisch()`-Aufrufe prüfen Weltkarte/Spiel; `m3-pruefung` K8 lässt nur den Merker zusätzlich zu; der Speicher-Test in `m2-pruefung` geht jetzt über «Überspringen» und prüft weiter das Spiel ohne Speicher).
   Ergänzt: `m3b-pruefung.spec.ts` «neues Kind: Einführung ganz durchlaufen, danach Welt 1 komplett» (grün). Vorschlag: `durchspielen.spec.ts` selbst auf `neuesGeraet()` + Einführung umstellen (oder den neuen Test dorthin verschieben) und `docs/testkonzept.md` Ebene 4/5 um `e2e/einfuehrung.spec.ts` ergänzen.

3. **Bild 3 zeigt einen Finger auf einem «Los», das man nicht drücken kann.** `IntroScreen.tsx:44` – `<span class="go fake">` sieht aus wie der echte Knopf und trägt den Finger, der in den Übungen «hier tippen» bedeutet. Ein Kind tippt sehr wahrscheinlich darauf, und nichts passiert (Screenshot `ipad-hoch-chromium-seite3.png`). Vorschlag: Finger auf Bild 3 weglassen oder das Bild klar als Bild kennzeichnen (z.B. ohne Schatten, kleiner, im Rahmen); alternativ Tippen auf das Bild wie «Weiter» behandeln. Im Spieltest beobachten.

4. **Wiederverwendbarkeit für spätere Karten-Einführungen (ausdrücklich verlangt «Muster wiederverwendbar halten»).**
   - `IntroScreen.tsx:96-113`: Seiten (`PAGES`), Übungsführung (`GUIDES`) und Anzahl sind Modulkonstanten; `IntroScreen` nimmt nur `onDone`. Eine zweite Einführung (z.B. «Schleife» in Welt 2) müsste die Komponente kopieren.
   - `IntroScreen.tsx:105, 107` vs. `tutorial.ts:90, 96`: die geführten Schritte (`['move','move']`, `['move','turnL','move']`) wiederholen `solution: 'FF'` / `'FLF'` in einer zweiten Datei und sind nur über den Array-Index verbunden. Ändert jemand eine Übung, passt die Führung nicht mehr, ohne dass ein Test anschlägt.
   - `src/store/intro.ts:2`: ein einziger fester Schlüssel.
   Vorschlag: Einführung als Datenobjekt in `src/content/tutorial.ts` (`{ id, pages, exercises: [{ level, notes, winTitle, winText }] }`), Schritte aus `fromCode(level.solution)` ableiten, `IntroScreen` bekommt die Einführung als Prop, Merker je Einführungs-ID. Mindestens ein Unit-Test «Führungsschritte = Beispiellösung».

### Kleinigkeit

5. **Orange Punkt leuchtet auch, wenn «rechts» verlangt wäre.** `LevelScreen.tsx:160` setzt `showturn` für `turnL` und `turnR`, `styles.css:247` hebt immer `.turnhint:first-child` (links, orange) hervor. Heute ohne Folge (keine Übung verlangt «rechts»), für spätere Übungen falsch. Vorschlag: Klasse `showturn-left`/`showturn-right` und den passenden Punkt hervorheben.
6. **Finger verdeckt die Beschriftung der Zielkarte.** `styles.css:243` (`top: 50%`): auf der Karte «links» ist nur «lir…» lesbar (Screenshot `ipad-quer-chromium-uebung2-links.png`). Gerade beim Lernen von links/rechts wäre das Wort hilfreich. Vorschlag: Finger tiefer bzw. an die untere Kante setzen (z.B. `top: 70%`) oder unter die Karte.
7. **Browser-Zurück innerhalb der Bildergeschichte verlässt die ganze Einführung.** `IntroScreen.tsx:121`: Schritte liegen nur im Zustand. In der PWA ohne Folge; im Safari-Tab springt eine Wischgeste auf Seite 3 ganz hinaus (beim Erststart sogar aus der App). Akzeptabel, ggf. im Spieltest beobachten.
8. **Doppelte Ansage beim Übungs-Sieg.** `LevelScreen.tsx:138, 186`: die Sprechblase (`role="status"`) zeigt hinter dem Dialog denselben Jubeltext wie der Dialog. Für Screenreader doppelt. Vorschlag: im Sieg `lead.text` leer lassen oder `role="status"` nur ausserhalb von `win`.
9. **Unbekannte Adresse auf frischem Gerät zeigt die Weltkarte statt der Einführung.** `App.tsx:23` prüft nur `h === ''`. Z.B. `#t-01` oder ein alter Link führt auf frischem Gerät an der Einführung vorbei. Sehr selten; bewusst vertretbar, aber wenn gewünscht: Einführung bei jeder Adresse zeigen, die keine bekannte Ansicht ist.
10. **Testkonzept nicht nachgeführt.** `docs/testkonzept.md` nennt `e2e/einfuehrung.spec.ts` nicht (siehe Befund 2).

## Screenshots

Erzeugt durch den Test «Screenshots aller Einführungs-Bildschirme» in `test-results/m3b-bilder/`
(je `ipad-quer-chromium-*` und `ipad-hoch-chromium-*`: seite1–4, uebung1-start, uebung1-sieg,
uebung2-links, uebung2-falsch, abschluss, weltkarte). Angesehen: keine Überlappungen, nichts
abgeschnitten, kein Scrollen; Text gross und lesbar; im Hochformat Bild oben, Text darunter.
Auffällig nur Befund 3 (Finger auf Bild-«Los») und Befund 6 (Finger über «links»).

## Für den Familien-Spieltest (zusätzlich zu M3b.md)
- Tippt das Kind auf Bild 3 auf das gezeichnete «Los»? (Befund 3)
- Benutzt es die Zurück-Geste in Safari und landet wieder in der Einführung? (Befund 1)
- Liest/hört es den Satz zum orangen Punkt, und schaut es dann aufs Spielfeld?
