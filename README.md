# Logikarte

Programmieren lernen mit Karten auf dem Tisch. Das Kind legt Befehlskarten in eine Programmleiste,
das iPad macht ein Foto, und die Figur Pip läuft das Programm als Animation ab.

Start mit Pfeilkarten auf Papier (Variante A), Ausbau zu einem Puzzle-Stecksystem aus Karton (Variante B).
Läuft als PWA: installierbar, offline nutzbar, keine Fotos verlassen das Gerät.

**App:** https://goerks.github.io/logikarte/ (nach dem ersten Deployment)

## Stand

| Meilenstein | Inhalt | Stand |
|---|---|---|
| M0 | Gerüst, PWA, Tests, automatisches Deployment | fertig |
| M1 | Spielkern, Bühne mit Pip, Welt 1 mit 5 Rätseln, Karten antippen | fertig |
| M2 | Druckmaterial: Kartenbogen mit Markern, Rätselblätter, Rätsel-Codes, Pip als Igel | fertig, Familien-Spieltest offen |
| M3 | Foto und Erkennung: Sucher, Erkennung auf dem Gerät, Bestätigung «Ich sehe N Karten» | fertig, Test mit echten Fotos offen |
| M4–M7 | Design und Klang, Schleifen, Stecksystem, Funktionen und Variablen | offen |

Druckmaterial: in der App «Karten und Rätsel ausdrucken» (A4 quer, 100 %). Codes: [docs/codes.md](docs/codes.md).

Details: [docs/konzept.md](docs/konzept.md) · Entwicklung mit KI-Rollen: [docs/entwicklung.md](docs/entwicklung.md)

## Entwickeln

```bash
npm install
npm run dev      # lokaler Server
npm test         # Spielkern und Level-Prüfung
npm run check    # Typen, Unit-Tests, End-to-End (iPad quer/hoch)
npm run spieler  # Spielwerkzeug der KI-Testspielerin (siehe docs/testkonzept.md)
npm run build    # Produktionsbuild nach dist/
```

Für lokale Tests ohne Unterpfad: `BASE_PATH=/ npm run dev`.

## Aufbau

```
src/core/      Spielsprache, Interpreter, Level-Format, Löser, Codes und Marker (ohne UI, vollständig getestet)
src/print/     Kartenbogen und Rätselblätter, Masse in mm (auch für den Scanner)
src/content/   Welten und Rätsel als Daten
src/ui/        Preact-Oberfläche, Bühne als SVG
src/store/     Fortschritt (lokal, später austauschbar)
```

Neues Rätsel: Eintrag in `src/content/world1.ts` ergänzen. `npm test` prüft, ob es lösbar ist und ob
`best` wirklich die kleinste Kartenzahl ist.
