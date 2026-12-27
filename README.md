# 🐉 D&D 5e Kompakt Couch-RPG (mit KI-Spielleiter via MCP)

Ein lokales Couch-Rollenspiel für Freunde nach **D&D 5e Kompakt**: Ein großer Bildschirm zeigt Szene, Heldengruppe und Gegner und liest die Erzählung per Sprachausgabe (TTS) vor. Jeder Spieler verbindet sein Smartphone per QR-Code als 5e-Charakterbogen, Aktions- & Frage-Controller, Mehrwürfel-Roller (W4–W20) und geheimen Flüster-Kanal – geleitet von einer KI über das **Model Context Protocol (MCP)**.

## Spielen nur mit Handys

Im privaten Online-Raum genügt die Hauptadresse. Ein persönlicher Helden-QR-Code verbindet einen neuen Browser einmalig ohne PIN. Danach zeigt die Hauptadresse alle Abenteuer, das eigene mit „Weiterspielen“ zuerst. `/play` öffnet weiterhin direkt den Helden im ersten Abenteuer. Der gemeinsame Bildschirm ist unter `/screen` erreichbar. Der gemeinsame Bildschirm ist optional. Die Spielleitung bleibt im verbundenen MCP-Client. Der Raumzugang gilt auf Wunsch 180 Tage im selben Browser. „Gerät vergessen“ entfernt auch gespeicherte persönliche Heldenlinks auf diesem Gerät. Den persönlichen Link zum späteren Wiedereinstieg aufbewahren.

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

### Option 0: Direkt im Handy-Browser (eigener Tab „Leitung“)
Jeder beigetretene Spieler kann im eigenen Tab **🧙 Leitung** seinen eigenen API-Schlüssel eintragen (**OpenAI**, **Google Gemini**, **Anthropic Claude**, **OpenRouter** oder einen eigenen OpenAI-kompatiblen Endpunkt) und gleichzeitig mitspielen. Es leitet immer höchstens ein Spieler gleichzeitig – andere können übernehmen, sobald die Rolle freigegeben wird oder der aktive Host offline geht. Der Schlüssel wird direkt aus dem Browser an den Anbieter gesendet und optional verschlüsselt mit dem eigenen Helden synchronisiert (Ende-zu-Ende bei persönlichem Heldenlink im HTTPS-Kontext, sonst serverseitig AES-256-GCM verschlüsselt außerhalb der Spielstände), sodass derselbe Spieler nahtlos zwischen PC und Handy wechseln kann. Die Spielleitung arbeitet direkt auf dem aktiven Spielstand inklusive Speichern und Laden von Spielständen (ohne `reset_game`). Der externe MCP-Weg bleibt parallel weiter nutzbar.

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

## 📖 Kampagnenbuch

Die KI bekommt pro Zug nur, was sie gerade braucht. Alles Bleibende steht im Kampagnenbuch (`book` im Spielstand, Code in `src/campaignBook.js`): Quests mit Status, Figuren und Orte, jeweils optional mit einem Geheimnis nur für den Spielleiter.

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
