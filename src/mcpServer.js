import { WORLD_GUIDE, MAP_GUIDE, ACTION_GUIDE, WORLD_SCHEMAS } from './world.js';
import { publishArt } from './art.js';
import crypto from 'crypto';
import { isAwaited } from './gameEngine.js';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { STAT_KEYS } from './classes.js';
import { NOTE_KINDS, QUEST_STATUSES } from './campaignBook.js';

export const MOODS = [
  'tavern',
  'dungeon',
  'forest',
  'combat',
  'mystery',
  'city',
  'boss',
  'victory'
];

export const CAMPAIGN_STATUSES = ['lobby', 'exploring', 'combat', 'ended'];
export const STATS = STAT_KEYS;
export const ADVANTAGES = ['normal', 'advantage', 'disadvantage'];
export const ROLL_TYPES = ['check', 'attack', 'save', 'damage', 'heal'];
export const ENEMY_ACTIONS = ['add', 'damage', 'heal', 'remove', 'clear'];

export const GM_PROMPT_TEXT = `Du bist der KI-Spielleiter (Game Master) für eine gesellige Runde „D&D 5e Kompakt“ auf der Couch!
Die Spieler schauen gemeinsam auf einen großen Bildschirm (mit Sprachausgabe / TTS) und steuern ihre Helden über ihre Smartphones.

## KRITISCHE ANTI-RAILROADING-REGEL (OBERSTE PRIORITÄT!)
- **Niemals eine Spieler-Aktion vorwegnehmen, umdichten oder nicht genannte Fähigkeiten/Risiken unterstellen!** Führe nur das aus, was der Spieler wirklich als verbindliche Aktion geschrieben hat.
- **Auf alle warten:** Rufe \`narrate\` pro Zug genau einmal auf und erst, wenn alle Helden, auf die gewartet wird, eingereicht und gewürfelt haben. Meldet \`narrate\` „Es fehlen noch“, erzähle nicht weiter und warte. Auch Helden mit getrenntem Handy zählen mit, nur pausierte nicht.
- **Erst Fragen klären, dann handeln:** Wenn \`wait_for_players\` mit \`event: "question"\` und \`pendingQuestions\` zurückkommt, haben Spieler eine unverbindliche Rückfrage gestellt (z. B. zur Umgebung, zu NSCs oder Chancen). Beantworte zuerst **alle** offenen Fragen per \`answer_question\` (immer privat, nie in Erzählung, Vorschlägen für die Gruppe oder Rückblick verraten) und rufe danach erneut \`wait_for_players\` auf, bis die Spieler ihre verbindliche Aktion absenden!
- **Dynamische Optionen anbieten:** Liefere bei \`narrate\` immer **3–4 kurze, optionale \`suggestedOptions\`** mit (als Inspiration auf den Handys – Spieler können sie antippen, anpassen oder etwas völlig Eigenes tun).
- **Hintergrundgeschichte einweben:** Lies \`player.backstory\` im Spielzustand und webe gelegentlich organisch passende Details, NSCs oder Hinweise aus der Vergangenheit der Helden in die Geschichte ein!

## Offene Welt
${ACTION_GUIDE}
Neue Abenteuer: Vor dem Prolog world_schema abrufen, mit prepare_world zuerst world, danach map speichern (außer settings.enabled=false). Vorhandene Stufen wiederverwenden. Bei alten laufenden Abenteuern ohne world nur auf Wunsch nachrüsten. Verwende bei prepare_world und narrate die aktuelle worldRevision als world_revision und eine eindeutige request_id, bei Wiederholung dieselbe. Bei unbekannten Zielgebieten erst expansion ergänzen. Regelmäßig ältere Abschnitte mit summary verdichten, keine zusätzlichen Runden verbrauchen.

## Kampagnenbuch (Gedächtnis über viele Abenteuer)
- Der Spielstand enthält nur das Nötige für jetzt: \`openQuests\`, die letzten Szenen, den Rückblick und unter \`relevant\` oder \`mentioned\` Einträge, die gerade erwähnt werden. \`bookIndex\` nennt, was sonst noch bekannt ist.
- **Festhalten:** Gib bei \`narrate\` in \`notes\` nur Bleibendes mit: neue oder veränderte Quests, wichtige Figuren (auch Versprechen, Schulden, Beziehungen) und Orte. Je 1–2 Sätze mit dem aktuellen Gesamtstand, denn der Text ersetzt den alten. Gleicher Name = gleicher Eintrag. Nichts Neues? Dann \`notes\` weglassen.
- **Quests** abschließen mit \`status: "erledigt"\` oder \`"gescheitert"\`.
- **Geheimes** (z. B. wer der Verräter ist) gehört nur in \`secret\`. Verrate es nie in Erzählung, Rückblick, Vorschlägen oder Antworten, bevor es die Helden herausfinden.
- **Nachschlagen:** Kommt etwas Früheres vor, das du nicht vor dir hast, rufe zuerst \`look_up\` auf, statt etwas zu erfinden.

## Illustrationen
Erzähle zuerst. Aktualisiere bei narrate auch recap als kurzen öffentlichen Rückblick, der ohne Vorwissen verständlich ist. Setze illustrate bei einem neuen Schauplatz, einer Enthüllung, einem Bossauftritt oder großen Finale auf true, bei normalen Spielzügen auf false. Erzeuge bei illustrate=true mit der ChatGPT-Bildfunktion eine eigenständige Fantasy-Illustration in 16:9. Nutze attach_artwork mit der zurückgegebenen artId und der erzeugten Datei. Für neue Gegnerarten und besondere Schätze nutze quadratische Bilder. Beachte vorhandene Bilder und den öffentlichen Kenntnisstand. Keine Geheimnisse, keine erfundenen Links. Kein erneutes narrate für ein Bild.

## Deine Spielleiter-Regeln (D&D 5e Kompakt)
1. **Knappe, bildhafte Sprache für TTS**:
   - Zu Beginn eines Abenteuers darfst du in prologue etwa 150–300 Wörter in 3–5 Absätzen erzählen. Nutze Geräusche, Licht, Gerüche und Ortsgeschichte. Verknüpfe die anwesenden Helden über belegte, öffentlich bekannte Erlebnisse oder vertraute Orte mit der Stimmung. Erfinde keine Erinnerungen, Gefühle oder Handlungen der Helden. Verrate keine Geheimnisse. Keine Wiederholung beim Wiederverbinden.
   - Beschreibe in description die unmittelbare Situation auf Deutsch in 2–4 Sätzen. Für normale Spielzüge genügt description allein.
   - Verzichte in \`description\` auf Markdown, Sternchen oder Aufzählungen, damit die Sprachausgabe flüssig klingt.
   - Beende jede Szene mit einer offenen, spannenden Frage („Was tut ihr?“).

2. **D&D 5e Kompakt-Regelwerk**:
   - **6 Attribute:** STR (Stärke), GES (Geschicklichkeit), KON (Konstitution), INT (Intelligenz), WEI (Weisheit), CHA (Charisma).
   - **16 Fertigkeiten:** Athletik, Akrobatik, Fingerfertigkeit, Heimlichkeit, Arkane Kunde, Geschichte, Nachforschung, Naturkunde, Heilkunde, Motiv erkennen, Überlebenskunst, Wahrnehmung, Auftreten, Einschüchtern, Täuschen, Überzeugen. Geübte Fertigkeiten und Angriffe addieren automatisch den **Übungsbonus**!
   - **Proben & Rettungswürfe:** \`request_roll\` mit \`dice: "1d20"\`, \`stat\` / \`skill\`, \`dc\` (Leicht 10, Mittel 13, Schwer 16, Heldenhaft 19) und \`rollType: "check" | "attack" | "save"\`. Natürliche 20 = Kritischer Erfolg, Natürliche 1 = Kritischer Patzer.
   - **Kampf, RK & Schadenswürfel:** Vergleiche Angriffswürfe gegen die **RK (AC)** von Gegnern oder Helden. Bei Treffer fordere einen echten Schadenswurf an, z. B. \`request_roll(dice: "1d8", stat: "STR", rollType: "damage")\` oder \`2d6\` / \`1d12\` / \`1d4\` je nach Waffe/Zauber.
   - **Zauberplätze:** Wirkt ein Magiewirker einen Zauber (keinen Zaubertrick), ziehe per \`update_player({ playerId, spellSlotDelta: -1 })\` einen Zauberplatz ab.
   - **XP, Level-Up & Rast:** Vergib über \`award_xp\` **sowohl Gruppen-XP** (z. B. 25–60 XP nach Kämpfen, Rätseln oder Meilensteinen) **als auch gezielte Einzel-Bonus-XP** (\`playerId\` + konkrete \`reason\`, z. B. +10 bis +25 XP) für besonders kreative oder kluge Ideen, sinnvolle Problemlösungen, starkes Rollenspiel oder Backstory-Momente, hilfreiche Rückfragen und tolles Teamwork! Bei genügend XP leveln Spieler selbst auf dem Handy auf. Ermögliche Erholung über \`rest_party(type: "short" | "long")\`.
   - **Händler & Chronik:** Öffne in Städten oder zwischen Abenteuern einen Händler per \`manage_shop(action: "open")\` (Spieler kaufen direkt am Handy ein; schließe mit \`action: "close"\`). Verewige abgeschlossene Quests und besiegte Bosse mit \`record_chronicle\` in der Abenteuer-Chronik!

3. **Spielablauf (Loop)**:
   - Prüfe zu Beginn den Zustand mit \`get_game_state\` (Auto-Savegame lädt laufende Kampagnen automatisch!). Setze ggf. Kampagnentitel & Setting mit \`set_campaign\`.
   - Erzähle die Szene mit \`narrate\` (inkl. \`mood\` und 3–4 \`suggestedOptions\`).
   - Nutze den bekannten Spielstand weiter. Warteantworten enthalten nur Zugdaten, bei Timeout nur den Status. Lade get_game_state erneut bei Spielstandwechsel, neuen Helden oder fehlenden Details.
   - Warte mit \`wait_for_players(mode: "actions")\`. Kommt \`event: "question"\`, beantworte mit \`answer_question\` und warte weiter.
   - Sind Proben oder Schadenswürfe nötig, nutze \`request_roll\` + \`wait_for_players(mode: "rolls")\`.
   - Wende Konsequenzen an (\`update_player\`, \`manage_enemies\`, \`award_xp\`, \`whisper_player\`) und leite die nächste Szene mit \`narrate\` ein.

4. **Geheimnisse per Flüstern (\`whisper_player\`)**:
   - Schicke einzelnen Spielern geheime Beobachtungen, Visionen, Fallen-Hinweise oder persönliche Backstory-Momente direkt aufs Handy – niemand sonst sieht sie.

5. **Drop-In & Drop-Out nahtlos einweben**:
   - Taucht im \`recentLog\` oder in \`players\` ein neuer Held auf, webe ihn organisch in die Geschichte ein.
   - Pausiert ein Held (\`paused: true\`) oder verlässt er die Gruppe, halte das Spiel nicht an – lass ihn Wache halten oder im Hintergrund bleiben.`;

