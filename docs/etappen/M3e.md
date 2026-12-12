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

## Akzeptanzkriterien
- [ ] K1: `LevelDef` hat einen optionalen Vorrat; Kern (Interpreter unverändert), Löser und Prüfungen beachten ihn; Unit-Tests.
- [ ] K2: Alle 10 Rätsel haben einen Vorrat; best = Löserwert unter dem Vorrat; Lernkurve begründet in diesem Dokument.
- [ ] K3: App zeigt die Restzahl auf jedem Kartenknopf, sperrt aufgebrauchte Arten mit kindgerechtem Hinweis; Antippen in der Leiste gibt die Karte zurück.
- [ ] K4: Aufgabenkarten (Druck) zeigen den Vorrat; A4-Sicherheitsrand-Tests grün.
- [ ] K5: Foto-Bestätigung meldet überzogenen Vorrat und zeigt das Spielfeld des Rätsels; quer und hoch ohne Scrollen.
- [ ] K6: Fortschritt bleibt; `npm run check` grün; Testspielerin versteht die Restzahlen ohne Hilfe.

## Ausdrücklich nicht enthalten
- Schleifen, Klang, Belohnungen; Debugging-Modus (M5).
