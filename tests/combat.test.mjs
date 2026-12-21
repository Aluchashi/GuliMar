import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {MotionSessions,rewindPosition,pickRespawn} from '../server/src/motion.js';
import {DEFAULT_SETTINGS} from '../shared/constants.js';
import {COMBAT} from '../shared/config.js';
import {WEAPONS} from '../shared/weapons.js';

// A room with two connected fake players and a recorded message stream.
function room(mapId='dhaka',mode='solo') {
  const sent=[];
  const make=(id,slot)=>{
    const p={id,name:'খেলোয়াড়'+slot,ip:'1.1.1.1',pingMs:0,characterId:'durjoy',team:mode==='team'?(slot?'red':'blue'):null,
      ws:{readyState:1,bufferedAmount:0,send(text){sent.push({to:id,msg:JSON.parse(text)});}}};
    return p;
  };
  const p1=make('a',0),p2=make('b',1);
  const r={code:'ABCD',settings:{...DEFAULT_SETTINGS,mode,mapId},players:[p1,p2],state:'running'};
  p1.room=p2.room='ABCD';
  return {r,p1,p2,sent};
}
function boot() {
  const motion=new MotionSessions(()=>{}, {});
  const {r,p1,p2,sent}=room();
  motion.start(r);running.push({motion,r});
  const session=motion.active.get(r.code);
  session.stop?.();
  session.startAt=0;session.endsAt=Date.now()+600000;
  const e1=session.entries.get('a'),e2=session.entries.get('b');
  // Open air above the map: no solids between the two test players.
  Object.assign(e1,{x:500,y:-50,vx:0,vy:0,nextFireAt:0,protectUntil:0});
  Object.assign(e2,{x:800,y:-50,vx:0,vy:0,protectUntil:0,hp:100});
  return {motion,r,session,e1,e2,p1,p2,sent};
}
const running=[];
afterEach(()=>{for(const {motion,r} of running.splice(0)) motion.stop(r);});
const clearSent=sent=>{sent.length=0;};
const types=(sent,to,type)=>sent.filter(s=>(!to||s.to===to)&&s.msg.t===type).map(s=>s.msg);

test('fire is validated: cooldown, ammo and automatic reload',()=>{
  const {motion,r,session,e1,sent}=boot();
  clearSent(sent);
  motion.message(r,e1.player,{t:'fire',a:0});
  const bullets=types(sent,'a','bullet_spawn');
  assert.equal(bullets.length,1);
  assert.equal(bullets[0].w,'gulel');
  assert.equal(e1.slots[0].mag,WEAPONS.gulel.mag-1);
  // Second shot within the cooldown is ignored.
  motion.message(r,e1.player,{t:'fire',a:0});
  assert.equal(types(sent,'a','bullet_spawn').length,1);
  // Bullet is broadcast to both players.
  assert.equal(sent.filter(s=>s.msg.t==='bullet_spawn').length,2);
  // A client cannot claim another weapon: the server uses its own loadout.
  e1.slots[0].mag=0;e1.nextFireAt=0;
  clearSent(sent);
  motion.message(r,e1.player,{t:'fire',a:0});
  assert.equal(types(sent,'a','bullet_spawn').length,0);
  const load=types(sent,'a','loadout')[0];
  assert.ok(load && load.reloadMs>0,'reload starts when the magazine is empty');
  // Reload finishes with a full magazine.
  e1.reloadUntil=Date.now()-1;
  motion.tick(r,session,1);
  assert.equal(types(sent,'a','loadout').at(-1).s[0].mag,WEAPONS.gulel.mag);
  assert.equal(e1.slots[0].mag,WEAPONS.gulel.mag);
});

