import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {MotionSessions} from '../server/src/motion.js';
import {RoomManager} from '../server/src/rooms.js';
import {readConfig} from '../server/src/config.js';
import {DEFAULT_SETTINGS} from '../shared/constants.js';
import {COMBAT} from '../shared/config.js';

const running=[];
afterEach(()=>{for(const {motion,r} of running.splice(0)) motion.stop(r);});
function fakePlayer(id,slot,team=null){
  return {id,name:'খেলোয়াড়'+slot,ip:'1.1.1.'+slot,pingMs:0,characterId:'durjoy',team,
    ws:{readyState:1,bufferedAmount:0,send(text){this.sent.push({to:id,msg:JSON.parse(text)});}},sent:[]};
}
// Two-player running match (team or solo), manual ticks.
function boot({mode='team',scoreLimit=300}={}) {
  const sent=[];
  const make=(id,slot,team)=>{
    const p=fakePlayer(id,slot,mode==='team'?team:null);
    p.ws.send=text=>{sent.push({to:id,msg:JSON.parse(text)});};
    return p;
  };
  const p1=make('a',0,'blue'),p2=make('b',1,'red');
  const r={code:'ABCD',settings:{...DEFAULT_SETTINGS,mode,scoreLimit,maxPlayers:6},players:[p1,p2],state:'running'};
  p1.room=p2.room='ABCD';
  let ended=0;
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
  const ticks=count=>{for(let i=0;i<count;i++) motion.tick(r,session,n++);};
  return {motion,r,session,e1,e2,p1,p2,flag,msgs,clear,ticks,ended:()=>ended,sent};
}

test('team mode: friendly fire is off and flag points go to the team',()=>{
  const {motion,session,e1,e2,flag,msgs,clear,ticks}=boot();
  // Blue vs Red: damage works.
  assert.equal(motion.damage(session,e2,30,e1.slot,'gulel'),true);
  assert.equal(e2.hp,70);
  // Make e2 a blue teammate: friendly fire is ignored.
  e2.player.team='blue';
  e2.hp=100;
  assert.equal(motion.damage(session,e2,30,e1.slot,'gulel'),false);
  assert.equal(e2.hp,100);
  // Flag hold gives the point to the carrier's team.
  e2.player.team='red';e2.x=flag.x+800;
  ticks(1);
  assert.equal(flag.by,e1.slot);
  ticks(30);
  assert.deepEqual(session.teamScores,{blue:1,red:0});
  assert.equal(e1.score,1);
  clear();session.infoAt=0;ticks(1);
  assert.deepEqual(msgs('match_info').at(-1).ts,[1,0]);
  // Killing the red carrier gives Blue 5 points.
  // Red picks up the flag; killing the red carrier gives Blue 5 more points.
  session.flag.st=1;session.flag.by=e2.slot;
  motion.kill(session,e2,e1.slot,'gulel');
  assert.deepEqual(session.teamScores,{blue:6,red:0});
});

test('team mode: friendly fire also blocks explosions against teammates',()=>{
  const {motion,session,e1,e2}=boot();
  Object.assign(e1,{x:500,y:-50});Object.assign(e2,{x:520,y:-50});
  e2.player.team='blue';e2.hp=100;
  motion.explode(session,510,-50,e1.slot,185,95,'bomaa');
  assert.equal(e2.hp,100,'teammate takes no explosion damage');
  e2.player.team='red';
  motion.explode(session,510,-50,e1.slot,185,95,'bomaa');
  assert.ok(e2.hp<100,'enemy takes explosion damage');
});

test('team mode: score limit win reports the team',()=>{
  const {motion,session,e1,e2,msgs,ended}=boot();
  session.teamScores.blue=299;
  motion.kill(session,e2,e1.slot,'gulel');
  const end=msgs('match_end').at(-1);
  assert.equal(end.team,'blue');
  assert.equal(end.reason,'score');
  assert.equal(end.winner,e1.slot);
  assert.equal(ended(),1);
});

test('team mode: time-up tie starts sudden death; next point gives the team the win',()=>{
  const {motion,session,e1,e2,msgs,ended,ticks}=boot();
  session.teamScores.blue=4;session.teamScores.red=4;
  session.endsAt=Date.now()-1;
  ticks(1);
  assert.equal(session.sudden,true);
  assert.equal(ended(),0);
  assert.ok(msgs('match_state').some(m=>m.state==='running' && m.sudden===true));
  motion.kill(session,e2,e1.slot,'gulel');
  const end=msgs('match_end').at(-1);
  assert.equal(end.team,'blue');assert.equal(end.reason,'sudden');assert.equal(end.sudden,true);
  assert.equal(ended(),1);
});

test('team mode: time-up with a clear team leader ends the match',()=>{
  const {session,e1,e2,msgs,ended,ticks}=boot();
  session.teamScores.blue=2;session.teamScores.red=7;
  void e1;void e2;
  session.endsAt=Date.now()-1;
  ticks(1);
  const end=msgs('match_end').at(-1);
  assert.equal(end.team,'red');assert.equal(end.reason,'time');
  assert.equal(ended(),1);
});

