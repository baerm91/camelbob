import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {installPlayerGm} from '../src/playerGm.js';

test('only the current GM can publish public activity codes',()=>{
  const io = new EventEmitter(), engine = new EventEmitter();
  engine.gmHost = {playerId:'hero',leaseId:'current'};
  const socket = new EventEmitter();
  socket.data = {playerId:'hero'};
  const seen = [];
  io.on('gm:activity',v=>seen.push(v));
  installPlayerGm(io,engine,false,{})(socket);
  socket.emit('gm:activity',{code:'map',leaseId:'old'});
  socket.emit('gm:activity',{code:'private message',leaseId:'current'});
  assert.equal(seen.length,0);
  socket.emit('gm:activity',{code:'map',leaseId:'current',text:'private'});
  assert.equal(seen[0].code,'map');
  assert.deepEqual(Object.keys(seen[0]).sort(),['at','code','playerId','until']);
  socket.emit('gm:activity',{code:'idle',leaseId:'current'});
  assert.equal(seen[1],null);
});
