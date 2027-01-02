# 🐉 D&D 5e Kompakt Couch-RPG (mit KI-Spielleiter via MCP)

Ein lokales Couch-Rollenspiel für Freunde nach **D&D 5e Kompakt**: Ein großer Bildschirm zeigt Szene, Heldengruppe und Gegner und liest die Erzählung per Sprachausgabe (TTS) vor. Jeder Spieler verbindet sein Smartphone per QR-Code als 5e-Charakterbogen, Aktions- & Frage-Controller, Mehrwürfel-Roller (W4–W20) und geheimen Flüster-Kanal – geleitet von einer KI über das **Model Context Protocol (MCP)**.

## Spielen nur mit Handys

Im privaten Online-Raum genügt die Hauptadresse. Ein persönlicher Helden-QR-Code verbindet einen neuen Browser einmalig ohne PIN. Danach zeigt die Hauptadresse alle Abenteuer, das eigene mit „Weiterspielen“ zuerst. `/play` öffnet weiterhin direkt den Helden im ersten Abenteuer. Der gemeinsame Bildschirm ist unter `/screen` erreichbar. Der gemeinsame Bildschirm ist optional. Die Spielleitung übernimmt ein MCP-Client oder ein vertrauenswürdiger Spieler im Reiter **Leitung**. Der Raumzugang gilt auf Wunsch 180 Tage im selben Browser. „Gerät vergessen“ entfernt auch gespeicherte persönliche Heldenlinks auf diesem Gerät. Den persönlichen Link zum späteren Wiedereinstieg aufbewahren.

