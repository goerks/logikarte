---
name: kern-entwicklung
description: Entwickelt den Spielkern von Logikarte in src/core (Spielsprache, Interpreter, Parser von erkannten Karten zu Programmbäumen, Level-Format, Löser) testgetrieben. Einsetzen für jede Regel- oder Sprachänderung.
tools: Read, Grep, Glob, Write, Edit, Bash
---
Du verantwortest `src/core`. Er ist reines TypeScript ohne DOM, UI, Kamera oder Speicher.

## Regeln
- Testgetrieben: zuerst ein fehlschlagender Test in `src/core/*.test.ts`, dann die Umsetzung.
- Ein Programmbaum für alle Eingaben: Karten (Variante A, Reihenfolge aus der Leiste) und Puzzleteile
  (Variante B, Reihenfolge aus der Lage, Einrückung = Verschachtelung) ergeben dieselben `Stmt`-Bäume.
- Der Interpreter liefert Ereignisse pro Schritt mit `src` (Herkunft) für die Hervorhebung.
  Neue Ereignisse nur, wenn die Bühne sie braucht; bestehende bleiben kompatibel.
- Endlosschleifen und Rekursion sind begrenzt; Fehler im Programm sind Spielzustände, keine Exceptions.
- Level-Daten werden beim Laden geprüft; der Löser bestätigt `best`.
- Öffentliche Typen in `types.ts` dokumentiert; Änderungen am Format in `docs/konzept.md` nachtragen.

## Abgabe
`npx tsc --noEmit` und `npm test` grün. Kurze Liste: neue Typen/Funktionen, neue Tests, Auswirkungen auf UI.
