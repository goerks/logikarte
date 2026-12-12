# M3e – Kartenvorrat pro Rätsel und Spielfeld in der Bestätigung

## Lernziel
Das Kind plant mit begrenzten Mitteln: Es sieht, welche Karten und wie viele davon es hat, und muss sie klug einsetzen.
In der Foto-Bestätigung vergleicht es seine gelegten Karten mit dem Spielfeld.

## Neu in dieser Etappe
Genau ein neues Spielelement: der **Kartenvorrat** (Backlog B2). Dazu die Bestätigung mit Spielfeld (Backlog B7).

## Spielregeln
- Jedes Rätsel hat einen Vorrat: welche Kartenarten und wie viele höchstens von jeder (z.B. vor ×5, links ×1, hüpfen ×1).
  Ohne Angabe gilt wie bisher: alle erlaubten Karten, nur durch `maxCards` begrenzt.
- In der App zeigt jeder Kartenknopf, wie viele noch übrig sind (z.B. «3»); ist eine Art aufgebraucht, ist der Knopf gesperrt
  und ein Tipp darauf sagt kindgerecht «Keine links-Karte mehr übrig».
- Auf der Aufgabenkarte steht der Vorrat bei den erlaubten Karten («4×», «1×»).
- Foto: Mehr Karten einer Art als im Vorrat → Hinweis wie bei zu vielen Karten («Du hast 2 links-Karten gelegt, es gibt nur 1»), «Los» erst nach Korrektur.
- Der Löser rechnet mit dem Vorrat; `best` ist der Löserwert unter dem Vorrat. Jedes Rätsel bleibt lösbar.
- Bestehende Rätsel bekommen einen Vorrat, der zur Lernkurve passt (Welt 1 eher grosszügig, Welt 2 knapper, damit Hüpfen überlegt eingesetzt wird).
  Die Bestlösung muss mit dem Vorrat möglich bleiben; Sterne der Kinder bleiben gültig.
- Bestätigung nach dem Foto: Spielfeld des Rätsels (mit Pip in Startrichtung) neben bzw. über den erkannten Karten, quer und hoch ohne Scrollen.

## Vorrat pro Rätsel

Format: `supply` in `LevelDef`, z.B. `{ move: 3, jump: 1 }` (nur erlaubte Karten, ganze Zahlen ab 1; fehlt eine Art, ist sie
unbegrenzt bis `maxCards`). Alle Rätsel und Übungen haben für jede erlaubte Karte eine Zahl, damit Aufgabenkarte und App
überall «n×» zeigen können. Kein Bestwert hat sich geändert (Test mit den festen Werten vor M3e), Sterne bleiben gültig.

| Rätsel | Bestlösung | braucht | Vorrat (vor / links / rechts / Apfel / hüpfen) | max. Karten |
|---|---|---|---|---|
| t-01 | FF | 2 vor | 3 / – / – / – / – | 5 |
| t-02 | FLF | 2 vor, 1 links | 3 / 2 / 2 / – / – | 5 |
| t-03 | FRF | 2 vor, 1 rechts | 3 / 2 / 2 / – / – | 5 |
| t-j1 | FJ | 1 vor, 1 hüpfen | 3 / – / – / – / 2 | 5 |
| 1-1 | FFF | 3 vor | 5 / – / – / – / – | 6 |
| 1-2 | FFFLFF | 5 vor, 1 links | 7 / 2 / 2 / – / – | 9 |
| 1-3 | RFFFLFFF | 6 vor, 1 links, 1 rechts | 8 / 2 / 2 / – / – | 11 |
| 1-4 | FFPFFF | 5 vor, 1 Apfel | 7 / 1 / 1 / 2 / – | 9 |
| 1-5 | FLFRFPFFRF | 6 vor, 1 links, 2 rechts, 1 Apfel | 8 / 2 / 3 / 2 / – | 13 |
| 2-1 | FJF | 2 vor, 1 hüpfen | 3 / – / – / – / 1 | 6 |
| 2-2 | FJRF | 2 vor, 1 rechts, 1 hüpfen | 3 / 1 / 1 / – / 1 | 7 |
| 2-3 | FJFLFJ | 3 vor, 1 links, 2 hüpfen | 3 / 1 / 1 / – / 2 | 9 |
| 2-4 | FPFJFRF | 4 vor, 1 rechts, 1 Apfel, 1 hüpfen | 4 / 1 / 1 / 1 / 1 | 10 |
| 2-5 | FRFPFLFJF | 5 vor, 1 links, 1 rechts, 1 Apfel, 1 hüpfen | 9 / 2 / 1 / 1 / 1 | 13 |

Begründung der Lernkurve:
- **Übungen**: grosszügig. Die Übungen sind geführt; der Vorrat soll nie stören, aber die Zahlen auf den Knöpfen sind
  schon da, damit das Kind sie kennt, bevor sie in Welt 2 knapp werden. Links und rechts je 2, damit eine falsche Drehung
  ausprobiert und korrigiert werden kann.
- **Welt 1**: grosszügig, etwa Bestlösung + 2 Vorwärts-Karten und je eine Drehung mehr als nötig. Ausprobieren und
  «ein Schritt zu viel» bleiben möglich. Die Apfel-Karte gibt es zweimal, weil eine Apfel-Karte am falschen Ort harmlos
  ist und das Kind so den richtigen Ort suchen kann. Neu in 1-4: links und rechts nur je 1 (werden nicht gebraucht).
- **Welt 2**: knapp. Hüpfen gibt es genau so oft, wie die Bestlösung es braucht (2-3: 2×, sonst 1×). Das Kind muss
  überlegen, *wo* der eine Sprung hingehört, statt einfach zu hüpfen. Vorwärts-Karten genau so viele wie nötig
  (2-1 bis 2-4: höchstens 1 mehr), Drehungen je 1. So wird «Karten zählen vor dem Legen» zur Planungsaufgabe.
- **2-5 «Der lange Weg»**: Der Umweg unten herum (13 Karten, 9× vor, 2× links, ohne Hüpfen) bleibt **bewusst möglich**
  und gibt 2 Sterne. Die Geschichte lädt dazu ein («Findest du einen kürzeren Weg?»): Das Kind soll beide Wege vergleichen
  können. Deshalb 9× vor und 2× links, obwohl die Bestlösung nur 5× vor und 1× links braucht. Mit 8× vor ginge der
  Umweg nicht mehr (Test). Hüpfen bleibt 1×, rechts 1× (beide Wege brauchen höchstens eine Rechtsdrehung).

## Akzeptanzkriterien
- [ ] K1: `LevelDef` hat einen optionalen Vorrat; Kern (Interpreter unverändert), Löser und Prüfungen beachten ihn; Unit-Tests.
- [ ] K2: Alle 10 Rätsel haben einen Vorrat; best = Löserwert unter dem Vorrat; Lernkurve begründet in diesem Dokument.
- [ ] K3: App zeigt die Restzahl auf jedem Kartenknopf, sperrt aufgebrauchte Arten mit kindgerechtem Hinweis; Antippen in der Leiste gibt die Karte zurück.
- [ ] K4: Aufgabenkarten (Druck) zeigen den Vorrat; A4-Sicherheitsrand-Tests grün.
- [ ] K5: Foto-Bestätigung meldet überzogenen Vorrat und zeigt das Spielfeld des Rätsels; quer und hoch ohne Scrollen.
- [ ] K6: Fortschritt bleibt; `npm run check` grün; Testspielerin versteht die Restzahlen ohne Hilfe.

## Ausdrücklich nicht enthalten
- Schleifen, Klang, Belohnungen; Debugging-Modus (M5).
