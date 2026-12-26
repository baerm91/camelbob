import test from 'node:test';
import assert from 'node:assert/strict';
import {recipients,subscription} from '../src/push.js';

test('Push only targets relevant heroes, including offline players, once per commit', () => {
  const data = {active:'a',slots:{a:{players:[{id:'one',connected:false},{id:'two',paused:true},{id:'three'}]}},
    devices:{x:{slot:'a',hero:'one'},y:{slot:'a',hero:'two'},z:{slot:'b',hero:'three'},w:{slot:'a',hero:'three'}}};
  const roll = {type:'roll_requested',payload:{playerId:'one'}};
  assert.deepEqual(recipients([roll],data).map(r=>r.device),['x']);
  assert.deepEqual(recipients([{type:'narration'},roll],data).map(r=>r.kind),['roll','scene']);
  assert.equal(recipients([{type:'whisper'}],data).length,0);
});
test('Only supported push services and well-formed subscription keys are stored', () => {
  const sub = {endpoint:'https://fcm.googleapis.com/fcm/send/abc',keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}};
  assert.deepEqual(subscription(sub),sub);
  assert.throws(()=>subscription({...sub,endpoint:'https://example.org/'}));
  assert.throws(()=>subscription({...sub,keys:{}}));
});