test('mid-match join: new player gets a free slot, spawn protection and match_start',()=>{
  const {motion,r,session,e1,e2,msgs,clear,sent}=boot();
  const p3=fakePlayer('c',2,'blue');
  p3.ws.send=text=>{sent.push({to:'c',msg:JSON.parse(text)});};
  r.players.push(p3);
  clear();
  motion.join(r,p3);
  const e3=session.entries.get('c');
  assert.ok(e3);assert.equal(e3.slot,2);assert.equal(e3.player,p3);
  assert.equal(e3.disconnected,false);
  assert.ok(e3.protectUntil>Date.now()+1500,'2 s spawn protection');
  // Existing players are told about the join; the new player gets the full start.
  const joined=msgs('player_joined','a')[0];
  assert.ok(joined);assert.equal(joined.slot,2);assert.equal(joined.team,'blue');
  const start=msgs('match_start','c')[0];
  assert.ok(start);assert.equal(start.players.length,3);
  assert.ok(start.pickups.length>0);
  // Protected joiner cannot be damaged.
  assert.equal(motion.damage(session,e3,50,e2.slot,'gulel'),false);
  void e1;
});

test('reconnect keeps the slot, team and score; disconnect hides the player',()=>{
  const {motion,r,session,e1,msgs,clear,ticks,sent}=boot();
  e1.score=7;session.teamScores.blue=7;
  ticks(1);
  clear();
  motion.disconnect(r,e1.player);
  const e=session.entries.get('a');
  assert.equal(e.disconnected,true);
  assert.equal(session.flag.st,2,'carrier disconnect drops the flag');
  // Snapshots mark the disconnected player as gone (dead bit) for others.
  session.infoAt=0;
  motion.tick(r,session,2);
  const snap=msgs('snap','b').at(-1);
  const row=snap.p.find(row=>row[0]===e1.slot);
  assert.ok(row && (row[5]&16)!==0);
  // The same player reconnects on a new connection.
  const np=fakePlayer('a',0,'blue');np.ws.send=text=>{sent.push({to:'a',msg:JSON.parse(text)});};
  clear();
  motion.rejoin(r,np);
  assert.equal(e.player,np);assert.equal(e.disconnected,false);
  assert.equal(e.score,7,'score is kept');
  assert.equal(np.team,'blue','team is kept');
  assert.ok(msgs('match_start','a').length===1);
  assert.equal(session.entries.size,2);
});

test('quick match fills one shared 16-player lobby that starts by itself',()=>{
  const rooms=new RoomManager(readConfig({}),()=>{},()=>{});
  const p=id=>({id,name:id,ip:id,characterId:'durjoy',pingMs:0});
  const a=p('a'),b=p('b'),c=p('c');
  // A room made with room_create is not joined by quick match.
  assert.equal(rooms.create(a,{...DEFAULT_SETTINGS,mode:'team',maxPlayers:3}),null);
  const custom=a.room;
  assert.equal(rooms.quick(b),null);
  const q=rooms.rooms.get(b.room);
  assert.equal(q.quick,true);assert.notEqual(b.room,custom);
  assert.equal(q.settings.maxPlayers,16);
  // Random players land in the same shared lobby; two players start the countdown.
  assert.equal(rooms.quick(c),null);assert.equal(c.room,b.room);
  assert.equal(q.state,'countdown');
  assert.equal(rooms.rooms.get(custom).players.length,1);
  // Quick lobbies stay out of the public room list.
  assert.ok(rooms.list().every(x=>x.code!==q.code));
  // When 16 seats are taken, the next player opens another shared lobby.
  for(let i=4;i<=17;i++) assert.equal(rooms.quick(p('p'+i)),null);
  assert.equal(q.players.length,16);
  const extra=p('extra');assert.equal(rooms.quick(extra),null);
  assert.notEqual(extra.room,q.code);
  // Clean up countdown timers.
  for(const r of [...rooms.rooms.values()]) for(const x of [...r.players]) rooms.remove(x);
  assert.equal(rooms.rooms.size,0);
});

test('16 players start together and a 17th is refused',()=>{
  const rooms=new RoomManager(readConfig({}),()=>{},()=>{}, {});
  const s={...DEFAULT_SETTINGS,mode:'solo',maxPlayers:16,mapId:'dhaka'};
  for(let i=0;i<16;i++) {
    const p={id:'p'+i,name:'খেলোয়াড়',ip:'10.0.0.'+i,characterId:'durjoy',pingMs:0,ws:{readyState:1,bufferedAmount:0,send(){}}};
    if(i===0) rooms.create(p,s);else assert.equal(rooms.join(p,rooms.list()[0].code),null);
  }
  const r=[...rooms.rooms.values()][0];
  assert.equal(r.players.length,16);
  const extra={id:'x',name:'বাড়তি',ip:'10.0.0.99',characterId:'durjoy',pingMs:0};
  assert.equal(rooms.join(extra,r.code),'room_full');
  // Room full check uses the room maxPlayers setting.
  assert.ok(COMBAT.respawnMs===3000);
});
