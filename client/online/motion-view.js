import {SampleBuffer,DelayController} from './interpolation.js';
import {MOTION,COMBAT,FLAG} from '../../shared/config.js';
import {WEAPONS,GRENADES,PICKUP_WEAPONS,START_WEAPON,START_NADES} from '../../shared/weapons.js';
import {CHAT_PRESETS} from '../../shared/constants.js';

// Client-side data for an online match: remote movement buffers, own combat state
// (from server loadout/damage events), visual bullets and effects.
export class MotionView {
  constructor(info,youId,net) {
    this.info=info;this.youId=youId;this.net=net;this.seq=0;this.remotes=new Map();
    this.delay=new DelayController(MOTION.interpDelayMs);this.lastSnap=null;this.jitter=0;
    this.me=info.players.find(p=>p.id===youId);
    this.meSlot=this.me?this.me.slot:0;
    this.names=new Map(info.players.map(p=>[p.slot,p.name]));
    const def=WEAPONS[START_WEAPON];
    this.self={hp:100,dead:false,protectUntil:0,respawnAt:0,idx:0,
      slots:[{key:START_WEAPON,mag:def.mag,reserve:-1},{key:null,mag:0,reserve:0}],
      nades:START_NADES,reloadUntil:0,nextFireAt:0,meleeReadyAt:0,nadeReadyAt:0,nadeType:'bomaa',hitmark:null,carrying:false};
    // Flag and score state from the server (match_info / flag_event).
    this.matchInfo=null;this.flag={st:0,x:0,y:0,by:null,at:0};this.ended=false;
    this.pickups=(info.pickups||[]).map((p,i)=>({i,type:p.ty,x:p.x,y:p.y,active:true,weapon:null}));
    this.bullets=[];this.nades=[];this.gas=[];this.effects=[];this.feed=[];
    this.chats=new Map();this.chatAt=0;
    this.lastInput=0;
    for(const p of info.players) if(p.id!==youId) this.remotes.set(p.slot,{
      ...p,buffer:new SampleBuffer({discontinuityDistance:184}),last:0,leftAt:null,hp:100,dead:false
    });
    this.visibility=()=>{if(!document.hidden) {this.lastSnap=null;for(const r of this.remotes.values()) r.buffer.clear();}};
    document.addEventListener('visibilitychange',this.visibility);
  }
  now() {return this.net.serverNow();}
  sendLocal(p) {
    if(document.hidden || this.now()<this.info.startAt) return;
    const round=n=>Math.round(n*10)/10;
    this.net.send('state',{q:this.seq++ & 65535,x:round(p.x),y:round(p.y),vx:Math.round(p.vx),vy:Math.round(p.vy),
      f:(p.left?1:0)|(p.grounded?2:0)|(p.jetting?4:0)|(Math.abs(p.vx)>10?8:0)|(this.self.dead?16:0),
      fuel:Math.round(Math.max(0,Math.min(100,p.fuel)))});
  }
  receive(snap) {
    if(this.lastSnap!==null) this.jitter=this.jitter*.9+Math.abs(snap.s-this.lastSnap-1000/MOTION.snapshotHz)*.1;
    this.lastSnap=snap.s;
    for(const [slot,x,y,vx,vy,f,hp] of snap.p) {
      if(slot===this.meSlot) continue;
      const r=this.remotes.get(slot);if(!r || r.leftAt!==null) continue;
      r.hp=hp;r.dead=!!(f&16);r.carrying=!!(f&64);
      r.buffer.push({time:snap.s,x,y,vx,vy,f});r.last=snap.s;
    }
  }
  left(slot) {const r=this.remotes.get(slot);if(r) r.leftAt=this.now();}
  requestRespawn() {return this.net.send('respawn_request');}
  // ---------- Server events ----------
  onEvent(type,m) {
    const now=this.now();
    if(type==='bullet_spawn') {
      if(m.o===this.meSlot) {const i=this.bullets.findIndex(b=>b.local && b.owner===this.meSlot && b.w===m.w);if(i>=0) this.bullets.splice(i,1);}
      const def=WEAPONS[m.w]||{};
      this.bullets.push({x:m.x,y:m.y,vx:Math.cos(m.a)*m.s,vy:Math.sin(m.a)*m.s,life:m.life,w:m.w,
        kind:def.kind,owner:m.o,start:now});
      if(this.bullets.length>220) this.bullets.shift();
      if(m.o!==this.meSlot) this.sound(def.snd,true);
    } else if(type==='hit') {
      if(m.block) this.effects.push({type:'spark',x:m.x,y:m.y,t:0,life:0.14,color:'#ffe9a8'});
      else {
        this.effects.push({type:'spark',x:m.x,y:m.y,t:0,life:0.14,color:'#ffd166'});
        if(m.o===this.meSlot) {this.self.hitmark={t:0.2,kill:!!m.kill};this.sound('hitmark');}
        if(m.to===this.meSlot) this.sound('hit');
        else if(m.o===this.meSlot) this.sound('hit');
      }
    } else if(type==='damage') {
      if(m.to===this.meSlot) {
        this.self.hp=m.hp;
        if(m.k==='heal') {this.effects.push({type:'heal',x:0,y:0,t:0,life:0.4});this.sound('pickup');}
        else if(m.a>0) {this.effects.push({type:'hurt',t:0,life:0.25});this.sound('hit');}
      }
    } else if(type==='explosion') {
      this.effects.push({type:'boom',x:m.x,y:m.y,maxR:m.r*0.9,t:0,life:0.35});
      if(m.k==='paad') this.gas.push({x:m.x,y:m.y,start:now,until:now+COMBAT.gasMs,r:COMBAT.gasRadius});
      this.sound('boom',true);
    } else if(type==='death') {
      const killer=m.by===null?null:this.names.get(m.by)||'';
      const victim=this.names.get(m.v)||'';
      const dedupe=(killer||'')+'>'+victim+'>'+(m.k||'');
      this.feed=this.feed.filter(e=>e.dedupe!==dedupe);
      this.feed.unshift({killer,victim,kind:m.k||'',t:0,ownKill:m.by===this.meSlot,own:m.v===this.meSlot,dedupe});
      this.feed=this.feed.slice(0,5);
      for(const b of this.bullets) if(b.owner===m.v) b.life=Math.min(b.life,0.05);
      if(m.v===this.meSlot) {this.self.dead=true;this.self.hp=0;this.self.respawnAt=m.at;this.self.hitmark=null;this.self.carrying=false;}
      if(m.by===this.meSlot) this.sound('kill');
    } else if(type==='respawn') {
      if(m.slot===this.meSlot) {this.self.dead=false;this.self.hp=100;this.self.protectUntil=m.at;this.self.nextFireAt=0;}
      const r=this.remotes.get(m.slot);if(r) {r.hp=100;r.dead=false;}
    } else if(type==='pickup_taken') {
      const pk=this.pickups.find(p=>p.i===m.i);if(pk) {pk.active=false;if(m.w) pk.weapon=m.w;}
      if(m.by===this.meSlot) {
        if(m.ty==='health') this.self.hp=m.hp??this.self.hp;
        // Gun pickups show no text on top; health and fuel keep their message.
        if(m.ty!=='weapon') {
          this.feed.unshift({text:m.ty==='health'?'স্বাস্থ্য কিট! +৫০':'জ্বালানি ভরা!',color:'#ffc93c',t:0,dedupe:''});
          this.feed=this.feed.slice(0,5);
        }
        this.sound('pickup');
      }
    } else if(type==='pickup_spawn') {
      const pk=this.pickups.find(p=>p.i===m.i);if(pk) {pk.active=true;pk.weapon=m.w||null;}
    } else if(type==='loadout') {
      this.self.idx=m.idx;
      this.self.slots=m.s.map(s=>({key:s.k,mag:s.mag,reserve:s.res}));
      this.self.nades=m.nades;
      this.self.reloadUntil=m.reloadMs?now+m.reloadMs:0;
    } else if(type==='nade_shot') {
      if(m.o===this.meSlot) {const i=this.nades.findIndex(n=>n.local&&n.owner===this.meSlot&&n.ty===m.ty);if(i>=0) this.nades.splice(i,1);}
      this.nades.push({x:m.x,y:m.y,vx:m.vx,vy:m.vy,fuse:m.fuse,ty:m.ty,owner:m.o,local:false,spin:0});
      this.sound('throw',true);
    } else if(type==='match_info') {
      this.matchInfo=m;this.flag=m.flag;
      this.self.carrying=m.flag.st===1 && m.flag.by===this.meSlot;
    } else if(type==='flag_event') {
      if(m.ev==='taken') {this.flag={st:1,x:m.x,y:m.y,by:m.by,at:0};this.self.carrying=m.by===this.meSlot;this.sound('pickup');}
      else if(m.ev==='dropped') {this.flag={st:2,x:m.x,y:m.y,by:m.by,at:m.at};this.self.carrying=false;}
      else {this.flag={st:0,x:m.x,y:m.y,by:null,at:0};this.self.carrying=false;}
      if(this.matchInfo) this.matchInfo.flag=this.flag;
    } else if(type==='match_end') {
      this.ended=true;
    } else if(type==='player_joined') {
      // Mid-match join: add the new player to the lobby list and the remote avatars.
      if(!this.info.players.some(p=>p.id===m.id)) this.info.players.push({...m});
      this.names.set(m.slot,m.name);
      this.remotes.set(m.slot,{...m,buffer:new SampleBuffer({discontinuityDistance:184}),last:0,leftAt:null,hp:100,dead:false,carrying:false});
    } else if(type==='chat_preset') {
      const text=CHAT_PRESETS[m.i];
      if(text) this.chats.set(m.o,{text,t:0});
    } else if(type==='melee') {
      if(m.o===this.meSlot) {if(this.selfPos) this.effects.push({type:'swing',x:this.selfPos.x,y:this.selfPos.y-6,a:m.a,t:0,life:0.16});}
      else {const r=this.remotes.get(m.o);const s=r&&r.buffer.sample(now-this.delay.delay);if(s) this.effects.push({type:'swing',x:s.x,y:s.y-6,a:m.a,t:0,life:0.16});}
      if(m.o!==this.meSlot) this.sound('swing',true);
    }
  }
  sound(name,near) {if(!name || !(this.self||true)) return;window.guliPlaySound?.(name);}
  // ---------- Own actions (predicted locally, validated by the server) ----------
  setSelfPos(p) {this.selfPos={x:p.x,y:p.y,fuel:p.fuel};}
  // Carrier penalties (10% slower, 30% faster fuel burn). Base values match the offline game.
  applyCarrierPenalty(p,dt) {
    if(!this.self.carrying) return;
    const maxV=250*FLAG.carrierSpeedMul;
    if(p.vx>maxV) p.vx=maxV; else if(p.vx<-maxV) p.vx=-maxV;
    if(p.jetting) p.fuel=Math.max(0,p.fuel-34*(FLAG.carrierFuelBurnMul-1)*dt);
  }
  triggerFire(p) {
    const now=this.now(),s=this.self;
    if(s.dead || now<s.nextFireAt || now<s.reloadUntil || now<this.info.startAt) return;
    const slot=s.slots[s.idx];
    if(!slot || !slot.key) return;
    const def=WEAPONS[slot.key];if(!def) return;
    if(slot.mag<=0) {
      if(slot.reserve>0||slot.reserve===-1) this.net.send('reload');
      else if(s.idx!==0) this.net.send('switch',{idx:0});
      return;
    }
    s.nextFireAt=now+Math.max(def.cooldown*1000,50);
    slot.mag=Math.max(0,slot.mag-1);
    const a=p.aim;
    const ox=p.x+Math.cos(a)*COMBAT.fireOriginX,oy=p.y+COMBAT.fireOriginY+Math.sin(a)*COMBAT.fireOriginX;
    for(let i=0;i<def.pellets;i++) {
      const angle=a+(Math.random()-0.5)*2*def.spread;
      const speed=def.speed*(def.pellets>1||def.kind==='flame'?0.85+Math.random()*0.3:1);
      this.bullets.push({x:ox,y:oy,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
        life:(def.life||1.4),w:slot.key,kind:def.kind,owner:this.meSlot,local:true,start:now});
    }
    if(def.kind!=='flame') this.effects.push({type:'flash',x:ox,y:oy,t:0,life:0.085,color:def.color});
    this.sound(def.kind==='flame'?'flame':def.snd);
    this.net.send('fire',{a:Math.round(a*1000)/1000,q:this.seq++ & 65535});
  }
  // Preset quick chat (no free text). Server rate-limits to one per 800 ms.
  chat(i) {
    const now=performance.now();
    if(now-this.chatAt<800 || this.self.dead) return;
    this.chatAt=now;
    this.net.send('chat_preset',{i});
  }
  reload() {this.net.send('reload');}
  switchSlot(idx) {this.net.send('switch',{idx});}
  throwNade(p,type) {
    const now=this.now(),s=this.self;
    if(s.dead || now<this.info.startAt || s.nades<=0 || now<s.nadeReadyAt) return;
    s.nades--;s.nadeReadyAt=now+COMBAT.nadeCooldownMs;
    const a=p.aim;
    this.nades.push({x:p.x+Math.cos(a)*24,y:p.y-8+Math.sin(a)*24,vx:Math.cos(a)*COMBAT.nadeSpeed+p.vx*0.3,
      vy:Math.sin(a)*COMBAT.nadeSpeed+p.vy*0.2-30,fuse:(GRENADES[type]||GRENADES.bomaa).fuse||1.6,
      ty:type,owner:this.meSlot,local:true,spin:0,born:now});
    this.sound('throw');
    this.net.send('nade',{type,a:Math.round(a*1000)/1000});
  }
  melee(p) {
    const now=this.now(),s=this.self;
    if(s.dead || now<this.info.startAt || now<s.meleeReadyAt) return;
    s.meleeReadyAt=now+COMBAT.meleeCooldownMs;
    this.effects.push({type:'swing',x:p.x,y:p.y-6,a:p.aim,t:0,life:0.16});
    this.sound('swing');
    this.net.send('melee',{a:Math.round(p.aim*1000)/1000});
  }
  // ---------- Per-frame visual update ----------
  update(dt) {
    const now=this.now();
    for(let i=this.bullets.length-1;i>=0;i--) {
      const b=this.bullets[i];
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;
      if(b.life<=0 || b.x<-200||b.x>this.mapW+200||b.y<-400||b.y>this.mapH+300) this.bullets.splice(i,1);
    }
    for(let i=this.nades.length-1;i>=0;i--) {
      const n=this.nades[i];
      n.vy+=COMBAT.nadeGravity*dt;n.x+=n.vx*dt;n.y+=n.vy*dt;n.spin+=dt*9;
      n.fuse-=dt;
      if(n.fuse<=0) this.nades.splice(i,1);
    }
    for(let i=this.effects.length-1;i>=0;i--) {const e=this.effects[i];e.t+=dt;if(e.t>=e.life) this.effects.splice(i,1);}
    for(let i=this.gas.length-1;i>=0;i--) if(now>=this.gas[i].until) this.gas.splice(i,1);
    for(let i=this.feed.length-1;i>=0;i--) {const f=this.feed[i];f.t+=dt;if(f.t>=2.8) this.feed.splice(i,1);}
    for(const [slot,c] of this.chats) {c.t+=dt;if(c.t>=1.8) this.chats.delete(slot);}
    if(this.self.hitmark) {this.self.hitmark.t-=dt;if(this.self.hitmark.t<=0) this.self.hitmark=null;}
  }
  avatars() {
    const now=this.now(),delay=this.delay.update(1000/MOTION.snapshotHz,this.jitter),out=[];
    for(const [slot,r] of this.remotes) {
      if(r.leftAt!==null && now-r.leftAt>=300) {this.remotes.delete(slot);continue;}
      if(!r.last || now-r.last>500 && r.leftAt===null) continue;
      const sample=r.buffer.sample(now-delay);
      if(sample) out.push({...r,...sample,alpha:r.leftAt===null?1:Math.max(0,1-(now-r.leftAt)/300)});
    }
    return out;
  }
  close() {document.removeEventListener('visibilitychange',this.visibility);this.remotes.clear();}
}