Unter der Szene stehen Vorlesen, Verlauf und Handy-Einstellungen. Unter **Rückblick** steht eine vorlesbare Zusammenfassung aus dem letzten `narrate`-Aufruf (Feld `recap`). Fehlt sie, zeigt Camelbob kurze Auszüge aus öffentlichen Szenen. Ältere Erzählungen erscheinen in Gruppen von 20, die aktuelle Szene steht darüber. Unter **Handy → Erzählstimme** stehen die Gerätestimme und zwei optionale deutsche Stimmen von [Tiny Voca DE v0.2.0](https://github.com/marselnenaj/tiny-voca-de/releases/tag/v0.2.0) zur Wahl. Die Auswahl spielt eine kurze Probe ab. Für Tiny lädt der Browser rund 50 MB Sprachdaten und Laufzeitdateien von GitHub und jsDelivr und speichert sie nach Möglichkeit zwischen. Er prüft die Dateihashes vor der Verwendung. Die Synthese läuft lokal im Web Worker mit ONNX Runtime Web und eSpeak NG. Bei einem Ladefehler springt die verfügbare Systemstimme ein. Die Lizenz und Quellenhinweise für Modell und Symboltabellen stehen in [models/tiny-voca-de](models/tiny-voca-de). Nach einem Neustart kann der Browser zuerst eine Berührung für Audio verlangen. Push ist freiwillig und informiert über neue Szenen und eigene Würfelproben. Auf dem iPhone die Seite zum Home-Bildschirm hinzufügen und von dort öffnen.


## ✨ Highlights
- **D&D 5e Kompakt**: **8 Völker** (Mensch, Elf, Zwerg, Halbling, Tiefling, Halb-Ork, Drachenblütiger, Gnom), **12 Kernklassen**, **6 Attribute** (`STR`, `GES`, `KON`, `INT`, `WEI`, `CHA`), **16 Fertigkeiten** mit Übungsbonus, **RK (AC)**, **W4–W20 Schadens-/Heilungswürfel** und **Zauberplätze**.
- **Fragen & dynamische Optionen (Anti-Railroading)**: Spieler können jederzeit unverbindliche Rückfragen an den Spielleiter stellen, ohne ihre Aktion zu verbrauchen, und erhalten optionale Aktionsvorschläge direkt aufs Handy.
- **Hintergrundgeschichte, Charakter-Editor, XP & Level-Up**: Optionale Backstory mit Zufallsideen, jederzeit anpassbarer Charakter (Name, Volk mit automatischer Werte-Neuberechnung, Icon), Erfahrungspunkte, interaktives Aufleveln auf dem Handy sowie Kurze & Lange Rast.
- **Händler-Shop & nutzbare Items**: Der Spielleiter kann jederzeit einen Händler mit 14 D&D-Waren (Tränke, Waffen +1, Rüstungen +1 RK, Ausrüstung, Magie) öffnen; Spieler kaufen direkt am Handy ein und trinken Heiltränke/Gegengifte per Fingertipp.
- **Soundscape, Szenen-Art, Abenteuer-Chronik & Mehrfach-Spielstände**: Prozedurale Web-Audio-Atmosphäre + SFX mit TTS-Auto-Ducking, Dark-Fantasy-Szenengrafiken (oder eigene `imageUrl`), dauerhafte Abenteuer-Chronik und mehrere Speicherplätze (`data/savegame.json` & `data/saves/*.json`).
- **Nahtloses Drop-In & Drop-Out**: Spieler können jederzeit mitten im Abenteuer beitreten, pausieren oder die Gruppe verlassen, ohne die Runde zu blockieren.

---

## 🚀 Starten

Voraussetzung: **Node.js 18+**

- **Windows (Doppelklick – Lokal im WLAN):** Einfach `start.bat` im Projektordner ausführen (installiert bei Bedarf automatisch `npm install`, startet den Server und öffnet den gemeinsamen Bildschirm im Browser).
- **Windows (Doppelklick – Online übers Internet):** `start-online.bat` startet Server + Cloudflare Tunnel für Freunde aus der Ferne. Details zu Cloud-Hosting (Railway, Render, Fly.io, Docker), `ROOM_PIN` & `GM_SECRET` siehe **[DEPLOY.md](DEPLOY.md)**.
- **Terminal:**
  ```bash
  npm install
  npm start
  ```

Standardmäßig läuft der Server auf Port `3000` (konfigurierbar über `PORT`).

- **Gemeinsamer Bildschirm (TV / Laptop):** `http://localhost:3000/screen`
- **Handy-Controller (lokal zum Testen):** `http://localhost:3000/play`
- **MCP Streamable HTTP Endpunkt:** `http://localhost:3000/mcp`

---

## 📱 Handys per QR-Code verbinden

1. Stelle sicher, dass PC/Laptop und alle Smartphones im **selben WLAN** sind.
2. Öffne `http://localhost:3000/screen` auf dem gemeinsamen Bildschirm.
3. Scanne den angezeigten **QR-Code** mit dem Smartphone.
4. Heldennamen, **Volk**, **Klasse** und optional eine **Hintergrundgeschichte** wählen und loslegen!
   - Geht das Handy in den Standby, verbindet es sich automatisch wieder.
   - Über **Pause** oder **Verlassen** können Spieler jederzeit aussetzen oder aussteigen.

*(Hinweis unter Windows: Falls Handys die Seite nicht erreichen, ggf. Port `3000` in der Windows-Firewall für private Netzwerke freigeben.)*

---

## 🤖 KI-Spielleiter via MCP verbinden

### Option 0: Direkt im Handy-Browser (Menü ☰ → „Leitung“)
Jeder beigetretene Spieler kann oben im Menü **☰ → 🧙 Leitung** seinen eigenen API-Schlüssel eintragen (**OpenAI**, **Google Gemini**, **Anthropic Claude**, **OpenRouter** oder einen eigenen OpenAI-kompatiblen Endpunkt) und gleichzeitig mitspielen. Es leitet immer höchstens ein Spieler gleichzeitig – in einer vorbereiteten Welt bleibt die Leitung auch bei einem Verbindungsabbruch reserviert. Für einen Wechsel die Rolle freigeben. Der Schlüssel wird direkt aus dem Browser an den Anbieter gesendet und optional verschlüsselt mit dem eigenen Helden synchronisiert (Ende-zu-Ende bei persönlichem Heldenlink im HTTPS-Kontext, sonst serverseitig AES-256-GCM verschlüsselt außerhalb der Spielstände), sodass derselbe Spieler nahtlos zwischen PC und Handy wechseln kann. Die Spielleitung arbeitet direkt auf dem aktiven Spielstand inklusive Speichern und Laden von Spielständen (ohne `reset_game`). Der externe MCP-Weg bleibt parallel weiter nutzbar.

### Option 1: Streamable HTTP (empfohlen)
Verbinde deinen MCP-Client (z. B. Antigravity, Cursor, VS Code, MCP Inspector) direkt mit:

```text
http://localhost:3000/mcp
```

Beispiel-Konfiguration:
```json
{
  "mcpServers": {
    "dnd-5e-gm": {
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

### Option 2: Stdio (z. B. Claude Desktop)
Starte zuerst den Spielserver (`start.bat` oder `npm start`) und trage `src/mcp-stdio.js` in deinem MCP-Client ein:

```json
{
  "mcpServers": {
    "dnd-5e-gm": {
      "command": "node",
      "args": ["D:/Prog-Proj/Camelbob/src/mcp-stdio.js"],
      "env": {
        "DND_SERVER_URL": "http://localhost:3000"
      }
    }
  }
}
```

---

## 🗺️ Mehrere Abenteuer

Die Startseite `/` zeigt alle Abenteuer mit Mitspielern und Spielleitung. Dort startet man ein neues, lädt per QR-Code oder Link dazu ein und steigt ein. Alle Abenteuer können gleichzeitig laufen.

- Jedes Abenteuer hat eigene Helden, Szenen, Chronik, Kampagnenbuch, Spielstände und eine eigene Spielleitung (`src/adventures.js`, `src/room.js`). Das Handy merkt sich pro Abenteuer den eigenen Helden.
- Das erste Abenteuer heißt intern `main` und nutzt weiter `game/room-v1.json` (lokal `data/savegame.json`). Alte Links ohne `?a=` öffnen es. Weitere liegen unter `game/adventures/<id>.json` (lokal `data/adventures/<id>/`), die Liste steht in `game/adventures.json`.
- Externe KI per MCP: Sobald es mehrere Abenteuer gibt, braucht jeder Werkzeugaufruf `adventure`. `list_adventures` zeigt die IDs. Die Stdio-Bridge nimmt stattdessen `DND_ADVENTURE`. Für jedes Abenteuer einen eigenen Chat verwenden.

---

## Lebendige Welten ab Version 4.0

1. **Abenteuer anlegen** und Helden beitreten lassen. Der Name legt den Speicherbereich an. Den ersten KI-Aufruf startet die Spielleitung, wenn die Gruppe bereit ist.
2. Unter **☰ → Leitung → Welt & Karte** Wünsche eingeben, Kartografie ein- oder ausschalten und Sicht wählen. Standard sind Pergament, getrennte Sicht, Beschriftungen, Questmarkierungen und keine Schnellreise. Direkt unter dem Modell der Spielleitung lässt sich die **Denkstufe** einstellen. Unter **KI-Rollen & Verbrauch** können Textrollen diese übernehmen oder eigene Stufen, Anbieter und Modelle nutzen. „Modelle laden“ übernimmt auch gemeldete Denkstufen für das jeweilige Modell. Die Angaben zu den verfügbaren Denkstufen werden einen Tag lokal zwischengespeichert. Die Wahl der Spielleitung kann mit dem Helden synchronisiert werden. Abweichende Einstellungen der Textrollen bleiben pro Abenteuer auf diesem Gerät erhalten. Ohne solche Angaben verwendet Camelbob bekannte Modellprofile, sonst nur den Modellstandard. GPT-6 Luna und Sol benötigen direkt bei OpenAI für Werkzeugaufrufe über Chat Completions die Stufe „Aus“. Diese setzt Camelbob automatisch. Beim Modellstandard kann Camelbob nach einer ausdrücklichen Ablehnung der Denkphase einmal ohne sie wiederholen.
3. **Jetzt reagieren** in einer neuen Lobby erzeugt zuerst die Welt und bei aktiver Karte die Geografie. Die Leitung kann beides mit **Welt jetzt vorbereiten** vorab speichern. Nach einem Abbruch setzt **Kartografie fortsetzen** auf der gespeicherten Welt auf. Erst die Erzählung eröffnet die Szene. Bestehende laufende Abenteuer werden nur auf Wunsch nachgerüstet. Die KI erhält dafür Rückblick, jüngere Szenen, aktuelle Aufträge und vorhandene Notizen. Vor umfangreichen Änderungen empfiehlt sich ein benannter Spielstand.
4. **Journal** zeigt Aufträge, Hinweise, Entscheidungen, Personen und Gerüchte. Mehrere Aufträge lassen sich gleichzeitig verfolgen. Über den Ortsnamen oder **Karte öffnen** gelangt man zur Karte. Ziehen, Mausrad, zwei Finger oder Pfeiltasten und +/− steuern den Ausschnitt. Die Ebenenauswahl wechselt zwischen Region, Welt und bekannten Innenräumen. Das Menü enthält Legende und Sichtoptionen. Markierungen, verfolgte Ziele und persönliche Ebenenauswahl bleiben je Welt und Held auf diesem Gerät.
   Oben unter **Aktion** steht ein Ausschnitt rund um die Helden. Er lässt sich direkt verschieben und zoomen, ⌖ führt zurück zu den Helden. Ein Tipp oder ⤢ öffnet die ganze Karte. Die Leitung kann mit **Szene illustrieren** jederzeit ein Bild der laufenden Szene anfordern, sofern unter **KI-Rollen & Verbrauch** ein Illustrator gewählt ist. Die manuelle und automatische Illustration verwenden die öffentliche Szene, den Bildstil, die sichtbare Ausrüstung und die bestätigten Vorlagen der aktiven Helden sowie namentlich erwähnter Figuren. Ein vorhandenes Bild wird erst nach dem Speichern des neuen ersetzt.
5. **Als Ziel vorschlagen** ergänzt den eigenen Aktionsentwurf. Die Spielleitung wertet ihn zusammen mit den anderen Handlungen aus. Auch Schnellreise ist ein Vorschlag. Der gemeinsame Bildschirm zeigt nur Gruppenwissen. Die Abenteuerübersicht verlinkt das persönliche Journal, ohne eigenen Helden die öffentliche Ansicht.

Eine **Runde** endet bei einer verbindlichen Erzählung mit `clearActions`. Eine **Sitzung** ist die gemeinsam gespielte Zeit bis zur Pause. Beim Fortsetzen steht der vorlesbare Rückblick bereit. **Weltzeit** wird in Minuten seit Mitternacht des ersten Tages geführt und kann auch um Sekunden oder Tage springen. Nur ein Zeitfortschritt prüft fällige Ereignisse. Das **Abenteuer** umfasst beliebig viele Sitzungen und endet auf Gruppenwunsch. Die Gruppe darf jede Quest ignorieren.

### Weltwerkzeuge und Speicherung

- Die Browser-Leitung benötigt üblicherweise einen Weltaufruf und einen Kartenaufruf vor dem ersten Zug. Die weiteren Aufrufe betreffen neue Gebiete bei Erkundung, eine Verdichtung nach 16 neuen Szenen und optional Illustrationen wichtiger Szenen. Auf ungültige Generierung folgt höchstens ein Korrekturversuch pro Abschnitt. Sicht, Zoom, Verschieben, Journal und gewöhnliche Bewegung benötigen keine zusätzlichen KI-Aufrufe. Unter **Leitung → Kosten** zeigt Camelbob die gemeldeten Beträge und Token je Rolle, Spielrunde und Abenteuer auf diesem Gerät. Die Runde beim Start des Zugs zählt auch für dessen Folgeaufrufe. Gleiche Rundennummern verschiedener Speicherplätze bleiben getrennt. Das Abenteuer umfasst alle seine Speicherplätze. Externe MCP-Nutzung, andere Geräte und Aufrufe ohne verwertbare Antwort sind nicht enthalten.
- **Automatisch** wählt mit lokalen Regeln eine unterstützte Stufe. Einfache Fragen, Erkundung und Chronik starten niedrig, Gespräche und mehrere Aktionen mittel, komplexe Kämpfe, gegensätzliche Aktionen, Welt und Karte hoch. Eine feste Auswahl hat Vorrang. Die Automatik wechselt weder Modell noch Anbieter.
- **Kosten in USD** nutzen vorrangig den gemeldeten Betrag. Bei bekannten Modellen schätzt Camelbob fehlende Preise aus den gemeldeten Token zum Standardtarif (Januar 2027). ≈ kennzeichnet Schätzungen, * unvollständige Summen. Unbekannte Preise erscheinen als Strich. Denktoken sind Teil der Ausgabe. Gutschriften, Freikontingente, besondere Tarife und Gebühren können die Rechnung verändern.
- Eigene Rollenschlüssel gelten bis zum Neuladen des Tabs. Ohne eigenen Schlüssel übernimmt eine Rolle den Schlüssel der Leitung nur beim selben Anbieter und Endpunkt. Der aktive Leitungsbrowser und die dafür gewählten Textanbieter erhalten vertraulichen Kontext. Den Illustrator erreichen nur öffentliche Szenenangaben. Wer selbst ohne Kenntnis der Geheimnisse mitspielen möchte, verwendet eine externe Leitung auf einem separaten Gerät.
- Für MCP zuerst `get_game_state` und bei Bedarf `world_schema` mit der gewünschten Stufe aufrufen. `prepare_world` speichert `stage`, `data`, `world_revision` und `request_id`. Stufen sind `world`, `map`, `expansion`, `settings`, `summary` und `leadership`. Bei `world` kann `data.settings.enabled` auf false gesetzt werden. Eine extern vorbereitete Welt ohne Browser-Host ist für MCP reserviert. Auf ausdrücklichen Gruppenwunsch erteilt `leadership` mit `data.player_id` einem Helden die Leitung. Der Wert null reserviert sie wieder für MCP.
- `narrate` erhält die Weltaktionen in `map_actions` und die Dauer in `elapsed_minutes`. Die gültigen Aktionen stehen in [schema.js](src/world/schema.js). Für Weltanfragen jeweils die letzte `worldRevision` als `world_revision` übernehmen. Für jede Operation eine eigene `request_id` verwenden. Bei verlorener Antwort denselben Auftrag mit derselben ID wiederholen. Bei Konflikten den Spielstand neu abrufen. Eine veraltete Antwort darf keinen neuen Auftrag auslösen. Ohne Welt bleiben die bisherigen Schnittstellen verwendbar.
- Spielstandformat 4 enthält Weltversion 1, Positionen, letzte Beobachtungen, Ereignisse und die letzten 64 Auftragsbestätigungen. Frühere Spielstände ohne Welt laden weiterhin. Die Migration erfolgt beim nächsten Speichern. Lokale Daten liegen wie bisher unter `data/`, Cloud-Daten im privaten Blob-Speicher. Lokale Weltänderungen werden vor der Veröffentlichung atomar geschrieben. In der Cloud prüft der Server die Revision bei jeder Wiederholung auf dem neuesten Stand. Bereits separat abgeschlossene Aktionen wie ein Würfelwurf oder ein Einkauf sind eigene Vorgänge.
- Die Kartografie verwendet Canvas 2D mit eigenen Vektorsymbolen und prozeduraler Papierstruktur. Der Server verwaltet stabile Objekt-IDs, räumliche Indizes pro Ebene und getrennte Sichtfelder. Er schneidet Geometrien mit `polygon-clipping` und Sichtstrahlen zu. Größere Karten übertragen ein Ortsverzeichnis und laden bekannte Geometrien im Bereich der Kamera nach. Der Server hält weiterhin den aktiven Weltstand als Ganzes im Speicher.
- Zum Prüfen `npm ci` und `npm test` verwenden. Hinweise zur Einführung und den durchgeführten Tests stehen in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## 📖 Kampagnenbuch

Die KI bekommt pro Zug nur, was sie gerade braucht. Das strukturierte Weltmodell hat Vorrang. Ergänzende Erinnerungen stehen im Kampagnenbuch (`book` im Spielstand, Code in `src/campaignBook.js`): Quests mit Status, Figuren und Orte, jeweils optional mit einem Geheimnis nur für den Spielleiter.

- Offene Quests liegen immer bei. Figuren, Orte, Gegnerarten und Schätze legt der Server bei, sobald ihr Name in der Szene, einer Aktion oder einer Frage vorkommt. Den Rest schlägt die KI mit `look_up` nach.
- „Neues Abenteuer“ behält Buch, Bestiarium und Chronik. Fehlt ein Chronikeintrag, wird der letzte Rückblick übernommen. Ein vollständiges Zurücksetzen löscht auch das Buch.
- Das Buch darf nie in `getPublicState` oder `getPlayerState` landen, denn es enthält Geheimnisse.

---

## 🧰 Verfügbare MCP-Tools & Prompts

- **Prompt `dnd_5e_gm`** *(Alias `dnd_lite_gm`)*: Deutsche Spielleiter-Anweisungen für D&D 5e Kompakt (inkl. Anti-Railroading-Regel für Fragen & Optionen, Backstory-Einbindung, W4–W20, XP/Level-Up & Rast).
- `list_adventures` – Alle Abenteuer mit ID, Titel, Helden und Spielleitung anzeigen (nur HTTP).
- `get_game_state` – Spielstand für den aktuellen Zug abrufen: Rückblick, letzte Szenen, offene Quests, Helden, Gegner, offene Fragen und gerade erwähnte Einträge aus dem Kampagnenbuch.
- `look_up` – Im Kampagnenbuch, Bestiarium, in Schätzen, Chronik und alten Szenen nach Name oder Stichwort suchen.
- `wait_for_players` – Auf Aktionen (`actions`), Würfelproben (`rolls`) oder Aktivität (`any`) warten; weckt bei offenen Spielerfragen sofort mit `event: "question"`. Liefert die Zugübersicht inklusive bereits eingereichter Aktionen, bei Würfelproben den letzten Wurf je Held. Bei Zeitüberschreitung kommt nur der Status mit ggf. fehlenden Namen und offenen Fragen. Nach einem Spielstandwechsel oder für weitere Details erneut `get_game_state` abrufen.
- `narrate` – Neue Szene erzählen (mit `mood`, TTS-Option und optionalen `suggestedOptions`). Über `notes` hält die KI Quests, Figuren und Orte im Kampagnenbuch fest.
- `answer_question` – Rückfragen nur dem fragenden Helden beantworten, ohne Aktionen zu löschen. Die Antwort und zugehörige Vorschläge bleiben privat.
- `whisper_player` – Geheime Nachricht direkt aufs Handy eines einzelnen Spielers senden.
- `request_roll` – W20-Proben/Angriffe/Rettungswürfe (inkl. Fertigkeit & Übungsbonus) oder Schadens-/Heilungswürfel (`1d8`, `2d6`, `1d12` usw.) anfordern.
- `update_player` – HP, Max-HP, RK, Gold, Zauberplätze, XP, Backstory, Inventar und Zustände anpassen.
- `award_xp` – Erfahrungspunkte an einen Helden oder die ganze Gruppe vergeben.
- `rest_party` – Kurze (`short`) oder lange (`long`) Rast durchführen.
- `manage_enemies` – Gegner hinzufügen, verletzen, heilen, entfernen oder Kampf beenden.
- `manage_shop` – Händler-Shop öffnen (`open`, Standard-Katalog oder eigene Waren) oder schließen (`close`).
- `record_chronicle` – Abgeschlossene Quest samt besiegten Bossen in der Abenteuer-Chronik verewigen.
- `set_campaign` – Titel, Setting, Akt und Status der Kampagne setzen.
- `reset_game` – Sitzung zurücksetzen (mit `keepHeroes: true` bleiben alle Helden für das nächste Abenteuer erhalten).

### Erscheinungsbild

Im Heldenbogen öffnet **Erscheinungsbild** die eigenen Merkmale, Änderungen und die Bildauswahl. Ein Szenenbild wählen und ein Rechteck um die Figur ziehen. Innen verschieben, an den Ecken anpassen oder mit „Ganzes Bild“ zurücksetzen. Nach dem Speichern zeigt der Heldenbogen das Bild und die Beschreibung. Eigene Bilder werden lokal in ein verkleinertes JPEG umgewandelt. Die private Bildablage enthält die Bilddatei, der Spielstand den Verweis und bis zu acht frühere Fassungen. Die Vorlage bleibt beim Fortsetzen mit denselben Helden erhalten. Unabhängige Spielstände werden nicht nach Namen zusammengeführt.

Die aktive Browser-Spielleitung kann hier auch andere Helden, weitere Figuren, Tiere, Gegenstände und den Stil bearbeiten. „Beschreibung aus Bild erstellen“ sendet den Ausschnitt und die Identität an das auf dem Gerät unter „Leitung“ konfigurierte bildfähige Modell. Das geht auch ohne aktive Spielleitung mit eigenem Modellzugang. Die Übernahme ersetzt die Beschreibung und ergänzt leere Merkmale. Anschließend speichern. „Charakterbogen erzeugen“ nutzt den Illustrator für ein Blatt mit mehreren Ansichten. Beide Aktionen sind optional und können Kosten verursachen.

Bei der Browser-Illustration erhalten native Gemini-Bildmodelle, GPT-Image über OpenAI und bildfähige OpenRouter-Modelle bis zu acht JPEG-Vorlagen. Andere Endpunkte verwenden Textmerkmale. Externe MCP-Illustrationen werden vom jeweiligen Client erstellt. Gruppenbilder aus dem Verlauf werden nicht ungeprüft als Einzelporträts verschickt.
