# Camelbob auf PostgreSQL

Der Standard bleibt Blob. Für die Produktionsumstellung eine leere, eigene
PostgreSQL-Datenbank mit TLS und gepoolter Verbindung verwenden. Der Nutzer
benötigt CREATE TABLE im eigenen Schema sowie SELECT, INSERT und UPDATE.
Nur in Production CAMELBOB_DATABASE_URL als Secret und CAMELBOB_STORAGE=postgres
setzen. Keine Produktionszugänge in Preview, Tests oder Git speichern.

## Wechsel

1. Spiel pausieren, alle alten Clients und MCP-Schreiber trennen und alte
   Deployment-URLs gegen parallele Nutzung schützen. Vorhandene private
   Blob-Daten sichern. Den Bestand während der Übernahme unverändert lassen.
2. Neues Deployment mit beiden Variablen aktivieren. Beim ersten Lesen pro
   Pfad wird der aktuelle Blob einmalig übernommen. Ein konkurrierender Import
   überschreibt keine Zeile. Index, Hauptraum und einzelne Abenteuer verwenden
   eigene Zeilen. Alle Abenteuer einmal öffnen und Rundenzähler, Helden,
   Karten, Speicherplätze und Index mit dem Bestand vergleichen.
3. Erst danach die Runde freigeben. PostgreSQL ist ab dann maßgeblich.
   Keine alten Clients auf Deployment-URLs weiterbetreiben. Die alten Blobs
   sind kein aktueller Spiegel. Keine DB-Zeilen löschen oder die URL auf
   eine andere leere Datenbank ändern, da dies erneut den Altimport auslöst.
4. Vor den ersten Änderungen kann das alte Deployment wiederhergestellt werden.
   Nach Änderungen nur auf eine PostgreSQL-kompatible Version zurückgehen
   oder zuerst die Datenbank inklusive aller Zeilen aus einem aktuellen Backup
   wiederherstellen. Kein automatischer Wechsel zu Blob bei Verbindungsfehlern.

Die DB speichert pro Pfad den aktuellen JSON-Stand mit Versionsprüfung.
Verbindungsänderungen laufen ebenfalls über die DB. Bei jeder durch Erzählung
erreichten zehnten Runde geht eine zusätzliche private Sicherung mit Pfad,
Revision und Daten ins Blob-Archiv. Das Protokoll enthält den Archivpfad und
lokale Zähler pro Instanz. Fehler dieser Zusatzsicherung machen einen bereits
gespeicherten Zug nicht rückgängig. Die Sicherungen ersetzen kein vollständiges
Datenbankbackup. Alte Erzählseiten, inaktive Slots, Bilder und der
Schlüsseltresor benötigen weiterhin Blob. Auch deren Kontingente überwachen.

## Test

npm ci und anschließend node --test test/postgresStore.test.js ausführen.
Für den Integrationstest CAMELBOB_TEST_DATABASE_URL ausschließlich auf eine
separate Testdatenbank setzen. Der Test erzeugt die Tabelle und entfernt seine
eigene Zufallszeile. Er verwendet keinen echten Blob-Speicher.