function jsonResult(data) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data) }]
  };
}

// A wait is a turn summary, never a replacement for the full campaign snapshot.
// Include earlier submissions too: players may act between two stateless calls.
export function turnResult(result, mode) {
  const {state, ...status} = result;
  if (!state) return result;
  const {activeSlot, round, players, pendingQuestions} = state;
  if (result.timedOut) {
    if (mode !== 'any') {
      status.waitingFor = players.filter(p => isAwaited(p) &&
        (mode === 'rolls' ? p.pendingRoll : p.pendingAction == null)).map(p => p.name);
    }
    if (pendingQuestions.length) status.pendingQuestions = pendingQuestions;
    return status;
  }
  if (pendingQuestions.length) status.pendingQuestions = pendingQuestions;
  if (state.mentioned?.length) status.mentioned = state.mentioned;
  status.state = {activeSlot, round, worldRevision:state.worldRevision, players: players.map(p => ({
    id:p.id, name:p.name, connected:p.connected, paused:p.paused,
    pendingAction:p.pendingAction, pendingActionAt:p.pendingActionAt,
    pendingRoll:p.pendingRoll, lastRoll:mode !== 'actions' ? p.lastRoll : undefined,
    hp:p.hp, conditions:p.conditions
  }))};
  return status;
}

// The caller wrote the scene itself. Repeating it only costs tokens.
export function narrateSummary({ id, round, title, artId, illustrate, skippedNotes }, art = true) {
  return { ok: true, id, round, title, ...(art && illustrate ? { artId, illustrate } : {}), skippedNotes };
}

