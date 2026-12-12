# M3d – Prüfbericht (Review und Qualität)

Prüfgegenstand: `git diff 4fe9153..HEAD` auf `etappe/M3d-huepfen` (HEAD 9fc0fe6). Vorschau
http://localhost:4173/logikarte/; der Build dort enthält den letzten CSS-Commit (geprüft im CSS-Bundle).
K7 prüft die Testspielerin separat.

## Ergebnisse der Läufe

- `npx tsc --noEmit`: grün.
- `npx vitest run`: **13 Dateien, 172 bestanden, 1 übersprungen** (wie vorher übersprungen; Korpus eingeschlossen).
- `npx playwright test`: **360 bestanden** (iPad quer und hoch, Chromium), davon 18 neu in `e2e/m3d-pruefung.spec.ts`.

## Kriterien

| Kriterium | Status | Beleg |
|---|---|---|
| K1 Interpreter und Löser kennen hüpfen und Wasser, Unit-Tests für alle Regelfälle | bestanden | `src/core/jump.test.ts`: über Stein, Wasser, Wiese, Apfel (bleibt liegen), Landung auf Apfel, über den Stern (kein Sieg), Landung Wasser (`splash`, Pip bleibt auf `from`), Stein (`bump` mit `edge:false`), Rand (`edge:true`, auch wenn `over` schon draussen liegt), Laufen ins Wasser (`bump` ohne Sprungweg). Löser: Stein und Wasser, nie Landung auf Stein oder Wasser, nur erlaubte Karten. Interpreter (`interpreter.ts:56-69`) und Löser (`solver.ts:21-23`) nutzen dasselbe `free()` und dieselbe Siegbedingung. |
| K2 Welt 2 mit 5 Rätseln, vom Löser bestätigt, steigend, Hüpfen nötig für 3 Sterne | bestanden | `core.test.ts`: `minCards(level) === best` für alle Rätsel aller Welten, Bestwerte 3/4/6/7/9 streng steigend, «ohne Hüpfen −1 oder > best» für jedes 2-x, 2-5 Umweg 13 ≤ maxCards. |
| K3 Einführung beim ersten Öffnen von Welt 2, überspringbar, wieder aufrufbar | bestanden | `e2e/welt2.spec.ts` (Einführung der Hüpfkarte, 4 Tests, auch ohne Speicher). Neu: Kind mit altem Stand bekommt nur die Hüpf-Einführung; Foto einer Welt-2-Aufgabe vor der Einführung: erst Einführung, danach laufen die erkannten Karten (`m3d-pruefung.spec.ts`). |
| K4 Kartenbogen mit Hüpfkarten, Marker eindeutig, Aufgabenkarten 2-1 … 2-5, A4-Sicherheitsrand | bestanden | `drucken.spec.ts` prüft je Art Anzahl und Marker (4 × Marker 12); `codes.test.ts` Marker eindeutig (inkl. Legeblatt-Ecken und 52–56); `m3c-druck`, `m3c-blatt`, `druck-dialog`: 2 Aufgabenbögen, A4 hoch mit gedrehtem Blatt, PDF-Seitenzahl, Ränder pro Blatt, Schneidlinien pro Blatt. |
| K5 Foto-Erkennung liest Hüpfkarten; Korpus 0 falsch, ≤ 2 % unerkannt | bestanden (mit Hinweis, Befund 3) | Korpus-Tabellen nachgerechnet: Hüpfen 405 Felder / 171 Karten / 47 H / 1 unerkannt = 0.25 %; Prüfsatz 180 / 73 / 16 H / 3 unerkannt = 1.67 % der Felder (4.11 % der Karten). 0 falsch in allen sechs Sätzen. Alte Sätze unverändert grün. |
| K6 Bühne zeigt Wasser und Hüpfen (quer, hoch), `npm run check` grün | bestanden | `welt2.spec.ts` Bühne (Wasser, Sprung, Platsch, Stein, Rand, Apfel, reduzierte Bewegung); Screenshots unten; alle drei Läufe grün. |
| K7 Testspielerin | nicht hier geprüft | parallel |

## Schwerpunkte

**Regeln und Hinweise.** Die markierte Karte ist in allen Fehlfällen die Hüpfkarte selbst (`src` im Ereignis);
geprüft für Platsch (Karte 1), Stein (Karte 1), Rand (Karte 3 in 2-2, neu Karte 4 in 2-1 mit `over` ausserhalb),
Laufen ins Wasser (Karte 2). Apfel-Hinweis nach Überspringen nennt die richtige Karte und markiert sie
(`LevelScreen.tsx:117,154`); Vorrang hat weiterhin die Apfel-Karte am falschen Ort (`miss ?? hopMiss`).
Über den Stern hüpfen: Pip steht dahinter, Hinweis «noch nicht beim Stern» (neu getestet).

