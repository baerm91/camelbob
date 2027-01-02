import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/roles.js';
import {WORLD_SCHEMAS,stages} from '../src/world/schema.js';

const {configFor,workflow,models} = globalThis.CamelbobRoles;
const main = {providerId:'custom',base:'https://mock.invalid',apiKey:'gm-private',model:'test-gm'};
const urlFor = (id,base)=>id==='custom'?base+'/chat/completions':'https://'+id+'.invalid/';
const overrides = {map:{providerId:'anthropic',model:'test-cartographer',apiKey:'cart-private'}};

test('Key reuse requires matching provider and exact endpoint', () => {
  const role = local=>configFor('map',main,{map:local},urlFor);
  assert.equal(role({}).apiKey,main.apiKey);
  assert.equal(role({}).model,main.model);
  assert.equal(role({model:'other'}).apiKey,main.apiKey);
  assert.equal(role({providerId:'custom',base:'https://other.invalid'}).apiKey,'');
  assert.throws(()=>role({providerId:'gemini'}),/eigenen API/);
  assert.throws(()=>role({providerId:'custom',base:'https://host.invalid?key=secret'}),/Anmeldedaten/);
});

test('Model picker uses actual capabilities and separates output modalities', async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({data:[
    {id:'image',architecture:{output_modalities:['image']}},
    {id:'chat',architecture:{output_modalities:['text']},supported_parameters:['tools']},
    {id:'chat-without-tools',architecture:{output_modalities:['text']},supported_parameters:[]}
  ]}));
  assert.deepEqual(await models(main,'https://mock.invalid'),['chat']);
  assert.deepEqual(await models(main,'https://mock.invalid',true),['image']);
});

const feature = {id:'h',name:'Hafen',kind:'harbor',shape:'point',level:'meso',points:[[0,0]]};
const fixture = {
  world:{lore:'Geschichte',quests:[],entities:[]},
  map:{start:'h',features:[feature]},
  expansion:{region:'fjord',features:[{...feature,id:'island'}]},
  summary:{round:16,summary:'Das Boot ist verkauft.'}
};
function simulated(t,{enabled=true,broken=false,legacy=false}={}) {
  const requests = [];
  const committed = [];
  const state = {campaign:{status:legacy?'exploring':'lobby'},players:[],world:null};
  const signal = new AbortController().signal;
  const ui = {settings:()=>({enabled}),wishes:()=>'Seefahrt',config:role=>configFor(role,main,overrides,urlFor),applied(){}};
  t.mock.method(globalThis,'fetch',async(url,{body,headers})=>{
    const data = JSON.parse(body);
    const anth = !!data.system;
    const tool = data.tools[0];
    const schema = anth ? tool.input_schema : tool.function.parameters;
    const stage = Object.keys(WORLD_SCHEMAS).find(s=>JSON.stringify(WORLD_SCHEMAS[s])===JSON.stringify(schema));
    requests.push({url,stage,model:data.model});
    assert.equal(headers['x-api-key'] || headers.Authorization, anth?'cart-private':'Bearer gm-private');
    assert.doesNotMatch(body,/-private/);
    const output = broken && stage==='map' ? {features:[]} : fixture[stage];
    return Response.json(anth ? {content:[{type:'tool_use',name:'submit',input:output}]} :
      {choices:[{message:{tool_calls:[{function:{name:'submit',arguments:JSON.stringify(output)}}]}}]});
  });
  const execute = async(name,{stage,data})=>{
    assert.equal(name,'prepare_world');
    const {settings,...input} = data;
    assert.doesNotMatch(JSON.stringify(data),/-private/);
    if (!stages[stage].safeParse(input).success) return {ok:false,error:'Ungültig'};
    committed.push(stage);
    return {ok:true,result:{...state.world,...data,worldRevision:'r'+committed.length,
      stage:stage==='world' && settings.enabled?'world':'ready',regions:stage==='expansion'?[data.region]:[]}};
  };
  const flow = workflow({ui,state,guides:{schemas:WORLD_SCHEMAS},signal,execute,feedback(){},usage(){}});
  return {state,requests,committed,flow,repair:()=>{broken=false;}};
}

test('Two models, resume after invalid map, re-use persisted world, expand and summarize on demand',async t=>{
  const {flow,state,requests,committed,repair} = simulated(t,{broken:true});
  await assert.rejects(flow.prepare(),/Ungültig/);
  assert.deepEqual(committed,['world']);
  assert.equal(requests.length,3);
  assert.equal(requests[0].model,'test-gm');
  assert.equal(requests[1].model,'test-cartographer');
  repair();
  await flow.prepare();
  await flow.prepare();
  await flow.digest();
  assert.deepEqual(committed,['world','map']);
  assert.equal(state.worldRevision,'r2');
  await flow.expand({region:'fjord',description:'Reise nach Norden'});
  state.world.chapter = [{round:16,title:'Verkauf'}];
  await flow.digest();
  assert.deepEqual(committed,['world','map','expansion','summary']);
  assert.equal(state.worldRevision,'r4');
});

