import { z } from 'zod';

const text = z.string().trim().min(1).max(900);
const short = text.max(100);
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,89}$/);
const ids = z.array(id).max(50);
const texts = z.array(text).max(30);
const bool = z.boolean();
const coord = z.number().min(-1e9).max(1e9);
const points = z.array(z.array(coord).length(2)).min(1).max(160);
const weather = z.enum(['clear','fog','rain','storm','snow','cloudy']);
const minutes = z.number().min(0).max(1e9);
export const settings = z.strictObject({
  enabled:bool, shared:bool, style:z.enum(['parchment','ink']), labels:bool, markers:bool, fastTravel:bool
}).partial();

const entity = z.strictObject({
  id, name:short, kind:z.enum(['npc','faction']), description:text, motivation:text.optional(),
  relations:texts.optional(), goals:texts.optional(), memory:texts.optional(),
  alive:bool.optional(), known:bool.optional(), location_id:id.optional()
});
const quest = z.strictObject({
  id, title:short, description:text, kind:z.enum(['main','side','faction','personal','discovery','hidden','dynamic']),
  status:z.enum(['undiscovered','offered','active','deferred','completed','failed','abandoned']),
  goals:texts.optional(), clues:texts.optional(), hidden_goals:texts.optional(),
  locations:ids.optional(), dependencies:ids.optional(), participants:ids.optional(),
  prerequisites:texts.optional(), consequences:texts.optional(), rewards:texts.optional(),
  player_id:id.optional(), giver:id.optional()
});
const feature = z.strictObject({
  id, name:short, kind:short, description:text.optional(), shape:z.enum(['point','line','polygon']),
  points, level:z.enum(['macro','meso','micro']), plane:id.optional(), links:ids.optional(),
  hidden:bool.optional(), closed:bool.optional(), height:z.number().min(-500).max(10000).optional(),
  planned:bool.optional(), owner:id.optional()
});
const features = z.array(feature).max(160);
const world = z.strictObject({
  lore:z.string().trim().min(1).max(5000), secrets:texts.optional(), future:texts.optional(),
  entities:z.array(entity).max(70), quests:z.array(quest).max(50),
  minutes:minutes.optional(), weather:weather.optional()
});
const map = z.strictObject({start:id,features:features.min(1),visited:ids.optional()});
const expansion = z.strictObject({
  region:id, features, extensions:z.array(z.strictObject({id,points})).max(50).optional()
});
const summary = z.strictObject({summary:z.string().trim().min(1).max(3000),round:z.number().int().nonnegative()});
export const stages = {world,map,expansion,summary,settings};
export const WORLD_SCHEMAS = Object.fromEntries(Object.entries(stages).map(([stage,schema]) => {
  const { $schema, ...json } = z.toJSONSchema(schema,{target:'draft-7'});
  return [stage,json];
}));

const player_id = id.optional();
const effects = [
  z.strictObject({type:z.literal('update_location'),location_id:id,reason:text,
    changes:feature.pick({name:true,description:true,closed:true,owner:true,hidden:true,kind:true,points:true}).partial()}),
  z.strictObject({type:z.literal('update_entity'),entity_id:id,changes:entity.omit({id:true,memory:true}).partial(),
    remember:text.optional()}),
  z.strictObject({type:z.literal('update_quest'),quest_id:id,changes:quest.omit({id:true}).partial(),decision:text.optional()}),
  z.strictObject({type:z.literal('update_reputation'),entity_id:id,player_id,delta:z.number().int().min(-100).max(100),reason:text}),
  z.strictObject({type:z.literal('weather'),weather})
];
const event = z.strictObject({
  type:z.literal('schedule_event'), id, trigger_minutes:minutes,
  conditions:z.array(z.strictObject({entity_id:id,property:z.enum(['alive','known','location_id']),equals:z.union([bool,id])})).max(20).optional(),
  action:z.discriminatedUnion('type',effects)
});
const action = z.discriminatedUnion('type',[
  ...effects, event,
  z.strictObject({type:z.literal('move_player'),player_id:id,destination_id:id,fast:bool.optional()}),
  z.strictObject({type:z.literal('move_group'),destination_id:id,fast:bool.optional()}),
  z.strictObject({type:z.enum(['enter_location','leave_location']),player_id,destination_id:id}),
  z.strictObject({type:z.enum(['discover_location','reveal_object']),player_id,location_id:id}),
  z.strictObject({type:z.literal('perception'),player_id:id,light:bool.optional(),bonus:z.number().min(-80).max(80).optional()}),
  z.strictObject({type:z.literal('advance_time'),minutes}),
  z.strictObject({type:z.literal('create_rumor'),id,player_id,text,x:coord.optional(),y:coord.optional(),
    plane:id.optional(),radius:z.number().positive().max(100000).optional(),quest_id:id.optional()})
]);
export const turnSchema = z.object({map_actions:z.array(action).max(80).default([]),elapsed_minutes:minutes.default(0)});

