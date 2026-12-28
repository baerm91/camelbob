import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/gameEngine.js';
import { restoreWorld, worldContext, worldView } from '../src/world.js';

const prepare = (g,stage,data) => g.prepareWorld({stage,data,world_revision:g.worldRevision});
const play = (g,map_actions=[],elapsed_minutes=0,extra={}) => g.narrate({
  title:'Morgen',description:'Was tut ihr?',skipWaiting:true,world_revision:g.worldRevision,map_actions,elapsed_minutes,...extra
});
const point = (id,x,y,extra={}) => ({id,kind:'town',level:'meso',name:id,shape:'point',points:[[x,y]],...extra});
const line = (id,kind,points,extra={}) => ({id,kind,level:'meso',name:id,shape:'line',points,...extra});
const move = (player_id,destination_id) => ({type:'move_player',player_id,destination_id});
const group = destination_id => ({type:'move_group',destination_id});
const location = (location_id,name) => ({type:'update_location',location_id,reason:'Sturm',changes:{name}});
const features = [
  point('hafen',0,0,{links:['stube']}),point('tal',350,0),point('berg',700,0),point('geheimnis',2,1,{hidden:true}),
  point('stube',0,0,{plane:'haus',level:'micro',links:['hafen','tal']}),
  point('truhe',3,0,{plane:'haus',level:'micro'}),
  line('tuer','door',[[1,-4],[1,4]],{plane:'haus',level:'micro',closed:true}),
  line('fluss','river',[[-555,4],[555,4]]),
  line('weg','road',[[0,2],[8,2],[9,40]]),
  {id:'wald',kind:'forest',name:'Wald',level:'macro',shape:'polygon',points:[[-100,10],[100,10],[100,300],[-100,300]]}
];

function setup({enabled=true,shared=false,ready=true}={}) {
  const g = new GameEngine({enablePersistence:false});
  for (const id of ['lia','jon']) g.joinOrReconnectPlayer({playerId:id,name:id,classId:'magier'});
  prepare(g,'world',{settings:{enabled,shared},lore:'Nur die Leitung',secrets:['Ursprung'],entities:[
    {id:'ulf',kind:'npc',name:'Ulf',description:'Hüter',known:true,motivation:'Umsturz'}
  ],quests:[
    {id:'tor',kind:'main',title:'Tor',description:'Öffnet es',status:'offered',locations:['tal'],giver:'ulf',hidden_goals:['Krone']},
    {id:'hut',kind:'personal',player_id:'lia',title:'Hut',description:'Suchen',status:'active'},
    {id:'hort',kind:'hidden',title:'Hort',description:'Versteck',status:'undiscovered'}
  ]});
  if (enabled && ready) prepare(g,'map',{start:'hafen',features});
  if (ready) play(g);
  return g;
}

test('Unterbrochene Generierung, falsche Geometrie, verborgener Prolog und keine zusätzliche Runde',()=>{
  const g = setup({ready:false});
  const round = g.round;
  assert.equal(worldView(g),null);
  assert.throws(()=>play(g),/Karte/);
  assert.throws(()=>prepare(g,'map',{start:'hafen',features:[...features,line('kaputt','road',[[1,2]])]}),/Geometrie/);
  assert.equal(g.world.stage,'world');
  assert.equal(g.world.lore,'Nur die Leitung');
  prepare(g,'map',{start:'hafen',features});
  assert.equal(g.round,round);
  assert.equal(worldView(g),null);
  play(g);
  assert.equal(g.round,round+1);
  assert.throws(()=>prepare(g,'world',{}),/bereits/);
  assert.throws(()=>restoreWorld({version:2}),/Version/i);
  assert.equal(restoreWorld(undefined),null);
});

test('Karte für ein laufendes Abenteuer kennt den bisherigen Weg, ohne Runde oder Zeit zu verbrauchen',()=>{
  const g = setup({ready:false});
  const round = g.round;
  g.world.weather = 'fog';
  const {minutes} = g.world;
  assert.throws(()=>prepare(g,'map',{start:'tal',visited:['geheimnis'],features}),/zugängliche/);
  assert.throws(()=>prepare(g,'map',{start:'tal',visited:['hafen','truhe'],features}),/Übergang/);
  assert.equal(g.world.stage,'world');
  prepare(g,'map',{start:'berg',visited:['hafen','stube','tal'],features});
  assert.equal(g.round,round);
  assert.deepEqual([g.world.minutes,g.world.weather,g.world.start,g.world.chronicle.length],[minutes,'fog','berg',0]);
  assert.equal(g.world.visited,undefined);
  play(g);
  for (const view of [worldView(g),worldView(g,'lia')]) {
    const seen = id=>view.features.find(f=>f.id===id);
    assert.ok(seen('hafen') && seen('stube') && seen('tal'));
    assert.equal(seen('hafen').visible,false);
    assert.equal(seen('berg').visible,true);
    assert.equal(seen('geheimnis'),undefined);
    assert.ok(view.heroes.every(h=>h.x===700));
  }
});