test('Map disabled generates world only. Existing campaigns opt in explicitly.',async t=>{
  const {flow,committed} = simulated(t,{enabled:false,legacy:true});
  await flow.prepare();
  assert.deepEqual(committed,[]);
  await flow.prepare(true);
  await flow.prepare();
  assert.deepEqual(committed,['world']);
});

const {generate,post} = globalThis.CamelbobRoles;
const submit = (output,extra={})=>Response.json({choices:[{...extra,message:{tool_calls:[{function:{name:'submit',arguments:JSON.stringify(output)}}]}}]});
const run = commit=>generate({stage:'summary',guides:{schemas:WORLD_SCHEMAS},context:{round:16},
  config:configFor('summary',main,{},urlFor),signal:new AbortController().signal,usage(){},commit});

test('Ohne erzwungenes Werkzeug bleiben zwei Versuche, abgeschnittene Antworten werden nie gespeichert',async t=>{
  const bodies = [];
  const replies = [
    ()=>Response.json({error:{message:'tool_choice not supported'}},{status:400}),
    ()=>submit({round:16,summary:'Halb'},{finish_reason:'length'}),
    ()=>submit(fixture.summary)
  ];
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{bodies.push(JSON.parse(body));return replies.shift()();});
  const saved = [];
  await run(async data=>{saved.push(data);return {ok:true,result:data};});
  assert.deepEqual(saved,[fixture.summary]);
  assert.deepEqual(bodies.map(b=>Boolean(b.tool_choice)),[true,false,false]);
  assert.match(bodies[2].messages[1].content,/zu lang/);
});

test('Dauerhafte Ablehnung endet nach begrenzten Versuchen',async t=>{
  let calls = 0;
  t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({},{status:400});});
  await assert.rejects(run(async()=>({ok:true})),/HTTP 400/);
  assert.equal(calls,3);
});

test('Lehnt ein Anbieter das ausführliche Schema ab, genügt der Aufbau ohne Grenzwerte',async t=>{
  const schemas = [];
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const {tools,tool_choice} = JSON.parse(body);
    assert.ok(tool_choice);
    schemas.push(tools[0].function.parameters);
    return /maxItems|pattern|additionalProperties|minLength|minimum/.test(JSON.stringify(schemas.at(-1))) ?
      Response.json([{error:{message:'The specified schema produces a constraint that has too many states for serving.'}}],{status:400}) : submit(fixture.map);
  });
  const saved = [];
  await generate({stage:'map',guides:{schemas:WORLD_SCHEMAS},context:{},config:configFor('map',main,{},urlFor),
    signal:new AbortController().signal,usage(){},commit:async data=>{saved.push(data);return {ok:true,result:data};}});
  assert.deepEqual(saved,[fixture.map]);
  assert.equal(schemas.length,2);
  const {features} = schemas[1].properties;
  assert.deepEqual(schemas[1].required,WORLD_SCHEMAS.map.required);
  assert.equal(features.items.properties.points.items.items.type,'number');
  assert.deepEqual(features.items.properties.shape.enum,['point','line','polygon']);
});

test('Der Grund des Anbieters wird angezeigt, Schlüssel nie. Ein falscher Schlüssel löst keine Wiederholung aus',async t=>{
  let calls = 0;
  const {apiKey} = configFor('summary',main,{},urlFor);
  t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json([{error:{message:`API key ${apiKey} AIzaSyGeheim123 not valid`}}],{status:400});});
  await assert.rejects(run(async()=>({ok:true})),e=>/HTTP 400\. API key … … not valid/.test(e.message) && !e.message.includes(apiKey));
  assert.equal(calls,1);
});

test('Modelle mit Werkzeugen nur ohne Denkphase werden einmalig umgestellt',async t=>{
  const efforts = [];
  t.mock.method(globalThis,'fetch',async(_url,{body})=>{
    const {reasoning_effort} = JSON.parse(body);
    efforts.push(reasoning_effort);
    return reasoning_effort === 'none' ? Response.json({ok:true}) :
      Response.json({error:{message:"Function tools with reasoning_effort are not supported."}},{status:400});
  });
  const body = {model:'luna-test',messages:[],tools:[{}]};
  assert.equal((await post('https://mock.invalid/c',{},body)).status,200);
  assert.equal((await post('https://mock.invalid/c',{},body)).status,200);
  assert.deepEqual(efforts,[undefined,'none','none']);
});

test('Ein fertiger Abschnitt übersteht den Verbindungswechsel mit derselben Vorgangs-ID',async()=>{
  const sent = [];
  let seated = true;
  const socket = {connected:true,timeout:()=>({emitWithAck:async(_event,payload)=>{
    assert.ok(socket.connected && seated,'Erst nach der Rückkehr des Helden senden');
    sent.push(payload.request_id);
    if (sent.length > 1) return {ok:true};
    socket.connected = seated = false;
    setTimeout(()=>{socket.connected = true;},5);
    setTimeout(()=>{seated = true;},15);
    throw new Error('socket has been disconnected');
  }})};
  const {deliver} = globalThis.CamelbobRoles;
  const options = {seated:()=>seated,alive:()=>true,wait:1};
  assert.deepEqual(await deliver(socket,{request_id:'a'},options),{ok:true});
  assert.deepEqual(sent,['a','a']);
  socket.connected = false;
  await assert.rejects(deliver(socket,{},{...options,patience:3}),/Keine Verbindung/);
  await assert.rejects(deliver(socket,{},{...options,alive:()=>false}),/unterbrochen/);
});

