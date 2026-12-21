import {SampleBuffer,DelayController} from './interpolation.js';
import {MOTION} from '../../shared/config.js';
export class MotionView {
  constructor(info,youId,net) {
    this.info=info;this.youId=youId;this.net=net;this.seq=0;this.remotes=new Map();
    this.delay=new DelayController(135);this.lastSnap=null;this.jitter=0;
    for(const p of info.players) if(p.id!==youId) this.remotes.set(p.slot,{
      ...p,buffer:new SampleBuffer({discontinuityDistance:184}),last:0,leftAt:null
    });
    this.visibility=()=>{if(!document.hidden) {this.lastSnap=null;for(const r of this.remotes.values()) r.buffer.clear();}};
    document.addEventListener('visibilitychange',this.visibility);
  }
  now() {return this.net.serverNow();}
  sendLocal(p) {
    if(document.hidden || this.now()<this.info.startAt) return;
    const round=n=>Math.round(n*10)/10;
    this.net.send('state',{q:this.seq++ & 65535,x:round(p.x),y:round(p.y),vx:Math.round(p.vx),vy:Math.round(p.vy),
      f:(p.left?1:0)|(p.grounded?2:0)|(p.jetting?4:0)|(Math.abs(p.vx)>10?8:0)});
  }
  receive(snap) {
    if(this.lastSnap!==null) this.jitter=this.jitter*.9+Math.abs(snap.s-this.lastSnap-1000/MOTION.snapshotHz)*.1;
    this.lastSnap=snap.s;
    for(const [slot,x,y,vx,vy,f] of snap.p) {
      const r=this.remotes.get(slot);if(!r || r.leftAt!==null) continue;
      r.buffer.push({time:snap.s,x,y,vx,vy,f});r.last=snap.s;
    }
  }
  left(slot) {const r=this.remotes.get(slot);if(r) r.leftAt=this.now();}
  requestRespawn() {return this.net.send('respawn_request');}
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
