import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {Server} from 'socket.io';
import {io} from 'socket.io-client';
import {BlobPreconditionFailedError} from '@vercel/blob';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import {createMcpServerForEngine} from '../src/mcpServer.js';
import {GameEngine} from '../src/gameEngine.js';
import {CloudGame} from '../src/cloudGame.js';
import {serveRoom} from '../src/room.js';

const world = {stage:'world',data:{lore:'Eine Küste im Sturm',secrets:['Geheimarchiv'],entities:[],quests:[]}};
const map = {stage:'map',data:{start:'dock',features:[
  {id:'dock',name:'Fährhaus',points:[[0,0]],shape:'point',level:'meso',kind:'building'},
  {id:'pier',name:'Steg',points:[[12,0]],shape:'point',level:'meso',kind:'bridge'}
]}};
const scene = {title:'Die letzte Fähre',description:'Regen fällt.',mood:'city',elapsed_minutes:3,
  map_actions:[{type:'move_group',destination_id:'pier'}],request_id:'zug_1'};
const stamp = (game,input) => ({...input,world_revision:game.worldRevision});
function memoryStore() {
  let saved;
  return {
    async read(tag) { if (saved?.etag!==tag) return structuredClone(saved); },
    async write(data,tag) {
      if (saved?.etag!==tag) throw new BlobPreconditionFailedError();
      saved={etag:String(data.revision),data:structuredClone(data)};
      return saved.etag;
    }
  };
}

