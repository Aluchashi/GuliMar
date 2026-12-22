import test from 'node:test';
import assert from 'node:assert/strict';
import meterModule from '../client/runtime/performance.js';

test('frame meter reports cadence and ignores background gaps', () => {
  const meter = meterModule.createMeter();
  let reading;
  for (let i = 0; i <= 31; i++) reading = meter.sample(i * 1000 / 60) || reading;
  assert.ok(Math.abs(reading.fps - 60) < .01);
  assert.ok(Math.abs(reading.frameMs - 1000 / 60) < .01);
  assert.equal(meter.sample(5000), null);
  meter.reset();
  assert.equal(meter.sample(9000), null);
});

test('map preparation timing is independent of frame resets', () => {
  const meter = meterModule.createMeter();
  assert.equal(meter.recordLoad(10, 37), 27);
  meter.reset();
  assert.equal(meter.loadMs, 27);
  assert.equal(meter.recordLoad(40, 20), 27);
});
