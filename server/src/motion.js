// Online match simulation for "পতাকা তুলে ধরো".
// The client owns its own movement. This module owns everything else:
// weapon fire validation, bullets, grenades, gas, damage, death, respawn,
// pickups and the snapshots sent to clients.
import {readFileSync} from 'node:fs';
import {LIMITS, MOTION, COMBAT, FLAG} from '../../shared/config.js';
import {MAP_CATALOG} from '../../shared/constants.js';
import {encode} from '../../shared/protocol.js';
import {WEAPONS, GRENADES, PICKUP_WEAPONS, START_WEAPON, START_NADES} from '../../shared/weapons.js';
import {pointInRect, pointInSolid} from '../../shared/geometry.js';
const maps=new Map(MAP_CATALOG.map(({id})=>[id,JSON.parse(readFileSync(new URL('../../maps/'+id+'.json',import.meta.url),'utf8'))]));
const mono=()=>Number(process.hrtime.bigint())/1e6;
const nowMs=()=>Date.now();
const round=n=>Math.round(n*10)/10;
export const newerSequence=(a,b)=>b===null || ((a-b+65536)%65536)>0 && ((a-b+65536)%65536)<32768;
export function interestRows(rows,slot) {
  if(rows.length<=6) return rows;
  const me=rows.find(r=>r[0]===slot);
  if(!me) return [];
  const near=[],far=[];
  for(const row of rows) {
    const dx=Math.abs(row[1]-me[1]),dy=Math.abs(row[2]-me[2]);
    if(dx<=MOTION.viewW*.75 && dy<=MOTION.viewH*.75) near.push(row);
    else far.push({row,d:dx*dx+dy*dy});
  }
  far.sort((a,b)=>a.d-b.d);
  return near.concat(far.slice(0,4).map(v=>v.row));
}
// A drift-corrected scheduler. Each deadline is based on the original epoch.
export function scheduleTicks(step,{now=mono,delay=setTimeout,cancel=clearTimeout,hz=MOTION.serverTickHz}={}) {
  const period=1000/hz,epoch=now();let n=0,timer,stopped=false;
  const run=()=>{
    if(stopped) return;
    const current=now();
    if(current+0.1<epoch+n*period) {timer=delay(run,Math.max(0,epoch+n*period-current));return;}
    step(n++);
    // Avoid an unbounded catch-up loop after a suspended process.
    n=Math.max(n,Math.floor((now()-epoch)/period));
    timer=delay(run,Math.max(0,epoch+n*period-now()));
  };
  timer=delay(run,0);
  return ()=>{stopped=true;cancel(timer);};
}
// Pick the spawn point farthest from all other living players.
export function pickRespawn(pool,entries,self,flag=null) {
  let best=pool[0],score=-Infinity;
  for(const sp of pool) {
    let min=Infinity;
    for(const e of entries.values()) if(e!==self && !e.dead) min=Math.min(min,Math.hypot(e.x-sp.x,e.y-sp.y));
    let s=Math.min(min,900);
    // Stay away from the flag as well when it sits at a fixed spot.
    if(flag) s=Math.min(s,Math.hypot(sp.x-flag.x,sp.y-flag.y)*0.8);
    s+=Math.random()*20;
    if(s>score) {score=s;best=sp;}
  }
  return best;
}
// Position of an entry `ms` ago, from its reported movement history.
export function rewindPosition(history,at) {
  if(!history.length) return null;
  if(at<=history[0].t) return {x:history[0].x,y:history[0].y};
  const last=history[history.length-1];
  if(at>=last.t) return {x:last.x,y:last.y};
  for(let i=history.length-1;i>0;i--) {
    const a=history[i-1],b=history[i];
    if(at>=a.t) {
      const k=(at-a.t)/(b.t-a.t||1);
      return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k};
    }
  }
  return {x:last.x,y:last.y};
}
function defaultLoadout() {
  const def=WEAPONS[START_WEAPON];
  return {idx:0,slots:[{key:START_WEAPON,mag:def.mag,reserve:Infinity},{key:null,mag:0,reserve:0}],
    nades:START_NADES,reloadUntil:0,nextFireAt:0,meleeReadyAt:0,nadeReadyAt:0};
}
export class MotionSessions {
  constructor(send,{onEnd=()=>{},log=()=>{}}={}) {
    this.send=send;this.onEnd=onEnd;this.log=log;this.active=new Map();
  }
  start(room) {
    this.stop(room);
    const map=maps.get(room.settings.mapId);
    if(!map) throw Error('Unknown map');
    const used={ffa:0,blue:0,red:0},entries=new Map();
    room.players.forEach((p,slot)=>{
      const group=room.settings.mode==='team'?p.team:'ffa';
      const spawn=map.spawns[group][used[group]++%map.spawns[group].length];
      const loadout=defaultLoadout();
      entries.set(p.id,{slot,player:p,x:spawn.x,y:spawn.y,vx:0,vy:0,f:0,q:null,fuel:100,
        hp:100,dead:false,protectUntil:0,respawnAt:0,respawn:null,kills:0,deaths:0,history:[],
        score:0,holdMs:0,disconnected:!!p.disconnected,
        ...loadout});
    });
    const startAt=nowMs()+3000,endsAt=startAt+room.settings.timeLimitSec*1000;
    const session={map,room,entries,startAt,endsAt,n:0,nextId:1,tickMs:0,tickMax:0,ticks:0,rx:0,tx:0,bytes:0,skipped:0,tickSamples:[],
      bullets:[],nades:[],gas:[],pickups:map.pickups.map((p,i)=>({i,type:p.type,x:p.x,y:p.y,respawnSec:p.respawnSec??15,
        active:true,at:0,weapon:p.type==='weapon'?PICKUP_WEAPONS[Math.floor(Math.random()*PICKUP_WEAPONS.length)]:null})),
      lastLog:0,
      // The Bangladesh flag: st 0 = home, 1 = carried, 2 = dropped.
      flag:{st:0,x:map.flagSpawn.x,y:map.flagSpawn.y,by:null,at:0,blockedUntil:0},
      // Team mode keeps one score per team; solo mode uses each player's own score.
      teamScores:{blue:0,red:0},
      sudden:false,ended:false,infoAt:0,sanity:0};
    this.active.set(room.code,session);
    const players=room.players.map(p=>{
      const {slot,x,y}=entries.get(p.id);
      return {slot,id:p.id,name:p.name,characterId:p.characterId,team:p.team,x,y};
    });
    const pickups=session.pickups.filter(p=>p.active).map(p=>({ty:p.type,x:p.x,y:p.y}));
    for(const p of room.players) {
      this.send(p,{t:'match_start',mapId:map.id,serverTime:nowMs(),startAt,endsAt,settings:room.settings,players,pickups});
      this.sendLoadout(entries.get(p.id));
    }
    session.stop=scheduleTicks(n=>{
      const at=mono();
      try { this.tick(room,session,n); } catch(e) { this.log('error',{message:'match tick failed'}); }
      const elapsed=mono()-at;session.tickMs+=elapsed;session.tickMax=Math.max(session.tickMax,elapsed);session.ticks++;
      session.tickSamples.push(elapsed);
      if(session.tickSamples.length>12000) session.tickSamples.shift();
    });
    session.metrics=setInterval(()=>{
      if(!this.active.has(room.code)) return;
      if(nowMs()-session.lastLog>=60000 || !session.lastLog) {
        session.lastLog=nowMs();
        this.log('motion_metrics',{code:room.code,tickAvgMs:session.ticks?session.tickMs/session.ticks:0,
          tickMaxMs:session.tickMax,stateMessages:session.rx,snapshots:session.tx,bytes:session.bytes,skipped:session.skipped,sanityRejects:session.sanity});
      }
    },60000);
    session.metrics.unref();
  }
  broadcast(session,msg,except=null) {
    const text=encode(msg);
    for(const p of session.room.players) {
      if(p===except || p.ws.readyState!==1) continue;
      if(p.ws.bufferedAmount>MOTION.backpressureBytes) {session.skipped++;continue;}
      p.ws.send(text);session.tx++;session.bytes+=Buffer.byteLength(text);
    }
  }
  sendTo(session,player,msg) {
    if(player.ws.readyState!==1) return;
    const text=encode(msg);
    if(player.ws.bufferedAmount>MOTION.backpressureBytes) return;
    player.ws.send(text);session.tx++;session.bytes+=Buffer.byteLength(text);
  }
  sendLoadout(e) {
    const session=this.active.get(e.player.room);
    if(!session) return;
    const reloadMs=Math.max(0,Math.round(e.reloadUntil-nowMs()));
    this.sendTo(session,e.player,{t:'loadout',idx:e.idx,
      s:e.slots.map(s=>({k:s.key||START_WEAPON,mag:s.mag,res:s.reserve===Infinity?-1:s.reserve})),
      nades:e.nades,reloadMs});
  }
  // One 30 Hz simulation step: timers, respawns, flag, bullets, grenades, gas, pickups and snapshots.
  tick(room,session,n) {
    const now=nowMs();
    if(session.ended) return;
    if(now<session.startAt) return;
    const dt=COMBAT.bulletStepMs/1000,map=session.map,solids=map.solids;
    // Time limit: a tie at the top starts sudden death instead of ending the match.
    if(!session.sudden && now>=session.endsAt) {
      const top=this.topScores(session);
      if(top.length>1) {
        session.sudden=true;
        this.broadcast(session,{t:'match_state',state:'running',sudden:true});
      } else {
        this.finishMatch(session,this.leadSlot(session,top[0]),'time');return;
      }
    }
    for(const e of session.entries.values()) {
      if(e.dead && now>=e.respawnAt) this.respawnEntry(session,e,now);
      if(e.reloadUntil && now>=e.reloadUntil) this.finishReloadEntry(session,e);
    }
    this.stepFlag(session,now);
    if(session.ended) return;
    this.stepBullets(session,now,dt);
    if(session.ended) return;
    this.stepNades(session,now,dt);
    this.stepGas(session,now);
    if(session.ended) return;
    this.stepPickups(session,now);
    if(now-session.infoAt>=FLAG.infoMs) {session.infoAt=now;this.broadcast(session,this.infoMessage(session,now));}
    if(n%2!==0) return;
    const f=session.flag;
    const rows=[...session.entries.values()].map(e=>[e.slot,round(e.x),round(e.y),Math.round(e.vx),Math.round(e.vy),
      (e.f&15)|(e.dead||e.disconnected?16:0)|(now<e.protectUntil?32:0)|(f.st===1&&f.by===e.slot?64:0),e.hp]);
    const s=now,number=session.n++;
    const common=rows.length<=6?encode({t:'snap',n:number,s,p:rows}):null;
    for(const p of room.players) {
      const e=session.entries.get(p.id);if(!e) continue;
      if(p.ws.bufferedAmount>MOTION.backpressureBytes) {session.skipped++;continue;}
      const text=common||encode({t:'snap',n:number,s,p:interestRows(rows,e.slot)});
      if(p.ws.readyState===1) {p.ws.send(text);session.tx++;session.bytes+=Buffer.byteLength(text);}
    }
  }
  // ---------- Damage, death, respawn ----------
  damage(session,e,amount,bySlot,kind,now=nowMs()) {
    if(e.dead || e.disconnected || now<e.protectUntil) return false;
    // Team mode: friendly fire is off.
    if(session.room.settings.mode==='team' && bySlot!==null && bySlot!==undefined) {
      const attacker=this.entryBySlot(session,bySlot);
      if(attacker && attacker.player.team===e.player.team) return false;
    }
    e.hp=Math.max(0,e.hp-Math.round(amount));
    this.broadcast(session,{t:'damage',to:e.slot,by:bySlot??null,hp:e.hp,a:Math.round(amount),k:kind});
    if(e.hp<=0) this.kill(session,e,bySlot,kind,now);
    return true;
  }
  kill(session,victim,bySlot,kind,now=nowMs()) {
    if(victim.dead) return;
    victim.dead=true;victim.deaths++;victim.hp=0;victim.vx=0;victim.vy=0;
    victim.respawnAt=now+COMBAT.respawnMs;
    const killer=bySlot===null||bySlot===undefined?null:[...session.entries.values()].find(e=>e.slot===bySlot&&e!==victim&&!e.disconnected);
    // Killing the flag carrier scores more; the flag drops where the carrier fell.
    const wasCarrier=session.flag.st===1 && session.flag.by===victim.slot;
    if(killer) killer.kills++;
    const {mode}=session.room.settings;
    const pool=session.map.spawns[mode==='team'?(victim.player.team||'blue'):'ffa'];
    const fp=session.flag.st!==1?session.flag:null;
    const sp=pickRespawn(pool,session.entries,victim,fp);
    victim.respawn={x:sp.x,y:sp.y};
    this.broadcast(session,{t:'death',v:victim.slot,by:killer?killer.slot:null,k:kind||'',x:round(victim.x),y:round(victim.y),at:victim.respawnAt});
    if(wasCarrier) this.dropFlag(session,now);
    if(killer && !session.ended) this.award(session,killer,wasCarrier?FLAG.carrierKillPoints:FLAG.killPoints,now);
  }
  // ---------- Flag and scoring ----------
  entryBySlot(session,slot) {
    for(const e of session.entries.values()) if(e.slot===slot) return e;
    return null;
  }
  // The player slot that represents a winning key (slot in solo, team name in team mode).
  leadSlot(session,key) {
    if(key===null || key===undefined) return null;
    if(session.room.settings.mode!=='team') return key;
    const list=[...session.entries.values()].filter(e=>e.player.team===key).sort((a,b)=>b.score-a.score);
    return list.length?list[0].slot:null;
  }
  stepFlag(session,now) {
    const f=session.flag,map=session.map;
    if(f.st===1) {
      const c=this.entryBySlot(session,f.by);
      if(!c || c.dead || c.disconnected) {this.dropFlag(session,now);return;}
      f.x=c.x;f.y=c.y;
      // The carrier earns one point per second held.
      c.holdMs+=COMBAT.bulletStepMs;
      while(c.holdMs>=FLAG.holdPointMs && !session.ended) {
        c.holdMs-=FLAG.holdPointMs;
        this.award(session,c,1,now);
      }
      return;
    }
    // Dropped flag returns home after the countdown.
    if(f.st===2 && now>=f.at) {
      f.st=0;f.x=map.flagSpawn.x;f.y=map.flagSpawn.y;f.by=null;f.at=0;f.blockedUntil=0;
      this.broadcast(session,{t:'flag_event',ev:'returned',by:null,x:round(f.x),y:round(f.y),at:0});
      return;
    }
    // A living, non-protected player who touches the flag picks it up.
    for(const e of session.entries.values()) {
      if(e.dead || e.disconnected || now<e.protectUntil) continue;
      if(f.st===2 && f.by===e.slot && now<f.blockedUntil) continue;
      if(Math.abs(e.x-f.x)>FLAG.pickupX || Math.abs(e.y-f.y)>FLAG.pickupY) continue;
      f.st=1;f.by=e.slot;f.at=0;f.blockedUntil=0;e.holdMs=0;
      this.broadcast(session,{t:'flag_event',ev:'taken',by:e.slot,x:round(f.x),y:round(f.y),at:0});
      break;
    }
  }
  dropFlag(session,now) {
    const f=session.flag;
    if(f.st!==1) return;
    const c=this.entryBySlot(session,f.by);
    if(c) {f.x=c.x;f.y=c.y;}
    f.st=2;f.at=now+FLAG.dropReturnMs;f.blockedUntil=now+FLAG.dropPickupBlockMs;
    this.broadcast(session,{t:'flag_event',ev:'dropped',by:f.by,x:round(f.x),y:round(f.y),at:f.at});
  }
  scoreRows(session) {
    return [...session.entries.values()].map(e=>[e.slot,e.score,e.kills,e.deaths,Math.round(e.holdMs)]);
  }
  // Leading keys at the top: player slots (solo) or team names (team mode).
  topScores(session) {
    if(session.room.settings.mode==='team') {
      const {blue,red}=session.teamScores;
      if(blue===red) return ['blue','red'];
      return [blue>red?'blue':'red'];
    }
    let max=-1,list=[];
    for(const e of session.entries.values()) {
      if(e.score>max) {max=e.score;list=[e.slot];}
      else if(e.score===max) list.push(e.slot);
    }
    return list;
  }
  infoMessage(session,now) {
    const f=session.flag;
    return {t:'match_info',s:now,endsAt:session.endsAt,sudden:session.sudden,
      flag:{st:f.st,x:round(f.x),y:round(f.y),by:f.st===1?f.by:null,at:f.st===2?f.at:0},
      sc:this.scoreRows(session),
      ...(session.room.settings.mode==='team'?{ts:[session.teamScores.blue,session.teamScores.red]}:{})};
  }
  award(session,e,points,now) {
    if(session.ended) return;
    const teamMode=session.room.settings.mode==='team';
    e.score+=points;
    if(teamMode) session.teamScores[e.player.team==='red'?'red':'blue']+=points;
    if(session.sudden) {this.finishMatch(session,e.slot,'sudden');return;}
    const limit=session.room.settings.scoreLimit;
    if((teamMode?session.teamScores[e.player.team==='red'?'red':'blue']:e.score)>=limit) this.finishMatch(session,e.slot,'score');
  }
  finishMatch(session,winnerSlot,reason) {
    if(session.ended) return;
    session.ended=true;
    const winner=winnerSlot??null;
    const teamMode=session.room.settings.mode==='team';
    const winnerEntry=winner===null?null:this.entryBySlot(session,winner);
    const team=teamMode&&winnerEntry?(winnerEntry.player.team==='red'?'red':'blue'):(winner===null?null:(winnerEntry?.player.team??null));
    const sc=this.scoreRows(session);
    this.broadcast(session,{t:'match_end',winner,team,sudden:session.sudden,reason,sc});
    this.broadcast(session,{t:'match_state',state:'ended',sudden:session.sudden});
    this.onEnd(session.room);
  }
  // Mid-match join and reconnect: add (or restore) a player in the running session.
  join(room,p) {
    const session=this.active.get(room.code);
    if(!session) return;
    const existing=session.entries.get(p.id);
    if(existing) {existing.player=p;existing.disconnected=false;this.sendStart(session,existing);return;}
    const used=new Set([...session.entries.values()].map(e=>e.slot));
    let slot=0;while(used.has(slot)&&slot<16) slot++;
    if(slot>=16) return;
    const now=nowMs(),map=session.map;
    const pool=map.spawns[room.settings.mode==='team'?(p.team==='red'?'red':'blue'):'ffa'];
    const fp=session.flag.st!==1?session.flag:null;
    const sp=pickRespawn(pool,session.entries,null,fp);
    const e={slot,player:p,x:sp.x,y:sp.y,vx:0,vy:0,f:0,q:null,fuel:100,hp:100,dead:false,
      protectUntil:now+COMBAT.spawnProtectMs,respawnAt:0,respawn:null,kills:0,deaths:0,history:[],
      score:0,holdMs:0,disconnected:false,...defaultLoadout()};
    session.entries.set(p.id,e);
    this.broadcast(session,{t:'player_joined',slot,id:p.id,name:p.name,characterId:p.characterId,team:p.team,x:round(sp.x),y:round(sp.y)},p);
    this.sendStart(session,e);
    this.log('match_join',{code:room.code,slot});
  }
  rejoin(room,p) {
    const session=this.active.get(room.code);
    const e=session?.entries.get(p.id);
    if(!e) return;
    e.player=p;e.disconnected=false;
    this.sendStart(session,e);
  }
  // First match_start for a player joining or reconnecting to a running match.
  sendStart(session,e) {
    const room=session.room,now=nowMs();
    const players=[...session.entries.values()].map(x=>({slot:x.slot,id:x.player.id,name:x.player.name,
      characterId:x.player.characterId,team:x.player.team,x:round(x.x),y:round(x.y)}));
    const pickups=session.pickups.filter(p=>p.active).map(p=>({ty:p.type,x:p.x,y:p.y}));
    this.sendTo(session,e.player,{t:'match_start',mapId:session.map.id,serverTime:now,startAt:now-1000,
      endsAt:session.endsAt,settings:room.settings,players,pickups});
    this.sendLoadout(e);
  }
  disconnect(room,p) {
    const session=this.active.get(room.code),e=session?.entries.get(p.id);
    if(!e) return;
    e.disconnected=true;e.vx=0;e.vy=0;
    if(session.flag.st===1 && session.flag.by===e.slot) {session.flag.x=e.x;session.flag.y=e.y;this.dropFlag(session,nowMs());}
  }
  // Preset quick chat: the server only relays one of the 5 fixed presets.
  chat(room,player,i) {
    const session=this.active.get(room?.code),e=session?.entries.get(player.id);
    if(!session || !e || e.disconnected) return;
    this.broadcast(session,{t:'chat_preset',o:e.slot,i});
  }
  respawnEntry(session,e,now) {
    e.dead=false;e.hp=100;e.x=e.respawn.x;e.y=e.respawn.y;e.vx=0;e.vy=0;e.f=0;e.fuel=100;
    e.protectUntil=now+COMBAT.spawnProtectMs;e.respawn=null;e.history=[];e.stateAt=undefined;
    Object.assign(e,defaultLoadout());
    this.broadcast(session,{t:'respawn',slot:e.slot,x:round(e.x),y:round(e.y),at:e.protectUntil});
    this.sendTo(session,e.player,{t:'place',x:round(e.x),y:round(e.y),why:'respawn',q:e.q??0});
    this.sendLoadout(e);
  }
  // ---------- Client messages ----------
  message(room,player,m) {
    const session=this.active.get(room?.code),e=session?.entries.get(player.id);
    if(!session || !e || e.disconnected) return;
    const now=nowMs();
    if(m.t==='state') {
      if(!newerSequence(m.q,e.q)) return;
      const x=Math.max(-50,Math.min(session.map.width+50,m.x)),y=Math.max(-200,Math.min(session.map.height+200,m.y));
      // Movement sanity (Phase 6): the client owns movement, so a step faster than the
      // game can move is rejected and the client is put back at the server position.
      if(e.stateAt!==undefined) {
        const dt=Math.max(0,Math.min(COMBAT.stateMaxWindowMs,now-e.stateAt));
        if(Math.hypot(x-e.x,y-e.y)>COMBAT.stateTolerancePx+COMBAT.stateMaxPxPerSec*dt/1000) {
          session.sanity++;e.stateAt=now;
          this.sendTo(session,e.player,{t:'place',x:round(e.x),y:round(e.y),why:'correction',q:e.q??0});
          return;
        }
      }
      e.stateAt=now;
      const vx=Math.max(-COMBAT.stateMaxVx,Math.min(COMBAT.stateMaxVx,m.vx));
      const vy=Math.max(-COMBAT.stateMaxVy,Math.min(COMBAT.stateMaxVy,m.vy));
      Object.assign(e,{q:m.q,x,y,vx,vy,f:m.f,fuel:Math.max(0,Math.min(100,m.fuel))});
      session.rx++;
      if(!e.dead) {
        e.history.push({t:now,x,y});
        while(e.history.length>1 && e.history[1].t<now-COMBAT.maxHistoryMs) e.history.shift();
      } else e.history=[];
      return;
    }
    if(now<session.startAt) return;
    if(e.dead && m.t!=='respawn_request') return;
    if(m.t==='fire') this.fire(session,e,m,now);
    else if(m.t==='reload') this.startReload(session,e,now);
    else if(m.t==='switch') this.switchWeapon(session,e,m.idx);
    else if(m.t==='nade') this.throwNade(session,e,m.type,m.a,now);
    else if(m.t==='melee') this.melee(session,e,m.a,now);
  }
  fire(session,e,m,now) {
    if(now<e.nextFireAt || now<e.reloadUntil) return;
    const slot=e.slots[e.idx];
    if(!slot || !slot.key) return;
    const def=WEAPONS[slot.key];
    if(!def) return;
    if(slot.mag<=0) {
      if(slot.reserve>0) this.startReload(session,e,now);
      else if(e.idx!==0) {e.idx=0;this.sendLoadout(e);}
      return;
    }
    const a=Number.isFinite(m.a)?m.a:0;
    e.nextFireAt=now+def.cooldown*1000;
    slot.mag--;
    const ox=e.x+Math.cos(a)*COMBAT.fireOriginX, oy=e.y+COMBAT.fireOriginY+Math.sin(a)*COMBAT.fireOriginX;
    for(let i=0;i<def.pellets;i++) {
      const angle=a+(Math.random()-0.5)*2*def.spread;
      const speed=def.speed*(def.pellets>1||def.kind==='flame'?0.85+Math.random()*0.3:1);
      const life=(def.life||1.4)*(def.pellets>1||def.kind==='flame'?0.85+Math.random()*0.3:1);
      const b={i:session.nextId++,o:e.slot,w:slot.key,k:def.kind,x:ox,y:oy,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
        life,dmg:def.dmg,boomR:def.boomR||(def.kind==='rocket'?170:def.kind==='potka'?108:0),
        boomDmg:def.boomDmg||(def.kind==='rocket'?70:def.kind==='potka'?46:0)};
      if(session.bullets.length>=400) session.bullets.shift();
      session.bullets.push(b);
      this.broadcast(session,{t:'bullet_spawn',i:b.i,o:e.slot,w:b.w,x:round(b.x),y:round(b.y),a:Math.round(angle*1000)/1000,s:Math.round(speed),life:Math.round(life*100)/100,st:now});
    }
    if(e.idx===0 && slot.reserve===Infinity) { /* infinite reserve, keep firing */ }
    if(slot.mag===0) {
      if(slot.reserve>0) this.startReload(session,e,now);
      else if(e.idx!==0) {e.idx=0;this.sendLoadout(e);}
    }
  }
  startReload(session,e,now) {
    if(e.reloadUntil) return;
    const slot=e.slots[e.idx],def=slot&&slot.key&&WEAPONS[slot.key];
    if(!def || slot.mag>=def.mag || slot.reserve<=0) return;
    e.reloadUntil=now+Math.max(1,Math.round(def.reload*1000));
    this.sendLoadout(e);
  }
  finishReloadEntry(session,e) {
    e.reloadUntil=0;
    const slot=e.slots[e.idx],def=slot&&slot.key&&WEAPONS[slot.key];
    if(def) {
      const need=def.mag-slot.mag;
      if(slot.reserve===Infinity) slot.mag=def.mag;
      else {const take=Math.min(need,slot.reserve);slot.mag+=take;slot.reserve-=take;}
    }
    this.sendLoadout(e);
  }
  switchWeapon(session,e,idx) {
    if(idx===e.idx) return;
    const slot=e.slots[idx];
    if(idx===1 && (!slot || !slot.key)) return;
    e.idx=idx;e.reloadUntil=0;
    this.sendLoadout(e);
  }
  throwNade(session,e,type,a,now) {
    if(e.nades<=0 || now<e.nadeReadyAt) return;
    const gd=GRENADES[type]||GRENADES.bomaa;
    e.nades--;e.nadeReadyAt=now+COMBAT.nadeCooldownMs;
    a=Number.isFinite(a)?a:0;
    const g={i:session.nextId++,o:e.slot,ty:type,x:e.x+Math.cos(a)*24,y:e.y-8+Math.sin(a)*24,
      vx:Math.cos(a)*COMBAT.nadeSpeed+e.vx*0.3,vy:Math.sin(a)*COMBAT.nadeSpeed+e.vy*0.2-30,fuse:gd.fuse||1.6};
    if(session.nades.length>=60) session.nades.shift();
    session.nades.push(g);
    this.broadcast(session,{t:'nade_shot',i:g.i,o:g.o,ty:g.ty,x:round(g.x),y:round(g.y),vx:Math.round(g.vx),vy:Math.round(g.vy),fuse:g.fuse,st:now});
  }
  melee(session,e,a,now) {
    if(now<e.meleeReadyAt) return;
    e.meleeReadyAt=now+COMBAT.meleeCooldownMs;
    this.broadcast(session,{t:'melee',o:e.slot,a});
    for(const t of session.entries.values()) {
      if(t===e || t.dead || t.disconnected) continue;
      const dx=t.x-e.x,dy=t.y-e.y,d=Math.hypot(dx,dy);
      if(d>COMBAT.meleeRange) continue;
      let diff=Math.atan2(dy,dx)-a;
      while(diff>Math.PI) diff-=Math.PI*2;
      while(diff<-Math.PI) diff+=Math.PI*2;
      if(Math.abs(diff)>COMBAT.meleeHalfAngle) continue;
      this.damage(session,t,COMBAT.meleeDamage,e.slot,'lathi',now);
    }
  }
  // ---------- Bullets ----------
  stepBullets(session,now,dt) {
    const {map}=session;
    for(let i=session.bullets.length-1;i>=0;i--) {
      const b=session.bullets[i];
      b.life-=dt;
      const booms=b.boomR>0;
      const boomKind=b.boomR>0?(b.k==='potka'?'potka':'bajrapat'):'';
      if(b.life<=0) {
        if(booms) this.explode(session,b.x,b.y,b.o,b.boomR,b.boomDmg,boomKind,now);
        session.bullets.splice(i,1);continue;
      }
      const total=Math.hypot(b.vx,b.vy)*dt;
      const steps=Math.max(1,Math.ceil(total/COMBAT.bulletStepPx));
      const sdt=dt/steps;
      let dead=false;
      for(let s=0;s<steps&&!dead;s++) {
        const px=b.x,py=b.y;
        b.x+=b.vx*sdt;b.y+=b.vy*sdt;
        if(b.x<0||b.x>map.width||b.y<-400||b.y>map.height+200) {
          if(booms) this.explode(session,b.x,b.y,b.o,b.boomR,b.boomDmg,boomKind,now);
          dead=true;break;
        }
        if(pointInSolid(b.x,b.y,map.solids)) {
          if(booms) this.explode(session,b.x,b.y,b.o,b.boomR,b.boomDmg,boomKind,now);
          else this.broadcast(session,{t:'hit',x:round(b.x),y:round(b.y),o:b.o,to:b.o,block:true,k:b.w});
          dead=true;break;
        }
        // Lag compensation: check other players where they were `latency` ms ago.
        const shooter=session.entries.get(b.o);
        const lag=Math.max(0,Math.min(COMBAT.maxLagCompMs,shooter?.player?.pingMs||0));
        const at=now-lag;
        for(const t of session.entries.values()) {
          if(t===shooter || t.dead || t.disconnected) continue;
          if(Math.abs(t.x-b.x)>400 || Math.abs(t.y-b.y)>400) continue;
          const p=rewindPosition(t.history,at)||{x:t.x,y:t.y};
          // Swept segment from the previous substep point to the new point.
          const hw=COMBAT.playerW/2,hh=COMBAT.playerH/2;
          if(!segHits(px,py,b.x,b.y,p.x-hw,p.y-hh,COMBAT.playerW,COMBAT.playerH)) continue;
          if(booms) {
            this.explode(session,b.x,b.y,b.o,b.boomR,b.boomDmg,boomKind,now);
          } else {
            const killed=this.damage(session,t,b.dmg,b.o,b.w,now) && t.dead;
            this.broadcast(session,{t:'hit',x:round(b.x),y:round(b.y),o:b.o,to:t.slot,kill:!!killed,k:b.w});
          }
          dead=true;break;
        }
      }
      if(dead) session.bullets.splice(i,1);
    }
  }
  // ---------- Grenades and gas ----------
  stepNades(session,now,dt) {
    const {map}=session,solids=map.solids;
    for(let i=session.nades.length-1;i>=0;i--) {
      const g=session.nades[i];
      g.fuse-=dt;
      if(g.fuse<=0) {
        if(g.ty==='paad') {
          session.gas.push({x:g.x,y:g.y,o:g.o,start:now,until:now+COMBAT.gasMs,nextTick:now+COMBAT.gasGrowMs});
          this.broadcast(session,{t:'explosion',x:round(g.x),y:round(g.y),r:34,k:'paad',by:g.o});
        } else {
          const gd=GRENADES[g.ty]||GRENADES.bomaa;
          this.explode(session,g.x,g.y,g.o,gd.radius||185,gd.dmg||95,'bomaa',now);
        }
        session.nades.splice(i,1);continue;
      }
      g.vy+=COMBAT.nadeGravity*dt;
      const sdt=dt/2;
      for(let s=0;s<2;s++) {
        const nx=g.x+g.vx*sdt;
        if(pointInSolid(nx,g.y,solids)) g.vx*=-0.45; else g.x=nx;
        const ny=g.y+g.vy*sdt;
        if(pointInSolid(g.x,ny,solids)) {
          if(g.vy>0) g.vy*=-0.38; else g.vy=0;
          g.vx*=0.7;
          if(Math.abs(g.vy)<30) g.vy=0;
        } else g.y=ny;
      }
      if(g.x<-100||g.x>map.width+100||g.y>map.height+300) session.nades.splice(i,1);
    }
  }
  stepGas(session,now) {
    for(let i=session.gas.length-1;i>=0;i--) {
      const g=session.gas[i];
      if(now>=g.until) {session.gas.splice(i,1);continue;}
      if(now<g.nextTick) continue;
      g.nextTick=now+COMBAT.gasTickMs;
      for(const e of session.entries.values()) {
        if(e.dead || e.disconnected) continue;
        const dx=(e.x-g.x)/COMBAT.gasRadius,dy=(e.y-g.y)/(COMBAT.gasRadius*0.85);
        if(dx*dx+dy*dy>1) continue;
        this.damage(session,e,COMBAT.gasDamage,g.o,'paad',now);
      }
    }
  }
  explode(session,x,y,bySlot,radius,dmg,kind,now=nowMs()) {
    const by=bySlot===null||bySlot===undefined?null:[...session.entries.values()].find(e=>e.slot===bySlot);
    this.broadcast(session,{t:'explosion',x:round(x),y:round(y),r:Math.round(radius),k:kind,by:bySlot??null});
    for(const e of session.entries.values()) {
      if(e.dead || e.disconnected || e===by) continue;
      const dx=e.x-x,dy=e.y-y,d=Math.hypot(dx,dy)||1;
      if(d>=radius*0.88) continue;
      const fall=1-d/radius;
      this.damage(session,e,Math.max(1,Math.round(dmg*fall+10)),bySlot??null,kind,now);
    }
  }
  // ---------- Pickups ----------
  stepPickups(session,now) {
    for(const pk of session.pickups) {
      if(!pk.active) {
        if(now>=pk.at) {
          pk.active=true;
          if(pk.type==='weapon') pk.weapon=PICKUP_WEAPONS[Math.floor(Math.random()*PICKUP_WEAPONS.length)];
          this.broadcast(session,{t:'pickup_spawn',i:pk.i,ty:pk.type,...(pk.type==='weapon'?{w:pk.weapon}:{})});
        }
        continue;
      }
      for(const e of session.entries.values()) {
        if(e.dead || e.disconnected) continue;
        if(Math.abs(e.x-pk.x)>=COMBAT.pickupRadiusX || Math.abs(e.y-pk.y)>=COMBAT.pickupRadiusY) continue;
        if(pk.type==='health') {
          if(e.hp>=100) continue;
          e.hp=Math.min(100,e.hp+50);
          pk.active=false;pk.at=now+(pk.respawnSec||COMBAT.pickupRespawn.health)*1000;
          this.broadcast(session,{t:'pickup_taken',i:pk.i,by:e.slot,ty:'health',hp:e.hp});
          this.broadcast(session,{t:'damage',to:e.slot,by:null,hp:e.hp,a:0,k:'heal'});
        } else if(pk.type==='fuel') {
          if(e.fuel>=98) continue;
          e.fuel=100;
          pk.active=false;pk.at=now+(pk.respawnSec||COMBAT.pickupRespawn.fuel)*1000;
          this.broadcast(session,{t:'pickup_taken',i:pk.i,by:e.slot,ty:'fuel'});
        } else if(pk.type==='weapon') {
          const w=WEAPONS[pk.weapon];if(!w) {pk.active=false;pk.at=now+5000;continue;}
          e.slots[1]={key:pk.weapon,mag:w.mag,reserve:w.reserve};
          e.idx=1;e.reloadUntil=0;e.nextFireAt=0;
          pk.active=false;pk.at=now+(pk.respawnSec||COMBAT.pickupRespawn.weapon)*1000;
          this.broadcast(session,{t:'pickup_taken',i:pk.i,by:e.slot,ty:'weapon',w:pk.weapon});
          this.sendLoadout(e);
        }
        break;
      }
    }
  }
  // Client asks for a respawn after falling out of the map or touching a kill zone.
  respawn(room,player) {
    const session=this.active.get(room?.code),e=session?.entries.get(player.id);
    if(!session || !e || e.dead) return;
    const {map}=session;
    const out=e.y>map.height+COMBAT.playerH||(map.killZones||[]).some(z=>pointInRect(e.x,e.y,z));
    if(!out) return;
    const kind=e.y>map.height+COMBAT.playerH?'water':'spike';
    this.kill(session,e,null,kind,nowMs());
  }
  stats() {
    const all=[...this.active.values()],samples=all.flatMap(s=>s.tickSamples).sort((a,b)=>a-b);
    const sum=k=>all.reduce((n,s)=>n+s[k],0),ticks=sum('ticks');
    return {tickAvgMs:ticks?sum('tickMs')/ticks:0,tickMaxMs:Math.max(0,...all.map(s=>s.tickMax)),
      tickP99Ms:samples.length?samples[Math.floor((samples.length-1)*.99)]:0,
      ticks,stateMessages:sum('rx'),snapshots:sum('tx'),bytes:sum('bytes'),skipped:sum('skipped'),sanityRejects:sum('sanity')};
  }
  leave(room,player) {
    const session=this.active.get(room.code),e=session?.entries.get(player.id);
    if(!e) return;
    const now=nowMs();
    session.entries.delete(player.id);
    // A carrier who disconnects drops the flag where they were.
    if(session.flag.st===1 && session.flag.by===e.slot) {session.flag.x=e.x;session.flag.y=e.y;this.dropFlag(session,now);}
    // Drop this player's bullets and grenades so they cannot hurt anyone after leaving.
    session.bullets=session.bullets.filter(b=>b.o!==e.slot);
    session.nades=session.nades.filter(g=>g.o!==e.slot);
    session.gas=session.gas.filter(g=>g.o!==e.slot);
    for(const p of room.players) this.send(p,{t:'player_left',slot:e.slot});
    if(room.players.length<2 && room.players.length) {
      for(const p of room.players) this.send(p,{t:'match_state',state:'waiting'});
      clearTimeout(session.waitTimer);
      session.waitTimer=setTimeout(()=>{
        const top=this.topScores(session);
        this.finishMatch(session,top.length===1?this.leadSlot(session,top[0]):null,'waiting');
      },20000);
    }
  }
  stop(room) {
    const s=this.active.get(room.code);if(!s) return;
    s.stop?.();clearInterval(s.metrics);clearTimeout(s.waitTimer);this.active.delete(room.code);
  }
  shutdown() {for(const s of this.active.values()) {s.stop?.();clearInterval(s.metrics);clearTimeout(s.waitTimer);}this.active.clear();}
}
// Segment (x1,y1)-(x2,y2) against an axis-aligned rectangle. Local copy keeps the hot loop small.
function segHits(x1,y1,x2,y2,rx,ry,rw,rh) {
  let t0=0,t1=1;
  const dx=x2-x1,dy=y2-y1;
  const p=[-dx,dx,-dy,dy],q=[x1-rx,rx+rw-x1,y1-ry,ry+rh-y1];
  for(let i=0;i<4;i++) {
    if(p[i]===0) {if(q[i]<0) return false;continue;}
    const t=q[i]/p[i];
    if(p[i]<0) {if(t>t1) return false;if(t>t0) t0=t;}
    else {if(t<t0) return false;if(t<t1) t1=t;}
  }
  return true;
}
