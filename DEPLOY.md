# 🌐 Online-Hosting & Deployment-Anleitung (D&D 5e Kompakt v3.3)

Mit der **Online-Edition** spielst du D&D 5e Kompakt nicht nur auf der Couch im WLAN, sondern auch bequem übers Internet mit Freunden an beliebigen Orten – gesichert durch **Raum-PIN** und **GM-Schlüssel**.

---

## Aktives Hosting auf Vercel

[Spielbildschirm](https://camelbob.vercel.app/screen) · [Spieler](https://camelbob.vercel.app/play) · [Projekt](https://vercel.com/baerm91s-projects/camelbob)

Die Produktion läuft unabhängig vom PC. Die Raum-PIN und der private Spielleiterschlüssel stehen in `.online/access.env` und separat als Produktionsvariablen `ROOM_PIN` und `GM_SECRET` auf Vercel. Änderungen werden nicht automatisch synchronisiert. Nur den Spielerlink mit der Gruppe teilen.

Der private Vercel-Blob-Speicher `camelbob-saves` enthält die aktive Partie und das Verzeichnis der Spielstände in `game/room-v1.json`. Inaktive Spielstände liegen als private Dateien unter `game/archive/`. Die erste Änderung einer alten Partie mit mehreren Spielständen sichert zuerst den bisherigen Gesamtstand (Verweis `legacyBackup`). Erst nach erfolgreichem Upload aller Archive wird das Verzeichnis per ETag aktualisiert. Beim Laden wird der Inhalt per SHA-256 ohne Speicherzeit verglichen. Alte Archivdateien werden für die Wiederherstellung aufbewahrt.

Bei einem Rollback auf eine ältere Version zuerst Schreibzugriffe stoppen, den aktuellen Gesamtstand sichern und die in `slots` verlinkten Archive wieder einbetten. Dabei `savedAt` aus dem Verzeichnis übernehmen. Ein direktes Zurücksetzen auf `legacyBackup` würde neuere Züge verlieren.

Bei geöffneten Verbindungen prüft jede Instanz den Cache alle 1,5 Sekunden, nach einer Minute Ruhe alle 5 und nach fünf Minuten alle 15 Sekunden. Während eines Spielleiter-Warteaufrufs gilt das schnelle Intervall. Nur die Produktionsumgebung hat per OIDC Zugriff. Lokale Spielstände bleiben separat. Die temporären Verbindungen werden automatisch neu aufgebaut. Nach dem Spielen alle Spieltabs schließen, um das kostenlose Kontingent zu schonen.

Für Code-Updates im verknüpften Projektordner

```powershell
node --test test/*.test.js
npx vercel deploy --prod
```

[Speicherlimits](https://vercel.com/docs/vercel-blob/usage-and-pricing) · [Serverstatus](https://camelbob.vercel.app/health)

## Option 1 – Spielabend vom eigenen PC

1. Node.js 22.12+ und cloudflared verwenden. Der Starter bevorzugt die lokale Datei `.online/cloudflared.exe`, alternativ geht `winget install Cloudflare.cloudflared`.
2. `start-online.bat` doppelklicken. Der Server lauscht nur auf 127.0.0.1:39147. Cloudflare stellt pro Start eine neue HTTPS-Adresse bereit.
3. Nur den Spielerlink mit integrierter PIN an die Gruppe weitergeben. Für den gemeinsamen Bildschirm die Adresse mit /screen und die Raum-PIN verwenden.
4. Die Datei `.online/access.env` enthält die automatisch erzeugte PIN und den privaten GM-Schlüssel. Die Online-Partie liegt separat unter `.online/data/`. Die lokale Partie auf Port 3000 bleibt unabhängig.
5. PC wach und Starter geöffnet lassen. Mit `stop-online.bat` oder Strg+C beenden. Dieser temporäre Tunnel hat keine Verfügbarkeitsgarantie.

## Alternative Docker-Hosts

### B) Render (Blueprint `render.yaml`)
1. Auf [render.com](https://render.com) → **New → Blueprint** und dein Repository wählen.
2. Render liest `render.yaml` automatisch (inkl. 1 GB Disk unter `/app/data` und automatisch generiertem `GM_SECRET`).
3. Optional `ROOM_PIN` und `PUBLIC_URL` im Render-Dashboard anpassen.

### C) Fly.io (`fly.toml`)
```bash
fly launch --no-deploy
fly volumes create dnd_data --region fra --size 1
fly secrets set GM_SECRET="mein-sicherer-schluessel" ROOM_PIN="4711"
fly deploy
```

### 💾 Bestehendes Savegame (`data/savegame.json`) in die Cloud übernehmen
- **Fly.io:** `fly ssh sftp shell` → `put data/savegame.json /app/data/savegame.json`
- **Render / Docker:** Datei per SSH/Volume-Upload nach `/app/data/savegame.json` kopieren (oder bei laufendem Docker-Host per `docker cp data/savegame.json <container>:/app/data/savegame.json`) und Container neu starten.

---

## 🤖 Remote-MCP verbinden (Antigravity, Claude, Cursor)

Sobald `GM_SECRET` gesetzt ist, sind `/mcp`, `/api/gm/*` und `/api/saves/*` automatisch geschützt!

### Option A: Streamable HTTP (empfohlen)
```json
{
  "mcpServers": {
    "dnd-5e-gm": {
      "serverUrl": "https://DEINE-DOMAIN.example.com/mcp",
      "headers": {
        "Authorization": "Bearer DEIN_GM_SECRET"
      }
    }
  }
}
```

### Option B: Stdio-Bridge (`src/mcp-stdio.js`) für remote Server
```json
{
  "mcpServers": {
    "dnd-5e-gm": {
      "command": "node",
      "args": ["D:/Prog-Proj/Camelbob/src/mcp-stdio.js"],
      "env": {
        "DND_SERVER_URL": "https://DEINE-DOMAIN.example.com",
        "DND_GM_SECRET": "DEIN_GM_SECRET"
      }
    }
  }
}
```

### Handy-Modus

Für Web Push enthält das Produktionsgeheimnis `CAMELBOB_PUSH` ein JSON-Objekt mit `publicKey` und `privateKey` aus `web-push.generateVAPIDKeys()`. Nur bei der Ersteinrichtung erzeugen. Geräte müssen nach einem Schlüsselwechsel erneut angemeldet werden. Der Versand erfolgt nach dem erfolgreichen Speichern durch die schreibende Instanz. Ohne Schlüssel bleiben die Hinweise im offenen Spiel verfügbar.

Ab 41 Einträgen lagert der Cloud-Server die ältesten 20 Szenen in eine private Archivdatei aus. Bei einer Sicherung alle in `historyPages` verlinkten Dateien mitnehmen, auch aus inaktiven Spielständen. Frühere Versionen haben nur die jüngsten 30 Szenen aufbewahrt.

## Umstieg auf 4.0

Vor dem Wechsel Spielstände und private Schlüssel sichern. Mit dem aktualisierten Lockfile installieren. Der bisherige Server und die statischen Dateien müssen gemeinsam ausgeliefert werden. Es gibt keinen weiteren Dienst und keinen zeitgesteuerten Weltprozess.

- Ohne `GM_SECRET` sind GM-HTTP- und MCP-Zugriffe auf Loopback beschränkt. Für externe Zugriffe das bestehende Authentifizierungsverfahren und HTTPS verwenden. Der Browser-Host arbeitet weiterhin über die an seinen Helden gebundene Socket-Verbindung.
- Neue Helden erhalten bei Beitritt einen persönlichen Zugang. Bei bisherigen Helden ohne Schlüssel wird der Zugang beim ersten erfolgreichen Wiederverbinden an das Gerät gebunden. Diese erstmalige Zuordnung ist eine Vertrauensentscheidung im bisherigen Raum. Persönliche Einladungen und Schlüssel aufbewahren. Beim Löschen des Browserspeichers geht ein rein lokaler Zugang verloren. Die öffentliche Helden-ID genügt danach nicht für eine Wiederverbindung.
- Vor der Freigabe mit einem separaten Abenteuer Browser-Host, persönliches Journal, gemeinsamen Bildschirm, erneute Anmeldung, Slotwechsel und einen echten Modellaufruf prüfen. Provider müssen Browserzugriff und die benötigten Werkzeug- bzw. Bildfunktionen unterstützen. Tests verwenden simulierte Antworten und einen simulierten Cloud-Speicher.
- Für einen Rückweg den vorherigen Code mit der gesicherten Datenkopie verwenden. Alte Server speichern Felder aus Version 4 nicht zuverlässig mit.
