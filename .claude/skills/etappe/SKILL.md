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
Zuerst `docs/backlog.md` lesen und passende Wünsche übernehmen. Spezifikation `docs/etappen/<Mx>.md` mit Akzeptanzkriterien. Lies sie selbst kritisch:
ist jedes Kriterium prüfbar? ist genau ein neues Konzept enthalten?

## 2. Gestalten  (ux-design, bei Material zusätzlich druck-material)
Nur wenn die Etappe neue Bildschirme, Spielteile oder Druckstücke bringt.

## 3. Bauen  (kern-entwicklung, app-entwicklung, scan-entwicklung, druck-material)
- Reihenfolge: Kern zuerst (Typen und Tests), danach parallel die Rollen, die nicht dieselben Dateien ändern.
- Jede Rolle bekommt: Spezifikation, betroffene Dateien, was sie nicht ändern darf.
- Nach jedem Beitrag: `npm run check`. Rot wird sofort behoben, bevor die nächste Rolle startet.
- Parallel bauen: zuerst Schnittstelle und Platzhalter committen (z.B. `src/scan/types.ts`), dann jeder Rolle ihre Dateien
  ausdrücklich zuteilen. Nur eine Rolle startet die volle Playwright-Suite.
- Nie im gemeinsamen Arbeitsordner den Branch wechseln, solange Rollen arbeiten. Korrekturen an anderen Branches
  (z.B. CI des vorigen PR) in einem eigenen `git worktree` machen.
- Hotfix auf `main` während einer Etappe: danach `main` in den Etappen-Branch zusammenführen und bei Konflikten
  (besonders `styles.css`) die ganze Prüfung laufen lassen.

## 4. Prüfen  (qualitaet-test, review und testspielerin, parallel)
- Vorher bauen und die App für Testspielerin und Prüfrollen auf Port **4174** starten:
  `npx vite build --outDir .vorschau && npx vite preview --outDir .vorschau --port 4174` im Hintergrund.
  Port 4173 gehört Playwright: ein dort laufender alter Server würde wiederverwendet und alte Builds testen.
  Nach der Prüfung die Vorschau beenden.
- qualitaet-test und review bekommen nur die Spezifikation und den Diff, nicht deine Einschätzung.
- testspielerin startet immer als neuer Agent mit leerem Wissen: nur Etappe, App-Adresse und ihr Werkzeug,
  keine Lösungen, keine Spezifikation. Ihr Bericht zählt wie ein Review: «blockiert» muss behoben werden.
- Befunde «blockiert» und «sollte» gehen an die zuständige Bau-Rolle zurück. Höchstens zwei Runden;
  was danach offen ist, kommt als bekanntes Problem in den Pull Request.

## 5. Abgeben
- `docs/konzept.md` (Stand der Meilensteine) und README aktualisieren.
- Commit(s) mit klarer Nachricht, Push, Pull Request als Entwurf nach `.github/pull_request_template.md`:
  Akzeptanzkriterien mit Status, Screenshots/PDF, Prüfbericht, Annahmen, Spieltest-Auftrag.
- Dem Menschen in wenigen Sätzen sagen: was ist neu, was soll am Tisch getestet werden, was ist offen.

## 6. Retro  (Projektleitung)
Vor dem Pull Request `docs/retros/<Mx>.md` nach `docs/retros/_vorlage.md`: Messwerte, was gut lief, was hakte.
Mindestens eine konkrete Verbesserung an Rollen (`.claude/agents`), diesem Skill oder den Vorlagen gleich
umsetzen und im Pull Request nennen. Rückmeldungen des Familien-Spieltests der letzten Etappe gehören hier hinein.

## 7. Ausliefern, Spieltest und Abschluss
Phase «schnell testbar» (gilt, bis die Produktverantwortung umstellt): Ist die Definition of Done 0–9 erfüllt
und die CI des Pull Requests grün (auch WebKit), merget die Projektleitung selbst nach `main`
(Fast-Forward-Push, Pull Request danach als gemergt markiert) und prüft, dass GitHub Pages den neuen Stand zeigt.
Dann sagt sie dem Menschen, was unter https://goerks.github.io/logikarte/ zu testen ist.
Familien-Spieltest mit `docs/spieltest-vorlage.md` danach am ausgelieferten Stand; die Rückmeldung wird als
Befund in die nächste Etappe übernommen. Rote CI oder offene «blockiert»-Befunde: kein Merge.
Später (wenn das Kind regelmässig spielt): Merge erst nach Freigabe durch den Menschen, eigene Vorschau.

## Teilschritte statt Grossbaustelle
Grosse Etappen in Funktionsschritte teilen (z.B. M2: Code-System → Druckblätter → Druckansicht → Tests).
Jeder Schritt endet mit grünem `npm run check` und einem eigenen Commit, damit Fehler früh auffallen.