test('Keine Geheimnisse oder verdeckten Koordinaten im öffentlichen und individuellen Zustand',()=>{
  const g = setup();
  const view = worldView(g);
  assert.doesNotMatch(JSON.stringify(view),/Umsturz|Ursprung|Krone|Hort|Hut|geheimnis|stube|tal|555,4/);
  assert.equal(worldView(g,'lia').quests.length,2);
  assert.equal(worldView(g,'jon').quests.length,1);
  for (const f of view.features) for (const [x,y] of f.points) assert.ok(Math.hypot(x,y)<100);
  play(g,[{type:'reveal_object',location_id:'geheimnis',player_id:'lia'},
    {type:'create_rumor',id:'r',player_id:'lia',text:'Falschmeldung',x:200,y:300,radius:100}]);
  for (const view of [worldView(g),worldView(g,'jon')]) assert.doesNotMatch(JSON.stringify(view),/geheimnis|Falschmeldung/);
  assert.match(JSON.stringify(worldView(g,'lia')),/geheimnis/);
  assert.equal(worldView(g,'lia').rumors.length,1);
});

test('Gruppe trennt sich, erinnert alte Daten und vereint sich mit aktualisiertem Wissen',()=>{
  const g = setup();
  play(g,[move('lia','tal'),move('jon','berg')]);
  assert.equal(worldView(g,'jon').heroes.length,1);
  assert.equal(worldView(g,'lia').quests[0].locations[0],'tal');
  assert.doesNotMatch(JSON.stringify(worldView(g)),/tal|berg/);
  play(g,[location('hafen','Ruine')]);
  const home = () => worldView(g,'lia').features.find(f=>f.id==='hafen');
  assert.equal(home().name,'hafen');
  assert.equal(home().visible,false);
  play(g,[group('hafen')]);
  assert.equal(home().name,'Ruine');
  assert.equal(home().visible,true);
  assert.equal(worldView(g).heroes.length,2);
  prepare(g,'settings',{shared:true});
  play(g,[move('lia','tal')]);
  assert.ok(worldView(g,'jon').features.some(f=>f.id==='tal' && f.visible));
});

test('Innenraum mit zwei Zugängen, geschlossener Tür und freier Sicht nach Öffnung',()=>{
  const g = setup();
  assert.throws(()=>play(g,[group('stube')]),/Ebenenwechsel/);
  play(g,[{type:'enter_location',destination_id:'stube'}]);
  assert.ok(!worldView(g,'lia').features.some(f=>f.id==='truhe'));
  play(g,[{type:'update_location',location_id:'tuer',reason:'Schlüssel',changes:{closed:false}}]);
  assert.ok(worldView(g,'lia').features.some(f=>f.id==='truhe'));
  play(g,[{type:'leave_location',destination_id:'tal'}]);
  assert.equal(worldView(g,'lia').heroes[0].x,350);
});

test('Erweiterung mit exakten Anschlüssen und einmaliger Generierung ohne Rundenverbrauch',()=>{
  const g = setup();
  const round = g.round;
  const data = {region:'delta',features:[point('see',1200,20)],extensions:[
    {id:'fluss',points:[[555,4],[1200,20]]},{id:'weg',points:[[0,2],[-200,20]]}
  ]};
  assert.throws(()=>prepare(g,'expansion',{...data,extensions:[{id:'fluss',points:[[4,4],[8,8]]}]}),/Anschluss/);
  prepare(g,'expansion',data);
  assert.throws(()=>prepare(g,'expansion',data),/bereits/);
  assert.equal(g.round,round);
  assert.deepEqual(g.world.features.find(f=>f.id==='fluss').points.at(-1),[1200,20]);
  assert.deepEqual(g.world.features.find(f=>f.id==='weg').points[0],[-200,20]);
  play(g,[group('see')]);
  assert.ok(worldView(g).features.some(f=>f.id==='see'));
});

