import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {MotionSessions,pickRespawn} from '../server/src/motion.js';
import {DEFAULT_SETTINGS} from '../shared/constants.js';
import {FLAG} from '../shared/config.js';

const running=[];
afterEach(()=>{for(const {motion,r} of running.splice(0)) motion.stop(r);});
function boot({mode='solo',scoreLimit=300}={}) {
  const sent=[];let ended=0;
  const make=(id,slot,team)=>{
    const p={id,name:'খেলোয়াড়'+slot,ip:'1.1.1.'+slot,pingMs:0,characterId:'durjoy',team,
      ws:{readyState:1,bufferedAmount:0,send(text){sent.push({to:id,msg:JSON.parse(text)});}}};
    return p;
  };
  const p1=make('a',0,mode==='team'?'blue':null),p2=make('b',1,mode==='team'?'red':null);
  const r={code:'ABCD',settings:{...DEFAULT_SETTINGS,mode,scoreLimit},players:[p1,p2],state:'running'};
  p1.room=p2.room='ABCD';
  const motion=new MotionSessions(()=>{},{onEnd:()=>{ended++;}});
  motion.start(r);running.push({motion,r});
  const session=motion.active.get(r.code);
  session.stop?.();
  session.startAt=0;session.endsAt=Date.now()+600000;
  const e1=session.entries.get('a'),e2=session.entries.get('b');
  const flag=session.flag;
  Object.assign(e1,{x:flag.x,y:flag.y,vx:0,vy:0,protectUntil:0,nextFireAt:0});
  Object.assign(e2,{x:flag.x+800,y:flag.y,vx:0,vy:0,protectUntil:0});
  const msgs=(type,to)=>sent.filter(s=>(!to||s.to===to)&&s.msg.t===type).map(s=>s.msg);
  const clear=()=>{sent.length=0;};
  let n=1;
  const ticks=(count)=>{for(let i=0;i<count;i++) motion.tick(r,session,n++);};
  return {motion,r,session,e1,e2,p1,p2,flag,msgs,clear,ticks,ended:()=>ended};
}

test('flag pickup needs a living, non-protected player; carrier earns 1 point per second',()=>{
  const {motion,session,flag,e1,e2,msgs,clear,ticks}=boot();
  e1.protectUntil=Date.now()+5000;
  e2.x=flag.x+800;
  clear();
  ticks(1);
  assert.equal(flag.st,0,'protected player cannot pick up the flag');
  assert.equal(msgs('flag_event').length,0);
  e1.protectUntil=0;
  ticks(1);
  assert.equal(flag.st,1);assert.equal(flag.by,e1.slot);
  const taken=msgs('flag_event')[0];
  assert.equal(taken.ev,'taken');assert.equal(taken.by,e1.slot);
  clear();
  ticks(30); // 30 ticks at 30 Hz = 1 second
  assert.equal(e1.score,1);
  clear();session.infoAt=0;ticks(1);
  assert.equal(msgs('match_info').length,2,'match_info is broadcast to both players');
  const info=msgs('match_info').at(-1);
  assert.equal(info.flag.st,1);assert.equal(info.flag.by,e1.slot);
  assert.equal(info.sc.find(r=>r[0]===e1.slot)[1],1);
});

test('kill gives 1 point, killing the carrier gives 5 and drops the flag',()=>{
  // A normal kill gives 1 point.
  const a=boot();
  a.motion.kill(a.session,a.e2,a.e1.slot,'gulel');
  assert.equal(a.e1.score,FLAG.killPoints);
  assert.equal(a.flag.st,0);
  // Killing the carrier gives 5 points and drops the flag at the carrier.
  const b=boot();
  b.ticks(1);
  assert.equal(b.flag.st,1);assert.equal(b.flag.by,b.e1.slot);
  b.clear();
  const carrierPos={x:b.e1.x,y:b.e1.y};
  b.motion.kill(b.session,b.e1,b.e2.slot,'katta');
  assert.equal(b.e1.score,0,'dead player earns nothing');
  assert.equal(b.e2.score,FLAG.carrierKillPoints);
  assert.equal(b.flag.st,2,'flag drops where the carrier fell');
  assert.equal(b.flag.x,carrierPos.x);assert.equal(b.flag.y,carrierPos.y);
  const drop=b.msgs('flag_event').find(m=>m.ev==='dropped');
  assert.ok(drop);assert.equal(drop.by,b.e1.slot);
  assert.ok(drop.at>Date.now()+FLAG.dropReturnMs-2000);
});

test('the player who dropped the flag cannot pick it up again for 1.5 s',()=>{
  const {motion,session,flag,e1,e2,ticks}=boot();
  e2.x=flag.x+800;
  ticks(1);
  assert.equal(flag.by,e1.slot);
  const now=Date.now();
  motion.dropFlag(session,now);
  assert.equal(flag.st,2);
  Object.assign(e1,{x:flag.x,y:flag.y,dead:false,protectUntil:0});
  ticks(1);
  assert.equal(flag.st,2,'dropper is blocked for 1.5 s');
  flag.blockedUntil=Date.now()-1;
  ticks(1);
  assert.equal(flag.st,1,'another player (or the dropper later) can pick it up');
  assert.equal(flag.by,e1.slot);
});

