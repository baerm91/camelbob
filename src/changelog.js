export const APP_VERSION = '4.4.0';

export const CHANGELOG = [
  {
    version: APP_VERSION,
    title: 'Automatische Denkstufe und Kosten',
    date: 'Januar 2027',
    highlights: [
      {icon:'🧙',title:'Automatisch',text:'Unter Leitung kannst du die Denkstufe der Situation anpassen lassen. Für einzelne Rollen kannst du weiterhin feste Stufen wählen.'},
      {icon:'🪙',title:'Kosten',text:'Klappe unter Leitung die Kosten auf. Dort kannst du Runden vergleichen und sehen, wie viel jede Rolle auf diesem Gerät verbraucht hat.'}
    ]
  },
  {
    version: '4.3.0',
    title: 'Denkstufe für die KI-Rollen',
    date: 'Januar 2027',
    highlights: [
      {icon:'🧙',title:'Spielleitung',text:'Im Menü unter Leitung findest du die Denkstufe direkt unter dem Modell. Mit „Modelle laden“ aktualisierst du die verfügbaren Stufen.'},
      {icon:'🗺️',title:'Eigene Stufen',text:'Weltgenerator, Kartograf und Chronist übernehmen zunächst die Einstellung der Spielleitung. Unter „KI-Rollen & Verbrauch“ kannst du sie auf diesem Gerät einzeln anpassen.'}
    ]
  },
  {
    version: '4.2.0',
    title: 'Dein Zug und deine Gruppe',
    date: 'Januar 2027',
    highlights: [
      {icon:'⚔️',title:'Aktion korrigieren',text:'Mit Abbrechen gilt wieder der eingereichte Text. Passt eine Schnellaktion nicht mehr ins Feld, bleibt dein Entwurf erhalten.'},
      {icon:'👥',title:'Gruppe',text:'Tippe oben auf „Gruppe“. Dort siehst du offene Würfe und Aktionen zuerst und kannst fehlende Helden pausieren oder Freunde einladen.'},
      {icon:'📖',title:'Mehr Platz',text:'Auf breiten Bildschirmen kannst du die Szene lesen und daneben deinen Zug schreiben.'}
    ]
  },
  {
    version: '4.1.0',
    title: 'Aufgeräumte Heldenansicht',
    date: 'Dezember 2026',
    highlights: [
      {icon:'❤️',title:'Leben und Erfahrung im Blick',text:'Oben stehen deine Leben groß und lesbar. Der Balken darunter zeigt, wie viele XP bis zur nächsten Stufe fehlen.'},
      {icon:'🛡️',title:'Dein Held links oben',text:'Tippe oben auf deinen Helden, um Werte, Ausrüstung und Geschichte zu öffnen. Ein zweiter Tipp führt zurück.'},
      {icon:'💬',title:'Ein Tab für Nachrichten',text:'Gruppenchat und geheime Nachrichten liegen nebeneinander. Geheimes siehst weiterhin nur du.'},
      {icon:'☰',title:'Menü rechts oben',text:'Leitung, Pause, Einladung, alle Abenteuer und Verlassen findest du jetzt im Menü.'}
    ]
  },
  {
    version: '4.0.0',
    title: 'Lebendige Welten',
    date: 'Dezember 2026',
    highlights: [
      {icon:'🗺️',title:'Karte und Journal',text:'Entdecke Orte und Innenräume, verfolge mehrere Aufträge und übernimm bekannte Ziele in deinen Aktionsentwurf.'},
      {icon:'⏳',title:'Eure Entscheidungen bleiben',text:'Die Spielzeit schreitet mit euren Handlungen voran. Fraktionen, Figuren und Ereignisse verändern die Welt auch fern der Gruppe.'},
      {icon:'🎨',title:'Mitten im Geschehen',text:'Ein Kartenausschnitt zeigt eure Helden direkt unter Aktion. Die Leitung kann die laufende Szene jederzeit illustrieren lassen.'},
      {icon:'🧙',title:'Leitung nach Maß',text:'Wähle Modelle für Welt, Karte, Chronik und Bilder. Bestehende Abenteuer erhalten nur auf Wunsch eine Welt.'}
    ]
  },
  {
    version: '3.3.0',
    title: 'Online-Edition: Spielen übers Internet',
    date: 'Frühere Version',
    highlights: [
      {
        icon: '🌐',
        title: 'Remote-Play per Einladungslink',
        text: 'Spiele jetzt auch mit Freunden aus der Ferne! Kopiere den Einladungslink direkt vom Bildschirm oder schicke ihn per WhatsApp & Discord.'
      },
      {
        icon: '🔑',
        title: 'Raum-PIN-Schutz & GM-Schlüssel',
        text: 'Optionaler Raum-PIN für geschlossene Runden (im QR- & Einladungslink automatisch enthalten) sowie GM-Token-Schutz für /mcp, Spielleiter-Aktionen und Spielstände.'
      },
      {
        icon: '☁️',
        title: '24/7 Cloud- & Tunnel-Support',
        text: 'Fertiges Deployment-Kit für Cloudflare Quick Tunnel (start-online.bat), Docker, Railway, Render und Fly.io inklusive Healthcheck.'
      }
    ]
  },
  {
    version: '3.2.0',
    title: 'Diablo-Inventar, Backstory & Neuigkeiten',
    date: 'v3.2',
    highlights: [
      {
        icon: '⚖️',
        title: 'Diablo-Item-Inspektor & Vergleich',
        text: 'Tippe im Rucksack oder beim Händler auf jedes Item, um Seltenheit, Ø Schaden, RK und grün/rote Vergleichspfeile gegen deine ausgerüstete Waffe oder Rüstung zu sehen.'
      },
      {
        icon: '🎒',
        title: 'Rucksack-Limit, Ausrüsten, Verkaufen & Ablegen',
        text: '3 Ausrüstungs-Slots (Waffe, Rüstung, Talisman), Traglast (12 + STR-Bonus), Gegenstände ablegen oder beim Händler für 50 % Gold verkaufen.'
      },
      {
        icon: '📜',
        title: 'Hintergrundgeschichte ganz oben',
        text: 'Direkt oben im Held-Tab (und über den Button „📜 Geschichte“) sichtbar und jederzeit editierbar.'
      },
      {
        icon: '✨',
        title: 'Update-Benachrichtigung',
        text: 'Ab sofort siehst du beim Einloggen automatisch einmalig, was neu dazugekommen ist!'
      }
    ]
  },
  {
    version: '3.0.0',
    title: 'Händler, Sounds & Abenteuer-Chronik',
    date: 'v3.0',
    highlights: [
      {
        icon: '🛒',
        title: 'Händler- & Shop-Modus',
        text: 'Gib dein Gold direkt am Handy für Heiltränke, Meisterwerk-Waffen (+1), Rüstungen & magische Items aus.'
      },
      {
        icon: '🧪',
        title: 'Anklickbare Tränke, Waffen & Zauber',
        text: 'Heiltränke & Gegengift direkt trinken; Waffen & Zauber füllen mit einem Tipp deine Aktion vor.'
      },
      {
        icon: '✏️',
        title: 'Charakter-Editor',
        text: 'Name, Volk (8 Rassen), Avatar-Icon und Backstory jederzeit änderbar.'
      },
      {
        icon: '🎵',
        title: 'Soundeffekte, Atmosphäre & Szenenbilder',
        text: 'Würfelklappern, Fanfaren, Ambient-Sounds & animierte Kulissen auf dem großen Bildschirm + Spielstände & Chronik.'
      }
    ]
  },
  {
    version: '2.0.0',
    title: 'D&D 5e Kompakt, Rückfragen & Level-Up',
    date: 'v2.0',
    highlights: [
      {
        icon: '❓',
        title: 'Erst nachfragen, dann handeln',
        text: 'Stelle dem Spielleiter jederzeit Rückfragen, ohne deine Aktion zu verbrauchen – plus dynamische Handlungsoptionen pro Szene.'
      },
      {
        icon: '⭐',
        title: 'XP & Aufleveln',
        text: 'Sammle Gruppen- und Kreativitäts-Bonus-XP und steige direkt am Handy im Level auf (mit dauerhaftem Savegame!).'
      },
      {
        icon: '🎲',
        title: '6 echte 5e-Attribute, 8 Völker & Schadenswürfel',
        text: 'STR/GES/KON/INT/WEI/CHA, 16 Fertigkeiten, RK, Zauberplätze & W4–W12.'
      }
    ]
  }
];
