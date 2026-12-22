import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import details from '../client/maps/dhaka-details.js';

const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL('../client/maps/catalog.js', import.meta.url), 'utf8'), sandbox);
const map = sandbox.window.GULI_MAPS.find(m => m.id === 'dhaka');

function canvas() {
  const calls = [];
  const context = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => {
        for (const value of args) if (typeof value === 'number') assert.ok(Number.isFinite(value));
        if (key === 'arc') assert.ok(args[2] >= 0);
        if (key === 'ellipse') assert.ok(args[2] >= 0 && args[3] >= 0);
        calls.push(key);
      };
    }
  });
  return { context, calls };
}

test('Dhaka facades and props draw without modifying map geometry', () => {
  const before = JSON.stringify(map.blocks);
  const { context, calls } = canvas();
  for (const block of map.blocks) {
    if (block.style === 'bld') assert.equal(details.facade(context, block, 0), true);
    details.prop(context, block, 0);
  }
  assert.ok(calls.includes('fillText'));
  assert.ok(calls.includes('clip'));
  assert.equal(JSON.stringify(map.blocks), before);
});

test('unrecognized and small facades use the existing renderer', () => {
  const { context } = canvas();
  assert.equal(details.facade(context, { seed: 99, h: 100 }, 0), false);
  assert.equal(details.facade(context, { seed: 1, h: 30 }, 0), false);
});
