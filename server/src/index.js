import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {WebSocketServer,WebSocket} from 'ws';
import {decode,encode,PROTOCOL_VERSION} from '../../shared/protocol.js';
import {LIMITS,MOTION} from '../../shared/config.js';
import {MAP_CATALOG} from '../../shared/constants.js';
import {CHARACTER_IDS} from '../../shared/characters.js';
import {sanitizeName} from '../../shared/names.js';
import {readConfig} from './config.js';
import {allowedOrigin,clientIp} from './origin.js';
import {TokenBucket} from './limits.js';
import {RoomManager} from './rooms.js';
import {log} from './log.js';
import {MotionSessions} from './motion.js';

export function createServer(config=readConfig()) {
  const sockets=new Set(), pending=new Map(), resumes=new Map();
  const send=(p,msg)=>{
    if(p.ws.readyState===WebSocket.OPEN) p.ws.send(encode(msg));
  };
  const error=(p,code,fatal=false)=>{
    send(p,{t:'error',code,...(fatal?{fatal:true}:{})});
    if(fatal) p.ws.close(1008);
  };
  const motion=new MotionSessions(send,{log,onEnd:r=>rooms.finish(r)});
  const rooms=new RoomManager(config,(r,removed)=>{
    if(!r && removed) {error(removed,'room_not_found');return;}
    if(!r || pending.has(r.code)) return;
    pending.set(r.code,setTimeout(()=>{
      pending.delete(r.code);
      if(!rooms.rooms.has(r.code)) return;
      const snap=rooms.snapshot(r);
      for(const p of r.players) {
        send(p,snap);
        if(p.lastMatchState!==r.state) {
          send(p,{t:'match_state',state:r.state,...(r.state==='countdown'?{endsAt:r.endsAt}:{})});
          p.lastMatchState=r.state;
        }
      }
    },LIMITS.lobbyCoalesceMs));
  },log,{start:r=>motion.start(r),leave:(r,p)=>motion.leave(r,p),stop:r=>motion.stop(r),
    join:(r,p)=>motion.join(r,p),disconnect:(r,p)=>motion.disconnect(r,p),gone:p=>{if(p.token) resumes.delete(p.token);}});
  const server=http.createServer((req,res)=>{
    const origin=req.headers.origin;
    if(origin && allowedOrigin(origin,config)) {res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
    if(req.method==='GET' && req.url==='/health') {
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify({ok:true,protocol:PROTOCOL_VERSION,uptimeSec:Math.floor(process.uptime()),rooms:rooms.rooms.size,players:[...sockets].filter(p=>p.id).length}));
    } else if(req.method==='GET' && req.url==='/') {res.end('Guli Mar online');}
    else {res.writeHead(404);res.end();}
  });
  const wss=new WebSocketServer({noServer:true,maxPayload:LIMITS.messageBytes,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    const origin=req.headers.origin||'';
    if(!allowedOrigin(origin,config)) {
      log('origin_rejected',{origin});socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
    }
    const ip=clientIp(req,config);
    if([...sockets].filter(p=>p.ip===ip).length>=LIMITS.connectionsPerIp) {
      socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');return;
    }
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req,ip));
  });
  wss.on('connection',(ws,req,ip)=>{
    const p={ws,ip,room:null,lastPong:Date.now(),bucket:new TokenBucket(),
      stateBucket:new TokenBucket(Date.now(),MOTION.stateMessagesPerSecond,MOTION.stateBurst),badJoins:[],blockedUntil:0,violations:0};
    sockets.add(p);log('connect',{origin:req.headers.origin||''});
    const helloTimer=setTimeout(()=>{if(!p.id) error(p,'bad_state',true);},LIMITS.helloMs);
    ws.on('pong',()=>{p.lastPong=Date.now();});
    ws.on('error',()=>{});
    ws.on('close',()=>{
      clearTimeout(helloTimer);sockets.delete(p);
      // Keep the seat for the reconnect window; the room removes the player when it expires.
      if(p.room) rooms.disconnect(p);
    });
    ws.on('message',(data,isBinary)=>{
      try {
        const parsed=isBinary?{ok:false}:decode(data.toString('utf8'));
        if(parsed.ok && parsed.value.t==='state') {
          if(!p.stateBucket.take()) return;
        } else if(!p.bucket.take()) {
          error(p,'rate_limited',++p.violations>1);return;
        }
        if(!parsed.ok) {error(p,'bad_message');return;}
        const m=parsed.value;
        if(!p.id) {
          if(m.t!=='hello') {error(p,'bad_state',true);return;}
          if(m.v!==PROTOCOL_VERSION) {error(p,'version_mismatch',true);return;}
          // Reconnect: a valid token inside the window restores the seat, team, slot and score.
          const old=m.resumeToken && resumes.get(m.resumeToken);
          const oldRoom=old && old.disconnected && old.room && rooms.rooms.get(old.room);
          if(old && oldRoom) {
            clearTimeout(old.resumeTimer);
            old.room=null;old.resumed=true;
            Object.assign(p,{id:old.id,name:old.name,characterId:old.characterId,room:oldRoom.code,ready:old.ready,team:old.team,token:old.token,disconnected:false,pingMs:0});
            oldRoom.players=oldRoom.players.map(x=>x===old?p:x);
            resumes.set(p.token,p);
            clearTimeout(helloTimer);
            send(p,{t:'welcome',playerId:p.id,resumeToken:p.token,serverTime:Date.now(),limits:{maxPlayers:16},maps:MAP_CATALOG});
            send(p,{t:'joined',code:oldRoom.code,youId:p.id});
            if(oldRoom.state==='running') motion.rejoin(oldRoom,p);
            rooms.notify(oldRoom);
            return;
          }
          const name=sanitizeName(m.name);
          if(!name || !CHARACTER_IDS.includes(m.characterId)) {error(p,'name_invalid',true);return;}
          if([...sockets].filter(x=>x.id).length>=config.maxPlayers) {error(p,'server_busy',true);return;}
          const token=randomBytes(16).toString('hex');
          Object.assign(p,{id:randomBytes(4).toString('hex'),name,characterId:m.characterId,pingMs:0,token});
          resumes.set(token,p);
          clearTimeout(helloTimer);
          send(p,{t:'welcome',playerId:p.id,resumeToken:token,serverTime:Date.now(),
            limits:{maxPlayers:16},maps:MAP_CATALOG});
          // Drop tokens of finished rooms lazily so the map does not grow for ever.
          if(resumes.size>2000) for(const [k,v] of resumes) if(!v.room && !v.disconnected) resumes.delete(k);
          return;
        }
        if(m.t==='ping') {
          p.pingMs=m.rtt;send(p,{t:'pong',c:m.c,s:Date.now()});
          const r=rooms.rooms.get(p.room);
          if(r && Date.now()-(r.lastPingBroadcast||0)>=LIMITS.pingBroadcastMs) {
            r.lastPingBroadcast=Date.now();
            // Ping updates do not count as lobby activity.
            rooms.notify(r);
          }
          return;
        }
        if(m.t==='state') {motion.message(rooms.rooms.get(p.room),p,m);return;}
        if(['fire','reload','switch','nade','melee'].includes(m.t)) {motion.message(rooms.rooms.get(p.room),p,m);return;}
        if(m.t==='chat_preset') {
          const now=Date.now();
          if(now-(p.chatAt||0)<800) return;
          p.chatAt=now;
          motion.chat(rooms.rooms.get(p.room),p,m.i);return;
        }
        if(m.t==='respawn_request') {motion.respawn(rooms.rooms.get(p.room),p);return;}
        if(m.t==='room_list' && m.rooms===undefined) {send(p,{t:'room_list',rooms:rooms.list()});return;}
        let err;
        if(['room_create','room_join','quick_match'].includes(m.t)) {
          if(m.t==='room_join') {
            const now=Date.now();
            if(p.blockedUntil>now) {error(p,'rate_limited');return;}
            p.badJoins=p.badJoins.filter(t=>now-t<LIMITS.joinWindowMs);
            err=rooms.join(p,m.code);
            if(err==='room_not_found') {
              p.badJoins.push(now);
              if(p.badJoins.length>=LIMITS.failedJoins) {p.blockedUntil=now+LIMITS.joinWindowMs;p.badJoins=[];}
            }
          } else err=m.t==='room_create'?rooms.create(p,m.settings):rooms.quick(p);
          if(!err) {p.lastMatchState=undefined;send(p,{t:'joined',code:p.room,youId:p.id});}
        } else if(m.t==='room_leave') {
          if(!p.room) err='not_in_room';else {rooms.remove(p);p.lastMatchState=undefined;}
        } else if(m.t==='rematch') {
          err=rooms.rematch(p,send);
        } else if(['ready','team_swap','settings_update','kick','start','return_lobby'].includes(m.t)) {
          err=rooms.action(p,m,send);
        } else err='bad_state';
        if(err) error(p,err);
      } catch {log('error',{message:'socket handler failed'});error(p,'bad_message');}
    });
  });
  const heartbeat=setInterval(()=>{
    for(const p of sockets) {
      if(Date.now()-p.lastPong>LIMITS.deadMs) p.ws.terminate();
      else if(p.ws.readyState===WebSocket.OPEN) p.ws.ping();
    }
    rooms.cleanup();
  },LIMITS.heartbeatMs);
  heartbeat.unref();
  function shutdown() {
    motion.shutdown();
    clearInterval(heartbeat);for(const t of pending.values()) clearTimeout(t);
    for(const r of rooms.rooms.values()) clearTimeout(r.timer);
    for(const p of sockets) {error(p,'server_restart');p.ws.close(1001);}
    server.close();wss.close();
  }
  return {server,rooms,motion,shutdown};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const config=readConfig(), app=createServer(config);
  if(process.send) process.on('message',m=>{
    if(m?.type==='metrics') process.send({type:'metrics',id:m.id,motion:app.motion.stats(),
      memory:process.memoryUsage(),cpu:process.cpuUsage()});
  });
  app.server.on('error',()=>{log('error',{message:'server startup failed'});process.exitCode=1;});
  app.server.listen(config.port,'0.0.0.0',()=>log('listening',{port:app.server.address().port}));
  process.on('SIGTERM',()=>app.shutdown());process.on('SIGINT',()=>app.shutdown());
  process.on('uncaughtException',()=>{log('error',{message:'uncaught exception'});app.shutdown();process.exitCode=1;});
  process.on('unhandledRejection',()=>log('error',{message:'unhandled rejection'}));
}
