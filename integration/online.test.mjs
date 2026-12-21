import test from 'node:test';
import assert from 'node:assert/strict';
import {WebSocket} from '../server/node_modules/ws/wrapper.mjs';
import {createServer} from '../server/src/index.js';
import {readConfig} from '../server/src/config.js';
import {DEFAULT_SETTINGS} from '../shared/constants.js';
import {encode,PROTOCOL_VERSION} from '../shared/protocol.js';
import {once} from 'node:events';
function client(url) {
  const ws=new WebSocket(url),queue=[],waiters=[];
  ws.on('error',()=>{});
  ws.on('message',data=>{
    const msg=JSON.parse(data.toString());
    const i=waiters.findIndex(w=>w.p(msg));
    if(i<0) queue.push(msg);
    else {const [w]=waiters.splice(i,1);clearTimeout(w.timer);w.resolve(msg);}
  });
  const wait=p=>{
    const i=queue.findIndex(p);if(i>=0) return Promise.resolve(queue.splice(i,1)[0]);
    return new Promise((resolve,reject)=>{
      const w={p,resolve,timer:setTimeout(()=>{const i=waiters.indexOf(w);if(i>=0) waiters.splice(i,1);reject(Error('message timeout'));},8000)};
      waiters.push(w);
    });
  };
  return {ws,wait,send:(t,data={})=>ws.send(encode({t,...data})),
    type:t=>wait(m=>m.t===t),hello:async name=>{
      await once(ws,'open');ws.send(encode({t:'hello',v:PROTOCOL_VERSION,name,characterId:'durjoy'}));
      return wait(m=>m.t==='welcome');
    }};
}
test('online lobby flow and connection protections', {timeout:30000},async()=>{
  const app=createServer(readConfig({PORT:'0',ALLOW_NO_ORIGIN:'1',NODE_ENV:'production',ALLOWED_ORIGINS:'https://example.com',RECONNECT_MS:'200'}));
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  const port=app.server.address().port,url='ws://127.0.0.1:'+port;
  const clients=[];
  const add=()=>{const c=client(url);clients.push(c);return c;};
  try {
    const health=await (await fetch('http://127.0.0.1:'+port+'/health')).json();
    assert.equal(health.ok,true);
    const a=add(),b=add(),c=add();
    const [wa,wb,wc]=await Promise.all([a.hello('ইমরান'),b.hello('মনু'),c.hello('লিপি')]);
    a.send('room_create',{settings:{...DEFAULT_SETTINGS,mode:'team'}});
    const {code}=await a.type('joined');
    b.send('room_join',{code:code.toLowerCase()});await b.type('joined');
    c.send('room_join',{code});await c.type('joined');
    await a.wait(m=>m.t==='lobby_state' && m.players.length===3);
    b.send('ready',{ready:true});c.send('ready',{ready:true});
    b.send('team_swap',{team:'blue'});
    assert.equal((await b.wait(m=>m.t==='error')).code,'bad_state');
    a.send('settings_update',{settings:{timeLimitSec:300}});
    await a.wait(m=>m.t==='lobby_state' && m.settings.timeLimitSec===300);
    a.send('kick',{playerId:wc.playerId});assert.equal((await c.type('error')).code,'kicked');
    a.ws.close();
    await b.wait(m=>m.t==='lobby_state' && m.hostId===wb.playerId && m.players.length===1);
    b.send('start');assert.equal((await b.wait(m=>m.t==='error' && m.code==='cannot_start')).reason,'not_enough_players');
    c.send('quick_match');await c.type('joined');c.send('ready',{ready:true});
    await b.wait(m=>m.t==='lobby_state' && m.players.length===2 && m.players.every(p=>p.ready));
    b.send('start');const countdown=await c.wait(m=>m.t==='match_state' && m.state==='countdown');
    assert.ok(countdown.endsAt>Date.now());
    await c.wait(m=>m.t==='match_state' && m.state==='running');
    b.send('return_lobby');await c.wait(m=>m.t==='match_state' && m.state==='lobby');
    b.send('room_list');assert.ok((await b.wait(m=>m.t==='room_list')).rooms.some(r=>r.code===code));
    b.send('room_leave');c.send('room_leave');
    b.send('room_create',{settings:{...DEFAULT_SETTINGS,isPublic:false}});const privateRoom=await b.type('joined');
    c.send('room_list');assert.ok(!(await c.wait(m=>m.t==='room_list')).rooms.some(r=>r.code===privateRoom.code));
    const bad=add();await once(bad.ws,'open');bad.ws.send(encode({t:'hello',v:PROTOCOL_VERSION+1,name:'নাম',characterId:'durjoy'}));
    assert.equal((await bad.type('error')).code,'version_mismatch');
    const malformed=add();await once(malformed.ws,'open');malformed.ws.send('{');
    assert.equal((await malformed.type('error')).code,'bad_message');
    const origin=await new Promise((resolve,reject)=>{
      const ws=new WebSocket(url,{origin:'https://evil.example'});
      ws.on('unexpected-response',(_,res)=>{res.resume();resolve(res.statusCode);});
      ws.on('error',()=>{});
      ws.on('open',()=>reject(Error('Origin accepted')));
    });
    assert.equal(origin,403);
    const large=add();await once(large.ws,'open');large.ws.send('x'.repeat(17000));
    assert.equal((await once(large.ws,'close'))[0],1009);
    const flood=add();await flood.hello('ঝন্টু');
    for(let i=0;i<70;i++) flood.send('room_list');
    assert.equal((await flood.wait(m=>m.t==='error')).code,'rate_limited');
  } finally {
    for(const c of clients) c.ws.terminate();
    app.shutdown();
    if(app.server.listening) await once(app.server,'close');
  }
});
