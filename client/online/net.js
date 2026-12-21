import {encode,decode,PROTOCOL_VERSION} from '../../shared/protocol.js';
import {ClockSync,monotonicNow} from '../../shared/clock.js';
export class NetClient extends EventTarget {
  constructor(url,identity) {
    super();this.url=url;this.identity=identity;this.state='idle';this.generation=0;this.rtt=0;
    this.clock=new ClockSync();
    this.visibility=()=>{this.clearPingTimers();if(!document.hidden && this.state==='ready') this.startBurst();};
  }
  emit(type,detail) {this.dispatchEvent(new CustomEvent(type,{detail}));}
  status(state) {this.state=state;this.emit('status',state);}
  connect() {
    const g=++this.generation;
    let health;
    try {
      health=new URL(this.url);
      health.protocol=health.protocol==='wss:'?'https:':'http:';health.pathname='/health';health.search='';
    } catch {this.status('closed');return;}
    this.wake(g,health.href,Date.now()+120000);
  }
  // A sleeping free server must answer /health before the socket is opened.
  async wake(g,url,deadline) {
    if(g!==this.generation) return;
    this.status('waking');
    while(g===this.generation) {
      const controller=new AbortController();
      this.wakeAbort=controller;
      const timer=setTimeout(()=>controller.abort(),8000);
      let awake=false;
      try {await fetch(url,{mode:'no-cors',cache:'no-store',signal:controller.signal});awake=true;} catch {}
      clearTimeout(timer);
      if(g!==this.generation) return;
      if(awake) {this.open(g,Date.now()+90000,0);return;}
      if(Date.now()>=deadline) {this.status('closed');return;}
      await new Promise(r=>{this.wakeTimer=setTimeout(r,1500);});
    }
  }
  open(g,deadline,reconnect) {
    if(g!==this.generation) return;
    this.status(reconnect?'reconnecting':'connecting');
    let ws;
    try {ws=new WebSocket(this.url);} catch {this.retry(g,deadline,reconnect);return;}
    this.ws=ws;
    const timeout=setTimeout(()=>ws.close(),8000);
    ws.onopen=()=>{
      clearTimeout(timeout);this.status('handshaking');
      this.handshake=setTimeout(()=>ws.close(),6000);
      ws.send(encode({t:'hello',v:PROTOCOL_VERSION,...this.identity}));
    };
    ws.onmessage=e=>{
      const result=decode(e.data);
      if(!result.ok) return;
      const m=result.value;
      if(m.t==='welcome') {
        clearTimeout(this.handshake);this.wasReady=true;this.status('ready');
        this.clock.reset();this.stopPings();
        document.addEventListener('visibilitychange',this.visibility);
        if(!document.hidden) this.startBurst();
      }
      if(m.t==='pong') {
        const now=monotonicNow();
        if(this.clock.observe(m.c,m.s,now)) this.rtt=Math.min(2000,Math.max(0,Math.round(now-m.c)));
        return;
      }
      if(m.t==='error' && (m.fatal || m.code==='version_mismatch' || m.code==='server_restart')) {
        this.emit('error',m);
        if(m.code==='version_mismatch' || m.code==='name_invalid') {this.close();return;}
      } else this.emit(m.t,m);
    };
    ws.onerror=()=>{};
    ws.onclose=()=>{
      clearTimeout(timeout);clearTimeout(this.handshake);this.stopPings();
      if(g!==this.generation) return;
      if(this.wasReady) {this.wasReady=false;this.emit('disconnected',null);this.retry(g,Date.now()+90000,1);}
      else this.retry(g,deadline,reconnect);
    };
  }
  retry(g,deadline,reconnect) {
    if(g!==this.generation) return;
    if((reconnect && reconnect>5) || (!reconnect && Date.now()>=deadline)) {this.status('closed');return;}
    this.status(reconnect?'reconnecting':'waking');
    const delay=reconnect?[1000,2000,4000,8000,10000][reconnect-1]:3000;
    this.retryTimer=setTimeout(()=>this.open(g,deadline,reconnect?reconnect+1:0),delay);
  }
  clearPingTimers() {clearInterval(this.pingTimer);clearTimeout(this.burstTimer);}
  stopPings() {
    this.clearPingTimers();document.removeEventListener('visibilitychange',this.visibility);
  }
  startBurst() {
    this.clearPingTimers();
    let count=0;
    const step=()=>{
      if(document.hidden || this.state!=='ready') return;
      this.ping();
      if(++count<8) this.burstTimer=setTimeout(step,150);
      else this.pingTimer=setInterval(()=>this.ping(),2000);
    };
    step();
  }
  ping() {this.send('ping',{c:Math.round(monotonicNow()),rtt:this.rtt});}
  serverNow() {return this.clock.offset===null?Date.now():this.clock.serverNow();}
  send(t,data={}) {
    if(this.ws?.readyState!==WebSocket.OPEN || this.state!=='ready') return false;
    try {this.ws.send(encode({t,...data}));return true;} catch {return false;}
  }
  close() {
    ++this.generation;clearTimeout(this.retryTimer);clearTimeout(this.handshake);clearTimeout(this.wakeTimer);this.wakeAbort?.abort();this.stopPings();
    this.ws?.close();this.wasReady=false;this.status('closed');
  }
}
