# Technik

Zurück zur [Startseite](../README.md).

Logikarte ist eine PWA (Vite, TypeScript, Preact), läuft im Browser und als installierte App, offline.
Die Erkennung der Karten läuft auf dem Gerät im Web Worker (AprilTag-Marker mit js-aruco2, eigene Entzerrung);
Fotos verlassen das Gerät nie.

## Stand

| Meilenstein | Inhalt | Stand |
|---|---|---|
| M0 | Gerüst, PWA, Tests, automatisches Deployment | fertig |
| M1 | Spielkern, Bühne mit Pip, Welt 1 mit 5 Rätseln, Karten antippen | fertig |
| M2 | Druckmaterial: Kartenbogen mit Markern, Rätsel-Codes, Pip als Igel | fertig |
| M3 | Foto und Erkennung: Sucher, Erkennung auf dem Gerät, Bestätigung «Ich sehe N Karten» | fertig, Test mit echten Fotos offen |
| M3b | Einführung beim ersten Start | fertig |
| M3c | Aufgabenkarten, Legeblatt, Druck-Bildschirm (A4 hoch, gedrehtes Blatt), Laminat-Test | fertig |
| M3d | Hüpfkarte und Welt 2 «Am Bach» | geplant |
| M4–M7 | Design und Klang, Schleifen, Stecksystem, Funktionen und Variablen | offen |

Konzept: [konzept.md](konzept.md) · Codes und Marker: [codes.md](codes.md) · Tests: [testkonzept.md](testkonzept.md) ·
Entwicklung mit KI-Rollen: [entwicklung.md](entwicklung.md) · Wunschliste: [backlog.md](backlog.md)

## Entwickeln

```bash
npm install
npm run dev      # lokaler Server
npm test         # Spielkern, Level-Prüfung, Scanner-Korpus
npm run check    # Typen, Unit-Tests, End-to-End (iPad quer/hoch)
npm run spieler  # Spielwerkzeug der KI-Testspielerin (siehe testkonzept.md)
npm run korpus   # Testfotos für den Scanner erzeugen
npm run build    # Produktionsbuild nach dist/
```

Für lokale Tests ohne Unterpfad: `BASE_PATH=/ npm run dev`.

## Aufbau

```
src/core/      Spielsprache, Interpreter, Level-Format, Löser, Codes und Marker (ohne UI, vollständig getestet)
src/print/     Aufgabenkarten, Legeblatt, Kartenbogen; Masse in mm (auch für den Scanner)
src/scan/      Erkennung: Marker, Entzerrung, Zuordnung zu Feldern, Mehrheitsentscheid (Web Worker)
src/content/   Welten, Rätsel und Einführung als Daten
src/ui/        Preact-Oberfläche, Bühne als SVG
src/store/     Fortschritt (lokal)
test-fotos/    synthetische Testfotos mit erwarteter Lösung
```

Neues Rätsel: Eintrag in `src/content/world1.ts` ergänzen. `npm test` prüft, ob es lösbar ist und ob
`best` wirklich die kleinste Kartenzahl ist.

## Datenschutz

Keine Konten, kein Tracking, keine Werbung, keine Netzaufrufe ausser dem Laden der App. Fortschritt und Einstellungen
liegen im Speicher des Browsers. Kamerabilder werden nur im Arbeitsspeicher ausgewertet und nicht gespeichert.