test('Parallele Quests, unbekannter Ausgang, Tod, Ruf und Ereignisse nur bei Zeitfortschritt',()=>{
  const g = setup({enabled:false});
  assert.equal(worldView(g).features.length,0);
  play(g,[
    {type:'update_quest',quest_id:'tor',changes:{status:'completed'},decision:'Schlichtung statt Kampf'},
    {type:'update_quest',quest_id:'neu',changes:{kind:'dynamic',status:'active',title:'Erbe',description:'Finde den Erben'}},
    {type:'update_reputation',entity_id:'ulf',delta:5,player_id:'lia',reason:'Rettung'},
    {type:'schedule_event',id:'tot',trigger_minutes:500,conditions:[{entity_id:'ulf',property:'alive',equals:true}],
      action:{type:'update_entity',entity_id:'ulf',changes:{alive:false}}}
  ]);
  assert.equal(g.world.entities[0].alive,true);
  assert.equal(worldView(g,'lia').entities[0].reputation,5);
  assert.equal(worldView(g).entities[0].reputation,0);
  play(g,[],20);
  assert.equal(g.world.entities[0].alive,false);
  assert.equal(g.world.events[0].status,'done');
  assert.equal(worldView(g).quests[0].history[0],'Schlichtung statt Kampf');
  assert.notEqual(g.campaign.status,'ended');
  assert.throws(()=>play(g,[group('tal')]),/deaktiviert/);
  prepare(g,'settings',{enabled:true});
  prepare(g,'map',{start:'hafen',features});
  assert.ok(worldView(g).features.length);
});

test('Ungültige Folgeaktion rollt alles zurück, Netzwerk-Retry und veraltete Antworten verbrauchen keine Runde',()=>{
  const g = setup();
  const before = JSON.stringify(g._buildSavePayload().world);
  assert.throws(()=>play(g,[group('tal'),move('jon','unknown')]),/Unbekannte/);
  assert.equal(JSON.stringify(g.world),before);
  const old = g.worldRevision;
  const request = {world_revision:old,request_id:'retry1'};
  play(g,[group('tal')],3,request);
  play(g,[group('tal')],3,request);
  assert.equal(g.world.minutes,483);
  assert.throws(()=>play(g,[],3,{world_revision:old}),/Weltstand/);
  assert.throws(()=>play(g,[{type:'unknown'}]));
  assert.throws(()=>play(g,[{type:'weather',weather:'rain',apiKey:'x'}]));
});

test('125 simulierte Runden mit kompakter Chronik, gespeichertem Stand und Wiedereinstieg',()=>{
  const g = setup();
  for(let i=0;i<125;i++) {
    play(g,[group(i%2?'tal':'hafen')],.5);
    const {chapter} = worldContext(g);
    if (chapter) prepare(g,'summary',{summary:'Bis hier',round:chapter.at(-1).round});
  }
  assert.ok(g.world.summaryRound>=110);
  assert.equal(g.world.minutes,542.5);
  const saved = JSON.parse(JSON.stringify(g._buildSavePayload()));
  const loaded = new GameEngine({enablePersistence:false});
  loaded._restoreWorld(saved);
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.world)),saved.world);
  assert.ok(worldContext(g).recent.length<=6);
  assert.ok(g.world.heroes[0].explored.length<=2);
  g.leavePlayer('jon');
  assert.equal(worldView(g).heroes.length,1);
  g.joinOrReconnectPlayer({playerId:'jon',name:'Jon',classId:'magier'});
  assert.equal(worldView(g,'jon').heroes.length,2);
});

test('Auch Gruppensicht verbirgt privaten Standort, Sichtkegel, Weg und fremdes Wissen',()=>{
  const g = setup({shared:true});
  play(g,[{type:'discover_location',player_id:'lia',location_id:'geheimnis'},move('lia','geheimnis')]);
  for (const view of [worldView(g),worldView(g,'jon')]) {
    assert.equal(view.heroes.some(h=>h.id==='lia'),false);
    assert.equal(view.visibility.length,1);
    assert.ok(!JSON.stringify(view).includes('geheimnis'));
  }
  play(g,[move('lia','tal')]);
  for (const view of [worldView(g),worldView(g,'jon')])
    assert.ok(!view.trails.flatMap(t=>t.points).some(([x,y])=>x===2 && y===1));
  assert.equal(worldView(g,'lia').features.some(f=>f.id==='geheimnis'),true);
});

test('Versetzte NPC-Änderung wird erst am Schauplatz bekannt, nicht am anderen Ende der Welt',()=>{
  const g = setup();
  play(g,[move('lia','tal'),{type:'schedule_event',id:'wache',trigger_minutes:500,action:{
    type:'update_entity',entity_id:'ulf',changes:{location_id:'tal',description:'Verwundet'}
  }}],20);
  assert.equal(worldView(g,'lia').entities[0].description,'Verwundet');
  assert.equal(worldView(g,'jon').entities[0].description,'Hüter');
  assert.equal(worldView(g).entities[0].description,'Hüter');
  play(g,[group('tal')]);
  assert.equal(worldView(g).entities[0].description,'Verwundet');
});

