import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {validate,encode,decode} from '../shared/protocol.js';
import {sanitizeName} from '../shared/names.js';
import {checkMap} from '../shared/maps.js';
import {DEFAULT_SETTINGS,MAP_CATALOG} from '../shared/constants.js';
import {CHARACTER_IDS} from '../shared/characters.js';
import {RoomManager} from '../server/src/rooms.js';
import {TokenBucket} from '../server/src/limits.js';
import {allowedOrigin} from '../server/src/origin.js';
import {readConfig} from '../server/src/config.js';
const require=createRequire(import.meta.url);
const {originalMaps}=require('../scripts/extract-maps.js');
test('protocol validates every message family and rejects malformed input',()=>{
  const player={id:'12345678',name:'নাম',characterId:'durjoy',team:null,ready:true,pingMs:5};
  const samples=[
    {t:'hello',v:1,name:'নাম',characterId:'durjoy'},
    {t:'welcome',playerId:player.id,resumeToken:'abc',serverTime:1,limits:{maxPlayers:16},maps:MAP_CATALOG},
    {t:'ping',c:1,rtt:0},{t:'pong',c:1,s:2},{t:'room_create',settings:DEFAULT_SETTINGS},
    {t:'room_join',code:'ABCD'},{t:'quick_match'},{t:'room_list'},{t:'room_list',rooms:[]},
    {t:'joined',code:'ABCD',youId:player.id},{t:'room_leave'},
    {t:'lobby_state',code:'ABCD',state:'lobby',hostId:player.id,settings:DEFAULT_SETTINGS,players:[player],serverTime:1},
    {t:'ready',ready:true},{t:'team_swap',team:'red'},{t:'settings_update',settings:{mode:'team'}},
    {t:'kick',playerId:player.id},{t:'start'},{t:'return_lobby'},
    {t:'match_state',state:'countdown',endsAt:1},{t:'error',code:'cannot_start',reason:'not_all_ready'},
    {t:'state',q:0,x:1,y:2,vx:0,vy:0,f:8,fuel:80},{t:'snap',n:0,s:1,p:[[0,1,2,0,0,0,100]]},
    {t:'match_start',mapId:'dhaka',serverTime:1,startAt:2,endsAt:3,settings:DEFAULT_SETTINGS,players:[{slot:0,id:player.id,name:'নাম',characterId:'durjoy',team:null,x:1,y:2}],pickups:[{ty:'fuel',x:1,y:2}]},
    {t:'player_left',slot:1},{t:'respawn_request'},{t:'place',x:1,y:2,why:'respawn',q:1},
    {t:'fire',a:0.5,q:1},{t:'reload'},{t:'switch',idx:1},{t:'nade',type:'bomaa',a:0},{t:'melee',a:0},
    {t:'bullet_spawn',i:1,o:0,w:'gulel',x:1,y:2,a:0.1,s:1350,life:1.2,st:1},
    {t:'hit',x:1,y:2,o:0,to:1,kill:false,k:'gulel'},{t:'hit',x:1,y:2,o:0,to:0,block:true,k:'gulel'},
    {t:'damage',to:1,by:0,hp:80,a:20,k:'gulel'},{t:'damage',to:1,by:null,hp:80,a:0,k:'heal'},
    {t:'explosion',x:1,y:2,r:170,k:'bajrapat',by:0},{t:'explosion',x:1,y:2,r:34,k:'paad',by:null},
    {t:'death',v:1,by:0,k:'gulel',x:1,y:2,at:5},{t:'respawn',slot:1,x:1,y:2,at:9},
    {t:'pickup_spawn',i:0,ty:'weapon',w:'katta'},{t:'pickup_taken',i:0,by:0,ty:'weapon',w:'katta'},
    {t:'pickup_taken',i:1,by:0,ty:'health',hp:100},
    {t:'loadout',idx:1,s:[{k:'gulel',mag:24,res:-1},{k:'katta',mag:12,res:72}],nades:2,reloadMs:0},
    {t:'nade_shot',i:2,o:0,ty:'bomaa',x:1,y:2,vx:600,vy:-30,fuse:1.6,st:1},
    {t:'rematch'},{t:'match_state',state:'running',sudden:true},
    {t:'match_info',s:1,endsAt:2,sudden:false,flag:{st:1,x:1,y:2,by:0,at:0},sc:[[0,12,2,1,4000]]},
    {t:'flag_event',ev:'taken',by:0,x:1,y:2,at:0},{t:'flag_event',ev:'dropped',by:0,x:1,y:2,at:5},{t:'flag_event',ev:'returned',by:null,x:1,y:2,at:0},
    {t:'match_end',winner:0,team:null,sudden:false,reason:'score',sc:[[0,300,2,1,4000]]},
    {t:'match_info',s:1,endsAt:2,sudden:false,flag:{st:0,x:1,y:2,by:null,at:0},sc:[[0,1,0,0,0]],ts:[3,2]},
    {t:'player_joined',slot:2,id:'abc',name:'নাম',characterId:'durjoy',team:'blue',x:1,y:2},
    {t:'chat_preset',i:0},{t:'chat_preset',i:4,o:2},
    {t:'lobby_state',code:'ABCD',state:'lobby',hostId:player.id,settings:DEFAULT_SETTINGS,players:[{...player,offline:true}],serverTime:1},
    {t:'lobby_state',code:'ABCD',state:'lobby',hostId:player.id,settings:DEFAULT_SETTINGS,players:[player],serverTime:1,quick:true}
  ];
  for(const m of samples) {assert.deepEqual(decode(encode(m)),{ok:true,value:m});assert.equal(validate({...m,extra:1}).ok,false);}
  for(const bad of ['{','null','{"t":"unknown"}','x'.repeat(16385),'{"t":"ready","ready":1}'])
    assert.equal(decode(bad).ok,false);
});
test('Bangla names normalize and enforce grapheme limits',()=>{
  assert.equal(sanitizeName('  কুদ্দুস\u200b  '),'কুদ্দুস');
  assert.equal(sanitizeName('ঝন্টু'),'ঝন্টু');
  assert.equal(sanitizeName('a'.repeat(13)),null);
  assert.equal(sanitizeName('\n\u200b '),null);
});
test('JSON collision matches every original rectangle and character catalog',()=>{
  for(const m of originalMaps()) {
    const json=JSON.parse(readFileSync(new URL('../maps/'+m.id+'.json',import.meta.url)));
    assert.deepEqual(json.solids,m.blocks.map(({x,y,w,h})=>({x,y,w,h})));
    assert.deepEqual(checkMap(json,{allowLegacyOverlaps:true}),[]);
  }
  const context={};
  require('node:vm').runInNewContext(readFileSync(new URL('../client/characters/catalog.js',import.meta.url),'utf8'),context);
  assert.deepEqual(CHARACTER_IDS,Array.from(context.GULI_CHARACTERS,c=>c.id));
});
test('room lifecycle, settings, balance, host migration and start conditions',()=>{
  const mgr=new RoomManager(readConfig({}));
  const p=id=>({id,name:id,ip:id,pingMs:0,characterId:'durjoy'});
  const a=p('a'),b=p('b'),c=p('c');
  const send=()=>{};
  assert.equal(mgr.create(a,{...DEFAULT_SETTINGS,mode:'team'}),null);
  const r=mgr.rooms.get(a.room);
  assert.equal(mgr.startReason(r),'not_enough_players');
  assert.equal(mgr.join(b,'wrong'),'room_not_found');
  assert.equal(mgr.join(b,a.room.toLowerCase()),null);
  assert.equal(b.team,'red');
  assert.equal(mgr.action(b,{t:'team_swap',team:'blue'},send),'bad_state');
  assert.equal(mgr.startReason(r),'not_all_ready');
  assert.equal(mgr.join(c,a.room),null);
  assert.equal(mgr.action(a,{t:'kick',playerId:c.id},send),null);
  assert.equal(c.room,null);
  assert.equal(mgr.action(a,{t:'settings_update',settings:{maxPlayers:1}},send),'bad_message');
  mgr.remove(a);assert.equal(r.hostId,b.id);
  assert.equal(mgr.join(c,b.room),null);
  assert.equal(mgr.action(c,{t:'ready',ready:true},send),null);
  assert.equal(mgr.action(b,{t:'start'},send),null);
  assert.equal(r.state,'countdown');
  assert.equal(mgr.action(b,{t:'return_lobby'},send),null);
  assert.equal(r.state,'lobby');
  mgr.remove(c);mgr.remove(b);assert.equal(mgr.rooms.size,0);
  // Quick match opens a shared 16-player lobby, not a personal room.
  const d=p('d');assert.equal(mgr.quick(d),null);
  const q=mgr.rooms.get(d.room);assert.equal(q.quick,true);assert.equal(q.settings.maxPlayers,16);
  mgr.remove(d);assert.equal(mgr.rooms.size,0);
});
test('token bucket and origin policy',()=>{
  const b=new TokenBucket(0);
  for(let i=0;i<60;i++) assert.equal(b.take(0),true);
  assert.equal(b.take(0),false);assert.equal(b.take(50),true);
  const dev=readConfig({}),prod=readConfig({NODE_ENV:'production',ALLOWED_ORIGINS:'https://example.com'});
  assert.equal(allowedOrigin('http://192.168.1.2:3000',dev),true);
  assert.equal(allowedOrigin('https://evil.example',prod),false);
  assert.equal(allowedOrigin('https://example.com',prod),true);
  assert.equal(allowedOrigin('',prod),false);
});
test('versions compare numerically',async()=>{
  const {compareVersions}=await import('../client/online/version.mjs');
  assert.equal(compareVersions('1.10.0','1.2.9'),1);
});
