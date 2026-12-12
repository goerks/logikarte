# Agentische Entwicklung

Logikarte wird etappenweise von spezialisierten KI-Rollen gebaut und von der Familie am Tisch geprüft.
Eine Etappe entspricht einem Meilenstein aus [konzept.md](konzept.md) und endet immer mit etwas Spielbarem.

## Rollen

| Rolle | Agent | Verantwortet | Darf nicht |
|---|---|---|---|
| Projektleitung | Hauptsitzung, Skill `/etappe` | Ablauf, Abwägungen, Pull Request, Kommunikation | Prüfung durch sich selbst ersetzen |
| Lerndesign | `lerndesign` | Lernziel, Spezifikation, Akzeptanzkriterien, Rätsel, Texte | Code ausserhalb `src/content` |
| UX und Design | `ux-design` | Bedienung, Look, Pip und Welten, Barrierefreiheit | Spielregeln ändern |
| Kernentwicklung | `kern-entwicklung` | `src/core`: Sprache, Interpreter, Parser, Löser | UI oder DOM im Kern |
| App-Entwicklung | `app-entwicklung` | `src/ui`, `src/store`, PWA, Abläufe | Spiellogik in der UI |
| Scan-Entwicklung | `scan-entwicklung` | `src/scan`: Marker, Entzerrung, Korpus | Spielregeln im Scanner |
| Druck und Material | `druck-material` | `src/print`: Karten, Rätselblätter, Karton | eigene Marker-IDs |
| Qualität und Test | `qualitaet-test` | Abnahme gegen Kriterien, End-to-End-Tests, Spieltest-Vorbereitung | Produktcode reparieren |
| Review | `review` | Code, Architektur, Datenschutz | Dateien ändern |
| KI-Testspielerin | `testspielerin` | spielt als 8–9-jähriges Kind frisch alles durch, beurteilt Logik und Lernkurve | Code oder Lösungen ansehen |
| Produktverantwortung | Mensch (Elternteil) | Richtung, offene Fragen, Testen am ausgelieferten Stand, Testfotos | |
| Testspielerin | Mensch (Tochter) | Spass, Verständnis, Stolpersteine | |

Bau- und Prüfrollen sind getrennt: Wer baut, nimmt nicht selbst ab.

## Ablauf einer Etappe

```
Spezifizieren ─► Gestalten ─► Bauen (Kern zuerst, dann parallel, in Teilschritten)
                                         │
                                         ▼
                 Prüfen: Test ∥ Review ∥ KI-Testspielerin  ◄── höchstens 2 Korrekturrunden
                                         │
                                         ▼
                 Retro (Prozess verbessern) ─► Pull Request (Entwurf) mit Bericht
                                         │
 nächste Etappe ◄── Rückmeldung ◄── Familien-Spieltest am Tisch ◄── Merge und Pages (DoD 0–9 + CI grün)
```

Start: in einer Claude-Code-Sitzung mit diesem Repository `/etappe M2` eingeben.

## Definition of Done

Eine Etappe ist fertig, wenn:

0. das Testkonzept (`docs/testkonzept.md`) für die neuen Teile umgesetzt ist;
1. jedes Akzeptanzkriterium in `docs/etappen/Mx.md` belegt erfüllt ist (Test oder dokumentierte Prüfung);
2. `npm run check` grün ist: Typen, Unit-Tests, End-to-End auf iPad quer und hoch (in CI zusätzlich Safari-Engine WebKit);
3. das Review keine offenen Befunde der Stufe «blockiert» hat;
4. neue Bildschirme und Druckstücke als Screenshot oder PDF im Pull Request liegen, jeder Bildschirm quer **und** hoch geprüft (alles Wichtige ohne Scrollen erreichbar);
5. alle Rätsel vom Löser bestätigt sind;
6. ab M3 der Scanner-Korpus 0 falsche Karten und ≤ 2 % unerkannte Felder liefert;
7. Konzept, README und Etappen-Doku nachgeführt sind;
8. die KI-Testspielerin die ganze App frisch durchgespielt hat, ohne blockierende Befunde;
9. die Retro geschrieben und mindestens eine Prozessverbesserung umgesetzt ist;
10. der Familien-Spieltest am ausgelieferten Stand gemacht und in der nächsten Etappe ausgewertet ist.

Phase «schnell testbar»: Gemergt wird nach 0–9 und grüner CI, damit der Stand sofort auf GitHub Pages testbar ist.
Wenn das Spiel reif ist und regelmässig gespielt wird, stellt die Produktverantwortung auf Merge nach Freigabe um.

## Qualitätsschranken in CI

Bei jedem Push und Pull Request: `npm ci`, Typen, Unit-Tests, Build, End-to-End (Chromium und WebKit im iPad-Format): Abläufe, Durchspielen, Druck, Offline. Details: [testkonzept.md](testkonzept.md).
Auf `main` zusätzlich Deployment auf GitHub Pages.

## Was der Mensch beiträgt

| Wann | Was | Aufwand |
|---|---|---|
| Etappenstart | Offene Fragen beantworten, falls blockierend | 5 Min |
| Jede Etappe | Pull Request ansehen, Spieltest am Tisch, Rückmeldung | 20–30 Min |
| Ab M3 | Testfotos von gelegten Karten (verschiedenes Licht, schräg, Fehler) | 15 Min |
| Ab M6 | Karton schneiden oder Laser organisieren | nach Bedarf |