export const WORLD_GUIDE = `Erfinde eine eigenständige offene Welt passend zu den Vorgaben und allen bisherigen Fakten. Keine Handlung vorwegnehmen. lore: Genre, Atmosphäre, Geschichte, zentraler Konflikt, Politik, Gesellschaft, Siedlungen und Ausgangslage. Fraktionen und NPCs mit Motivationen, Beziehungen und Zielen, secrets und mögliche Ereignisse in future. Stabile ASCII-IDs ohne Leerzeichen. known:true nur für öffentlich bekannte Personen/Fraktionen. Hauptquest frei ignorierbar, Nebenpfade und eigene Lösungen. Quests undiscovered bis bekannt, nur bekannte Inhalte in description/goals/clues, Rest in hidden_goals. giver/participants sind entity-IDs, locations später zu kartierende Orts-IDs. Keine persönlichen Inhalte ohne player_id. minutes seit Mitternacht Tag 1.`;
export const MAP_GUIDE = `Zeichne kompakte Vektoren passend zur Welt. Stabile ASCII-IDs, start ist ein zugänglicher Punkt. Bei laufendem Abenteuer liegt start am aktuellen Ort der Gruppe, visited nennt bereits bereiste Punkte in Reihenfolge vom ersten bis vor start, Innenräume nur über verlinkte Zugänge. Alle locations und location_id übernehmen. Macro (level macro: Reiche, Gebirge, Küsten, Flüsse) und meso (Orte, Wälder, Straßen, Gebäude) auf plane world. Micro (level micro: Räume, Wände, Türen, Treppen, Fenster, Gegenstände) auf eigener plane mit eindeutiger ID pro Innenraum. Verbinde Ein- und Ausgänge über links (Ziel-IDs). kind z.B. mountain, river, road, forest, building, wall, door, stairs, room, object. points sind [x,y], y nach Süden. Punkt genau ein Paar, Linie mindestens zwei, Polygon mindestens drei ohne Abschlusspunkt. Sichtweite draußen 80, drinnen 16. Innenräume gelten als beleuchtet, außer die Ebene enthält kind cave, dungeon, crypt oder tunnel. Schleusen, Wehre, Brücken, Furten, Mühlen und Anleger haben kind lock, weir, bridge, ford, mill oder dock und liegen exakt auf einem Stützpunkt ihres Flusses oder Ufers. Orte am Wasser liegen höchstens 35 davon entfernt. Geheimes hidden:true, Türen closed:true. Öffentlich unbedenkliche Namen und Beschreibungen. Grobe Pläne planned:true. Erweiterung mit neuer region-ID und nur neuen features. Bestehende Wege/Flüsse nur über extensions mit derselben ID und exakt dem End- oder Anfangspunkt als erstem Koordinatenpaar fortführen.`;
export const ACTION_GUIDE = `Keine Rundengrenze oder Beschleunigung. Sitzung, Weltzeit, Runde und Abenteuer getrennt halten. Hauptquest optional, Ende nur auf Gruppenwunsch. Strukturierte Fakten schlagen Rückblicke. Keine Geheimnisse im öffentlichen Text. Auch Würfelgründe, XP-Gründe, Gegner, Händler, Chronik und Ausrüstung sind öffentlich. Persönliche Informationen ausschließlich privat übermitteln. Für aktive Welt bei narrate elapsed_minutes (auch Bruchteile, alternativ advance_time mit minutes), map_actions als Liste. Je Aktion type und nur diese Felder:
move_player(player_id,destination_id), move_group(destination_id), optional fast:true nur bei erlaubter Schnellreise zu bekannten Zielen. enter_location/leave_location(destination_id,player_id?) nur über verlinkte Zugänge. discover_location/reveal_object(location_id,player_id?) erst nach Entdeckung. perception(player_id,light?,bonus?) bei Licht/Probe. update_location(location_id,reason,changes:{name?,description?,closed?,owner?,hidden?,kind?,points?}) nur bei plausiblen Änderungen. update_entity(entity_id,changes:{kind?:npc/faction,name?,description?,alive?,known?,location_id?,relations?,goals?,motivation?},remember?) nur bei Wissenstransfer. Neue Figuren und Fraktionen mit name, kind und description anlegen. known:true gibt Name und Beschreibung ausdrücklich öffentlich frei. update_reputation(entity_id,player_id?,delta,reason) nur bei Kenntnis, Ruf in Dialog, Zutritt, Handel, Hilfe, Angeboten und Feindschaft berücksichtigen. update_quest(quest_id,changes:{title?,description?,kind?,status?,goals?,clues?,locations?,hidden_goals?,player_id?,giver?,participants?,dependencies?,prerequisites?,consequences?,rewards?},decision?) erzeugt oder ändert, kind main/side/faction/personal/discovery/hidden/dynamic, status undiscovered/offered/active/deferred/completed/failed/abandoned, Listen außer Titel,Beschreibung,Art,Status,Spieler und Geber. decision und bekannte Ziele öffentlich für Berechtigte. create_rumor(id,text,player_id?,x?,y?,plane?,radius?,quest_id?) darf ungenau sein. weather(weather:clear/fog/rain/storm/snow/cloudy). schedule_event(id,trigger_minutes absolut,conditions?:[{entity_id,property:alive/known/location_id,equals}],action:eine update_* oder weather Aktion). Für neue Einträge eindeutige IDs vergeben, sonst nur vorhandene IDs verwenden. Entfernte Orte, Quests oder Personen mit look_up nachschlagen. Ohne Karte keine räumlichen Aktionen. Angebots- und Questentscheidungen im Journal festhalten.`;