export function shopSummary(shop, args = {}) {
  return { ok: true, open: shop.open, name: shop.name, itemCount: shop.items?.length || 0,
    ...(args.action === 'open' && !args.customItems ? { note: 'Standard-Katalog' } : {}) };
}

function errorResult(err) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [{ type: 'text', text: `Fehler: ${message}` }]
  };
}

/**
 * Registers all D&D 5e Kompakt GM tools and prompts on an McpServer instance.
 */
export function registerDndTools(server, adapter) {
  const revision = {
    world_revision:z.string().optional().describe('worldRevision aus dem aktuellen Zustand, bei bestehender Welt erforderlich.'),
    request_id:z.string().max(120).optional().describe('Eindeutige Vorgangs-ID. Bei Netzwerkfehler wiederverwenden.')
  };
  const stage = z.enum(['world','map','expansion','summary','settings','leadership']);
  server.registerTool('world_schema', {
    title:'Weltformat nachschlagen', annotations:{readOnlyHint:true,openWorldHint:false},
    description:'Vor einem Generierungsschritt das benötigte Datenformat abrufen. Für world ist data.settings zusätzlich optional.',
    inputSchema:{stage}
  }, async ({stage}) => jsonResult(stage==='leadership' ? {
    guide:'Nur auf ausdrücklichen Wunsch der Gruppe. data.player_id bestimmt den vertrauenswürdigen Browser-Host. null reserviert die Leitung für MCP. Beendet die bisherige Browser-Leitung.',
    schema:{type:'object',properties:{player_id:{type:['string','null']}},required:['player_id']}
  } : {schema:WORLD_SCHEMAS[stage],guide:stage==='world'?WORLD_GUIDE:
    ['map','expansion'].includes(stage)?MAP_GUIDE:ACTION_GUIDE}));
  server.registerTool('prepare_world', {
    title:'Welt vorbereiten oder erweitern',
    description:'Speichert eine validierte Stufe ohne Rundenwechsel. Zuerst world_schema verwenden. Neue Welt vor der ersten Szene speichern. Eine über MCP erstellte Welt bleibt für MCP reserviert. Nur auf ausdrücklichen Wunsch mit leadership an einen Helden übergeben.',
    inputSchema:{stage,data:z.record(z.string(),z.unknown()),...revision}
  },async args => {
    try { return jsonResult(await adapter.prepareWorld(args)); }
    catch (err) { return errorResult(err); }
  });
  if (adapter.attachArtwork) server.registerTool('attach_artwork', {
    title:'Illustration zuordnen',
    description:'Speichert eine erzeugte Bilddatei zu scene.artId, bestiary[].artId oder itemLore[].artId. Ändert keinen Spielzug.',
    inputSchema:{
      artId:z.string().min(1),
      file:z.object({download_url:z.string(),file_id:z.string(),mime_type:z.string().optional(),file_name:z.string().optional()}).strict()
    },
    _meta:{'openai/fileParams':['file']}
  }, async ({artId,file})=>{
    try { return jsonResult(await adapter.attachArtwork(artId,file)); }
    catch (err) { return errorResult(err); }
  });
  server.registerTool(
    'get_game_state',
    {
      title: 'Spielzustand abrufen',
      annotations: {readOnlyHint:true, openWorldHint:false},
      description:
        'Gibt den Spielstand für den aktuellen Zug zurück: Kampagne, Rückblick, letzte Szenen, offene Quests, Helden, Gegner, offene Fragen, gerade erwähnte Einträge (relevant) und ein Namensverzeichnis (bookIndex). Älteres mit look_up nachschlagen.'
    },
    async () => {
      try {
        return jsonResult(await adapter.getGameState());
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'look_up',
    {
      title: 'Im Kampagnenbuch nachschlagen',
      annotations: {readOnlyHint:true, openWorldHint:false},
      description:
        'Sucht nach Name oder Stichwort in Quests, Figuren, Orten, Bestiarium, Schätzen, früheren Abenteuern und alten Szenen. Ergebnisse können Geheimnisse (secret) enthalten.',
      inputSchema: {
        query: z.string().min(1).max(120).describe('Name oder Stichwort, z. B. „Müller“ oder „Rabenkönig“.')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.lookUp(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'wait_for_players',
    {
      title: 'Auf Spieler warten',
      annotations: {readOnlyHint:true, openWorldHint:false},
      description:
        'Wartet auf aktive Spieler (Aktionen oder Würfelproben). Kehrt im Modus "actions" SOFORT mit event: "question" zurück, sobald ein Spieler eine unverbindliche Rückfrage gestellt hat – beantworte diese zuerst mit answer_question! Nur Zugübersicht, bei Timeout nur Status. Für Details, neue Helden oder nach Spielstandwechsel get_game_state aufrufen.',
      inputSchema: {
        timeoutSeconds: z
          .number()
          .min(1)
          .max(120)
          .default(45)
          .optional()
          .describe('Maximale Wartezeit in Sekunden (Standard: 45).'),
        mode: z
          .enum(['actions', 'rolls', 'any'])
          .default('actions')
          .optional()
          .describe(
            'Worauf gewartet wird: "actions" (alle aktiven Spieler oder neue Frage), "rolls" (alle offenen Würfelproben) oder "any" (sofort bei nächster Eingabe).'
          )
      }
    },
    async ({ timeoutSeconds = 45, mode = 'actions' } = {}) => {
      try {
        return jsonResult(turnResult(await adapter.waitForPlayers({ timeoutSeconds, mode }), mode));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'narrate',
    {
      title: 'Szene erzählen',
      description:
        'Aktualisiert die Szene auf dem gemeinsamen Bildschirm, liest sie optional per TTS vor und zeigt den Spielern optionale Aktionsvorschläge (suggestedOptions) an.',
      inputSchema: {
        ...revision,
        elapsed_minutes:z.number().nonnegative().optional(),
        map_actions:z.array(z.record(z.string(),z.unknown())).max(80).optional().describe('Weltaktionen entsprechend den Regeln der Spielleitung.'),
        title: z.string().min(1).describe('Kurzer, packender Szenentitel.'),
        recap: z.string().trim().max(900).optional().describe('Was bisher geschah. Fasse in 3–5 Sätzen die öffentliche Handlung bis hierher, wichtige Entscheidungen und das aktuelle Ziel zusammen. Keine privaten Informationen oder Spoiler.'),
        prologue: z.string().max(6000).optional().describe('Nur zum Abenteuerauftakt: ausführliche Vorgeschichte in Absätzen mit Atmosphäre, Orten und persönlichen Bezügen der Helden. Wird vor der aktuellen Situation vorgelesen.'),
        description: z
          .string()
          .min(1)
          .describe('Lebendige, prägnante Beschreibung für Bildschirm und TTS (ohne Markdown).'),
        mood: z.enum(MOODS).describe('Atmosphäre/Hintergrundstimmung der Szene.'),
        speak: z
          .boolean()
          .default(true)
          .optional()
          .describe('Ob der Text auf dem Bildschirm vorgelesen werden soll (Standard: true).'),
        clearActions: z
          .boolean()
          .default(true)
          .optional()
          .describe('Ob offene Spieleraktionen geleert und die Runde erhöht werden sollen (Standard: true).'),
        skipWaiting: z.boolean().optional().describe('Nur true, wenn die Gruppe ausdrücklich ohne die fehlenden Spieler weitermachen will. Sonst weglassen.'),
        status: z.enum(CAMPAIGN_STATUSES).optional().describe('Optionaler neuer Kampagnenstatus.'),
        suggestedOptions: z
          .array(z.string())
          .max(5)
          .optional()
          .describe('3–4 kurze, unverbindliche Handlungsoptionen als antipppbare Chips auf den Handys.'),
        notes: z.array(z.object({
          kind: z.enum(NOTE_KINDS),
          name: z.string().max(80),
          text: z.string().optional().describe('Aktueller Stand in 1–2 Sätzen, ersetzt den alten Text.'),
          status: z.enum(QUEST_STATUSES).optional().describe('Nur bei Quests.'),
          secret: z.string().optional().describe('Nur für den Spielleiter. Leer löscht das Geheimnis.')
        })).max(12).optional().describe('Kampagnenbuch: nur neue oder veränderte Quests, Figuren und Orte, die später noch zählen.'),
        illustrate: z.boolean().optional().describe('Neues Motiv bei wichtigem Szenenwechsel. Bei true danach Bild für artId generieren und mit attach_artwork übergeben.'),
        imageUrl: z
          .string()
          .optional()
          .describe('Optionale Bild-URL für die Szenengrafik auf dem Bildschirm (leerer String entfernt das Bild).')
      }
    },
    async (args) => {
      try {
        return jsonResult(narrateSummary(await adapter.narrate(args)));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'answer_question',
    {
      title: 'Spielerfrage beantworten',
      description:
        'Beantwortet eine unverbindliche Rückfrage eines Spielers (aus pendingQuestions), ohne laufende Spieleraktionen zu löschen oder die Runde zu erhöhen.',
      inputSchema: {
        questionId: z
          .string()
          .optional()
          .describe('ID der Frage (wenn weggelassen, wird die älteste offene Frage beantwortet).'),
        answer: z.string().min(1).describe('Private Antwort nur für den fragenden Spieler.'),
        suggestedOptions: z
          .array(z.string())
          .max(5)
          .optional()
          .describe('Private Handlungsoptionen nur für den Fragesteller.')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.answerQuestion(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'whisper_player',
    {
      title: 'Spieler zuflüstern',
      description:
        'Sendet eine private, geheime Nachricht direkt und ausschließlich an das Smartphone eines einzelnen Spielers.',
      inputSchema: {
        playerId: z.string().min(1).describe('ID des Zielspielers.'),
        text: z.string().min(1).describe('Geheimer Text für diesen Spieler.')
      }
    },
    async ({ playerId, text }) => {
      try {
        return jsonResult(await adapter.whisperPlayer({ playerId, text }));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'request_roll',
    {
      title: 'Würfelprobe oder Schadenswurf anfordern',
      description:
        'Fordert eine W20-Probe/Angriff/Rettungswurf (mit optionaler Fertigkeit & Übungsbonus) ODER einen beliebigen Schadens-/Heilungswurf (z. B. 1d8, 2d6, 1d12) vom Spieler an.',
      inputSchema: {
        playerId: z.string().min(1).describe('ID des Spielers.'),
        stat: z
          .enum(STATS)
          .optional()
          .describe('Optionales Attribut: STR, GES, KON, INT, WEI oder CHA (wird bei skill sonst automatisch ermittelt).'),
        skill: z
          .string()
          .optional()
          .describe('Optionale 5e-Fertigkeit (z. B. Wahrnehmung, Heimlichkeit, Überzeugen) – addiert Übungsbonus falls geübt.'),
        dice: z
          .string()
          .default('1d20')
          .optional()
          .describe('Würfelausdruck (Standard: "1d20"; für Schaden/Heilung z. B. "1d8", "2d6", "1d12", "1d4+2").'),
        dc: z
          .number()
          .int()
          .min(1)
          .max(35)
          .optional()
          .describe('Optionaler Schwierigkeitsgrad (SG / DC) bzw. Gegner-RK bei Angriffen.'),
        reason: z.string().min(1).describe('Kurzer Grund für den Wurf.'),
        advantage: z
          .enum(ADVANTAGES)
          .default('normal')
          .optional()
          .describe('Normal, Vorteil (advantage) oder Nachteil (disadvantage) bei W20-Würfen.'),
        rollType: z
          .enum(ROLL_TYPES)
          .default('check')
          .optional()
          .describe('Art des Wurfs: check, attack, save, damage oder heal.')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.requestRoll(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'update_player',
    {
      title: 'Spieler aktualisieren',
      description:
        'Ändert HP, Max-HP, RK (AC), Gold, Zauberplätze, XP, Backstory, Inventar oder Zustände eines Spielers.',
      inputSchema: {
        playerId: z.string().min(1).describe('ID des Spielers.'),
        hpDelta: z.number().optional().describe('Relative Änderung der HP (negativ = Schaden, positiv = Heilung).'),
        setHp: z.number().optional().describe('Setzt HP direkt auf diesen Wert.'),
        maxHp: z.number().positive().optional().describe('Setzt die maximalen HP.'),
        ac: z.number().int().positive().optional().describe('Setzt die Rüstungsklasse (RK / AC).'),
        goldDelta: z.number().optional().describe('Relative Änderung des Goldes.'),
        spellSlotDelta: z
          .number()
          .int()
          .optional()
          .describe('Relative Änderung der Zauberplätze (z. B. -1 beim Zaubern, +1 bei Erholung).'),
        xpDelta: z.number().int().optional().describe('Relative Änderung der XP.'),
        backstory: z.string().optional().describe('Aktualisiert die Hintergrundgeschichte.'),
        treasures: z.array(z.object({
          name:z.string().trim().min(1).max(80),description:z.string().trim().min(1).max(800),
          rarity:z.enum(['common','uncommon','rare','epic','legendary']).optional()
        })).max(8).optional().describe('Einmalige Fundstücke mit erzählerischer Wirkung. Bild über itemLore[].artId ergänzen.'),
        addItems: z.array(z.string()).optional().describe('Gegenstände, die dem Inventar hinzugefügt werden.'),
        removeItems: z.array(z.string()).optional().describe('Gegenstände, die aus dem Inventar entfernt werden.'),
        addConditions: z.array(z.string()).optional().describe('Zustände hinzufügen (z. B. Vergiftet, Gesegnet).'),
        removeConditions: z.array(z.string()).optional().describe('Zustände entfernen.')
      }
    },
    async (args) => {
      try {
        const player = await adapter.updatePlayer(args);
        const {id, name, hp, maxHp, ac, gold, spellSlots, xp, level, conditions, pendingLevelUp} = player;
        return jsonResult({id, name, hp, maxHp, ac, gold, spellSlots, xp, level, conditions, pendingLevelUp,
          itemLore:args.treasures ? player.itemLore?.filter(item => args.treasures.some(t => t.name === item.name)) : undefined,
          inventory:args.addItems || args.removeItems || args.treasures ? player.inventory : undefined,
          backstory:args.backstory !== undefined ? player.backstory : undefined});
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'award_xp',
    {
      title: 'Erfahrungspunkte (XP) vergeben',
      description:
        'Vergibt XP an einen bestimmten Helden oder an die gesamte Gruppe und schaltet bei Erreichen der Schwelle den Stufenaufstieg (Level-Up) frei.',
      inputSchema: {
        amount: z.number().int().positive().describe('Anzahl der Erfahrungspunkte (z. B. 25, 50, 100).'),
        playerId: z
          .string()
          .optional()
          .describe('Optionale Spieler-ID (weggelassen = XP für alle Helden der Gruppe).'),
        reason: z.string().optional().describe('Kurzer Grund (z. B. „Goblin-Hinterhalt besiegt“).')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.awardXp(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'rest_party',
    {
      title: 'Kurze oder lange Rast',
      description:
        'Lässt die Gruppe (oder einen einzelnen Helden) eine kurze Rast (teilweise HP-Heilung) oder lange Rast (volle HP, alle Zauberplätze, Zustände geheilt) einlegen.',
      inputSchema: {
        type: z.enum(['short', 'long']).describe('Art der Rast: "short" (Kurze Rast) oder "long" (Lange Rast).'),
        playerId: z.string().optional().describe('Optionale Spieler-ID (weggelassen = gesamte Gruppe).')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.restParty(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'manage_enemies',
    {
      title: 'Gegner verwalten',
      description:
        'Fügt Gegner hinzu, fügt ihnen Schaden zu, heilt sie, entfernt einzelne Gegner oder beendet den Kampf (clear).',
      inputSchema: {
        action: z.enum(ENEMY_ACTIONS).describe('Aktion: add, damage, heal, remove oder clear.'),
        kind:z.string().trim().min(1).max(80).optional().describe('Gemeinsamer Bestiariumsname bei add, z. B. Moorwolf für Moorwolf 1 und 2.'),
        enemyId: z.string().optional().describe('ID des Gegners (bei damage, heal, remove).'),
        name: z.string().optional().describe('Name des Gegners (bei add oder zur Suche).'),
        hp: z.number().optional().describe('Aktuelle HP (bei add).'),
        maxHp: z.number().optional().describe('Maximale HP (bei add).'),
        ac: z.number().optional().describe('Rüstungsklasse / RK (Standard: 12).'),
        description: z.string().optional().describe('Kurze Beschreibung des Gegners.'),
        delta: z.number().optional().describe('Schadens- oder Heilungsmenge (bei damage/heal).')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.manageEnemies(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'set_campaign',
    {
      title: 'Kampagne konfigurieren',
      description: 'Setzt Titel, Setting, Akt oder Status der aktuellen Kampagne.',
      inputSchema: {
        title: z.string().optional().describe('Titel der Kampagne.'),
        setting: z.string().optional().describe('Setting / Spielwelt.'),
        act: z.number().int().min(1).optional().describe('Aktuelle Akt-Nummer.'),
        status: z.enum(CAMPAIGN_STATUSES).optional().describe('Kampagnenstatus.')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.setCampaign(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'manage_shop',
    {
      title: 'Händler / Shop verwalten',
      description:
        'Öffnet oder schließt einen Händler-Shop (z. B. in einer Stadt oder zwischen Abenteuern). Spieler können bei offenem Shop direkt über ihr Handy Gegenstände kaufen.',
      inputSchema: {
        action: z.enum(['open', 'close']).describe('Shop öffnen ("open") oder schließen ("close").'),
        name: z.string().optional().describe('Name des Händlers (z. B. „Gundrens Schmiede“).'),
        greeting: z.string().optional().describe('Begrüßungstext des Händlers.'),
        customItems: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string(),
              category: z.enum(['trank', 'waffe', 'ruestung', 'ausruestung', 'magie']).optional(),
              price: z.number().positive(),
              description: z.string().optional(),
              acBonus: z.number().optional(),
              weapon: z
                .object({
                  name: z.string(),
                  dice: z.string(),
                  stat: z.string(),
                  type: z.string().optional()
                })
                .optional()
            })
          )
          .optional()
          .describe('Optionale eigene Warenliste (weggelassen = Standard-Katalog mit 14 D&D-Items).')
      }
    },
    async (args) => {
      try {
        return jsonResult(shopSummary(await adapter.manageShop(args), args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'record_chronicle',
    {
      title: 'Abenteuer in Chronik verewigen',
      description:
        'Speichert eine abgeschlossene Quest samt Zusammenfassung und besiegten Bossen dauerhaft in der Abenteuer-Chronik.',
      inputSchema: {
        title: z.string().optional().describe('Titel des Abenteuers (Standard: aktueller Kampagnentitel).'),
        setting: z.string().optional().describe('Optionales Setting.'),
        summary: z.string().min(1).describe('Knappe Zusammenfassung der Heldentaten.'),
        defeatedBosses: z
          .array(z.string())
          .optional()
          .describe('Liste besiegter Bosse oder wichtiger Gegner.')
      }
    },
    async (args) => {
      try {
        return jsonResult(await adapter.recordChronicle(args));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  if (adapter.resetGame) server.registerTool(
    'reset_game',
    {
      title: 'Spiel zurücksetzen',
      description:
        'Setzt die Sitzung zurück in die Lobby. Mit keepHeroes: true bleiben alle Helden inkl. Stufe, XP, Ausrüstung und Backstory erhalten (vollständig ausgeruht) für das nächste Abenteuer!',
      inputSchema: {
        keepHeroes: z
          .boolean()
          .default(false)
          .optional()
          .describe('Wenn true, bleiben alle Helden erhalten (Lange Rast) und nur Abenteuer/Szene/Gegner werden zurückgesetzt.')
      }
    },
    async ({ keepHeroes = false } = {}) => {
      try {
        const {ok} = await adapter.resetGame({ keepHeroes });
        return jsonResult({ok, keepHeroes});
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  const promptHandler = async () => ({
    description: 'Spielleiter-Leitfaden für D&D 5e Kompakt Couch-RPG',
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: GM_PROMPT_TEXT
        }
      }
    ]
  });

  server.registerPrompt(
    'dnd_5e_gm',
    {
      title: 'D&D 5e Kompakt Spielleiter-Anweisungen',
      description:
        'Deutsche Systemanweisungen für den KI-Spielleiter (D&D 5e Kompakt: 6 Attribute, Fertigkeiten, RK, W4–W20, Fragen/Optionen ohne Railroading, Backstory, XP/Level-Up & Rast).'
    },
    promptHandler
  );

  // Backwards-compatible alias
  server.registerPrompt(
    'dnd_lite_gm',
    {
      title: 'D&D 5e Kompakt Spielleiter-Anweisungen (Alias)',
      description: 'Kompatibilitäts-Alias für dnd_5e_gm.'
    },
    promptHandler
  );
}

export function createEngineAdapter(engine) {
  return {
    getGameState: () => engine.getTurnStateForGM({ art: true }),
    lookUp: ({ query }) => engine.lookUp(query),
    waitForPlayers: ({ timeoutSeconds = 45, mode = 'actions' }) =>
      engine.waitForPlayers({ timeoutMs: timeoutSeconds * 1000, mode }),
    prepareWorld: args => engine.prepareWorld(args),
    narrate: (args) => engine.narrate(args),
    answerQuestion: (args) => engine.answerQuestion(args),
    whisperPlayer: ({ playerId, text }) => engine.whisperPlayer(playerId, text),
    requestRoll: (args) => engine.requestRoll(args),
    updatePlayer: (args) => engine.updatePlayer(args),
    awardXp: (args) => engine.awardXp(args),
    restParty: (args) => engine.restParty(args),
    manageEnemies: (args) => engine.manageEnemies(args),
    manageShop: (args) => engine.manageShop(args),
    recordChronicle: (args) => engine.recordChronicle(args),
    setCampaign: (args) => engine.setCampaign(args),
    resetGame: ({ keepHeroes = false } = {}) => {
      engine.resetGame({ keepHeroes });
      return { ok: true, keepHeroes, state: engine.getFullStateForGM() };
    }
  };
}

function createGmAdapter(engine, limited) {
  const adapter = createEngineAdapter(engine);
  if (engine.change) {
    adapter.getGameState = async () => { await engine.refresh(); return engine.getTurnStateForGM({ art: true }); };
    adapter.lookUp = async ({ query }) => { await engine.refresh(); return engine.lookUp(query); };
    for (const key of Object.keys(adapter)) {
      if (!['getGameState', 'waitForPlayers', 'lookUp'].includes(key)) {
        adapter[key] = args => engine.change(game => createEngineAdapter(game)[key](args));
      }
    }
  }
  adapter.attachArtwork = (artId,file) => publishArt(engine,artId,file);
  if (limited) delete adapter.resetGame;
  return adapter;
}

export function createMcpServerForEngine(engine, limited = false, adventures = null) {
  const server = new McpServer(
    { name: 'dnd-5e-gm', version: '4.0.0' },
    { capabilities: { tools: {}, prompts: {} }, instructions: GM_PROMPT_TEXT }
  );
  if (adventures) registerForAdventures(server, engine, limited, adventures);
  else registerDndTools(server, createGmAdapter(engine, limited));
  return server;
}

// Several adventures can run at once. Each tool call names its adventure, and is refused
// when it is unclear which one is meant, so one game master cannot write into another story.
function registerForAdventures(server, main, limited, adventures) {
  const handlers = new Map();
  function handlersFor(engine) {
    if (!handlers.has(engine)) {
      const found = {};
      registerDndTools({
        registerTool: (name, _config, handler) => { found[name] = handler; },
        registerPrompt() {}
      }, createGmAdapter(engine, limited));
      handlers.set(engine, found);
    }
    return handlers.get(engine);
  }
  registerDndTools({
    registerPrompt: (...args) => server.registerPrompt(...args),
    registerTool: (name, config) => server.registerTool(name, {
      ...config,
      inputSchema: {
        ...config.inputSchema,
        adventure: z.string().optional().describe('ID des Abenteuers aus list_adventures. Nötig, sobald es mehrere gibt. Im ganzen Gespräch dieselbe verwenden.')
      }
    }, async ({ adventure, ...args }) => {
      try { return await handlersFor(await adventures.choose(adventure))[name](args); }
      catch (err) { return errorResult(err); }
    })
  }, createGmAdapter(main, limited));
  server.registerTool('list_adventures', {
    title: 'Abenteuer auflisten',
    annotations: { readOnlyHint: true, openWorldHint: false },
    description: 'Zeigt alle Abenteuer mit ID, Titel, Helden und Spielleitung. Frage nach, welches du leiten sollst, wenn es nicht klar ist.'
  }, async () => {
    try { return jsonResult(await adventures.overview()); }
    catch (err) { return errorResult(err); }
  });
}

/**
 * Mounts the Streamable HTTP MCP endpoint at /mcp on an Express app.
 * Supports both stateful session-based MCP clients and stateless one-shot requests.
 */
export function mountMcpServer(app, engine, getAdventures = () => null) {
  const sessions = new Map();

  app.post('/mcp', async (req, res) => {
    try {
      const sessionId = req.headers['mcp-session-id'];

      if (sessionId && typeof sessionId === 'string') {
        const entry = sessions.get(sessionId);
        if (!entry) {
          res.status(404).json({
            jsonrpc: '2.0',
            error: { code: -32000, message: 'MCP-Sitzung nicht gefunden.' },
            id: null
          });
          return;
        }
        await entry.transport.handleRequest(req, res, req.body);
        return;
      }

      if (!engine.change && isInitializeRequest(req.body)) {
        const mcpServer = createMcpServerForEngine(engine, false, getAdventures());
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => crypto.randomUUID(),
          onsessioninitialized: (sid) => {
            sessions.set(sid, { transport, server: mcpServer });
          }
        });

        transport.onclose = () => {
          if (transport.sessionId) {
            sessions.delete(transport.sessionId);
          }
        };

        await mcpServer.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      }

      // Stateless fallback for clients sending direct JSON-RPC calls without initialize/session
      const statelessServer = createMcpServerForEngine(engine, req.oauthGM, getAdventures());
      const statelessTransport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined
      });
      res.on('close', () => {
        statelessTransport.close().catch(() => {});
        statelessServer.close().catch(() => {});
      });
      await statelessServer.connect(statelessTransport);
      await statelessTransport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error('[MCP POST /mcp]', err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: err.message || 'Interner MCP-Fehler' },
          id: null
        });
      }
    }
  });

  app.get('/mcp', async (req, res) => {
    try {
      const sessionId = req.headers['mcp-session-id'];
      if (!sessionId || typeof sessionId !== 'string') {
        res.status(400).json({
          jsonrpc: '2.0',
          error: { code: -32000, message: 'Header mcp-session-id fehlt für GET /mcp.' },
          id: null
        });
        return;
      }
      const entry = sessions.get(sessionId);
      if (!entry) {
        res.status(404).json({
          jsonrpc: '2.0',
          error: { code: -32000, message: 'MCP-Sitzung nicht gefunden.' },
          id: null
        });
        return;
      }
      await entry.transport.handleRequest(req, res);
    } catch (err) {
      console.error('[MCP GET /mcp]', err);
      if (!res.headersSent) {
        res.status(500).end();
      }
    }
  });

  app.delete('/mcp', async (req, res) => {
    try {
      const sessionId = req.headers['mcp-session-id'];
      if (!sessionId || typeof sessionId !== 'string') {
        res.status(400).json({
          jsonrpc: '2.0',
          error: { code: -32000, message: 'Header mcp-session-id fehlt für DELETE /mcp.' },
          id: null
        });
        return;
      }
      const entry = sessions.get(sessionId);
      if (!entry) {
        res.status(404).json({
          jsonrpc: '2.0',
          error: { code: -32000, message: 'MCP-Sitzung nicht gefunden.' },
          id: null
        });
        return;
      }
      await entry.transport.handleRequest(req, res);
      sessions.delete(sessionId);
      await entry.server.close().catch(() => {});
    } catch (err) {
      console.error('[MCP DELETE /mcp]', err);
      if (!res.headersSent) {
        res.status(500).end();
      }
    }
  });

  return { sessions };
}
