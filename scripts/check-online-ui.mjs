import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import net from 'node:net';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {createServer} from '../server/src/index.js';
import {readConfig} from '../server/src/config.js';
const require=createRequire(import.meta.url);
const {createWebServer}=require('./dev-web.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function freePort() {
  const s=net.createServer();s.listen(0,'127.0.0.1');await once(s,'listening');
  const port=s.address().port;await new Promise(r=>s.close(r));return port;
}
async function until(fn,timeout=15000) {
  const end=Date.now()+timeout;let last;
  while(Date.now()<end) {try {const v=await fn();if(v) return v;} catch(e){last=e;}await sleep(150);}
  throw last||Error('Timed out');
}
async function page(url,debugPort) {
  const target=await (await fetch('http://127.0.0.1:'+debugPort+'/json/new?'+encodeURIComponent(url),{method:'PUT',signal:AbortSignal.timeout(5000)})).json();
  console.log('Debug target opened');
  const ws=new WebSocket(target.webSocketDebuggerUrl);
  await Promise.race([once(ws,'open'),sleep(5000).then(()=>{throw Error('Debug websocket timeout');})]);
  console.log('Debug connection open');
  let seq=0;const pending=new Map();
  ws.onmessage=e=>{
    const m=JSON.parse(e.data),p=pending.get(m.id);
    if(m.method==='Runtime.exceptionThrown') console.error('Browser exception',m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(p) {pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}
  };
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'));},8000);
    pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>{
    const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails) throw Error(r.exceptionDetails.text);
    return r.result.value;
  };
  await call('Runtime.enable');
  return {ws,call,evaluate};
}
const app=createServer(readConfig({ALLOW_NO_ORIGIN:'1'})),web=createWebServer();
let restarted;
app.server.listen(0,'127.0.0.1');web.listen(0,'127.0.0.1');
await Promise.all([once(app.server,'listening'),once(web,'listening')]);
const debugPort=await freePort(),profile=mkdtempSync(path.join(tmpdir(),'gulimar-ui-'));
const edge=spawn(process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking',
    '--user-data-dir='+profile,'--remote-debugging-port='+debugPort,'about:blank'],{windowsHide:true,stdio:'ignore'});
