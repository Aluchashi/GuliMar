import {readFileSync} from 'node:fs';
import {MOTION} from '../../shared/config.js';
import {MAP_CATALOG} from '../../shared/constants.js';
import {encode} from '../../shared/protocol.js';
const maps=new Map(MAP_CATALOG.map(({id})=>[id,JSON.parse(readFileSync(new URL('../../maps/'+id+'.json',import.meta.url),'utf8'))]));
const mono=()=>Number(process.hrtime.bigint())/1e6;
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
      const spawn=map.spawns[group][used[group]++];
      entries.set(p.id,{slot,x:spawn.x,y:spawn.y,vx:0,vy:0,f:0,q:null});
    });
    const startAt=Date.now()+3000,endsAt=startAt+room.settings.timeLimitSec*1000;
    const session={entries,startAt,endsAt,n:0,tickMs:0,tickMax:0,ticks:0,rx:0,tx:0,bytes:0,skipped:0,tickSamples:[]};
    this.active.set(room.code,session);
    const players=room.players.map(p=>{
      const {slot,x,y}=entries.get(p.id);
      return {slot,id:p.id,name:p.name,characterId:p.characterId,team:p.team,x,y};
    });
    for(const p of room.players) this.send(p,{t:'match_start',mapId:map.id,serverTime:Date.now(),startAt,endsAt,settings:room.settings,players});
    const steps=[
      n=>{
        if(Date.now()>=endsAt) {this.onEnd(room);return;}
        if(Date.now()<startAt || n%2!==0) return;
        const rows=[...entries.values()].map(e=>[e.slot,e.x,e.y,e.vx,e.vy,e.f,e.q??0]);
        const s=Date.now(),number=session.n++;
        const common=rows.length<=6?encode({t:'snap',n:number,s,p:rows}):null;
        for(const p of room.players) {
          const e=entries.get(p.id);if(!e) continue;
          if(p.ws.bufferedAmount>MOTION.backpressureBytes) {session.skipped++;continue;}
          const text=common||encode({t:'snap',n:number,s,p:interestRows(rows,e.slot)});
          if(p.ws.readyState===1) {p.ws.send(text);session.tx++;session.bytes+=Buffer.byteLength(text);}
        }
      }
    ];
    session.stop=scheduleTicks(n=>{
      const at=mono();for(const step of steps) step(n);
      const elapsed=mono()-at;session.tickMs+=elapsed;session.tickMax=Math.max(session.tickMax,elapsed);session.ticks++;
      session.tickSamples.push(elapsed);
      if(session.tickSamples.length>12000) session.tickSamples.shift();
    });
    session.metrics=setInterval(()=>{
      if(!this.active.has(room.code)) return;
      if(Date.now()-session.lastLog>=60000 || !session.lastLog) {
        session.lastLog=Date.now();
        this.log('motion_metrics',{code:room.code,tickAvgMs:session.ticks?session.tickMs/session.ticks:0,
          tickMaxMs:session.tickMax,stateMessages:session.rx,snapshots:session.tx,bytes:session.bytes,skipped:session.skipped});
      }
    },60000);
    session.metrics.unref();
  }
  receive(room,player,m) {
    const session=this.active.get(room?.code),e=session?.entries.get(player.id);
    if(!e || !newerSequence(m.q,e.q)) return;
    Object.assign(e,{q:m.q,x:m.x,y:m.y,vx:m.vx,vy:m.vy,f:m.f});session.rx++;
  }
  stats() {
    const all=[...this.active.values()],samples=all.flatMap(s=>s.tickSamples).sort((a,b)=>a-b);
    const sum=k=>all.reduce((n,s)=>n+s[k],0),ticks=sum('ticks');
    return {tickAvgMs:ticks?sum('tickMs')/ticks:0,tickMaxMs:Math.max(0,...all.map(s=>s.tickMax)),
      tickP99Ms:samples.length?samples[Math.floor((samples.length-1)*.99)]:0,
      ticks,stateMessages:sum('rx'),snapshots:sum('tx'),bytes:sum('bytes'),skipped:sum('skipped')};
  }
  respawn(room,player) {
    const s=this.active.get(room?.code),e=s?.entries.get(player.id);
    if(!e || Date.now()<(e.nextRespawn||0)) return;
    e.nextRespawn=Date.now()+1000;
    const map=maps.get(room.settings.mapId),pool=map.spawns[room.settings.mode==='team'?player.team:'ffa'];
    const others=[...s.entries.values()].filter(x=>x!==e);
    const distance=p=>others.length?Math.min(...others.map(x=>Math.hypot(p.x-x.x,p.y-x.y))):0;
    const spawn=[...pool].sort((a,b)=>distance(b)-distance(a))[0];
    Object.assign(e,{x:spawn.x,y:spawn.y,vx:0,vy:0,f:0});
    this.send(player,{t:'place',x:e.x,y:e.y,why:'respawn',q:e.q??0});
  }
  leave(room,player) {
    const session=this.active.get(room.code),e=session?.entries.get(player.id);
    if(!e) return;
    session.entries.delete(player.id);
    for(const p of room.players) this.send(p,{t:'player_left',slot:e.slot});
    if(room.players.length<2 && room.players.length) {
      for(const p of room.players) this.send(p,{t:'match_state',state:'waiting'});
      clearTimeout(session.waitTimer);
      session.waitTimer=setTimeout(()=>this.onEnd(room),20000);
    }
  }
  stop(room) {
    const s=this.active.get(room.code);if(!s) return;
    s.stop?.();clearInterval(s.metrics);clearTimeout(s.waitTimer);this.active.delete(room.code);
  }
  shutdown() {for(const s of this.active.values()) {s.stop?.();clearInterval(s.metrics);clearTimeout(s.waitTimer);}this.active.clear();}
}
