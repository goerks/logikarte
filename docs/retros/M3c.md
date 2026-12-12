# Retro M3c – Aufgabenkarten und Legeblatt

## Messwerte
| | Wert |
|---|---|
| Korrekturrunden nach Prüfung | 1 (plus Zusätze der Produktverantwortung während der Runde) |
| Befunde Prüfung (blockiert / sollte / Kleinigkeit) | 1 / 3 / 5 |
| Befunde Testspielerin (blockiert / stört / Idee) | 0 / 3 / 2 |
| Korpus Legeblatt / Prüfsatz | 45 Bilder, 0 falsch, 0.63 % · 20 Bilder, 0 falsch, 0 % |
| Tests | 109 Unit, 286 End-to-End (quer und hoch) |

## Was gut lief
- Masse zuerst in `layout.ts` festgelegt und committet: Druck und Scanner bauten parallel auf dieselbe Quelle.
- Eigene Eckmarker (4–7) für das Legeblatt: alte Blätter bleiben lesbar.
- Die Prüfung fand mit echter Erkennung einen echten Fehler (Bestätigung kürzte still auf maxCards).

## Was hakte
- Die Kürzung auf maxCards stammte aus M3 und war mit dem alten Blatt (Felder = maxCards) unsichtbar.
- Die Regel «8 mm vom Rand» war für Aufgabenkarten am Blattrand nicht eindeutig.
- Die PDF-Prüfungen wären in CI ohne poppler-utils still übersprungen worden.
- Ein sed-Befehl der Projektleitung scheiterte am Trennzeichen und brach eine Befehlskette ab – Dateiänderungen mit Sonderzeichen besser per Skript.

## Änderungen am Prozess (umgesetzt)
| Was | Datei |
|---|---|
| CI installiert poppler-utils, damit Druckprüfungen laufen | `.github/workflows/deploy.yml` |
| Sicherheitsrand-Test für jedes Druckblatt (alles ≥ 8 mm vom Rand, eine Seite A4 quer) | `e2e/m3c-blatt.spec.ts` |
| Regel Marker/Ruherand am Blattrand festgehalten | `src/print/layout.ts` |