let spawnError;edge.on('error',e=>{spawnError=e;});
const pages=[];
try {
  await until(async()=>{if(spawnError) throw spawnError;return (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).ok;});
  const url='http://127.0.0.1:'+web.address().port+'/?server='+encodeURIComponent('ws://127.0.0.1:'+app.server.address().port)+'&debug=net';
  for(const [width,height] of [[800,360],[915,412]]) {
    console.log('Opening viewport',width,height);
    const p=await page(url,debugPort);pages.push(p);
    await p.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    console.log('Viewport set');
    await until(()=>p.evaluate("!!window.guliDebug && !!document.querySelector('#start-btn')"));
    console.log('Game ready');
    await p.evaluate("document.querySelector('#start-btn').click();document.querySelector('[data-mode=online]').click()");
    console.log('Online clicked');
    await until(()=>p.evaluate("!!document.querySelector('.on-tabs')"));
    await until(()=>p.evaluate("document.querySelector('.on-clock-debug pre')?.textContent.includes('jitter')"));
  }
  const [a,b]=pages;
  for(const p of pages) {
    await p.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))");
  }
  await a.evaluate("document.querySelectorAll('.on-tabs button')[1].click();document.querySelector('.on-form').requestSubmit()");
  const code=await until(()=>a.evaluate("document.querySelector('.on-room-code')?.textContent"));
  await b.evaluate("document.querySelectorAll('.on-tabs button')[2].click()");
  await b.evaluate("(()=>{const ns=[...document.querySelectorAll('.on-code')];ns.forEach((n,i)=>n.value="+JSON.stringify(code)+".charAt(i));document.querySelector('.on-body form').requestSubmit();})()");
  await until(()=>a.evaluate("document.querySelectorAll('.on-player').length===2"));
  await until(()=>b.evaluate("document.querySelectorAll('.on-player').length===2"));
  for(const p of pages) {
    const result=await p.evaluate("({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,players:document.querySelectorAll('.on-player').length})");
    if(result.scrollWidth>result.width || result.scrollHeight>result.height) throw Error('Page overflow: '+JSON.stringify(result));
    console.log('Lobby viewport',result);
  }
  await a.evaluate("[...document.querySelectorAll('.on-body button')].find(b=>b.textContent==='সেটিংস').click()");
  if(!await a.evaluate("!!document.querySelector('.on-dialog .on-form')")) throw Error('Settings dialog missing');
  await a.evaluate("document.querySelector('.on-dialog .on-form').requestSubmit()");
  await b.evaluate("[...document.querySelectorAll('.on-body button')].find(b=>b.textContent==='তৈরি').click()");
  await until(()=>a.evaluate("[...document.querySelectorAll('.on-body button')].some(b=>b.textContent==='শুরু করো' && !b.disabled)"));
  await a.evaluate("[...document.querySelectorAll('.on-body button')].find(b=>b.textContent==='শুরু করো').click()");
  await until(()=>a.evaluate("!!window.guliDebug.state()?.online"));
  await until(()=>b.evaluate("!!window.guliDebug.state()?.online"));
  await until(()=>a.evaluate("window.guliDebug.state().online.view.now()>=window.guliDebug.state().online.info.startAt"),12000);
  const spawns=await a.evaluate("window.guliDebug.state().online.info.players.map(p=>[p.x,p.y])");
  if(JSON.stringify(spawns[0])===JSON.stringify(spawns[1])) throw Error('Duplicate spawns');
  const x=await a.evaluate("window.guliDebug.state().player.x");
  await a.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD',key:'d',bubbles:true}))");
  try {
    for(let i=0;i<40;i++) {await a.evaluate("window.guliDebug.sim(1/60,1)");await sleep(20);}
    await until(()=>a.evaluate("Math.abs(window.guliDebug.state().player.x-("+x+"))>10"),6000);
    await until(()=>b.evaluate("window.guliDebug.state().online.view.avatars().some(p=>Math.abs(p.x-("+x+"))>10)"),6000);
  } finally {
    await a.evaluate("window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD',key:'d',bubbles:true}))");
  }
  await until(()=>b.evaluate("window.guliDebug.state().online.view.avatars().length>0"));
  const moved=await a.evaluate("window.guliDebug.state().player.x");
  if(moved===x) {
    console.error('Movement diagnostics',await a.evaluate("({elapsed:guliDebug.state().elapsed,active:guliDebug.state().online.active,now:guliDebug.state().online.view.now(),start:guliDebug.state().online.info.startAt,hidden:document.hidden,paused:!document.querySelector('#pause-screen').classList.contains('hidden'),x:guliDebug.state().player.x,y:guliDebug.state().player.y})"));
    throw Error('Local movement did not advance');
  }
  await a.evaluate("document.querySelector('#match-pause').click();[...document.querySelectorAll('.on-pause-actions button')].find(b=>b.textContent==='লবিতে ফিরি').click()");
  await until(()=>b.evaluate("!!document.querySelector('.on-player')"));
  await a.evaluate("[...document.querySelectorAll('.on-body button')].find(b=>b.textContent==='বের করো').click();document.querySelector('.on-dialog .on-btn:last-child').click()");
  await until(()=>b.evaluate("document.querySelector('.on-message')?.textContent.includes('বের করে দেওয়া')"));
  const port=app.server.address().port;
  app.shutdown();
  await until(()=>a.evaluate("document.querySelector('.on-chip')?.textContent.includes('আবার কানেক্ট হচ্ছে')"));
  restarted=createServer(readConfig({ALLOW_NO_ORIGIN:'1'}));
  restarted.server.listen(port,'127.0.0.1');await once(restarted.server,'listening');
  await until(()=>a.evaluate("!!document.querySelector('.on-tabs')"),15000);
  console.log('Reconnect after server restart passed');
  console.log('Two-tab lobby and settings smoke check passed');
} finally {
  for(const p of pages) p.ws.close();
  edge.kill();app.shutdown();restarted?.shutdown();web.close();await sleep(1000);
  const resolved=path.resolve(profile),base=path.resolve(tmpdir())+path.sep+'gulimar-ui-';
  if(resolved.startsWith(base)) {try {rmSync(resolved,{recursive:true,force:true});} catch {}}
}
