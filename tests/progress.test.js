const test = require('node:test');
const assert = require('node:assert/strict');
const progress = require('../client/progress/history.js');

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test('records and summarizes matches by map', () => {
  const storage = memoryStorage();
  progress.record(storage, { mapId: 'dhaka', kills: 3, deaths: 2, won: true });
  const rows = progress.record(storage, { mapId: 'haor', kills: 1, deaths: 4, won: false });
  assert.equal(rows.length, 2);
  assert.deepEqual(progress.summarize(rows, 'dhaka'), { played: 1, wins: 1, best: 3, kills: 3, deaths: 2 });
  assert.equal(progress.summarize(rows).deaths, 6);
});

test('keeps badges after old matches roll off', () => {
  const storage = memoryStorage();
  progress.record(storage, { mapId: 'dhaka', kills: 2, deaths: 0, won: true });
  let rows;
  for (let i = 0; i < 55; i++) rows = progress.record(storage, { mapId: 'haor', kills: 0, deaths: 1, won: false });
  assert.equal(rows.length, 50);
  assert.equal(progress.achievements(rows, progress.loadBadges(storage)).find(a => a.id === 'win').unlocked, true);
});

test('handles corrupt or unavailable storage', () => {
  const broken = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.deepEqual(progress.load(broken), []);
  assert.deepEqual(progress.loadBadges(broken), []);
  assert.equal(progress.record(broken, { mapId: 'dhaka', kills: 0, deaths: 0 }).length, 1);
  assert.deepEqual(progress.load({ getItem: () => '{bad' }), []);
});