**Rückwärtskompatibilität.**
- Fortschritt: Schlüssel `logikarte.progress.v1` unverändert, IDs von Welt 1 gleich; neu getestet mit einem Stand vor M3d
  (14/15 Sterne bleiben, «als Nächstes» springt auf 2-1 und ist ohne Suchen sichtbar).
- Alte Rätselblätter und Aufgabenkarten: Marker 8–11 und 32–36 unverändert, Scanner liest mit `ALL_LEVELS`; die
  alten Korpus-Sätze (Rätselblatt, Legeblatt, laminiert) laufen unverändert mit denselben Zahlen.
- Alter Kartenbogen (16/8/8/4, ohne Hüpfkarte): für Welt 1 weiter voll brauchbar und lesbar. Für Welt 2 fehlt am
  Tisch die Hüpfkarte; die App sagt das nirgends (Befund 1).

**Scanner, Marker 12 beim weichen Lesen.** Schwellen unverändert (R² ≥ 0.75, Vorsprung ≥ 0.15). Der Unit-Test
verlangt bei idealem unscharfem Muster Vorsprung > 0.25 für alle fünf Marker in allen Drehungen und weist
fremde Marker (13, 52 u.a.) ab. Die Simulation in `docs/codes.md` (höchstens 0.12 Vorsprung für einen falschen
Erstplatzierten) ist nachvollziehbar, aber nicht als Test eingecheckt. Echte Datenbasis für Marker 12 ist klein:
63 Hüpfkarten über beide Sätze (Befund 3). Risiko falscher Lesungen derzeit gering, aber nur synthetisch belegt.

**Druck.** A4 hoch mit gedrehtem Blatt unverändert (`styles.css:161-173`); 10 Aufgaben ergeben 2 Aufgabenbögen,
«Alles drucken» 4 Blätter, Tests prüfen Seitenzahl im PDF und Ränder pro Seite. Legende mit 5 Karten wird enger
gesetzt (`Sheets.tsx:90`), Layout-Test für alle Rätsel grün.

**Weltkarte.** Scrollt senkrecht, keine Überbreite, alle Knoten ≥ 44 px (neu getestet); «als Nächstes» über alle
Welten genau einmal, wird beim Öffnen in die Mitte geholt (`MapScreen.tsx:36-40`); Hochformat siehe Screenshot.

**Reduzierte Bewegung.** Sprung 0.2 s ohne Bogen, Platsch-Ringe als stilles Bild, Zeitachse in `LevelScreen`
verkürzt; getestet in `welt2.spec.ts`.

**Deutsch ohne ß:** keine Treffer im Diff. **Touch:** Kartenknöpfe (5), volle Leiste (10 bzw. 13 Karten) und
Bedienknöpfe in 2-4/2-5 alle ≥ 44 px, «Los» und alle fünf Kartenknöpfe ohne Scrollen sichtbar, quer und hoch (neu).

**Tests geschwächt?** Die Änderungen an alten Tests sind Verallgemeinerungen von `WORLD1` auf `ALL_LEVELS`
(gleiche Prüfungen, mehr Daten), Seitenzahlen von fest 1/3 auf berechnet, und die Weltkarte darf jetzt
senkrecht scrollen (`m3c-pruefung.spec.ts`, `passt(..., true)`). Letzteres lockert die Höhenprüfung, wird aber
durch `toBeInViewport` für Foto, Anleitung und «als Nächstes» ersetzt – angemessen. `markerMeaning(12)` von
«unknown» auf «Karte hüpfen» und «Marker ohne Bedeutung» von 12 auf 13 umgestellt – korrekt. Keine Prüfung ist
ersatzlos weggefallen.

## Befunde

1. **sollte** – Alter Kartenbogen ohne Hüpfkarte, kein Hinweis. `src/print/PrintScreen.tsx:94,150` («Kartenbogen …
   einmal drucken», «36 Karten») und `src/ui/MapScreen.tsx:72` («Neu: [Karte]»). Familien, die den Bogen vor M3d
   gedruckt haben, merken erst am Tisch, dass die Hüpfkarte fehlt. Vorschlag: auf dem Druck-Bildschirm einen Satz
   «Neu mit Welt 2: 4 Hüpfkarten. Wer den Kartenbogen schon hat, druckt ihn für Welt 2 neu.» (für Erwachsene);
   optional in der Hüpf-Einführung oder bei «Neu:» einen Hinweis aufs Drucken.
