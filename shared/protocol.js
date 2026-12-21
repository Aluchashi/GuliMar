import './weapons.js';
import {PROTOCOL_VERSION, MODES, TIME_LIMITS, SCORE_LIMITS, MAP_CATALOG, MAX_PLAYERS} from './constants.js';
import {CHARACTER_IDS} from './characters.js';
import {LIMITS} from './config.js';
export {PROTOCOL_VERSION};
export const TYPES = Object.freeze(Object.fromEntries(
  ('hello welcome ping pong room_create room_join quick_match room_list joined room_leave lobby_state ready team_swap settings_update kick start return_lobby match_state error state snap match_start player_left respawn_request place '
  +'fire reload switch nade melee bullet_spawn hit damage explosion death respawn pickup_spawn pickup_taken loadout nade_shot rematch match_info flag_event match_end player_joined chat_preset').split(' ').map(x=>[x,x])));
export const ERRORS = 'bad_message version_mismatch rate_limited name_invalid room_not_found room_full room_running already_in_room not_in_room not_host bad_state cannot_start kicked server_busy too_many_rooms server_restart'.split(' ');
const str = n => v => typeof v==='string' && v.length>0 && v.length<=n;
const int = (a,b) => v => Number.isSafeInteger(v) && v>=a && v<=b;
const one = a => v => a.includes(v);
const bool = v => typeof v==='boolean';
const opt = f => Object.assign(v=>v===undefined || f(v), {optional:true});
const obj = fields => v => !!v && typeof v==='object' && !Array.isArray(v) &&
  Object.keys(v).every(k=>Object.hasOwn(fields,k)) &&
  Object.entries(fields).every(([k,f])=>f(v[k]));
const arr = (f,n) => v => Array.isArray(v) && v.length<=n && v.every(f);
const id = str(32), code = str(12), time = int(0,Number.MAX_SAFE_INTEGER);
const team = one(['blue','red',null]);
const sf = {mode:one(MODES),mapId:one(MAP_CATALOG.map(m=>m.id)),maxPlayers:int(2,MAX_PLAYERS),
  timeLimitSec:one(TIME_LIMITS),scoreLimit:one(SCORE_LIMITS),isPublic:bool};
const settings = obj(sf);
const partial = obj(Object.fromEntries(Object.entries(sf).map(([k,f])=>[k,opt(f)])));
const player = obj({id,name:str(100),characterId:one(CHARACTER_IDS),team,ready:bool,pingMs:int(0,2000),offline:opt(bool)});
const room = obj({code,mapId:sf.mapId,mode:sf.mode,players:int(0,16),maxPlayers:int(2,16),hostName:str(100)});
const map = obj({id:sf.mapId,name:str(100),maxPlayers:int(2,16)});
const finite=(a,b)=>v=>Number.isFinite(v) && v>=a && v<=b;
const coord=finite(-10000,100000),velocity=finite(-10000,10000),slot=int(0,15),seq=int(0,65535),flags=int(0,255);
const scoreRow=v=>Array.isArray(v) && v.length===5 && [slot,int(0,1000000),int(0,1000000),int(0,1000000),int(0,100000000)].every((f,i)=>f(v[i]));

const killer=v=>v===null || slot(v);
const flagInfo=obj({st:int(0,2),x:coord,y:coord,by:killer,at:time});
const angle=finite(-10,10), weaponKey=one(Object.keys(globalWeapons())), pickupType=one(['health','fuel','weapon']);
// js/weapons.js populates window.GULI_WEAPONS when imported.
function globalWeapons() {
  return globalThis.window?.GULI_WEAPONS?.WEAPONS || {};
}
const hp=int(0,100);
const motionRow=v=>Array.isArray(v) && v.length===7 &&
  [slot,coord,coord,velocity,velocity,flags,hp].every((f,i)=>f(v[i]));
