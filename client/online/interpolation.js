// General timestamped 2D samples, independent of game objects.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const valid=s=>s && ['time','x','y','vx','vy'].every(k=>Number.isFinite(s[k]));
export class SampleBuffer {
  constructor({durationMs=1500,maxExtrapolationMs=150,discontinuityDistance=Infinity}={}) {
    this.durationMs=durationMs;this.maxExtrapolationMs=maxExtrapolationMs;
    this.discontinuityDistance=discontinuityDistance;this.entries=[];
  }
  clear() {this.entries=[];}
  push(sample) {
    if(!valid(sample)) return false;
    const last=this.entries.at(-1);
    if(last && sample.time<last.time) return false;
    if(last && sample.time===last.time) this.entries.pop();
    this.entries.push({...sample});
    const cutoff=sample.time-this.durationMs;
    while(this.entries.length>1 && this.entries[1].time<cutoff) this.entries.shift();
    return true;
  }
  sample(time) {
    if(!Number.isFinite(time) || !this.entries.length) return null;
    const first=this.entries[0],last=this.entries.at(-1);
    if(time<=first.time) return {...first,kind:'hold'};
    if(time>=last.time) {
      const dt=clamp(time-last.time,0,this.maxExtrapolationMs)/1000;
      return {...last,x:last.x+last.vx*dt,y:last.y+last.vy*dt,
        kind:time-last.time>this.maxExtrapolationMs?'frozen':'extrapolated'};
    }
    const i=this.entries.findIndex(s=>s.time>=time),a=this.entries[i-1],b=this.entries[i];
    if(b.time-a.time>1000 || Math.hypot(b.x-a.x,b.y-a.y)>this.discontinuityDistance)
      return {...b,kind:'snap'};
    const t=(time-a.time)/(b.time-a.time),mix=k=>a[k]+(b[k]-a[k])*t;
    return {...a,time,x:mix('x'),y:mix('y'),vx:mix('vx'),vy:mix('vy'),kind:'interpolated'};
  }
}
export class DelayController {
  constructor(delay=100) {this.delay=clamp(delay,100,250);}
  update(snapshotIntervalMs,jitterMs) {
    const target=clamp(2*snapshotIntervalMs+1.5*jitterMs,100,250);
    this.delay+=clamp(target-this.delay,-5,5);
    return this.delay;
  }
}