2. **Kleinigkeit** – Nach dem Platsch bleibt im Wasser nichts sichtbar. `src/styles.css` (`.splash .ring`/`.drop`
   enden bei `opacity: 0`), `LevelScreen.tsx:124`. Nach der Animation zeigt nur die rote Karte und der Text den
   Fehler; *wo* Pip ins Wasser fiel, sieht man nicht mehr (in reduzierter Bewegung schon). Vorschlag: die Ringe
   mit `animation-fill-mode: forwards` auf schwacher Deckkraft stehen lassen, bis «Pip zurück».
3. **Kleinigkeit** – K5-Datenbasis für Marker 12 klein, Grenze nur je Feld gerechnet. `docs/etappen/M3d-korpus.md`:
   Prüfsatz 15 Bilder, 16 Hüpfkarten; 3 von 73 gelegten Karten unerkannt (4.11 %), je Feld 1.67 % (Grenze 2 % wie
   M3c je Feld – erfüllt). Vorschlag: im Bericht ausdrücklich sagen, dass die Grenze je Feld gilt; vor M4 einen
   echten Fotosatz mit Hüpfkarten (oder mehr Prüfsatz-Bilder) aufnehmen; die Simulation aus `docs/codes.md` als
   (übersprungenen) Test oder Skript einchecken, damit sie nachgerechnet werden kann.
4. **Kleinigkeit** – Zeitgeber-Ids sammeln sich an. `src/ui/LevelScreen.tsx:66-68`: `subs.current` wird nur bei
   `reset()` geleert; bei langen Programmen mit vielen Sprüngen wächst die Liste bis zum nächsten Reset.
   Funktional harmlos (Aufräumen beim Verlassen ist getestet). Vorschlag: bei `done` leeren.
5. **Kleinigkeit** – Liegengebliebener Kommentar. `src/scan/laminiert.test.ts:88`:
   `/* M3d-Platzhalter (Kern): App-Rolle ersetzt */` – Arbeitsnotiz, Vorschlag: entfernen.
6. **Kleinigkeit** – Zwei Mal `WORLDS.find` für dieselbe Welt. `src/print/PrintScreen.tsx:119`. Vorschlag: einmal
   suchen oder Titel aus einer Map lesen.

Keine blockierenden Befunde.

## Neue Tests (`e2e/m3d-pruefung.spec.ts`, quer und hoch)

- Aktualisierung mit Stand vor M3d: Fortschritt Welt 1 bleibt, nur Hüpf-Einführung, «als Nächstes» 2-1 sichtbar.
- Foto einer Welt-2-Aufgabe vor der Hüpf-Einführung: Einführung, danach die 3 erkannten Karten, 3 Sterne.
- Über den Stern hüpfen: kein Sieg, Pip hinter dem Stern, Hinweis.
- Hüpfen am Rand mit `over` ausserhalb: Karte 4 markiert, Pip bleibt.
- Zur Weltkarte mitten im Platsch: keine Fehler, kein hängender Platsch beim Wiederöffnen.
- 2-4 und 2-5 mit voller Leiste: alle Touch-Ziele ≥ 44 px, «Los» und Kartenknöpfe ohne Scrollen sichtbar.
- Weltkarte: alle Knoten von Welt 2 erreichbar und ≥ 44 px, keine Überbreite.
- Screenshots: `test-results/m3d-pruefung/<projekt>-{weltkarte,w2-05,platsch}.png`.

## Screenshots (angesehen)

- Weltkarte hoch, Welt 1 gelöst: beide Welten, Welt 2 mit Bach-Hintergrund und «Neu: [hüpfen]», 2-1 leuchtet,
  nichts abgeschnitten.
- 2-5 hoch mit 9 Karten: Bach gut als zusammenhängendes Wasser lesbar, fünf Kartenknöpfe in 3+2, «Los» sichtbar.
- 2-2 quer nach Platsch: Hüpfkarte rot umrandet, Text «Platsch! Bei Karte 1 …», Pip wieder am Start (Befund 2).

## Spieltest (Familie) – worauf achten

- Versteht das Kind ohne Hilfe, dass Hüpfen erst geht, wenn das Hindernis *direkt* vor Pip liegt (2-1)?
- 2-4: Wird die Meldung «über den Apfel gehüpft» verstanden, oder hüpft das Kind weiter?
- 2-5: Wählt das Kind den Umweg (2 Sterne) und probiert danach den Sprung?
- Am Tisch: Ist der neue Kartenbogen gedruckt? Werden Hüpfkarten (grün) und vor-Karten (blau) verwechselt?
