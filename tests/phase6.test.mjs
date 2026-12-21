import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {MotionSessions} from '../server/src/motion.js';
import {DEFAULT_SETTINGS} from '../shared/constants.js';
import {COMBAT} from '../shared/config.js';

const running=[];
afterEach(()=>{for(const {motion,r} of running.splice(0)) motion.stop(r);});

function boot() {
  const sent=[];
  const make=(id,slot)=>{
    const p={id,name:'খেলোয়াড়'+slot,ip:'1.1.1.'+slot,pingMs:0,characterId:'durjoy',team:null};
    p.ws={readyState:1,bufferedAmount:0,send:text=>{sent.push({to:id,msg:JSON.parse(text)});}};
    return p;
  };
  const p1=make('a',0),p2=make('b',1);
  const r={code:'ABCD',settings:{...DEFAULT_SETTINGS,mode:'solo',maxPlayers:6},players:[p1,p2],state:'running'};
  p1.room=p2.room='ABCD';
  const motion=new MotionSessions(()=>{},{onEnd:()=>{}});
  motion.start(r);running.push({motion,r});
  const session=motion.active.get(r.code);
  session.stop?.();
  session.startAt=0;session.endsAt=Date.now()+600000;
  const e1=session.entries.get('a'),e2=session.entries.get('b');
  const flag=session.flag;
  Object.assign(e1,{x:400,y:-100,vx:0,vy:0,protectUntil:0});
  Object.assign(e2,{x:1400,y:-100,vx:0,vy:0,protectUntil:0});
  let q=1;
  const state=(e,over)=>motion.message(r,e.player,{t:'state',q:q++,x:e.x,y:e.y,vx:0,vy:0,f:0,fuel:100,...over});
  const places=to=>sent.filter(s=>(!to||s.to===to)&&s.msg.t==='place').map(s=>s.msg);
  return {motion,r,session,e1,e2,p1,state,places,flag};
}

test('movement sanity: normal 20 Hz steps are accepted',()=>{
  const {session,e1,state}=boot();
  for(let i=0;i<20;i++) state(e1,{x:e1.x+12,y:e1.y,vy:0});
  assert.equal(e1.x,400+12*20);
  assert.equal(session.sanity,0);
});

test('movement sanity: a teleport step is rejected and corrected to the server position',()=>{
  const {session,e1,state,places}=boot();
  state(e1,{x:410,y:-100});
  const before=places('a').length;
  state(e1,{x:900,y:-100});                 // 490 px in a few ms: impossible
  assert.equal(e1.x,410,'server keeps its last position');
  assert.equal(e1.q,1,'rejected sequence is not stored');
  assert.equal(session.sanity,1);
  assert.equal(places('a').length,before+1);
  assert.deepEqual(places('a').at(-1),{t:'place',x:410,y:-100,why:'correction',q:1});
  // A normal step from the corrected position is accepted again.
  state(e1,{x:422,y:-100});
  assert.equal(e1.x,422);
  assert.equal(session.sanity,1);
});

test('movement sanity: a long pause allows only a bounded catch-up step',()=>{
  const {session,e1,state,places}=boot();
  state(e1,{x:400,y:-100});
  e1.stateAt=Date.now()-2000;              // pretend the client was silent for 2 s
  const allowed=COMBAT.stateTolerancePx+COMBAT.stateMaxPxPerSec*COMBAT.stateMaxWindowMs/1000;
  state(e1,{x:400+allowed-5,y:-100});      // just inside the window
  assert.equal(e1.x,400+allowed-5);
  assert.equal(session.sanity,0);
  e1.stateAt=Date.now()-2000;
  const from=e1.x;
  state(e1,{x:from+allowed+80,y:-100});    // beyond the window cap
  assert.equal(e1.x,from);
  assert.equal(session.sanity,1);
  assert.equal(places('a').at(-1).why,'correction');
});

test('movement sanity: reported speed is clamped and fuel stays in 0..100',()=>{
  const {e1,state}=boot();
  state(e1,{x:400,y:-100});
  state(e1,{x:405,y:-100,vx:99999,vy:-99999,fuel:-40});
  assert.equal(e1.vx,COMBAT.stateMaxVx);
  assert.equal(e1.vy,-COMBAT.stateMaxVy);
  assert.equal(e1.fuel,0);
  state(e1,{x:410,y:-100,fuel:999});
  assert.equal(e1.fuel,100);
});

test('movement sanity: the first state after a respawn is not rejected',()=>{
  const {motion,session,e1,state}=boot();
  state(e1,{x:400,y:-100});
  motion.kill(session,e1,null,'spike',Date.now());
  assert.equal(e1.dead,true);
  motion.respawnEntry(session,e1,Date.now());
  assert.equal(e1.stateAt,undefined);
  // The respawn place put the player at a far spawn point; the first state may be anywhere near it.
  state(e1,{x:e1.x+5,y:e1.y});
  assert.equal(e1.x,e1.x);
  assert.equal(session.sanity,0);
});

test('deploy files: every runtime script and style in index.html exists and is NOT excluded by .vercelignore',()=>{
  const root=new URL('../',import.meta.url);
  const html=readFileSync(new URL('index.html',root),'utf8');
  const ignore=readFileSync(new URL('.vercelignore',root),'utf8').split(/\r?\n/).map(s=>s.trim()).filter(s=>s && !s.startsWith('#'));
  const refs=[...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m=>m[1])
    .filter(u=>!/^(https?:|data:|mailto:)/.test(u))
    .map(u=>u.replace(/^\.\//,'').split('?')[0]);
  assert.ok(refs.length>0);
  for(const ref of refs) {
    assert.ok(existsSync(new URL(ref,root)),ref+' exists at the repo root');
    assert.ok(!ignore.some(pattern=>new RegExp('^'+pattern.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\/$/,'(/|$)')).test(ref)),ref+' is not ignored by Vercel');
  }
  assert.ok(!refs.some(r=>r.startsWith('scripts/')),'no runtime file lives in the Vercel-ignored scripts/ directory');
});
