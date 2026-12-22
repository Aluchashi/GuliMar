import test from 'node:test';
import assert from 'node:assert/strict';
import movement from '../client/controls/movement.js';
import camera from '../client/runtime/camera-follow.js';

test('joystick scales with layout and clamps its vector', () => {
  assert.equal(movement.radius({width:152,height:152}),40);
  assert.equal(movement.radius({width:76,height:76}),20);
  const v = movement.vector(60,80,40);
  assert.equal(v.magnitude,1);
  assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<1e-9);
  assert.deepEqual(movement.vector(0,0,40),{x:0,y:0,magnitude:0});
});

test('horizontal dead zone is continuous and jet uses hysteresis', () => {
  assert.equal(movement.moveSample(.24,0,false).moveX,0);
  assert.ok(movement.moveSample(.241,0,false).moveX<.002);
  assert.equal(movement.moveSample(-1,0,false).moveX,-1);
  assert.equal(movement.moveSample(0,-.55,false).moveJet,false);
  assert.equal(movement.moveSample(0,-.6,false).moveJet,true);
  assert.equal(movement.moveSample(0,-.5,true).moveJet,true);
  assert.equal(movement.moveSample(0,-.4,true).moveJet,false);
});

function followAt(fps, reducedMotion=false) {
  const state = {camera:{x:1000,y:500},player:{x:2400,y:900,vx:250},
    world:{w:6000,h:2600},viewW:1280,viewH:720,zoom:1,zoomTarget:1,
    maxSpeed:250,reducedMotion};
  for (let i=0;i<fps;i++) state.zoom=camera.follow(state,1/fps);
  return state.camera;
}
test('camera follow is time based and reduced motion disables lead', () => {
  const a=followAt(30), b=followAt(120), reduced=followAt(60,true);
  assert.ok(Math.abs(a.x-b.x)<1e-7);
  assert.ok(Math.abs(a.y-b.y)<1e-7);
  assert.ok(Math.abs((a.x-reduced.x)-120)<1);
});

test('camera stays within world bounds when zoom changes', () => {
  const state={camera:{x:4000,y:2000},player:{x:5990,y:2590,vx:250},
    world:{w:6000,h:2600},viewW:1280,viewH:720,zoom:2,zoomTarget:1,maxSpeed:250};
  for (let i=0;i<60;i++) state.zoom=camera.follow(state,1/60);
  assert.ok(state.camera.x>=0 && state.camera.x<=state.world.w-1280/state.zoom);
  assert.ok(state.camera.y>=0 && state.camera.y<=state.world.h-720/state.zoom);
});

test('pose blends over time and reduced motion switches immediately', () => {
  const a={}, b={};
  for (let i=0;i<30;i++) movement.advancePose(a,'run',1/30);
  for (let i=0;i<120;i++) movement.advancePose(b,'run',1/120);
  assert.ok(Math.abs(a.pose.run-b.pose.run)<.001);
  movement.advancePose(a,'fly',0,true);
  assert.deepEqual(a.pose,{run:0,fly:1,jump:0});
});