test('Persistente Phasen, atomare Szene, Neustart und alter Slot ohne Welt',t=>{
  const dir=mkdtempSync(join(tmpdir(),'camel-world-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const savePath=join(dir,'savegame.json');
  const open=()=>new GameEngine({savePath});
  const first=open();
  first.joinOrReconnectPlayer({name:'Kira',classId:'barbar'});
  clearTimeout(first._saveTimer);
  const old=first._buildSavePayload();
  for (const k of Object.keys(old)) if(k.startsWith('world')) delete old[k];
  old.version=3;
  writeFileSync(savePath,JSON.stringify(old));
  const game=open();
  assert.equal(game.world,null);
  game.saveToSlot('alt');
  game.prepareWorld(stamp(game,world));
  const resumed=open();
  assert.equal(resumed.world.stage,'world');
  assert.throws(()=>resumed.narrate(stamp(resumed,scene)),/Karte/);
  resumed.prepareWorld(stamp(resumed,map));
  assert.equal(resumed.getPublicState().world,null);
  const request=stamp(resumed,scene);
  const before=JSON.stringify(resumed.getPublicState());
  assert.throws(()=>resumed.narrate({...request,map_actions:[...scene.map_actions,{type:'move_group',destination_id:'unknown'}]}));
  assert.equal(JSON.stringify(resumed.getPublicState()),before);
  let emitted=0;
  resumed.on('narration',()=>{emitted++;assert.equal(JSON.parse(readFileSync(savePath)).world.minutes,483);});
  const write=resumed._writePayloadAtomic;
  resumed._writePayloadAtomic=()=>{throw new Error('Datenträger voll');};
  assert.throws(()=>resumed.narrate(request),/Datenträger/);
  assert.equal(JSON.stringify(resumed.getPublicState()),before);
  resumed._writePayloadAtomic=write;
  const entry=resumed.narrate(request);
  assert.equal(emitted,1);
  const restored=open();
  assert.equal(restored.world.heroes[0].location,'pier');
  assert.equal(restored.narrate(request).id,entry.id);
  assert.throws(()=>restored.narrate({...request,elapsed_minutes:9}),/anderen Inhalt/);
  assert.equal(restored.round,2);
  assert.equal(restored.world.minutes,483);
  restored.loadFromSlot('alt');
  assert.equal(restored.world,null);
  assert.equal(restored.getPublicState().world,null);
  assert.throws(()=>restored.narrate(request),/Weltstand/);
});

test('Zwei Cloud-Instanzen veröffentlichen bei Konkurrenz nur eine Weltänderung',async()=>{
  const store=memoryStore();
  const a=new CloudGame(store), b=new CloudGame(store);
  await a.change(g=>g.prepareWorld(world));
  await a.change(g=>g.prepareWorld(stamp(g,map)));
  await b.refresh();
  const request=stamp(a,scene);
  const results=await Promise.allSettled([a.change(g=>g.narrate(request)),
    b.change(g=>g.narrate({...request,request_id:'anderer_zug'}))]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.code,'STALE_WORLD');
  await a.refresh();
  assert.equal(a.world.minutes,483);
  assert.equal(a.narrationHistory.length,1);
});

test('MCP erzeugt eine Welt ohne Karte und veröffentlicht ein Journal',async t=>{
  const game=new GameEngine({enablePersistence:false});
  const server=createMcpServerForEngine(game);
  const client=new Client({name:'world-test',version:'1'});
  const [a,b]=InMemoryTransport.createLinkedPair();
  await server.connect(a); await client.connect(b);
  t.after(async()=>{await client.close();await server.close();});
  async function call(name,args){
    const res=await client.callTool({name,arguments:args});
    assert.ok(!res.isError,res.content[0].text);
    return JSON.parse(res.content[0].text);
  }
  const state=await call('get_game_state',{});
  const prepared=await call('prepare_world',{...world,world_revision:state.worldRevision,
    data:{...world.data,settings:{enabled:false}}});
  assert.equal(prepared.stage,'ready');
  await call('narrate',{...scene,world_revision:prepared.worldRevision,
    map_actions:[{type:'update_quest',quest_id:'ship',changes:{title:'Schiff',kind:'side',description:'Fähre suchen',status:'active'}}]});
  assert.equal(game.getPublicState().world.quests[0].title,'Schiff');
  assert.doesNotMatch(JSON.stringify(game.getPublicState()),/Geheimarchiv/);
});

test('Cloud erkennt das letzte getrennte Gerät auch wenn das neuere zuerst geht',async t=>{
  const http=createServer();
  const sockets=new Server(http);
  const engine=new CloudGame(memoryStore());
  const room=sockets.of('/');
  serveRoom({io:room,engine,cloud:true,guards:[],privateRoom:false,isPinValid:()=>true,timingSafeMatch:(a,b)=>a===b});
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
  const connect=()=>io('http://127.0.0.1:'+http.address().port,{transports:['websocket'],forceNew:true,auth:{worldCache:true}});
  const first=connect(),second=connect();
  t.after(()=>{first.close();second.close();sockets.close();});
  const join=await first.emitWithAck('player:join',{name:'Anna',classId:'barbar'});
  const playerId=join.player.id;
  assert.ok((await second.emitWithAck('player:reconnect',{playerId,heroKey:join.heroKey})).ok);
  async function close(client) {
    const gone=new Promise(resolve=>room.sockets.get(client.id).once('disconnect',resolve));
    client.close();
    await gone;
    await engine.queue;
  }
  await close(second);
  assert.equal(engine.players.get(playerId).connected,true);
  await close(first);
  assert.equal(engine.players.get(playerId).connected,false);
  assert.equal(engine.data.owners[playerId],undefined);
});

test('Echte Socket-Verbindungen trennen Helden, Bildschirm und Leitung auch nach Verbindungsabbruch',async t=>{
  const http=createServer();
  const sockets=new Server(http);
  const engine=new GameEngine({enablePersistence:false});
  serveRoom({io:sockets.of('/'),engine,cloud:false,guards:[],privateRoom:false,isPinValid:()=>true,timingSafeMatch:(a,b)=>a===b});
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
  const clients=[];
  t.after(()=>{for(const socket of clients) socket.close();sockets.close();});
  const connect=(worldCache=true)=>{
    const s=io('http://127.0.0.1:'+http.address().port,{transports:['websocket'],forceNew:true,auth:{worldCache}});
    clients.push(s);return s;
  };
  const host=connect(),peer=connect();
  // A page from before the update drops unknown fields, so it must not get locked out.
  const outdated=connect(false);
  const guest=await outdated.emitWithAck('player:join',{name:'Alt',classId:'barbar'});
  assert.equal(guest.heroKey,undefined);
  assert.equal((await connect(false).emitWithAck('player:reconnect',{playerId:guest.player.id})).ok,true);
  engine.removePlayer(guest.player.id);
  const join=await host.emitWithAck('player:join',{name:'Anna',classId:'barbar'});
  const playerId=join.player.id;
  assert.ok(join.heroKey);
  assert.equal((await peer.emitWithAck('player:reconnect',{playerId})).ok,false);
  assert.equal((await peer.emitWithAck('player:join',{playerId,name:'Fremd'})).ok,false);
  const other=await peer.emitWithAck('player:join',{name:'Odo',classId:'barbar'});
  const {leaseId}=await host.emitWithAck('gm:claim',{provider:'custom'});
  const call=(name,args)=>host.emitWithAck('gm:tool',{name,args,leaseId,world_revision:engine.worldRevision});
  assert.equal((await call('prepare_world',world)).ok,true);
  assert.equal((await call('prepare_world',map)).ok,true);
  const published=await call('narrate',{...scene,map_actions:[{type:'create_rumor',id:'book',player_id:playerId,text:'Versteckte Urkunde'}]});
  assert.ok(published.ok,published.error);
  for (const view of [engine.getPublicState(),engine.getPlayerState(other.player.id)]) {
    assert.doesNotMatch(JSON.stringify(view),/Versteckte Urkunde|Geheimarchiv|resumeHashes/);
  }
  assert.equal((await peer.emitWithAck('gm:state',{leaseId})).ok,false);
  assert.equal((await call('prepare_world',{stage:'leadership',data:{player_id:null}})).ok,false);
  const gone=new Promise(resolve=>engine.once('player_connection_changed',resolve));
  host.disconnect();await gone;
  assert.equal((await peer.emitWithAck('gm:claim',{})).ok,false);
  const back=await connect().emitWithAck('player:reconnect',{playerId,heroKey:join.heroKey});
  assert.match(JSON.stringify(back.state.world),/Versteckte Urkunde/);
  assert.doesNotMatch(JSON.stringify(back.state),/Geheimarchiv/);
  engine.prepareWorld(stamp(engine,{stage:'leadership',data:{player_id:null}}));
  assert.equal((await peer.emitWithAck('gm:claim',{})).ok,false);
  engine.prepareWorld(stamp(engine,{stage:'leadership',data:{player_id:other.player.id}}));
  assert.equal((await peer.emitWithAck('gm:claim',{})).ok,true);
});

test('Große Karten laden nur bekannte Ausschnitte. Weites Zoomen verrät keine Geheimnisse.',async()=>{
  const {atlasSnapshot,viewport}=await import('../src/world/viewport.js');
  const g=new GameEngine({enablePersistence:false});
  const p=g.joinOrReconnectPlayer({name:'Lena',classId:'barbar'});
  g.prepareWorld(world);
  const road={id:'road',name:'Landstraße',kind:'road',level:'meso',shape:'line',
    points:Array.from({length:140},(_,i)=>[i-70,8])};
  const secret={...map.data.features[0],id:'secret',name:'Privat',hidden:true,points:[[3,3]]};
  const far={...secret,id:'far',hidden:false,name:'Unerforscht',points:[[500,300]]};
  g.prepareWorld(stamp(g,{stage:'map',data:{start:'dock',features:[...map.data.features,road,far,secret]}}));
  g.narrate(stamp(g,{...scene,map_actions:[{type:'reveal_object',location_id:'secret',player_id:p.id}]}));
  const result=atlasSnapshot(g.getPlayerState(p.id),g.worldRevision);
  assert.equal(result.world.viewport,g.worldRevision);
  assert.equal(result.world.visibility.length,0);
  assert.equal(result.world.features.find(f=>f.id==='road').points.length,1);
  const query={id:g.world.id,revision:g.worldRevision,plane:'world',x:0,y:0,radius:10000};
  const own=viewport(g,p.id,query);
  assert.ok(own.features.find(f=>f.id==='road').points.length>120);
  assert.match(JSON.stringify(own),/Privat/);
  assert.doesNotMatch(JSON.stringify(own),/Unerforscht/);
  assert.doesNotMatch(JSON.stringify(viewport(g,null,query)),/Privat|Unerforscht/);
  assert.equal(viewport(g,p.id,{...query,x:500,radius:10}).features.length,0);
  assert.ok(viewport(g,p.id,{...query,revision:'alt'}).error);
  assert.equal(g.round,2);
});

test('Externe Leitung, langlebige Fraktionen, Rückfragen und Aktionskorrekturen',async()=>{
  const g=new GameEngine({enablePersistence:false});
  const p=g.joinOrReconnectPlayer({name:'Lena',classId:'barbar'});
  g.prepareWorld({...world,data:{...world.data,settings:{enabled:false}}});
  assert.equal(g.getGmHostInfo().playerId,null);
  g.prepareWorld(stamp(g,{stage:'leadership',data:{player_id:p.id}}));
  assert.equal(g.getGmHostInfo().playerId,p.id);
  g.narrate(stamp(g,{...scene,map_actions:[{type:'update_entity',entity_id:'fleet',
    changes:{kind:'faction',name:'Flutwache',known:true,description:'Patrouille'},remember:'Heimathafen'}]}));
  assert.equal((await g.lookUp('Flutwache')).results[0].kind,'faction');
  assert.doesNotMatch(JSON.stringify(g.getPublicState()),/Heimathafen/);
  g.submitAction(p.id,'Abseilen');
  const request = stamp(g,{...scene,request_id:'zug2',map_actions:[]});
  g.askQuestion(p.id,'Wie hoch?');
  assert.throws(()=>g.narrate(request),/Rückfrage/);
  g.answerQuestion({answer:'Drei Meter'});
  g.submitAction(p.id,'Warten');
  assert.throws(()=>g.narrate(request),/Weltstand/);
  assert.equal(g.round,2);
  assert.equal(g.players.get(p.id).pendingAction,'Warten');
});

test('Ein später eintreffender Zug darf keine Kopie eines Spielstands verändern',async()=>{
  const g=new CloudGame(memoryStore());
  await g.change(game=>game.prepareWorld(world));
  await g.change(game=>game.prepareWorld(stamp(game,map)));
  const stale=stamp(g,scene);
  await g.change(game=>game.saveToSlot('Kopie'));
  await g.change(game=>game.loadFromSlot('Kopie'));
  await assert.rejects(g.change(game=>game.narrate(stale)),/Weltstand/);
  assert.equal(g.round,1);
});
