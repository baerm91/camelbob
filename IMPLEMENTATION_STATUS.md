# Camelbob 4 – Living World

Stand: 28. Dezember 2026. Alle elf Phasen des Auftrags sind umgesetzt. Seit 28.12.2026 online auf camelbob.vercel.app. Das laufende Abenteuer „main“ hat seit 28.12.2026 eine Welt mit Karte, erzeugt mit dem Modell der Spielleitung. Der Stand vor 4.0 liegt im Spielstand `vor-4-0`.

## Phasen

| Phase | Stand | Wo |
| --- | --- | --- |
| Datenmodell, Persistenz, Migration | fertig | `src/world.js`, `src/world/schema.js`, `src/gameEngine.js`, `src/cloudGame.js` |
| KI-Rollen und Verbrauch | fertig | `public/roles.js`, `public/playerGm.js` |
| Weltgenerator und Kartograf | fertig | `public/roles.js`, `src/world/actions.js` |
| Karte und Fog of War | fertig | `public/worldMap.js`, `public/world.js`, `src/world/geo.js`, `src/world/viewport.js` |
| Rundenauswertung | fertig | `_worldCommit` in `src/gameEngine.js`, `src/world/actions.js` |
| Quests und Journal | fertig | `src/world/views.js`, `public/world.js` |
| Fraktionen, Ruf, Ereignisse | fertig | `src/world/actions.js` |
| Langzeitgedächtnis | fertig | `src/world/views.js`, `src/campaignBook.js` |
| Tests und Dokumentation | fertig | `test/`, `README.md`, `DEPLOY.md`, `src/changelog.js` |

## Entscheidungen

- **Eine Transaktion pro Zug.** Erzählung, Bewegung, Quests, Zeit und Ereignisse entstehen auf einem Entwurf und werden gemeinsam gespeichert und veröffentlicht. `world_revision` weist veraltete, `request_id` doppelte Aufträge ab.
- **Getrennte Sichten.** Der Server beschneidet Geometrien auf das Wissen des jeweiligen Helden. Clients erhalten nie den vollen Weltstand. Ausnahme ist der Browser der Spielleitung, siehe Einschränkungen.
- **Canvas 2D statt PixiJS.** Eigene Vektorsymbole und prozedurales Papier, keine neue Laufzeitabhängigkeit im Browser. Neu auf dem Server ist nur `polygon-clipping`.
- **Bounding-Volume-Hierarchie statt Chunks.** Flüsse und Straßen bleiben ein Objekt. Größere Karten laden Geometrie im Kamerabereich nach.
- **Bestehende Abenteuer bleiben ohne Welt**, bis die Spielleitung sie ausdrücklich nachrüstet.
- **Innenräume sind beleuchtet und wettergeschützt.** Dunkel sind Ebenen mit `cave`, `dungeon`, `crypt`, `tomb`, `mine` oder `tunnel`.

## Bei der Übernahme behoben

- Seiten, die beim Update noch offen sind, hätten den neuen Heldenschlüssel verworfen und den Helden danach ausgesperrt. Die Bindung erfolgt jetzt nur für Seiten ab 4.0.
- Die Voreinstellungen `claude-sonnet-4-5` und `gemini-2.5-flash` sind abgeschaltet, `gpt-4.1-mini` endet am 14. Januar 2027. Neue Voreinstellungen: `claude-sonnet-5-6`, `gemini-3.8-flash`, `gpt-6-luna`. Gespeicherte abgeschaltete Voreinstellungen werden ersetzt, andere gespeicherte Modelle bleiben.
- Modelle, die Werkzeuge nur ohne Denkphase annehmen, und Modelle ohne erzwungenen Werkzeugaufruf funktionieren. Abgeschnittene Antworten werden nicht gespeichert.
- Der Illustrator listet aktuelle Gemini-Bildmodelle.
- Namen erscheinen auf der Karte einmal statt je erkundetem Teilstück. Der Wechsel aus einem Innenraum zur Region zeigt den letzten Standort.

## Geprüft

- `npm test`: 79 Tests, alle bestanden.
- Simulation mit 4 Helden, 500 Runden und 76 Kartenobjekten: rund 7 ms je Runde, KI-Kontext konstant 13 KB, Spielstand 544 KB.
- Kopie des lokalen Spielstands (Format 3, drei Helden) geladen, weitergespielt, nachgerüstet und neu geladen.
- Im Browser mit simuliertem Anbieter bei 375 × 812 und 1280 × 800: Beitritt, Leitung, Weltvorbereitung mit zwei Modellen, drei Runden mit getrennter Gruppe, Kartenziel als Aktion, Innenraum, Journal, gemeinsamer Bildschirm, Übersicht.

## Offen und bekannt

- Welt und Karte sind einmal mit echter KI (Spielleitung über Gemini) erzeugt, ein Erzählzug mit Karte noch nicht geprüft. Auf Vercel geprüft sind Laden, Speichern, Weltanlage und öffentliche Sicht, nicht die Darstellung im Browser.
- `visited` in der Kartenphase trägt bei laufenden Abenteuern den bisherigen Weg ein, ohne Runde oder Spielzeit zu verbrauchen.
- Der Browser der Spielleitung verarbeitet geheime Weltinformationen. Wer mitspielt und leitet, könnte sie technisch einsehen.
- Eigene Rollenschlüssel gelten bis zum Neuladen des Tabs. Die Verbrauchsanzeige zählt je Gerät und ohne MCP.
- Der Server hält den aktiven Weltstand vollständig im Speicher.