test('bullets hit, damage, kill and respawn with protection',()=>{
  const {motion,r,session,e1,e2,sent}=boot();
  e2.hp=10;
  e2.history=[{t:Date.now(),x:e2.x,y:e2.y}];
  clearSent(sent);
  motion.message(r,e1.player,{t:'fire',a:0});
  for(let i=0;i<15;i++) motion.tick(r,session,i);
  const dmg=types(sent,null,'damage').find(m=>m.to===e2.slot);
  assert.ok(dmg && dmg.a>0,'damage event arrives');
  assert.equal(e2.dead,true);
  assert.equal(e2.kills+ (e1.kills),1);
  assert.equal(e1.kills,1);
  const death=types(sent,null,'death')[0];
  assert.equal(death.v,e2.slot);assert.equal(death.by,e1.slot);
  assert.equal(e2.deaths,1);
  // Respawn after the timer, with spawn protection.
  e2.respawnAt=Date.now()-1;
  clearSent(sent);
  motion.tick(r,session,2);
  assert.equal(e2.dead,false);assert.equal(e2.hp,100);
  assert.ok(e2.protectUntil>Date.now());
  assert.ok(types(sent,'b','place').length===1);
  assert.equal(types(sent,null,'respawn')[0].slot,e2.slot);
  assert.equal(types(sent,'b','loadout').length,1);
  // Protected player takes no damage.
  clearSent(sent);
  assert.equal(motion.damage(session,e2,50,e1.slot,'gulel'),false);
  assert.equal(e2.hp,100);
  assert.equal(types(sent,null,'damage').length,0);
});

test('lag compensation rewinds positions and is capped',()=>{
  const t=1000;
  const h=[{t:0,x:0,y:0},{t:100,x:100,y:0},{t:200,x:200,y:0},{t:300,x:300,y:0}];
  assert.deepEqual(rewindPosition(h,150),{x:150,y:0});
  assert.deepEqual(rewindPosition(h,250),{x:250,y:0});
  assert.deepEqual(rewindPosition(h,-50),{x:0,y:0});
  assert.deepEqual(rewindPosition(h,9999),{x:300,y:0});
  assert.ok(COMBAT.maxLagCompMs<=200);
  assert.ok(t>0);
});

test('grenades explode and hurt nearby players, not the thrower',()=>{
  const {motion,r,session,e1,e2,sent}=boot();
  Object.assign(e1,{x:500,y:-50});Object.assign(e2,{x:500,y:-50});
  e1.nadeReadyAt=0;
  clearSent(sent);
  motion.message(r,e1.player,{t:'nade',type:'bomaa',a:0});
  assert.equal(types(sent,null,'nade_shot').length,2);
  assert.equal(e1.nades,1);
  // Force the fuse short and explode.
  session.nades[0].fuse=0.001;session.nades[0].x=520;session.nades[0].y=-50;
  e2.history=[];clearSent(sent);
  motion.tick(r,session,1);
  const boom=types(sent,null,'explosion')[0];
  assert.ok(boom && boom.k==='bomaa' && boom.r>100);
  assert.equal(e1.hp,100,'thrower is not hurt by own bomb');
  assert.equal(e2.hp<100,true,'nearby player takes damage');
});

test('pickups are server-owned: weapon, health and respawn',()=>{
  const {motion,r,session,e1,sent}=boot();
  const pk=session.pickups.find(p=>p.type==='weapon');
  Object.assign(e1,{x:pk.x,y:pk.y});
  clearSent(sent);
  motion.tick(r,session,1);
  const taken=types(sent,null,'pickup_taken')[0];
  assert.equal(taken.ty,'weapon');
  assert.equal(pk.active,false);
  const load=types(sent,'a','loadout').at(-1);
  assert.equal(load.idx,1);assert.ok(WEAPONS[load.s[1].k]);
  // Respawn timer brings the pickup back.
  pk.at=Date.now()-1;
  clearSent(sent);
  motion.tick(r,session,2);
  assert.equal(pk.active,true);
  const spawn=types(sent,null,'pickup_spawn')[0];
  assert.equal(spawn.ty,'weapon');
  // Health pickup heals.
  const kit=session.pickups.find(p=>p.type==='health');
  e1.hp=40;Object.assign(e1,{x:kit.x,y:kit.y});
  clearSent(sent);
  motion.tick(r,session,3);
  assert.equal(e1.hp,90);
  assert.equal(types(sent,null,'pickup_taken')[0].ty,'health');
});

test('team respawn picks a point far from enemies',()=>{
  const entries=new Map([[0,{x:0,y:0,dead:false}],[1,{x:100,y:0,dead:false}]]);
  const pool=[{x:110,y:0},{x:5000,y:0},{x:200,y:0}];
  const sp=pickRespawn(pool,entries,entries.get(0));
  assert.deepEqual(sp,{x:5000,y:0});
});
