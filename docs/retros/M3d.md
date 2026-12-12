# Retro M3d – Hüpfkarte und Welt 2

## Messwerte
| | Wert |
|---|---|
| Korrekturrunden nach Prüfung | 1 |
| Befunde Prüfung (blockiert / sollte / Kleinigkeit) | 0 / 1 / 5 |
| Befunde Testspielerin (blockiert / stört / Idee) | 0 / 2 / 3 – alle 5 Rätsel mit 3 Sternen in je höchstens 2 Versuchen |
| Korpus Hüpfen / Prüfsatz | 30 Bilder 0 falsch 0.25 % · 15 Bilder 0 falsch 1.67 % (pro Feld) |
| Tests | 174 Unit, 360 End-to-End (quer und hoch) |

## Was gut lief
- Kern und Inhalte zuerst (Schritt 1), dann App/Druck und Scanner parallel auf fester Grundlage – keine Schnittstellen-Konflikte.
- Einführung als Daten (seit M3b): die Hüpf-Einführung war nur Inhalt plus zwei Bilder.
- Der Löser mit Kartenbeschränkung prüft, dass jede Welt-2-Aufgabe die Hüpfkarte für 3 Sterne braucht.

## Was hakte
- Beim Zusammenführen eines Hotfixes von `main` rutschte ein CSS-Block in eine fremde Media-Query (fehlende Klammer); drei Hochformat-Tests fanden es sofort.
- Der Prüfsatz für die Hüpfkarte ist klein (16 Hüpfkarten); pro gelegte Karte liegt er über 2 %.
- Hotfix auf `main` während einer laufenden Etappe: nötig für die Person, aber Zusatzaufwand beim Zusammenführen.
- Ein alter `vite preview` (von der Projektleitung für die Testspielerin gestartet) lief weiter; Playwright nutzt laufende Server wieder (`reuseExistingServer`) und testete so einen alten Build.

## Änderungen am Prozess (umgesetzt)
| Was | Datei |
|---|---|
| Nach jedem Zusammenführen mit Konflikt in `styles.css`: ganze Prüfung, nicht nur betroffene Tests | `.claude/skills/etappe/SKILL.md` |
| Simulation zum weichen Lesen als Test eingecheckt (statt nur im Bericht) | `src/scan/weich.test.ts` |
| Testspielerin und Prüfrollen bekommen eine eigene Vorschau auf Port 4174; Port 4173 gehört nur Playwright | `.claude/skills/etappe/SKILL.md` |
