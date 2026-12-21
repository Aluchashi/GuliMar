import {randomInt} from 'node:crypto';
import {CODE_ALPHABET,DEFAULT_SETTINGS,MAP_CATALOG,COUNTDOWN_SECONDS,RECONNECT_MS,MAX_PLAYERS} from '../../shared/constants.js';
const QUICK_RESTART_MS=12000;
import {validate} from '../../shared/protocol.js';
import {LIMITS} from '../../shared/config.js';
export class RoomManager {
  constructor(config,notify=()=>{},log=()=>{},hooks={}) {
    this.config=config;this.notify=notify;this.log=log;this.hooks=hooks;this.rooms=new Map();
  }
  settings(raw,count=0,clamp=false) {
    const s={...raw}, map=MAP_CATALOG.find(m=>m.id===s.mapId);
    if(!map) return null;
    if(clamp) s.maxPlayers=Math.min(s.maxPlayers,map.maxPlayers);
    if(!validate({t:'room_create',settings:s}).ok || s.maxPlayers>map.maxPlayers || s.maxPlayers<count) return null;
    return s;
  }
  code() {
    for(let i=0;i<100;i++) {
      const code=Array.from({length:4},()=>CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
      if(!this.rooms.has(code)) return code;
    }
    return null;
  }
  create(p,settings=DEFAULT_SETTINGS) {
    if(p.room) return 'already_in_room';
    const s=this.settings(settings);
    if(!s) return 'bad_message';
    if(this.rooms.size>=this.config.maxRooms) return 'server_busy';
    if([...this.rooms.values()].filter(r=>r.ownerIp===p.ip).length>=LIMITS.roomsPerIp) return 'too_many_rooms';
    const code=this.code();if(!code) return 'server_busy';
    const r={code,hostId:p.id,settings:s,state:'lobby',players:[],createdAt:Date.now(),lastActivityAt:Date.now(),ownerIp:p.ip};
    this.rooms.set(code,r);this.add(r,p);this.log('room_created',{code,mode:s.mode,map:s.mapId});return null;
  }
  add(r,p) {
    p.room=r.code;p.ready=r.players.length===0 || r.state==='running';p.team=null;p.disconnected=false;
    // Team mode: every join (lobby or mid-match) goes to the smaller team.
    if(r.settings.mode==='team') p.team=this.smaller(r);
    r.players.push(p);
    if(r.state==='running') this.hooks.join?.(r,p);
    this.touch(r);
    this.maybeQuick(r);
  }
  // A running team player's team can only be assigned by the server: auto-balance.
  smallerActive(r) {return this.smaller(r);}
  smaller(r) {
    const blue=r.players.filter(p=>p.team==='blue').length,red=r.players.filter(p=>p.team==='red').length;
    return blue<=red?'blue':'red';
  }
  join(p,code) {
    if(p.room) return 'already_in_room';
    const r=this.rooms.get(code.trim().toUpperCase());
    if(!r) return 'room_not_found';
    // Mid-match join is allowed while the room has a free seat.
    if(!['lobby','countdown','running'].includes(r.state)) return 'room_running';
    if(this.activeCount(r)>=r.settings.maxPlayers) return 'room_full';
    this.add(r,p);return null;
  }
  activeCount(r) {return r.players.filter(p=>!p.disconnected).length;}
  // Quick match uses one shared auto-start lobby for random players, not a personal room.
  quick(p) {
    if(p.room) return 'already_in_room';
    const r=[...this.rooms.values()].find(r=>r.quick && ['lobby','countdown','running'].includes(r.state) && this.activeCount(r)<r.settings.maxPlayers);
    if(r) return this.join(p,r.code);
    const map=MAP_CATALOG[randomInt(MAP_CATALOG.length)];
    const err=this.create(p,{mode:'solo',mapId:map.id,maxPlayers:MAX_PLAYERS,timeLimitSec:600,scoreLimit:300,isPublic:false});
    if(err) return err;
    const room=this.rooms.get(p.room);room.quick=true;
    this.log('quick_room_created',{code:room.code,map:map.id});
    return null;
  }
  // A shared quick lobby starts by itself as soon as two players are online.
  maybeQuick(r) {
    if(!r.quick) return;
    const active=this.activeCount(r);
    if(r.state==='lobby' && active>=2) {
      clearTimeout(r.autoTimer);r.autoTimer=null;
      r.state='countdown';r.endsAt=Date.now()+COUNTDOWN_SECONDS*1000;
      clearTimeout(r.timer);
      r.timer=setTimeout(()=>{if(r.state==='countdown'){r.state='running';this.hooks.start?.(r);this.touch(r);}},COUNTDOWN_SECONDS*1000);
      r.timer.unref?.();
      this.touch(r);
    } else if(r.state==='countdown' && active<2) {
      clearTimeout(r.timer);r.state='lobby';r.endsAt=0;this.touch(r);
    }
  }
  touch(r) {r.lastActivityAt=Date.now();this.notify(r);}
  // Socket closed: keep the seat, team, slot and score for a reconnect window.
  disconnect(p) {
    const r=this.rooms.get(p.room);
    if(!r || p.disconnected) return;
    p.disconnected=true;
    this.hooks.disconnect?.(r,p);
    const windowMs=this.config.resumeMs||RECONNECT_MS;
    clearTimeout(p.resumeTimer);
    p.resumeTimer=setTimeout(()=>{if(p.disconnected && p.room===r.code) this.remove(p);},windowMs);
    p.resumeTimer.unref?.();
    if(r.state==='countdown' && r.hostId===p.id) {
      const next=r.players.find(x=>!x.disconnected && x.id!==p.id);
      if(next) {r.hostId=next.id;next.ready=true;}
    }
    this.touch(r);
    this.maybeQuick(r);
  }
  remove(p) {
    const r=this.rooms.get(p.room);p.room=null;p.ready=false;p.team=null;
    clearTimeout(p.resumeTimer);p.resumeTimer=null;p.disconnected=false;
    if(!r) {this.hooks.gone?.(p);return;}
    r.players=r.players.filter(x=>x!==p);
    this.hooks.leave?.(r,p);
    this.hooks.gone?.(p);
    if(!r.players.length) {this.close(r,'empty');return;}
    const active=r.players.filter(x=>!x.disconnected);
    if(r.hostId===p.id) {
      const next=active[0]||r.players[0];
      r.hostId=next.id;next.ready=true;
    }
    if(r.state==='countdown') {clearTimeout(r.timer);r.state='lobby';}
    this.touch(r);
    this.maybeQuick(r);
  }
  close(r,reason) {
    clearTimeout(r.timer);clearTimeout(r.autoTimer);this.hooks.stop?.(r);this.rooms.delete(r.code);
    for(const x of r.players) {clearTimeout(x.resumeTimer);x.room=null;this.hooks.gone?.(x);}
    this.log('room_closed',{code:r.code,reason});
  }
  finish(r) {
    clearTimeout(r.timer);this.hooks.stop?.(r);r.state='lobby';
    r.players.forEach(p=>p.ready=p.id===r.hostId);this.touch(r);
    // Shared quick lobbies show the results for a while, then start the next match.
    if(r.quick) {
      clearTimeout(r.autoTimer);
      r.autoTimer=setTimeout(()=>{r.autoTimer=null;if(this.rooms.has(r.code) && r.state==='lobby') this.maybeQuick(r);},QUICK_RESTART_MS);
      r.autoTimer.unref?.();
    }
  }
  startReason(r) {
    if(r.players.length<2) return 'not_enough_players';
    if(r.settings.mode==='team' && !['blue','red'].every(t=>r.players.some(p=>p.team===t))) return 'team_empty';
    if(r.players.some(p=>p.id!==r.hostId && !p.ready)) return 'not_all_ready';
    return null;
  }
  action(p,msg,send) {
    const r=this.rooms.get(p.room);if(!r) return 'not_in_room';
    const host=r.hostId===p.id;
    if(['kick','settings_update','start','return_lobby'].includes(msg.t) && !host) return 'not_host';
    if(msg.t==='return_lobby') {
      if(r.state==='lobby') return 'bad_state';
      this.finish(r);return null;
    } else {
      if(r.state!=='lobby') return 'bad_state';
      if(msg.t==='ready') {if(host) return 'bad_state';p.ready=msg.ready;}
      else if(msg.t==='team_swap') {
        if(r.settings.mode!=='team' || p.team===msg.team) return 'bad_state';
        const counts={blue:0,red:0};r.players.forEach(x=>counts[x===p?msg.team:x.team]++);
        if(Math.abs(counts.blue-counts.red)>1) return 'bad_state';
        p.team=msg.team;p.ready=host;
      } else if(msg.t==='settings_update') {
        const s=this.settings({...r.settings,...msg.settings},r.players.length,true);
        if(!s) return 'bad_message';
        const reset=s.mapId!==r.settings.mapId || s.mode!==r.settings.mode;
        if(s.mode!==r.settings.mode) r.players.forEach((x,i)=>x.team=s.mode==='solo'?null:i%2?'red':'blue');
        r.settings=s;if(reset) r.players.forEach(x=>x.ready=x.id===r.hostId);
      } else if(msg.t==='kick') {
        const target=r.players.find(x=>x.id===msg.playerId && x!==p);
        if(!target) return 'bad_message';
        send(target,{t:'error',code:'kicked'});this.remove(target);return null;
      } else if(msg.t==='start') {
        const reason=this.startReason(r);
        if(reason) {send(p,{t:'error',code:'cannot_start',reason});return null;}
        r.state='countdown';r.endsAt=Date.now()+COUNTDOWN_SECONDS*1000;
        r.timer=setTimeout(()=>{if(r.state==='countdown'){r.state='running';this.hooks.start?.(r);this.touch(r);}},COUNTDOWN_SECONDS*1000);
      } else return 'bad_state';
    }
    this.touch(r);return null;
  }
  // Host asks for another match from the results screen: everyone is marked ready.
  rematch(p,send) {
    const r=this.rooms.get(p.room);if(!r) return 'not_in_room';
    if(r.hostId!==p.id) return 'not_host';
    if(r.state!=='lobby') return 'bad_state';
    const reason=this.startReason(r);
    if(reason) {send(p,{t:'error',code:'cannot_start',reason});return null;}
    r.players.forEach(x=>x.ready=true);
    r.state='countdown';r.endsAt=Date.now()+COUNTDOWN_SECONDS*1000;
    r.timer=setTimeout(()=>{if(r.state==='countdown'){r.state='running';this.hooks.start?.(r);this.touch(r);}},COUNTDOWN_SECONDS*1000);
    this.touch(r);return null;
  }
  list() {
    return [...this.rooms.values()].filter(r=>!r.quick && r.settings.isPublic && ['lobby','countdown','running'].includes(r.state) && this.activeCount(r)<r.settings.maxPlayers)
      .sort((a,b)=>b.players.length-a.players.length).slice(0,20)
      .map(r=>({code:r.code,mapId:r.settings.mapId,mode:r.settings.mode,players:this.activeCount(r),maxPlayers:r.settings.maxPlayers,hostName:r.players.find(p=>p.id===r.hostId)?.name||''}));
  }
  snapshot(r) {
    return {t:'lobby_state',code:r.code,state:r.state,hostId:r.hostId,settings:r.settings,...(r.quick?{quick:true}:{}),
      players:r.players.map(({id,name,characterId,team,ready,pingMs,disconnected})=>({id,name,characterId,team,ready,pingMs,...(disconnected?{offline:true}:{})})),serverTime:Date.now()};
  }
  cleanup(now=Date.now()) {
    for(const r of this.rooms.values()) if(r.state==='lobby' && now-r.lastActivityAt>LIMITS.lobbyIdleMs) {
      for(const p of [...r.players]) {p.room=null;this.notify(null,p);}
      this.close(r,'idle');
    }
  }
}