test('dropped flag returns home after 12 s when nobody picks it up',()=>{
  const {motion,session,flag,e1,e2,msgs,ticks,clear}=boot();
  ticks(1);
  assert.equal(flag.by,e1.slot);
  motion.kill(session,e1,null,'water');
  assert.equal(flag.st,2);
  // Keep both players far away from the dropped flag.
  e2.x=flag.x+2000;e2.y=flag.y;
  clear();
  flag.at=Date.now()-1;
  ticks(1);
  assert.equal(flag.st,0);
  assert.equal(flag.by,null);
  assert.equal(flag.x,session.map.flagSpawn.x);
  assert.equal(flag.y,session.map.flagSpawn.y);
  assert.equal(msgs('flag_event')[0].ev,'returned');
});

test('a carrier who disconnects drops the flag at their position',()=>{
  const {motion,session,r,flag,e1,msgs,ticks,clear}=boot();
  ticks(1);
  assert.equal(flag.by,e1.slot);
  // The carrier walks away from the flag spot, then disconnects.
  e1.x=flag.x+120;e1.y=flag.y+40;
  ticks(1);
  clear();
  r.players=r.players.filter(p=>p!==e1.player);
  motion.leave(r,e1.player);
  assert.equal(flag.st,2);
  assert.equal(flag.x,120+session.map.flagSpawn.x);
  assert.equal(flag.y,40+session.map.flagSpawn.y);
  assert.equal(msgs('flag_event').find(m=>m.ev==='dropped').by,e1.slot);
});

test('score limit ends the match and sends the result table',()=>{
  const {motion,session,e1,e2,msgs,clear,ended}=boot({scoreLimit:300});
  e1.score=299;
  clear();
  motion.kill(session,e2,e1.slot,'gulel');
  assert.equal(e1.score,300);
  const end=msgs('match_end')[0];
  assert.ok(end);assert.equal(end.winner,e1.slot);assert.equal(end.reason,'score');assert.equal(end.sudden,false);
  const row=end.sc.find(r=>r[0]===e1.slot);
  assert.equal(row[1],300);assert.equal(row[2],1);
  assert.equal(msgs('match_state').at(-1).state,'ended');
  assert.equal(ended(),1);
  // Nothing changes after the match ended.
  const before=JSON.stringify(e1.score)+JSON.stringify(e2.score);
  motion.tick(session.room,session,99);
  assert.equal(JSON.stringify(e1.score)+JSON.stringify(e2.score),before);
});

test('time up with a tie starts sudden death; the next point wins',()=>{
  const {motion,session,e1,e2,msgs,clear,ended,ticks}=boot();
  e1.score=3;e2.score=3;
  session.endsAt=Date.now()-1;
  clear();
  ticks(1);
  assert.equal(session.sudden,true);
  assert.equal(ended(),0);
  const running=msgs('match_state').find(m=>m.state==='running');
  assert.ok(running && running.sudden===true);
  assert.ok(msgs('match_info').at(-1).sudden===true);
  motion.kill(session,e2,e1.slot,'gulel');
  const end=msgs('match_end')[0];
  assert.equal(end.reason,'sudden');assert.equal(end.winner,e1.slot);assert.equal(end.sudden,true);
  assert.equal(ended(),1);
});

test('time up with a clear leader ends the match normally',()=>{
  const {session,e1,e2,msgs,ended,ticks}=boot();
  e1.score=5;e2.score=2;
  session.endsAt=Date.now()-1;
  ticks(1);
  const end=msgs('match_end')[0];
  assert.equal(end.reason,'time');assert.equal(end.winner,e1.slot);assert.equal(end.sudden,false);
  assert.equal(ended(),1);
});

test('respawn prefers a spot far from enemies and the flag',()=>{
  const pool=[{x:100,y:0},{x:500,y:0},{x:1000,y:0}];
  const entries=new Map([[0,{x:500,y:0,dead:false}],[1,{x:0,y:0,dead:false}]]);
  // Without a flag the spawn farthest from the enemy wins.
  assert.deepEqual(pickRespawn(pool,entries,entries.get(1)),{x:1000,y:0});
  // With the flag near x=1000, the spawn at x=100 is preferred instead? No: it is close to the enemy at x=0
  // but 400 px from the flag, while x=1000 sits on the flag. The flag penalty keeps it away from x=1000.
  const entries2=new Map([[0,{x:0,y:0,dead:false}],[1,{x:1500,y:0,dead:false}]]);
  const withFlag=pickRespawn(pool,entries2,entries2.get(1),{x:1000,y:0});
  assert.equal(withFlag.x,500,'stays away from the flag and the other player');
});
