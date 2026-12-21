import {encode,decode,PROTOCOL_VERSION} from '../../shared/protocol.js';
export class NetClient extends EventTarget {
  constructor(url,identity) {
    super();this.url=url;this.identity=identity;this.state='idle';this.generation=0;this.rtt=0;
  }
  emit(type,detail) {this.dispatchEvent(new CustomEvent(type,{detail}));}
  status(state) {this.state=state;this.emit('status',state);}
  connect() {
    const g=++this.generation;
    try {
      const health=new URL(this.url);
      health.protocol=health.protocol==='wss:'?'https:':'http:';health.pathname='/health';health.search='';
      fetch(health,{mode:'no-cors',cache:'no-store'}).catch(()=>{});
    } catch {this.status('closed');return;}
    this.open(g,Date.now()+90000,0);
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
        clearInterval(this.pingTimer);this.pingTimer=setInterval(()=>this.ping(),2000);this.ping();
      }
      if(m.t==='pong') {this.rtt=Math.min(2000,Math.max(0,Date.now()-m.c));return;}
      if(m.t==='error' && (m.fatal || m.code==='version_mismatch' || m.code==='server_restart')) {
        this.emit('error',m);
        if(m.code==='version_mismatch' || m.code==='name_invalid') {this.close();return;}
      } else this.emit(m.t,m);
    };
    ws.onerror=()=>{};
    ws.onclose=()=>{
      clearTimeout(timeout);clearTimeout(this.handshake);clearInterval(this.pingTimer);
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
  ping() {this.send('ping',{c:Date.now(),rtt:this.rtt});}
  send(t,data={}) {
    if(this.ws?.readyState!==WebSocket.OPEN || this.state!=='ready') return false;
    try {this.ws.send(encode({t,...data}));return true;} catch {return false;}
  }
  close() {
    ++this.generation;clearTimeout(this.retryTimer);clearTimeout(this.handshake);clearInterval(this.pingTimer);
    this.ws?.close();this.wasReady=false;this.status('closed');
  }
}
