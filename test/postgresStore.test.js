import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { CloudGame } from '../src/cloudGame.js';
import { postgresStore, initialize, configuredStore } from '../src/postgresStore.js';

test('failure never writes to the legacy store', async () => {
  let calls = 0;
  const store = postgresStore({read(){calls++},write(){calls++}},async()=>{throw Error('offline')});
  await assert.rejects(store.read(),/offline/);
  await assert.rejects(store.write({revision:1}),/offline/);
  assert.equal(calls,0);
});

test('default deployment stays on Blob', () => {
  if (!process.env.CAMELBOB_STORAGE) {
    const blob = {};
    assert.equal(configuredStore(blob),blob);
  }
});

const connectionString = process.env.CAMELBOB_TEST_DATABASE_URL;
test('import, concurrent edits, checkpoints, restore and failures', {skip:!connectionString}, async t => {
  const db = new pg.Pool({connectionString});
  const key = 'tests/'+randomUUID();
  t.after(async()=>{
    try { await db.query('DELETE FROM camelbob_state_v1 WHERE path=$1',[key]); }
    finally { await db.end(); }
  });
  await initialize(db);
  let snapshot, reads = 0;
  const legacy = new CloudGame({read:async()=>null,write:async data=>{
    snapshot=structuredClone(data);
    return 'old';
  }});
  await legacy.change(g=>g.setCampaign({title:'Altes Abenteuer'}));
  const backups = [];
  const blob = {key,async read(){reads++;return {data:snapshot}},
    async archive(value){backups.push(value);return 'test-snapshot'}};
  const open = ()=>new CloudGame(postgresStore(blob, async()=>db,()=>({set:async()=>{}})));
  const a=open(), b=open();
  await Promise.all([a.refresh(),b.refresh()]);
  assert.equal(a.campaign.title,'Altes Abenteuer');
  assert.equal(a.store.stats.imports+b.store.stats.imports,1);
  const imports = reads;
  const turn = g=>g.narrate({description:'Weiter',skipWaiting:true});
  await Promise.all([a.change(turn),b.change(turn)]);
  const c=open();
  await c.refresh();
  assert.equal(c.round,3);
  assert.equal(a.store.stats.conflicts+b.store.stats.conflicts,1);
  while (c.round<101) await c.change(turn);
  const restored=open();
  await restored.refresh();
  assert.equal(restored.round,101);
  assert.equal(reads,imports);
  assert.equal(backups.filter(x=>x.path===key).length,10);
  assert.equal(restored.data.revision,snapshot.revision+100);
  assert.equal(await restored.store.read(restored.etag),null);
  blob.archive=async()=>{throw Error('quota')};
  const next={...restored.data,revision:restored.data.revision+1};
  await restored.store.write(next,restored.etag,true);
  assert.equal(restored.store.stats.backupErrors,1);
  assert.equal((await restored.store.read()).data.revision,next.revision);
});
