# Retro M3b – Einführung

## Messwerte
| | Wert |
|---|---|
| Korrekturrunden nach Prüfung | 1 |
| Befunde Review/Prüfung (blockiert / sollte / Kleinigkeit) | 0 / 4 / 6 |
| Befunde Testspielerin (blockiert / stört / Idee) | 0 / 3 / 3 – 1-1 und 1-2 ohne Fehlversuch nach der Einführung |
| Tests | 92 Unit, 200 End-to-End (quer und hoch) |

## Was gut lief
- Wunsch der Produktverantwortung am Morgen, ausgeliefert am selben Tag: kleine Etappe mit eigener Spezifikation.
- Die frische Testspielerin hat genau das gemessen, was die Einführung leisten soll: Erststart ohne Hilfe, links/rechts verstanden.
- Prüfung fand eine echte Testlücke: Seit `frisch()` den Merker setzt, prüfte kein Test mehr den echten Erststart.

## Was hakte
- Das Spielwerkzeug lud die App bei jedem Aufruf neu; ein Befund («Weiter reagiert nicht») war ein Artefakt des Werkzeugs, deckte aber einen echten Mangel auf (Fortschritt der Einführung ging beim Neuladen verloren).
- Gelbe Sterne auf gelbem Kopf blieben seit M1 unbemerkt – kein Test prüfte die Sichtbarkeit.
- `main` wurde erst nach dem Merge in WebKit rot (zufälliger Service-Worker-Fehler); der Deploy blieb dadurch kurz aus.

## Änderungen am Prozess (umgesetzt)
| Was | Datei |
|---|---|
| Spielwerkzeug behält den Sitzungsspeicher zwischen Aufrufen (wie eine App im Hintergrund) | `e2e/spieler/spiele.mjs` |
| Testkonzept: Erststart und Einführung als eigene Ebene, Durchspiel-Test beginnt mit echter Einführung | `docs/testkonzept.md`, `e2e/durchspielen.spec.ts` |
| WebKit-Projekt ohne Service Worker, damit CI nicht zufällig rot wird | `playwright.config.ts` |
| Vor dem Merge nach `main` den Entwurfs-PR durch die CI (inkl. WebKit) laufen lassen | `.claude/skills/etappe/SKILL.md` (bereits so beschrieben) |
