/* Local transport benchmark. Positions are synthetic, not physics recordings. */
'use strict';
const {fork}=require('node:child_process');
const {createRequire}=require('node:module');
const {once}=require('node:events');
const path=require('node:path');
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');
const wsRequire=createRequire(path.resolve(__dirname,'../server/package.json'));
const {WebSocket}=wsRequire('ws');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)]:0;
const arg=(key,fallback)=>{const i=process.argv.indexOf(key);return i<0?fallback:process.argv[i+1];};
const seconds=Number(arg('--seconds',300)),target=arg('--url',null),countArg=arg('--clients',null);
if(!Number.isFinite(seconds)||seconds<1||seconds>890) throw Error('Use --seconds from 1 to 890');
const counts=countArg?[Number(countArg)]:[16,6,2];
if(counts.some(n=>!Number.isInteger(n)||n<2||n>16)) throw Error('Use --clients 2..16');
async function launch() {
  if(target) return {url:target,child:null};
  const child=fork(path.resolve(__dirname,'../server/src/index.js'),[],{
    env:{...process.env,PORT:'0',NODE_ENV:'development',TRUST_PROXY:'1',ALLOW_NO_ORIGIN:'1'},
    stdio:['ignore','pipe','pipe','ipc']
  });
  const port=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Server startup timeout')),10000);let buf='';
    child.stdout.on('data',chunk=>{
      buf+=chunk;const lines=buf.split('\n');buf=lines.pop();
      for(const line of lines) {try {const m=JSON.parse(line);if(m.event==='listening'){clearTimeout(timer);resolve(m.port);}} catch {}}
    });
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited '+code));});
    child.stderr.on('data',d=>process.stderr.write(d));
  });
  return {url:'ws://127.0.0.1:'+port,child};
}
function metrics(child) {
  if(!child) return Promise.resolve(null);
  return new Promise((resolve,reject)=>{
    const id=Date.now()+Math.random(),timer=setTimeout(()=>{child.off('message',on);reject(Error('Metrics timeout'));},5000);
    function on(m) {if(m.type==='metrics' && m.id===id){clearTimeout(timer);child.off('message',on);resolve(m);}}
    child.on('message',on);child.send({type:'metrics',id});
  });
}
function connect(url,i,local,encode) {
  const ws=new WebSocket(url,local?{headers:{'x-forwarded-for':'127.0.1.'+(i+1)}}:{});
  const queue=[],waiters=[];let measuring=false,up=0,down=0,snaps=0,lastDue=0,seq=0;
  ws.on('error',()=>{});
  ws.on('message',data=>{
    if(measuring) down+=data.length;
    const m=JSON.parse(data.toString());
    if(m.t==='snap') {if(measuring) snaps++;return;}
    const n=waiters.findIndex(w=>w.p(m));
    if(n<0) queue.push(m);
    else {const [w]=waiters.splice(n,1);clearTimeout(w.timer);w.resolve(m);}
  });
  const wait=p=>{
    const n=queue.findIndex(p);if(n>=0) return Promise.resolve(queue.splice(n,1)[0]);
    return new Promise((resolve,reject)=>{
      const w={p,resolve,timer:setTimeout(()=>reject(Error('Client '+i+' timed out')),15000)};waiters.push(w);
    });
  };
  const send=(t,data={})=>{const text=encode({t,...data});if(ws.readyState===1) ws.send(text);};
  const delayedState=data=>{
    const text=encode({t:'state',q:seq++&65535,...data});
    const now=performance.now(),due=Math.max(now+40+Math.random()*80,lastDue+1);lastDue=due;
    setTimeout(()=>{if(ws.readyState===1) {ws.send(text);if(measuring) up+=Buffer.byteLength(text);}},Math.max(0,due-now));
  };
  return {ws,wait,send,delayedState,fire:a=>send('fire',{a,q:seq++&65535}),nade:type=>send('nade',{type,a:Math.random()*6.28}),measure:on=>{measuring=on;},stats:()=>({up,down,snaps})};
}
async function run(n,url,child,encode) {
  const clients=[];let timer,measuring=false;
  try {
    for(let i=0;i<n;i++) {
      const c=connect(url,i,!!child,encode);clients.push(c);await once(c.ws,'open');
      c.send('hello',{v:2,name:'Test'+(i+1),characterId:'durjoy'});
      await c.wait(m=>m.t==='welcome');
    }
    clients[0].send('room_create',{settings:{mode:'solo',mapId:'dhaka',maxPlayers:16,timeLimitSec:900,scoreLimit:300,isPublic:false}});
    const {code}=await clients[0].wait(m=>m.t==='joined');
    for(let i=1;i<n;i++) {
      clients[i].send('room_join',{code});await clients[i].wait(m=>m.t==='joined');
      clients[i].send('ready',{ready:true});
    }
    await clients[0].wait(m=>m.t==='lobby_state' && m.players.length===n && m.players.every(p=>p.ready));
    clients[0].send('start');
    const start=await clients[0].wait(m=>m.t==='match_start');
    await Promise.all(clients.slice(1).map(c=>c.wait(m=>m.t==='match_start')));
    await sleep(Math.max(0,start.startAt-Date.now()+100));
    const before=await metrics(child),at=performance.now();
    clients.forEach(c=>c.measure(true));
    let frame=0;
    const drive=()=>{
      const t=frame++/20;
      clients.forEach((c,i)=>{
        const p=start.players[i],phase=t*1.3+i*.7;
        c.delayedState({x:Math.round((p.x+Math.sin(phase)*80)*10)/10,y:Math.round((p.y-Math.abs(Math.sin(phase*.7))*35)*10)/10,
          vx:Math.round(Math.cos(phase)*104),vy:0,f:8,fuel:80});
        if(measuring) {if(Math.random()<0.3) c.fire(Math.random()*6.28);if(i===0 && Math.random()<0.01) c.nade('bomaa');}
      });
    };
    drive();timer=setInterval(drive,50);await sleep(seconds*1000);clearInterval(timer);
    await sleep(150);const elapsed=(performance.now()-at)/1000;
    clients.forEach(c=>c.measure(false));
    const after=await metrics(child),rates=clients.map(c=>c.stats());
    const avg=k=>rates.reduce((s,r)=>s+r[k]/elapsed,0)/n;
    const p95=k=>percentile(rates.map(r=>r[k]/elapsed),.95);
    const m=after?.motion,b=before?.motion,dt=elapsed;
    return {clients:n,seconds:elapsed.toFixed(1),downBps:Math.round(avg('down')),downP95:Math.round(p95('down')),
      upBps:Math.round(avg('up')),upP95:Math.round(p95('up')),
      tickAvgMs:m?Number(m.tickAvgMs.toFixed(3)):null,tickMaxMs:m?Number(m.tickMaxMs.toFixed(3)):null,
      tickP99Ms:m?Number(m.tickP99Ms.toFixed(3)):null,
      statesPerSec:m?Math.round((m.stateMessages-b.stateMessages)/dt):null,
      snapsPerSec:m?Math.round((m.snapshots-b.snapshots)/dt):null,skipped:m?m.skipped-b.skipped:null,
      heapStartMB:before?Math.round(before.memory.heapUsed/1048576):null,heapEndMB:after?Math.round(after.memory.heapUsed/1048576):null,
      rssStartMB:before?Math.round(before.memory.rss/1048576):null,rssEndMB:after?Math.round(after.memory.rss/1048576):null,
      cpuMs:after?Math.round((after.cpu.user+after.cpu.system-before.cpu.user-before.cpu.system)/1000):null};
  } finally {clearInterval(timer);for(const c of clients) c.ws.terminate();}
}
(async()=>{
  const {encode}=await import('../shared/protocol.js'),server=await launch(),results=[];
  try {
    for(const n of counts) {console.log('Running '+n+' clients for '+seconds+' s');results.push(await run(n,server.url,server.child,encode));}
    console.log('Synthetic coordinate traffic; JSON payload bytes only, excluding WebSocket/TCP overhead.');
    console.table(results);
    if(arg('--output',null)) fs.writeFileSync(path.resolve(arg('--output')),JSON.stringify(results,null,2)+'\n');
  } finally {server.child?.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
