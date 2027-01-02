import test from 'node:test';
import assert from 'node:assert/strict';
import {GameEngine} from '../src/gameEngine.js';
import {gallery,saveLook} from '../src/appearance.js';
import '../public/roles.js';

const {sceneCast,describe,illustrate}=globalThis.CamelbobRoles;
const image='/api/art/'+'a'.repeat(64)+'.jpg';
const gameWithHero=()=>{
  const game=new GameEngine({enablePersistence:false});
  const p=game.joinOrReconnectPlayer({name:'Lina',classId:'barbar',raceId:'mensch'});
  return {game,p,id:p.id,slot:'default'};
};

test('Confirmed references survive continuations, expire on full reset and reject stale edits',()=>{
  const {game,p,id,slot}=gameWithHero();
  saveLook(game,id,{id,slot,face:' Nase ',other:'ignored'},image);
  assert.throws(()=>saveLook(game,id,{slot,id}));
  saveLook(game,id,{id,slot,face:'Nase',changes:'Narbe',revision:p.appearance.revision,keep:true});
  assert.equal(p.appearance.history[0].face,'Nase');
  assert.equal(p.appearance.image,image);
  assert.equal(p.appearance.other,undefined);
  assert.throws(()=>saveLook(game,id,{id:'new',slot,name:'Bär'}));
  game.gmHost={playerId:id,leaseId:'lease'};
  saveLook(game,id,{slot,id:'new',name:'Bär',leaseId:'lease',style:'Gouache',previousStyle:''});
  game.resetGame({keepHeroes:true});
  const saved=game._buildSavePayload();
  assert.equal(saved.visuals.style,'Gouache');
  assert.equal(saved.players[0].appearance.image,image);
  game.resetGame();
  assert.equal(game.visuals,undefined);
});

test('Unique room images, no external URLs or private context in cast',()=>{
  const {game,p,id,slot}=gameWithHero();
  game.narrationHistory=[{title:'Tor',imageUrl:image,description:'Lina geht.'},{imageUrl:image},{imageUrl:'https://example.invalid/a'}];
  assert.deepEqual(gallery(game),[{title:'Tor',image}]);
  p.equipped.weapon='Axt';
  saveLook(game,id,{id,slot,face:'Sommersprossen'},image);
  const state=game.getPlayerState(id);
  state.party.push({name:'Absent',paused:true});
  state.party[0].secret='secret';
  state.visuals={cast:[{name:'Wolf'},{name:'Bär'}]};
  const cast=sceneCast(state,{description:'Ein Bär.'});
  assert.deepEqual(cast.heroes.map(h=>h.name),['Lina','Bär']);
  assert.equal(cast.heroes[0].appearance.weapon,'Axt');
  assert.doesNotMatch(JSON.stringify(cast),/secret|revision|history/);
});

test('Vision only returns recognised fields and sends no other player data',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'{"face":"hell","marks":null,"image":"bad"}'}}]}));
  assert.deepEqual(await describe({config:{providerId:'openai'},jpeg:'abc',hero:{name:'Lina'},usage(){}}),{face:'hell'});
});

test('Reference is attached to Gemini, OpenRouter and OpenAI with assigned index',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if (url===image) return new Response(new Uint8Array([255,216,255]));
    calls.push({url,body:typeof options.body==='string'?JSON.parse(options.body):options.body});
    return Response.json({});
  });
  for (const providerId of ['gemini','openrouter','openai','custom']) {
    await assert.rejects(illustrate({config:{providerId,model:'gpt-image-1',url:'https://example.invalid/openai/chat/completions'},
      scene:{},heroes:[{name:'Lina',appearance:{image,hair:'rot',history:['private']}}],usage(){}}),/Kein passendes Bild/);
  }
  const parts=calls[0].body.contents[0].parts;
  assert.equal(parts[1].inlineData.data,'/9j/');
  assert.match(parts[0].text,/"reference":1/);
  assert.doesNotMatch(parts[0].text,/private|api\/art/);
  assert.match(calls[1].body.messages[0].content[1].image_url.url,/base64,/);
  assert.match(calls[2].url,/images\/edits$/);
  assert.equal(calls[2].body.get('image[]').size,3);
  assert.match(calls[3].body.prompt,/rot/);
  assert.doesNotMatch(calls[3].body.prompt,/"reference":1/);
});

test('Description stays on the sheet, in saved revisions and in the illustration context',()=>{
  const {game,id,slot}=gameWithHero();
  const description='Sie trägt einen grünen Mantel. '+ 'Ein goldener Faden säumt den Kragen. '.repeat(5).trim();
  saveLook(game,id,{id,slot,description},image);
  const state=game.getPlayerState(id);
  assert.equal(state.player.appearance.description,description);
  assert.equal(sceneCast(state,{}).heroes[0].appearance.description,description);
  saveLook(game,id,{id,slot,keep:true,description:'Neu',revision:state.player.appearance.revision});
  const look=game._buildSavePayload().players[0].appearance;
  assert.equal(look.description,'Neu');
  assert.equal(look.image,image);
  assert.equal(look.history[0].description,description);
});

test('Image description includes a full paragraph and uses the selected JPEG',async t=>{
  const description='Ein goldener Faden säumt den Kragen. '.repeat(7).trim();
  t.mock.method(globalThis,'fetch',async(url,{body})=>{
    const parts=JSON.parse(body).messages[0].content;
    assert.equal(parts[1].image_url.url,'data:image/jpeg;base64,abc');
    return Response.json({choices:[{message:{content:JSON.stringify({description,face:'rund'})}}]});
  });
  assert.deepEqual(await describe({config:{providerId:'openai'},jpeg:'abc',hero:{name:'Lina'},usage(){}}),{description,face:'rund'});
});

test('Gallery retains replaced images even when the hero was never named',()=>{
  const {game,id}=gameWithHero();
  const next='/api/art/'+'b'.repeat(64)+'.jpg';
  const scene=game.narrate({title:'Tor',description:'Eine Gruppe bricht auf.',imageUrl:image});
  game.illustrateScene(scene.id,next);
  game.illustrateScene(scene.id,next);
  assert.deepEqual(game.getPlayerState(id).gallery,[
    {image,title:'Tor · frühere Fassung'},{image:next,title:'Tor'}
  ]);
  assert.deepEqual(game._buildSavePayload().narrationHistory[0].previousImages,[image]);
});

test('Archive cursor covers the older pages without repeating the recent scenes',async()=>{
  const {game,id}=gameWithHero();
  game.historyPages=['first'];
  game.store={retrieve:async()=>Array.from({length:20},(_,i)=>({title:'Alt '+i,imageUrl:i===0?image:null}))};
  game.narrate({title:'Heute'});
  const before=game.getPlayerState(id).archivedScenes;
  assert.equal(before,20);
  const page=await game.historyPage(before);
  assert.equal(page.before,0);
  assert.equal(page.entries.at(-1).imageUrl,image);
});
