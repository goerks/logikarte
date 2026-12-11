---
name: etappe
description: Setzt eine Etappe (Meilenstein) von Logikarte von der Spezifikation bis zum Pull Request um, mit den Rollen aus .claude/agents. Aufruf mit der Etappe, z.B. "/etappe M2". Verwenden, wenn ein Meilenstein aus docs/konzept.md umgesetzt werden soll.
---
# Etappe umsetzen

Du bist die Projektleitung. Du koordinierst die Rollen, triffst Abwägungen und hältst den Ablauf ein.
Grundlage: `docs/entwicklung.md` (Rollen, Definition of Done) und `docs/konzept.md` (Meilensteine).

## 0. Vorbereitung
- Branch `etappe/<Mx>-<kurzname>` von aktuellem `main`.
- Offene Fragen aus `docs/konzept.md` prüfen: Blockiert eine die Etappe, frage den Menschen, bevor du baust.
  Sonst gilt der dokumentierte Vorschlag; halte die Annahme in der Spezifikation fest.

## 1. Spezifizieren  (lerndesign)
Spezifikation `docs/etappen/<Mx>.md` mit Akzeptanzkriterien. Lies sie selbst kritisch:
ist jedes Kriterium prüfbar? ist genau ein neues Konzept enthalten?

## 2. Gestalten  (ux-design, bei Material zusätzlich druck-material)
Nur wenn die Etappe neue Bildschirme, Spielteile oder Druckstücke bringt.

## 3. Bauen  (kern-entwicklung, app-entwicklung, scan-entwicklung, druck-material)
- Reihenfolge: Kern zuerst (Typen und Tests), danach parallel die Rollen, die nicht dieselben Dateien ändern.
- Jede Rolle bekommt: Spezifikation, betroffene Dateien, was sie nicht ändern darf.
- Nach jedem Beitrag: `npm run check`. Rot wird sofort behoben, bevor die nächste Rolle startet.

## 4. Prüfen  (qualitaet-test und review, parallel)
- Beide bekommen nur die Spezifikation und den Diff, nicht deine Einschätzung.
- Befunde «blockiert» und «sollte» gehen an die zuständige Bau-Rolle zurück. Höchstens zwei Runden;
  was danach offen ist, kommt als bekanntes Problem in den Pull Request.

## 5. Abgeben
- `docs/konzept.md` (Stand der Meilensteine) und README aktualisieren.
- Commit(s) mit klarer Nachricht, Push, Pull Request als Entwurf nach `.github/pull_request_template.md`:
  Akzeptanzkriterien mit Status, Screenshots/PDF, Prüfbericht, Annahmen, Spieltest-Auftrag.
- Dem Menschen in wenigen Sätzen sagen: was ist neu, was soll am Tisch getestet werden, was ist offen.

## 6. Spieltest und Abschluss  (Mensch)
Familien-Spieltest mit `docs/spieltest-vorlage.md`. Rückmeldung wird als Befund in die nächste Etappe
übernommen. Gemergt wird erst nach Freigabe durch den Menschen.
