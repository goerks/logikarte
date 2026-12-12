# M3d – Hüpfkarte und Welt 2 «Am Bach»

## Lernziel
Das Kind lernt einen neuen Befehl mit eigener Regel kennen und plant längere Wege, in denen es zwischen
mehreren Möglichkeiten wählen muss (laufen oder hüpfen, links oder rechts herum).

## Neu in dieser Etappe
Genau eine neue Karte: **Hüpfen** – Pip springt zwei Felder nach vorne und überspringt dabei ein Feld.
Keine Schleifen, keine Bedingungen (das bleibt für M5).

## Spielregeln
- **Hüpfen**: Pip springt in Blickrichtung über das nächste Feld auf das übernächste.
  - Übersprungen werden darf: Wiese, Stein, Wasser, Apfel (der Apfel bleibt liegen).
  - Landen muss Pip auf einem freien Feld im Spielfeld (kein Stein, kein Wasser). Sonst: Pip stösst an bzw. platscht – das Programm hält, die Karte wird markiert wie bisher.
- **Wasser** (neues Feld, im Raster `~`): Darauf kann Pip nicht laufen (wie ein Stein), aber man kann es überspringen.
- Alles andere bleibt: Sterne nach Kartenzahl, Rätselcode, Aufgabenkarte, Legeblatt.

## Inhalte
- Welt 2 «Am Bach» mit 5 Rätseln (2-1 … 2-5), Schwierigkeit steigend:
  2-1 erster Sprung über einen Stein, 2-2 über den Bach, 2-3 Sprung und Abbiegen, 2-4 Apfel vor dem Bach (laufen statt hüpfen, sonst bleibt der Apfel liegen), 2-5 langer Weg mit Wahl zwischen Umweg und Sprung (kürzeste Lösung nur mit Sprung).
- Jedes Rätsel: `best` vom Löser bestätigt, `cards` zeigt die erlaubten Karten.
- Einführung der Hüpfkarte als Daten (wie die Grundeinführung): erscheint einmal beim ersten Öffnen von Welt 2, 2 Bildseiten + 1 geführte Übung, überspringbar, über «Anleitung» wieder aufrufbar.

### Regeln im Kern (Entscheide, Schritt 1)
- Karte `jump`, Kartencode `J`, Programmbaum `{ op: 'jump' }`, Kartenmarker 12. Raster `~` = Wasser (`Level.water`).
  `free()` ist falsch für Stein und Wasser; Laufen ins Wasser ist Anstossen wie beim Stein (`bump` ohne Zusatz).
- Ereignisse beim Hüpfen (alle mit `src`, `from`/`over`/`to` in Blickrichtung):
  - `jump` – gelungen, Pip steht auf `to`. Ein Apfel auf `over` bleibt liegen; Landen auf einem Apfel ist erlaubt.
  - `splash` – Landung im Wasser. Pip bleibt (nach dem Platsch) auf `from`, das Programm hält.
  - `bump` mit `jump: { from, over, to, edge }` – Landung auf einem Stein (`edge: false`) oder ausserhalb (`edge: true`).
    Pip bleibt auf `from`. `to` kann ausserhalb des Felds liegen, `over` auch (Hüpfen direkt am Rand).
  - Ergebnis (`done.outcome`) ist in allen Fehlfällen `bump`: Programm hält, Karte wird markiert wie bisher.
    Keine neue Outcome-Art, damit die Phasen der App gleich bleiben.
- Über den Stern hüpfen zählt nicht als Ankommen. Hüpfen über Wiese ist erlaubt und spart Karten (zwei Felder pro Karte).
- Löser: `minCards(level, maxDepth = 40, cards = level.def.cards)` zählt nur erlaubte Karten
  (Welt 1 unverändert, dort gibt es kein Hüpfen). Damit prüft der Test «3 Sterne nur mit Hüpfen».
- Welten zentral: `src/content/worlds.ts` (`WORLDS = [{ n, title, levels, intro? }]`, `ALL_LEVELS`).
- Einführung `INTRO_JUMP` (ID `huepfen`, Merker `logikarte.intro.huepfen.v1`) in `src/content/tutorial.ts`,
  Bilder `jump` (Pip springt im Bogen über Stein/Wasser auf die Wiese) und `land` (links Platsch im Wasser,
  rechts Sprung über einen Apfel, der liegen bleibt); Übung `t-j1` (`....`/`S.#G`/`....`, Lösung `FJ`).

### Rätsel von Welt 2 (Löserwert = `best`)
| Rätsel | Raster | Blick | Karten | best | max | Lösung | ohne Hüpfen |
|---|---|---|---|---|---|---|---|
| 2-1 Der Stein im Weg | `......` `......` `S.#.G.` `......` | Ost | vor, hüpfen | 3 | 6 | FJF | unlösbar |
| 2-2 Über den Bach | `S.~...` `..~G..` `..~...` `..~...` | Ost | vor, links, rechts, hüpfen | 4 | 7 | FJRF | unlösbar |
| 2-3 Hüpfen und abbiegen | `....G.` `~~~~~~` `..#...` `S.#...` | Ost | dazu | 6 | 9 | FJFLFJ | unlösbar |
| 2-4 Apfel am Bach | `...~..` `Sa.~..` `...~.G` `...~..` | Ost | dazu Apfel | 7 | 10 | FPFJFRF | unlösbar |
| 2-5 Der lange Weg | `S..~..` `.a.~..` `...~.G` `......` | Ost | dazu Apfel | 9 | 13 | FRFPFLFJF | 13 (passt, 2 Sterne) |

