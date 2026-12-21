import test from 'node:test';
import assert from 'node:assert/strict';
import {ClockSync} from '../shared/clock.js';
import {SampleBuffer,DelayController} from '../client/online/interpolation.js';

test('clock estimator converges with bounded asymmetric latency and jitter',()=>{
  const trueOffset=420,clock=new ClockSync(()=>5000);
  for(let i=0;i<20;i++) {
    const sent=1000+i*100,up=20+(i%4)*7,down=24+(i%4)*7;
    assert.equal(clock.observe(sent,sent+up+trueOffset,sent+up+down),true);
  }
  assert.ok(Math.abs(clock.offset-trueOffset)<10);
  assert.ok(Math.abs(clock.serverNow()-5422)<10);
  assert.equal(clock.stats().rttMin,44);
  assert.ok(clock.stats().jitter>0);
  assert.equal(clock.observe(10,NaN,20),false);
  assert.equal(clock.observe(20,30,10),false);
});
test('clock slews small changes and snaps large changes',()=>{
  const c=new ClockSync();
  c.observe(100,110,120);
  c.observe(200,222,220);
  assert.ok(c.offset>0 && c.offset<12);
  c.reset();c.observe(100,210,120);
  assert.equal(c.offset,100);
});
const point=(time,x=0,y=0,vx=100,vy=0)=>({time,x,y,vx,vy});
test('sample buffer interpolates and bounds extrapolation',()=>{
  const b=new SampleBuffer();
  assert.equal(b.sample(0),null);
  b.push(point(1000));assert.equal(b.sample(900).kind,'hold');
  b.push(point(1100,10));
  assert.equal(b.sample(1050).x,5);
  assert.equal(b.sample(1200).x,20);
  assert.equal(b.sample(1500).x,25);
  assert.equal(b.sample(1500).kind,'frozen');
  assert.equal(b.push(point(1000)),false);
  assert.equal(b.push({...point(1200),x:Infinity}),false);
});
test('sample buffer snaps across discontinuities and long gaps',()=>{
  const b=new SampleBuffer({discontinuityDistance:50});
  b.push(point(0));b.push(point(100,100));
  assert.equal(b.sample(50).kind,'snap');
  b.clear();b.push(point(0));b.push(point(1100,1));
  assert.equal(b.sample(500).kind,'snap');
});
test('delay adjustment changes by at most five milliseconds per update',()=>{
  const d=new DelayController(100);
  assert.equal(d.update(67,20),105);
  for(let i=0;i<100;i++) d.update(67,20);
  assert.equal(d.delay,164);
});
