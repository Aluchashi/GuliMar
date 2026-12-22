import test from 'node:test';
import assert from 'node:assert/strict';
import practice from '../client/tutorial/practice.js';

test('practice room supports movement, pad launch and roof landing', () => {
  const p = practice.createRoom();
  let launched = false, landed = false;
  for (let i = 0; i < 400; i++) {
    practice.advance(p, {move: p.x < 700 ? 1 : 0, jet: p.x >= 345 && p.x < 630}, 1/60);
    if (p.padCooldown > 0) launched = true;
    if (p.grounded && p.y === 155 && p.x >= 670) { landed = true; break; }
  }
  assert.ok(launched);
  assert.ok(landed);
  assert.ok(p.fuel >= 0 && p.fuel <= 1);
});

test('progress survives storage and tolerates unavailable storage', () => {
  const data = new Map();
  const store = {getItem:k => data.get(k), setItem:(k,v) => data.set(k,v)};
  practice.save(store, {step:2, dismissed:true});
  assert.deepEqual(practice.load(store), {step:2, dismissed:true});
  const unavailable = {getItem() { throw Error(); }, setItem() { throw Error(); }};
  assert.deepEqual(practice.load(unavailable), {step:0, dismissed:false});
  assert.doesNotThrow(() => practice.save(unavailable, {}));
});
