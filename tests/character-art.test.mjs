import test from 'node:test';
import assert from 'node:assert/strict';
import '../client/characters/catalog.js';
import '../client/characters/art.js';
import {CHARACTER_IDS} from '../shared/characters.js';

const catalog = globalThis.GULI_CHARACTERS;
const art = globalThis.GuliCharacterArt;

test('all characters have unique identities and shared online IDs', () => {
  assert.equal(catalog.length, 14);
  assert.equal(new Set(CHARACTER_IDS).size, 14);
  assert.deepEqual(CHARACTER_IDS, catalog.map(c => c.id));
  assert.ok(CHARACTER_IDS.includes('nila') && CHARACTER_IDS.includes('rupa'));
  assert.equal(new Set(catalog.map(c => JSON.stringify(c.appearance))).size, 14);
  for (const c of catalog) {
    assert.ok(c.identity.trait && c.identity.biography && c.identity.connection);
    assert.ok(c.colors.primary && c.colors.secondary && c.colors.accent && c.colors.skin);
  }
  assert.equal(globalThis.GULI_STORY.length, 4);
});

test('all character artwork draws with finite coordinates in each state', () => {
  let calls = 0;
  const context = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => {
        calls++;
        for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg), String(key));
        if (key === 'ellipse') assert.ok(args[2] >= 0 && args[3] >= 0);
      };
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  for (const c of catalog) {
    for (const flash of [false, true]) {
      art.head(context, c, 1, 0, 0.5, flash);
      art.head(context, c, 2, 1, -0.5, flash);
      art.head(context, c, 1, 0, 0, flash, true);
      art.torso(context, c, -31.8, -19, flash);
      art.leg(context, c, 2, -19, 3, -9, 4, 0, flash);
    }
  }
  assert.ok(calls > 0);
});
