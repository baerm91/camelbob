import test from 'node:test';
import assert from 'node:assert/strict';
import {GameEngine} from '../src/gameEngine.js';
import {CloudGame} from '../src/cloudGame.js';

test('Private questions, answers and options stay with their owner, even for old clients',async()=>{
  const game=new GameEngine({enablePersistence:false});
  const [a,b]=['Lina','Tara'].map(name=>game.joinOrReconnectPlayer({name,classId:'barbar'}));
  game.narrate({description:'Die Wache hebt die Laterne.', suggestedOptions:['Anklopfen']});
  game.submitAction(b.id,'Ich warte.');
  const question=game.askQuestion(a.id,'Privatfrage');
  assert.equal(question.isPrivate,true);
  assert.equal((await game.waitForPlayers()).pendingQuestions[0].text,'Privatfrage');
  assert.equal(game.getPublicState().unansweredQuestionCount,0);
  assert.deepEqual(game.getPlayerState(b.id).questions,[]);
  const result=game.answerQuestion({answer:'Privatantwort',isPrivate:false,speak:true,suggestedOptions:['Privatoption']});
  assert.equal(result.isPrivate,true);
  assert.equal(result.speak,false);
  assert.equal(game.getPlayerState(a.id).questions[0].answer,'Privatantwort');
  assert.deepEqual(game.getPlayerState(a.id).scene.suggestedOptions,['Privatoption']);
  assert.deepEqual(game.getPlayerState(b.id).scene.suggestedOptions,['Anklopfen']);
  assert.equal(game.players.get(b.id).pendingAction,'Ich warte.');
  question.isPrivate=false;
  game.logEvent('question','Privatfrage');
  game.logEvent('question_answer','Privatantwort');
  game.narrate({description:'Der Morgen bricht an.',skipWaiting:true});
  assert.deepEqual(game.getPlayerState(a.id).scene.suggestedOptions,[]);
  for (const data of [game.getPublicState(),game.getPlayerState(b.id),await game.historyPage()])
    assert.doesNotMatch(JSON.stringify(data),/Privatfrage|Privatantwort|Privatoption/);
});

test('Recap uses public narration, survives reload and is not mixed into older pages',async()=>{
  const game=new CloudGame();
  game.narrate({title:'Am Tor',description:'Ein fremder Mann versperrt den Weg.'});
  assert.match((await game.historyPage()).recap.text,/versperrt/);
  const recap='Ihr habt das Tor gefunden. Nun gilt es, die Wache zu überzeugen.';
  game.narrate({description:'Die Wache winkt ab.',recap});
  game.saveToSlot('default');
  const copy = new CloudGame();
  copy.restore(structuredClone(game.data));
  const page=await copy.historyPage();
  assert.deepEqual(page.recap,{text:recap,excerpts:false});
  assert.equal(copy.getFullStateForGM().recap,recap);
  assert.equal((await copy.historyPage(1)).recap,undefined);
  copy.narrate({description:'Die Wache lässt euch ein.'});
  const updated=await copy.historyPage();
  assert.ok(updated.recap.excerpts && updated.recap.text.includes('lässt euch ein'));
  assert.ok(updated.entries.every(entry=>!('recap' in entry)));
  copy.resetGame();
  assert.equal((await copy.historyPage()).recap,null);
});

test('Updating an existing recap preserves the turn and rejects stale edits',()=>{
  const game=new GameEngine({enablePersistence:false});
  const player=game.joinOrReconnectPlayer({name:'Lina',classId:'barbar'});
  const scene=game.narrate({description:'Am Tor'});
  game.submitAction(player.id,'Ich klopfe');
  const round=game.round;
  game.on('narration',()=>assert.fail('duplicate turn'));
  const request={activeSlot:game.activeSlot,narrationId:scene.id,previous:null,recap:'Die Gruppe ist am Tor.'};
  game.setRecap(request);
  assert.equal(game.round,round);
  assert.equal(player.pendingAction,'Ich klopfe');
  assert.equal(game.storyRecap().text,request.recap);
  assert.throws(()=>game.setRecap(request),/geändert/);
  game.setRecap({...request,previous:request.recap,recap:''});
  assert.equal(game.storyRecap().excerpts,true);
});