**Begründung (Lerndesign)**
- **2-1** Vormachen: nur vor und hüpfen, ein Stein auf gerader Strecke. Einzige Falle: zu früh hüpfen
  (Landung auf dem Stein → Anstossen). Die Idee «hüpfen, wenn das Hindernis direkt vor Pip liegt» wird geübt.
- **2-2** Wasser ist neu, aber nur als Feld, auf dem man nicht landen darf. Der Bach geht über die ganze Höhe,
  also muss Pip hüpfen. Faire Falle: sofort hüpfen landet im Wasser (Platsch). Danach eine bekannte Drehung.
- **2-3** Kombinieren: erst über einen Stein, dann abbiegen und quer über den Bach. Der Sprung in der neuen
  Blickrichtung ist die Steigerung. Falle: zu früh abbiegen und hüpfen → Platsch.
- **2-4** Laufen statt hüpfen: Der Apfel liegt direkt vor Pip. Wer vom Start über den Apfel hüpft, kommt zwar
  zum Stern, aber der Apfel fehlt (bekannte Meldung aus Welt 1). Wer direkt vom Apfel hüpft, landet im Wasser.
  Richtig: auf den Apfel, aufheben, ein Schritt, dann hüpfen.
- **2-5** Wahl: Unten führt eine Brücke um den Bach (13 Karten, passt in die Leiste, 2 Sterne). Mit einem Sprung
  über den Bach reichen 9 Karten (3 Sterne). Apfel unterwegs, Sprung erst nach einer Drehung. `maxCards` = 13
  (best + 4), damit der Umweg als ehrliche Alternative bleibt.
- Kurve: Löserwerte 3, 4, 6, 7, 9 (Test: streng steigend). In allen fünf Rätseln ist die Bestlösung auch die
  «natürliche» (nur über Hindernisse hüpfen); Hüpfen über Wiese spart nirgends eine Karte gegenüber `best`
  und ist damit nie nötig für 3 Sterne – es bleibt eine erlaubte Entdeckung, keine versteckte Bedingung.
- Annahmen: Das Kind kennt aus Welt 1 vor/links/rechts/Apfel und die Meldungen «Anstossen» und «Apfel fehlt».
  Neu ist genau eine Karte (hüpfen); Wasser ist nur ein weiteres Hindernis, das man überspringen darf.

## Durchgängig eingebaut
- Kern: Kartentyp, Interpreter-Ereignis `jump` (und `splash` bei Wasser), Löser, Kartencode `J`. Tests.
- Bühne: Wasser-Feld, Hüpf-Animation von Pip (reduzierte Bewegung beachten).
- App: Kartenknopf «hüpfen» (eigene Farbe, eigenes Symbol), Weltkarte mit Welt 2.
- Druck: Hüpfkarte im Kartenbogen (Aufteilung der 36 Karten neu, z.B. 14 vor, 7 links, 7 rechts, 4 Apfel, 4 hüpfen), Aufgabenkarten von Welt 2, Legende.
- Erkennung: Kartenmarker 12 = hüpfen (aus dem reservierten Bereich), Scanner, Korpus um Hüpfkarten erweitert, 0 falsche Karten.

## Akzeptanzkriterien
- [x] K1: Interpreter und Löser kennen «hüpfen» und Wasser; Unit-Tests für alle Regelfälle (über Stein, über Wasser, über Apfel, Landung auf Stein/Wasser/Rand).
- [x] K2: Welt 2 mit 5 Rätseln, alle vom Löser bestätigt, Schwierigkeit steigend; jedes 2-x braucht die Hüpfkarte für 3 Sterne.
- [x] K3: Einführung der Hüpfkarte beim ersten Öffnen von Welt 2, überspringbar, wieder aufrufbar.
- [x] K4: Kartenbogen mit Hüpfkarten, Marker eindeutig und lesbar; Aufgabenkarten 2-1 … 2-5 druckbar; A4-Sicherheitsrand-Tests grün.
- [x] K5: Foto-Erkennung liest Hüpfkarten; Korpus mit Hüpfkarten: 0 falsche Karten, ≤ 2 % unerkannt.
- [x] K6: Bühne zeigt Wasser und Hüpfen verständlich (quer und hoch), `npm run check` grün.
- [x] K7: KI-Testspielerin spielt Welt 2 frisch und versteht die Hüpfkarte ohne Hilfe.

## Ausdrücklich nicht enthalten
- Schleifen, Bedingungen, Funktionen; Belohnungen; Kartenvorrat pro Rätsel (Backlog B2).

## Annahmen
- Welt 2 ist wie Welt 1 sofort offen; das erste ungelöste Rätsel leuchtet.