test('Bildmodelle von Gemini erscheinen nur beim Illustrator',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({data:['models/gemini-3.8-flash','models/gemini-3.1-flash-image',
    'models/gemini-nano-banana-3','models/gemini-nano-banana-2.1','models/nano-banana-pro-preview','models/gemini-4-live','models/gemini-embedding-2'].map(id=>({id}))}));
  const gemini = {providerId:'gemini',apiKey:'k'};
  assert.deepEqual(await models(gemini,'https://mock.invalid'),['gemini-3.8-flash']);
  assert.deepEqual(await models(gemini,'https://mock.invalid',true),['gemini-3.1-flash-image','gemini-nano-banana-2.1','gemini-nano-banana-3','nano-banana-pro-preview']);
});

test('Illustrator nutzt nativen Gemini-Endpunkt für Nano Banana und behält Imagen auf images/generations',async t=>{
  const origBitmap = globalThis.createImageBitmap;
  const origDocument = globalThis.document;
  t.after(()=>{
    if (origBitmap === undefined) delete globalThis.createImageBitmap; else globalThis.createImageBitmap = origBitmap;
    if (origDocument === undefined) delete globalThis.document; else globalThis.document = origDocument;
  });
  globalThis.createImageBitmap = async()=>({width:1600,height:900,close(){}});
  globalThis.document = {createElement:()=>({width:0,height:0,getContext:()=>({drawImage(){}}),toDataURL:()=>'data:image/jpeg;base64,ZmFrZQ=='})};

  const calls = [];
  t.mock.method(globalThis,'fetch',async(url,{headers,body})=>{
    calls.push({url,headers,body:JSON.parse(body)});
    if (url.endsWith(':generateContent')) {
      return Response.json({
        candidates:[{content:{parts:[{text:'ok'},{inlineData:{mimeType:'image/png',data:'aW1n'}}]}}],
        usageMetadata:{promptTokenCount:12,candidatesTokenCount:340}
      });
    }
    return Response.json({data:[{b64_json:'aW1n'}]});
  });

  const {illustrate} = globalThis.CamelbobRoles;
  const scene = {title:'Hafen',description:'Nebel über den Stegen.',mood:'mystery'};
  const gemUrl = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  const usages = [];

  const nativeOut = await illustrate({
    config:{providerId:'gemini',apiKey:'gem-key',url:gemUrl,model:'gemini-nano-banana-3'},
    scene,signal:new AbortController().signal,usage:u=>usages.push(u)
  });
  assert.equal(nativeOut,'ZmFrZQ==');
  assert.equal(calls[0].url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-3:generateContent');
  assert.equal(calls[0].headers['x-goog-api-key'],'gem-key');
  assert.equal(calls[0].headers.Authorization,undefined);
  assert.match(calls[0].body.contents[0].parts[0].text,/Hafen/);
  assert.deepEqual(calls[0].body.generationConfig.responseModalities,['TEXT','IMAGE']);
  assert.deepEqual(calls[0].body.generationConfig.imageConfig,{aspectRatio:'16:9'});
  assert.deepEqual(usages[0],{prompt_tokens:12,completion_tokens:340});

  const imagenOut = await illustrate({
    config:{providerId:'gemini',apiKey:'gem-key',url:gemUrl,model:'imagen-3.0-generate-002'},
    scene,signal:new AbortController().signal,usage:u=>usages.push(u)
  });
  assert.equal(imagenOut,'ZmFrZQ==');
  assert.equal(calls[1].url,'https://generativelanguage.googleapis.com/v1beta/openai/images/generations');
  assert.equal(calls[1].headers.Authorization,'Bearer gem-key');
  assert.equal(calls[1].body.response_format,'b64_json');
});

test('Billing failures stop immediately and identify Gemini without echoing provider data', async t => {
  const {paymentError} = globalThis.CamelbobRoles;
  assert.doesNotMatch((await paymentError('custom')).message, /Gemini/);
  const detail = await paymentError('gemini', Response.json({error:{message:'Key secret disabled'}}), 'secret');
  assert.match(detail.message, /Key … disabled/);
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({error:{message:'Your prepayment credits are depleted. private-data'}}, {status:402}));
  await assert.rejects(generate({
    stage:'summary', guides:{schemas:WORLD_SCHEMAS}, context:{round:12},
    config:{providerId:'gemini',url:'https://mock.invalid',model:'test',apiKey:'secret'},
    signal:new AbortController().signal, usage(){}, commit(){assert.fail();}
  }), err => err.status === 402 && err.providerId === 'gemini' &&
    /Gemini.*402.*API-Guthaben/.test(err.message) && !err.message.includes('private-data'));
  assert.equal(request.mock.callCount(),1);
});
