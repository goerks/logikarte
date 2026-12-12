# Testkonzept

Ziel: Ein Kind von 8–9 Jahren kann jede Etappe ohne Hilfe spielen, das Papier passt zur App,
und nichts geht kaputt, wenn das iPad offline ist. Jede Ebene beantwortet eine eigene Frage.

| Ebene | Frage | Werkzeug | Wo | Wann |
|---|---|---|---|---|
| 1 Spielregeln | Rechnet der Kern richtig? | Vitest | `src/core/*.test.ts` | jeder Commit |
| 2 Inhalte | Ist jedes Rätsel lösbar, stimmt die Bestzahl, passt es aufs Blatt? | Vitest + Löser | `core.test.ts`, `layout.test.ts` | jeder Commit |
| 3 Codes | Sind Marker eindeutig und in jeder Drehung lesbar, stimmen sie mit der Scan-Bibliothek? | Vitest | `codes.test.ts` | jeder Commit |
| 4 Abläufe | Funktionieren die Bedienabläufe auf dem iPad, quer und hoch? | Playwright | `e2e/spielen.spec.ts`, `e2e/einfuehrung.spec.ts` (Einführung, ab M3b) | jeder Commit, CI |
| 5 Durchspielen | Kommt ein neues Kind vom ersten Öffnen (mit Einführung) bis zum letzten Stern? | Playwright | `e2e/durchspielen.spec.ts` | jeder Commit, CI |
| 6 Druck | Stimmen Seitenzahl, Masse in mm, Marker und Felder? | Playwright + PDF | `e2e/drucken.spec.ts` | jeder Commit, CI |
| 7 Offline/PWA | Startet und spielt die App ohne Netz? Ist sie installierbar? | Playwright (Service Worker) | `e2e/offline.spec.ts` | jeder Commit, CI |
| 8 Safari-Engine | Läuft alles in WebKit? | Playwright WebKit | CI | jeder Push |
| 9 Erleben | Ist der Weg für ein Kind logisch, verständlich, motivierend? | KI-Testspielerin | `docs/etappen/Mx-spielerin.md` | jede Etappe |
| 10 Aussehen | Lesbar, nichts abgeschnitten, Touch-Ziele gross genug? | Screenshots + ux-design | Pull Request | jede Etappe |
| 11 Scanner (ab M3) | Werden Karten auf echten Fotos richtig erkannt? | Korpus in `test-fotos/` | `scan-entwicklung` | jede Etappe ab M3 |
| 12 Wirklichkeit | Macht es Spass? Klappt es am Tisch? | Familien-Spieltest | `docs/spieltest-vorlage.md` | vor jedem Merge |

## Ebene 9: KI-Testspielerin

Eine Rolle (`.claude/agents/testspielerin.md`), die bei jeder Etappe **frisch** startet: ohne Wissen über
Code, Konzept oder frühere Läufe. Sie spielt als 8–9-jähriges Kind die ganze App vom ersten Öffnen an,
nur über das Spielwerkzeug `npm run spieler`, das ihr Bildschirmfotos und sichtbare Knöpfe zeigt.

Sie berichtet pro Rätsel: Habe ich verstanden, was zu tun ist? Was war neu und wurde es erklärt?
Wie viele Versuche? Wo war ich verwirrt? Spass von 1 bis 5. Dazu ein Gesamturteil zur Lernkurve.
Befunde gehen wie Review-Befunde nach Schwere an Lerndesign und UX.

Grenzen: Sie ersetzt das echte Kind nicht. Sie findet unklare Texte, Sprünge in der Schwierigkeit und
Sackgassen, aber nicht, ob es am Tisch mit echten Karten Spass macht.

Das Spielwerkzeug öffnet die App bei jedem Aufruf neu; Fortschritt (localStorage) und der Sitzungsspeicher
(sessionStorage, z.B. der Schritt in der Einführung) bleiben dabei erhalten, wie bei einer App, die auf dem
iPad im Hintergrund weiterläuft. `--neu` löscht beides: wirklich frisches Gerät, Einführung kommt.

## Erststart und Einführung (ab M3b)

Beim ersten Start (kein Fortschritt, Merker `logikarte.intro.v1` fehlt) kommt statt der Weltkarte die Einführung.
Helfer in `e2e/helfer/spiel.ts`:

- `frisch()` – leerer Fortschritt, Einführung gilt als gesehen (Normalfall für Tests der Rätsel).
- `neuesGeraet()` – wirklich frisch, ohne Merker: Die Einführung erscheint.
- `ohneEinfuehrung()` – für Tests mit eigenem Browser-Kontext, setzt den Merker vor jedem Laden.
- `einfuehrungDurch()` – folgt der ganzen Einführung wie ein Kind (Seiten, alle Übungen, Abschluss).

Die Einführung selbst prüfen `e2e/einfuehrung.spec.ts` (Kriterien K1–K8) und `e2e/m3b-pruefung.spec.ts`
(Grenzfälle); den Weg eines neuen Kindes bis zum letzten Stern `e2e/durchspielen.spec.ts`.

## Ebene 7: Offline

Automatisch in Chromium (Service Worker, Offline-Modus, Schriften aus dem Cache). In WebKit unterstützt
Playwright Service Worker nicht zuverlässig, deshalb auf dem iPad manuell im Spieltest:
App vom Home-Bildschirm öffnen, Flugmodus an, App schliessen und neu öffnen, ein Rätsel spielen.

## Regeln

- Ein Fehler, der durchgerutscht ist, bekommt zuerst einen Test, dann den Fix.
- Tests prüfen Verhalten über Rollen und sichtbare Namen, nicht über CSS-Klassen
  (Ausnahme: Druckteile, die nur für die Kamera existieren, über `data-*`).
- Kein Test wird übersprungen oder abgeschwächt, um grün zu werden.
- `npm run check` lokal vor jedem Commit; CI wiederholt alles mit WebKit.
