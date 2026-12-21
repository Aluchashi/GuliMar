import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from '../server/node_modules/ws/wrapper.mjs';
import {createServer} from '../server/src/index.js';
import {readConfig} from '../server/src/config.js';
import {DEFAULT_SETTINGS} from '../shared/constants.js';
import {encode,PROTOCOL_VERSION} from '../shared/protocol.js';

function client(url) {
  const ws=new WebSocket(url),all=[],waiters=[];
  ws.on('error',()=>{});
  ws.on('message',data=>{
    const m=JSON.parse(data.toString());all.push(m);
    for(let i=waiters.length-1;i>=0;i--) if(waiters[i].p(m)) {const [w]=waiters.splice(i,1);clearTimeout(w.timer);w.resolve(m);}
  });
  const wait=(p,ms=10000)=>{
    const found=all.find(p);if(found) return Promise.resolve(found);
    return new Promise((resolve,reject)=>{
      const w={p,resolve,timer:setTimeout(()=>{const i=waiters.indexOf(w);if(i>=0) waiters.splice(i,1);reject(Error('message timeout'));},ms)};
      waiters.push(w);
    });
  };
  return {ws,all,wait,type:t=>wait(m=>m.t===t),send:(t,data={})=>{if(ws.readyState===1) ws.send(encode({t,...data}));},
    hello:async(name,resumeToken)=>{
      if(ws.readyState!==1) await once(ws,'open');
      ws.send(encode({t:'hello',v:PROTOCOL_VERSION,name,characterId:'durjoy',...(resumeToken?{resumeToken}:{})}));
      return wait(m=>m.t==='welcome');
    }};
}

test('team match: mid-match join, preset chat, reconnect and host migration',{timeout:45000},async()=>{
  const app=createServer(readConfig({PORT:'0',ALLOW_NO_ORIGIN:'1',RECONNECT_MS:'600'}));
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  const url='ws://127.0.0.1:'+app.server.address().port;
  const clients=[];
  const add=()=>{const c=client(url);clients.push(c);return c;};
  try {
    const a=add(),b=add();
    const wa=await a.hello('ইমরান'),wb=await b.hello('মনু');
    a.send('room_create',{settings:{...DEFAULT_SETTINGS,mode:'team',maxPlayers:4,timeLimitSec:600,scoreLimit:300,isPublic:true}});
    const {code}=await a.type('joined');
    b.send('room_join',{code});await b.type('joined');
    b.send('ready',{ready:true});
    const lobby=await a.wait(m=>m.t==='lobby_state' && m.players.length===2 && m.players.every(p=>p.ready));
    const teamOf=id=>lobby.players.find(p=>p.id===id).team;
    assert.notEqual(teamOf(wa.playerId),teamOf(wb.playerId),'teams are auto-balanced on join');
    a.send('start');
    const startA=await a.wait(m=>m.t==='match_start');
    const startB=await b.wait(m=>m.t==='match_start');
    assert.equal(startA.players.length,2);

    // Mid-match join: a public running room with a free seat accepts quick match.
    const c=add();
    const wc=await c.hello('লিপি');
    c.send('quick_match');
    const joined=await c.type('joined');
    assert.equal(joined.code,code);
    const startC=await c.wait(m=>m.t==='match_start');
    assert.equal(startC.players.length,3);
    const cRow=startC.players.find(p=>p.id===wc.playerId);
    assert.ok(cRow,'joiner is in the running match');
    const counts={blue:0,red:0};
    startC.players.forEach(p=>counts[p.team]++);
    assert.ok(Math.abs(counts.blue-counts.red)<=1,'team auto-balance holds for mid-match join');
    const joinedMsg=await a.wait(m=>m.t==='player_joined');
    assert.equal(joinedMsg.id,wc.playerId);

    // Preset chat: only the 5 fixed indices; index 9 is rejected.
    const slotA=startA.players.find(p=>p.id===wa.playerId).slot;
    a.send('chat_preset',{i:2});
    const chat=await c.wait(m=>m.t==='chat_preset');
    assert.equal(chat.i,2);assert.equal(chat.o,slotA);
    a.ws.send(JSON.stringify({t:'chat_preset',i:9}));
    assert.equal((await a.wait(m=>m.t==='error' && m.code==='bad_message')).code,'bad_message');

    // Reconnect within the window: same id, team and match seat.
    b.ws.close();
    const offline=await a.wait(m=>m.t==='lobby_state' && m.players.some(p=>p.id===wb.playerId && p.offline===true));
    assert.ok(offline);
    const b2=add();
    const wb2=await b2.hello('মনু',wb.resumeToken);
    assert.equal(wb2.playerId,wb.playerId,'same player id after reconnect');
    assert.equal((await b2.wait(m=>m.t==='joined')).code,code);
    const restart=await b2.wait(m=>m.t==='match_start');
    const bRow=restart.players.find(p=>p.id===wb.playerId);
    assert.ok(bRow,'reconnected player is back in the running match');
    assert.equal(bRow.team,teamOf(wb.playerId)||bRow.team);
    const back=await a.wait(m=>m.t==='lobby_state' && m.players.length===3 && m.players.every(p=>!p.offline));
    assert.ok(back);

    // Host drops and does not return: after the window the next player becomes host.
    a.ws.close();
    const migrated=await c.wait(m=>m.t==='lobby_state' && m.hostId!==wa.playerId,5000);
    assert.ok(migrated.hostId,'host migrated after the reconnect window');
    assert.notEqual(migrated.hostId,wa.playerId);
    // The old token is no longer resumable: a fresh connection gets a new player id.
    const a2=add();
    const wa2=await a2.hello('ইমরান',wa.resumeToken);
    assert.notEqual(wa2.playerId,wa.playerId);
  } finally {
    for(const c of clients) c.ws.terminate();
    app.shutdown();
    if(app.server.listening) await once(app.server,'close');
  }
});