test('Erweiterung bleibt unmittelbar im Kontext trotz vieler näherer Orte',()=>{
  const g = setup();
  prepare(g,'expansion',{region:'stadt',features:Array.from({length:42},(_,i)=>point('haus'+i,3+i,0))});
  play(g);
  prepare(g,'expansion',{region:'wueste',features:[point('oase',4000,0)]});
  assert.equal(worldContext(g).features[0].id,'oase');
  play(g,[group('oase')]);
  assert.equal(worldView(g).heroes[0].x,4000);
});

test('Zeit, Nebel, Licht und Wahrnehmung verändern das Sichtfeld ohne verdeckte Orte freizugeben',()=>{
  const g = setup();
  const radius = () => worldView(g,'lia').visibility.find(f=>f.visible).radius;
  const day = radius();
  play(g,[],720);
  const night = radius();
  assert.ok(night<day);
  play(g,[{type:'perception',player_id:'lia',light:true,bonus:10}]);
  const bright = radius();
  assert.ok(bright>night);
  play(g,[{type:'weather',weather:'fog'}]);
  assert.ok(radius()<bright);
  assert.doesNotMatch(JSON.stringify(worldView(g,'lia')),/geheimnis/);
});

test('Vom Dorf aus bleiben Fluss und Schleuse auch im Nebel sichtbar, ohne eine Runde zu verbrauchen',()=>{
  const g = setup({ready:false});
  prepare(g,'map',{start:'hafen',features:[...features,line('strom','river',[[38,-60],[38,-12],[32,45]]),
    {...line('schleuse','lock',[[38,-12]]),shape:'point'}]});
  play(g,[{type:'weather',weather:'fog'}]);
  const {round} = g;
  prepare(g,'settings',{enabled:true});
  assert.equal(g.round,round);
  const seen = worldView(g,'lia').features.filter(f=>f.visible).map(f=>f.id);
  assert.ok(seen.includes('strom') && seen.includes('schleuse'));
});

test('Bedingte Ereignisse warten, bei neuer Belegung blockierte Effekte halten die Weltzeit nicht an',()=>{
  const g = setup();
  play(g,[
    {type:'schedule_event',id:'wetter',trigger_minutes:481,conditions:[{entity_id:'ulf',property:'alive',equals:false}],
      action:{type:'weather',weather:'rain'}},
    {type:'schedule_event',id:'umzug',trigger_minutes:481,
      action:{type:'update_location',location_id:'tal',changes:{points:[[390,0]]},reason:'Lagerverlegung'}},
    group('tal')
  ],2);
  assert.equal(g.world.weather,'clear');
  assert.equal(g.world.minutes,482);
  assert.equal(g.world.events[1].status,'pending');
  assert.match(g.world.events[1].blocked,/verlassen/);
  play(g,[group('hafen'),{type:'update_entity',entity_id:'ulf',changes:{alive:false}}],1);
  assert.equal(g.world.weather,'rain');
  assert.ok(g.world.events.every(e=>e.status==='done'));
  assert.equal(worldView(g).features.find(f=>f.id==='tal').points[0][0],350);
  play(g,[group('tal')]);
  assert.equal(worldView(g).features.find(f=>f.id==='tal').points[0][0],390);
});

test('Keine isolierten Innenräume, kein Vorgriff auf den Prolog über set_campaign',()=>{
  const g = setup({ready:false});
  assert.throws(()=>prepare(g,'map',{start:'hafen',features:[...features,point('loch',0,0,{level:'micro',plane:'insel'})]}),/Zugang/);
  prepare(g,'map',{start:'hafen',features});
  g.setCampaign({status:'exploring'});
  assert.equal(worldView(g,'lia'),null);
  play(g);
  assert.ok(worldView(g,'lia'));
});

test('Bewohnte Räume sind hell und trocken, Höhlen bleiben dunkel',()=>{
  const radius = (kind,weather) => {
    const g = setup({ready:false});
    prepare(g,'map',{start:'hafen',features:[...features,point('ecke',90,90,{plane:'haus',level:'micro',kind})]});
    play(g,[{type:'enter_location',destination_id:'stube'},{type:'weather',weather}]);
    const h = g.world.heroes[0];
    const field = h.explored[h.current_visibility[0]];
    return Math.max(...(field.points || [[field.radius,0]]).map(([x,y])=>Math.hypot(x,y)));
  };
  assert.equal(radius('object','storm'),radius('object','clear'));
  assert.ok(radius('cave','clear') < radius('object','clear')*.5);
});
