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