const spawnFields={slot,id,name:str(100),characterId:one(CHARACTER_IDS),team,x:coord,y:coord};
const spawn=obj(spawnFields);
const pickupPoint=obj({ty:pickupType,x:coord,y:coord});
const loadSlot=obj({k:weaponKey,mag:int(0,9999),res:int(-1,99999)});
const schemas = {
  hello:{v:int(0,65535),name:str(200),characterId:str(64),resumeToken:opt(str(128))},
  welcome:{playerId:id,resumeToken:str(128),serverTime:time,limits:obj({maxPlayers:int(2,16)}),maps:arr(map,32)},
  ping:{c:time,rtt:int(0,2000)},pong:{c:time,s:time},
  room_create:{settings},room_join:{code},quick_match:{},room_list:{rooms:opt(arr(room,20))},
  joined:{code,youId:id},room_leave:{},lobby_state:{code,state:one(['lobby','countdown','running']),hostId:id,settings,players:arr(player,16),serverTime:time,quick:opt(bool)},
  ready:{ready:bool},team_swap:{team:one(['blue','red'])},settings_update:{settings:partial},
  kick:{playerId:id},start:{},return_lobby:{},match_state:{state:one(['lobby','countdown','running','waiting','ended']),endsAt:opt(time),sudden:opt(bool)},
  state:{q:seq,x:coord,y:coord,vx:velocity,vy:velocity,f:flags,fuel:finite(0,100)},
  snap:{n:int(0,Number.MAX_SAFE_INTEGER),s:time,p:arr(motionRow,16)},
  match_start:{mapId:sf.mapId,serverTime:time,startAt:time,endsAt:time,settings,players:arr(spawn,16),pickups:arr(pickupPoint,64)},
  player_left:{slot},
  respawn_request:{},place:{x:coord,y:coord,why:one(['respawn','correction']),q:seq},
  // Client actions. The server validates every one of them against its own state.
  fire:{a:angle,q:seq},reload:{},switch:{idx:int(0,1)},nade:{type:one(['bomaa','paad']),a:angle},melee:{a:angle},
  // Server combat events.
  bullet_spawn:{i:int(0,2147483647),o:slot,w:weaponKey,x:coord,y:coord,a:angle,s:finite(0,6000),life:finite(0,10),st:time},
  hit:{x:coord,y:coord,o:slot,to:slot,block:opt(bool),kill:opt(bool),k:str(24)},
  damage:{to:slot,by:killer,hp,a:finite(0,10000),k:str(24)},
  explosion:{x:coord,y:coord,r:finite(0,500),k:str(24),by:killer},
  death:{v:slot,by:killer,k:str(24),x:coord,y:coord,at:time},
  respawn:{slot,x:coord,y:coord,at:time},
  pickup_spawn:{i:int(0,127),ty:pickupType,w:opt(weaponKey)},
  pickup_taken:{i:int(0,127),by:slot,ty:pickupType,w:opt(weaponKey),hp:opt(hp)},
  loadout:{idx:int(0,1),s:arr(loadSlot,2),nades:int(0,9),reloadMs:int(0,10000)},
  nade_shot:{i:int(0,2147483647),o:slot,ty:one(['bomaa','paad']),x:coord,y:coord,vx:velocity,vy:velocity,fuse:finite(0,5),st:time},
  // Flag, score and results (Phase 4).
  rematch:{},
  match_info:{s:time,endsAt:time,sudden:bool,flag:flagInfo,sc:arr(scoreRow,16),ts:opt(arr(int(0,1000000),2))},
  flag_event:{ev:one(['taken','dropped','returned']),by:killer,x:coord,y:coord,at:time},
  match_end:{winner:killer,team:one(['blue','red',null]),sudden:bool,reason:one(['score','time','sudden','waiting']),sc:arr(scoreRow,16)},
  // Phase 5: mid-match join and preset chat.
  player_joined:spawnFields,
  chat_preset:{i:int(0,4),o:opt(slot)},
  error:{code:one(ERRORS),fatal:opt(bool),reason:opt(one(['not_enough_players','team_empty','not_all_ready']))}
};
export function validate(msg) {
  if (!msg || typeof msg!=='object' || Array.isArray(msg) || !Object.hasOwn(schemas,msg.t)) return {ok:false,error:'bad_message'};
  const {t,...data}=msg;
  return obj(schemas[t])(data) ? {ok:true,value:msg} : {ok:false,error:'bad_message'};
}
export function encode(msg) {
  const result=validate(msg);
  if(!result.ok) throw new Error(result.error);
  return JSON.stringify(msg);
}
export function decode(text) {
  if (typeof text!=='string' || new TextEncoder().encode(text).length>LIMITS.messageBytes) return {ok:false,error:'bad_message'};
  try { return validate(JSON.parse(text)); } catch { return {ok:false,error:'bad_message'}; }
}
