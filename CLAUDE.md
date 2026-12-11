# Logikarte – Hinweise für Claude

- Sprache der Oberfläche und Doku: Deutsch (Schweiz, kein ß). Code und Bezeichner englisch, Kommentare deutsch.
- Zielgerät: iPad Safari als installierte PWA. Touch-Ziele mindestens 44 px, Kinder unter 10 als Nutzer.
- `src/core` bleibt frei von UI, DOM und Speicher. Jede Regeländerung braucht einen Test.
- Neue Rätsel: `npm test` muss bestätigen, dass `best` der Löserwert ist.
- Keine Fotos oder Daten über das Kind ins Netz. Kein Tracking.
- Vor dem Commit: `npm run check` und `npm run build`.
- Konzept und Meilensteine: docs/konzept.md
- Entwicklung in Etappen mit Rollen: docs/entwicklung.md, Rollen in .claude/agents, Ablauf mit `/etappe Mx`.
- Prüfen: `npm run check` (Typen, Unit-Tests, End-to-End im iPad-Format).
