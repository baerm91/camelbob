import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/roles.js';
import '../public/aiUsage.js';

const {resolve,measure,money,summarize} = globalThis.CamelbobUsage;
const luna = {providerId:'openrouter',model:'openai/gpt-6-luna',effort:'auto'};
const actions = (...texts)=>({players:texts.map(pendingAction=>({pendingAction}))});

test('Automatik wählt nach Rolle, Aktion, Konflikt und Gegnern',()=>{
  const gm = (state,task)=>resolve(luna,'gm',state,task).effort;
  for (const role of ['map','world']) assert.equal(resolve(luna,role).effort,'high');
  assert.equal(resolve(luna,'summary').effort,'low');
  assert.equal(gm({},'question'),'low');
  assert.equal(gm(actions('Ich kaufe den Trank.')),'low');
  assert.equal(gm(actions('Ich erkunde den Hof.')),'low');
  assert.equal(gm(actions('Ich rede mit der Wache.')),'medium');
  assert.equal(gm(actions('Ich warte.','Ich gehe weiter.')),'medium');
  assert.equal(gm(actions('Ich öffne die Tür','Ich schließe die Tür')),'high');
  assert.equal(gm({enemies:[{hp:2},{hp:4},{hp:8}]}),'high');
  assert.equal(gm({scene:{mood:'boss'}}),'high');
  assert.equal(gm({scene:{title:'Das Finale'}}),'high');
});

test('Manuelle Einstellungen, Vererbung und Modelle ohne variable Denkstufe',()=>{
  const api=globalThis.CamelbobRoles;
  const config=api.configFor('map',{...luna,apiKey:'mock'},{map:{effort:'inherit'}},()=> 'https://example.invalid');
  assert.deepEqual(api.effortParams(resolve(config,'map')),{reasoning:{effort:'high'}});
  for (const effort of ['','none','minimal','low','high','max'])
    assert.equal(resolve({...luna,effort},'gm',{},'question').effort,effort);
  assert.equal(resolve({...luna,providerId:'openai',model:'gpt-6-luna'},'map').effort,'none');
  assert.equal(resolve({...luna,model:'other'},'map').effort,'');
  assert.equal(resolve({...luna,providerId:'gemini',model:'gemini-3.5-flash-lite'},'summary').effort,'low');
});

test('Gemeldete Kosten einschließlich Null haben Vorrang. Denktoken werden nicht doppelt gezählt.',()=>{
  const u={prompt_tokens:1000,completion_tokens:400,completion_tokens_details:{reasoning_tokens:300},
    prompt_tokens_details:{cached_tokens:800}};
  const openai={providerId:'openai',model:'gpt-6-luna'};
  const a=measure(openai,u);
  assert.equal(a.output,400);
  assert.equal(a.thinking,300);
  assert.equal(a.usd,(200*.1+800*.01+400*.5)/1e6);
  assert.equal(a.estimated,1);
  assert.equal(measure(luna,{...u,cost:.006}).usd,.006);
  assert.equal(money(measure(openai,{...u,cost:0})),'0,00');
  assert.equal(money(measure(luna,{...u,cost:null})),'–');
  assert.equal(money(measure(openai,undefined)),'–');
});

test('Claude trennt Cache-Lesen und Schreiben, Bildkosten benötigen den Bildanteil',()=>{
  const c=measure({providerId:'anthropic',model:'claude-sonnet-5-6'},{input_tokens:100,output_tokens:30,
    cache_read_input_tokens:400,cache_creation_input_tokens:80,cache_creation:{ephemeral_1h_input_tokens:50}});
  assert.equal(c.input,580);
  assert.equal(c.usd,(200+300+40+30*2.5+50*4)/1e6);
  const image={providerId:'gemini',model:'gemini-nano-banana-3'};
  const u={prompt_tokens:50,completion_tokens:1200};
  assert.equal(measure(image,u).unknown,1);
  assert.equal(measure(image,{...u,image_tokens:1120}).usd,(50*1.5+1120*30+80*7.5)/1e6);
});

test('Gleiche Runde in zwei Spielständen bleibt getrennt, Gesamtsumme markiert Lücken',()=>{
  const book={a:{gm:measure(luna,{cost:.01}),art:measure(luna,{})},b:{gm:measure(luna,{cost:.05})}};
  const {part,totals,all}=summarize(book,'a');
  assert.equal(part.usd,.01);
  assert.equal(totals.gm.calls,2);
  assert.equal(all.calls,3);
  assert.equal(money(all),'0,06*');
  assert.equal(money(totals.art),'–');
});
