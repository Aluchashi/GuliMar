// Local timestamps share the Unix epoch while remaining monotonic.
export const monotonicNow=()=>performance.timeOrigin+performance.now();
const median=values=>{
  const s=[...values].sort((a,b)=>a-b),n=s.length;
  return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2;
};
export class ClockSync {
  constructor(now=monotonicNow) {this.now=now;this.reset();}
  reset() {this.samples=[];this.offset=null;}
  observe(sentAt,serverTime,receivedAt=this.now()) {
    const rtt=receivedAt-sentAt;
    if(![sentAt,serverTime,receivedAt,rtt].every(Number.isFinite) || rtt<0 || rtt>10000) return false;
    const offset=serverTime+rtt/2-receivedAt;
    this.samples.push({rtt,offset});
    if(this.samples.length>10) this.samples.shift();
    const best=[...this.samples].sort((a,b)=>a.rtt-b.rtt).slice(0,3);
    const target=median(best.map(s=>s.offset));
    if(this.offset===null || Math.abs(target-this.offset)>=30) this.offset=target;
    else this.offset+=(target-this.offset)*0.2;
    return true;
  }
  serverNow() {return this.now()+(this.offset??0);}
  stats() {
    const rtts=this.samples.map(s=>s.rtt),avg=rtts.length?rtts.reduce((a,b)=>a+b,0)/rtts.length:0;
    return {offset:this.offset??0,rttAvg:avg,rttMin:rtts.length?Math.min(...rtts):0,
      rttMax:rtts.length?Math.max(...rtts):0,jitter:rtts.length?rtts.reduce((a,b)=>a+Math.abs(b-avg),0)/rtts.length:0};
  }
}
