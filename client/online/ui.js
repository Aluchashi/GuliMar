import {NetClient} from './net.js';
import {createClockDebug} from './clock-debug.js';
import {MotionView} from './motion-view.js';
import {loadRemoteConfig,compareVersions,developmentOverride,APP_VERSION} from '../../config.js';
import {DEFAULT_SETTINGS,MAP_CATALOG,MODES,TIME_LIMITS,SCORE_LIMITS,CHAT_PRESETS} from '../../shared/constants.js';
import {CHARACTER_IDS} from '../../shared/characters.js';
import {sanitizeName} from '../../shared/names.js';
const errors={
  bad_message:'অনুরোধটি ঠিক নেই',bad_state:'এখন এই কাজ করা যাবে না',not_host:'শুধু হোস্ট পারবেন',
  version_mismatch:'গেম আপডেট করো',room_not_found:'ভুল কোড',room_full:'রুম ভর্তি',
  room_running:'ম্যাচ চলছে, একটু পরে চেষ্টা করো',already_in_room:'ইতিমধ্যে রুমে আছো',
  not_in_room:'কোনো রুমে নেই',kicked:'আপনাকে বের করে দেওয়া হয়েছে',server_busy:'সার্ভার ব্যস্ত, একটু পরে চেষ্টা করো',
  too_many_rooms:'অনেক রুম খোলা আছে',rate_limited:'খুব তাড়াতাড়ি করছো',name_invalid:'নামটা ঠিক নেই',
  server_restart:'সার্ভার রিস্টার্ট হয়েছে',not_enough_players:'কমপক্ষে ২ জন লাগবে',
  team_empty:'প্রতি টিমে ১ জন লাগবে',not_all_ready:'সবাই তৈরি নয়'
};
const el=(tag,text,cls)=>{
  const n=document.createElement(tag);if(text!==undefined) n.textContent=text;if(cls) n.className=cls;return n;
};
const button=(text,fn,disabled=false)=>{
  const b=el('button',text,'on-btn');b.type='button';b.disabled=disabled;b.onclick=fn;return b;
};
const label=(text,input)=>{const l=el('label',text,'on-field');l.append(input);return l;};
const select=(values,value)=>{
  const s=el('select');
  values.forEach(([v,t])=>{const o=el('option',t);o.value=String(v);s.append(o);});
  s.value=String(value);return s;
};
let root,net,screen='online',tab=0,youId='',room=null,rooms=[],message='',refreshTimer,clockTimer,modal,identity,openSerial=0,status='idle',settingsEditing=false;
let debugPanel,debugTimer,sceneView,pauseActions,matchNotice,chatBar=null,result=null,lastPlayers=[];
const clearTimers=()=>{clearInterval(refreshTimer);clearInterval(clockTimer);clearInterval(debugTimer);debugPanel=null;};
function closeModal() {
  const editing=settingsEditing;
  modal?.remove();modal=null;settingsEditing=false;
  if(editing && root) render();
}
function close() {
  ++openSerial;stopScene();clearTimers();closeModal();net?.close();net=null;root?.remove();root=null;room=null;
}
function stopScene() {
  if(!sceneView) return;
  sceneView.close();sceneView=null;pauseActions?.remove();pauseActions=null;
  matchNotice?.remove();matchNotice=null;chatBar?.remove();chatBar=null;
  window.guliDebug?.stopOnlineScene();root?.classList.remove('in-match');
}
function beginScene(info) {
  stopScene();
  result=null;lastPlayers=info.players;
  sceneView=new MotionView(info,youId,net);
  if(!window.guliDebug?.startOnlineScene(info,youId,sceneView)) {
    sceneView.close();sceneView=null;toast('ম্যাপ খোলা যায়নি');send('room_leave');return;
  }
  root.classList.add('in-match');screen='match';
  // Preset quick chat buttons (5 fixed Bangla lines, no free text).
  chatBar?.remove();
  chatBar=el('div',undefined,'on-chat');
  CHAT_PRESETS.forEach((text,i)=>{
    const b=el('button',text,'on-chat-btn');b.type='button';b.onclick=()=>sceneView?.chat(i);chatBar.append(b);
  });
  document.body.append(chatBar);
  const card=document.querySelector('#pause-screen .fh-card');
  if(!card) return;
  pauseActions=el('div',undefined,'on-pause-actions');
  const confirmAction=(text,fn)=>{
    pauseActions.replaceChildren(el('p',text),button('নিশ্চিত করো',fn),button('বাতিল',()=>installPauseActions()));
  };
  function installPauseActions() {
    pauseActions.replaceChildren(button('ম্যাচ ছাড়ো',()=>confirmAction('ম্যাচ ছাড়বে?',()=>{
      send('room_leave');stopScene();room=null;screen='online';render();
    })));
    if(room?.hostId===youId) pauseActions.append(button('লবিতে ফিরি',()=>send('return_lobby')));
  }
  installPauseActions();card.append(pauseActions);
}
function waitingNotice() {
  if(matchNotice) return;
  matchNotice=el('div','অপেক্ষা...','on-match-notice');document.body.append(matchNotice);
}
function back() {
  if(modal) {closeModal();return;}
  if(screen==='lobby' || screen==='match') {
    net?.send('room_leave');room=null;screen='online';message='';render();return;
  }
  close();
}
function toast(text) {
  message=text;const n=root?.querySelector('.on-message');if(n) n.textContent=text;
}
function portrait(id) {
  const wrap=el('span',undefined,'on-portrait');
  const def=window.GULI_CHARACTERS?.find(c=>c.id===id);
  if(def && window.guliDebug?.portraitCanvas) wrap.append(window.guliDebug.portraitCanvas(def,48));
  else {wrap.textContent=(def?.nameBn||'দুর্জয়').slice(0,2);wrap.style.background=def?.colors?.primary||'#006a4e';}
  return wrap;
}
function send(t,data={}) {if(!net?.send(t,data)) toast('কানেকশন নেই');}
function shell(title) {
  root.replaceChildren();
  const header=el('header',undefined,'on-header');
  header.append(button('‹ ফিরে যাও',back),el('h2',title));
  const chip=el('span',status==='ready'?'সংযুক্ত · '+(net?.rtt||0)+' ms':
    ({waking:'সার্ভার জাগছে...',reconnecting:'আবার কানেক্ট হচ্ছে...',connecting:'কানেক্ট হচ্ছে...',handshaking:'যাচাই হচ্ছে...'}[status]||'কানেকশন নেই'),'on-chip');
  header.append(chip);
  if(identity) {const me=el('span',undefined,'on-me');me.append(portrait(identity.characterId),el('span',identity.name));header.append(me);}
  root.append(header);
  const body=el('main',undefined,'on-body');root.append(body);
  const msg=el('div',message,'on-message');msg.setAttribute('role','status');root.append(msg);
  if(debugPanel) root.append(debugPanel.panel);
  if(modal) root.append(modal);
  return body;
}
function render() {
  if(!root) return;
  const body=shell(screen==='online'?'পতাকা তুলে ধরো':screen==='lobby'?'লবি':screen==='results'?'ফলাফল':'ম্যাচ');
  if(status!=='ready') {
    body.append(el('p',status==='waking'?'সার্ভার জাগছে... ১ মিনিট পর্যন্ত লাগতে পারে':
      status==='reconnecting'?'আবার কানেক্ট হচ্ছে...':status==='closed'?'কানেকশন নেই':'কানেক্ট হচ্ছে...'));
    body.append(button(status==='closed'?'আবার চেষ্টা করো':'বাতিল',()=>{
      if(status!=='closed') back();
      else if(net) connect();
      else {close();openOnline();}
    }));
    return;
  }
  if(screen==='online') renderOnline(body);
  else if(screen==='lobby') renderLobby(body);
  else if(screen==='results') renderResults(body);
  else renderMatch(body);
}
function renderOnline(body) {
  const tabs=el('nav',undefined,'on-tabs');
  ['দ্রুত খেলা','রুম খুলি','কোড দিয়ে ঢুকি'].forEach((name,i)=>{
    const b=button(name,()=>{tab=i;message='';render();});b.classList.toggle('active',tab===i);tabs.append(b);
  });
  body.append(tabs);
  const content=el('section',undefined,'on-content');body.append(content);
  if(tab===0) {
    content.append(button('খেলা খুঁজো',()=>{toast('রুম খোঁজা হচ্ছে...');send('quick_match');}));
    const head=el('div',undefined,'on-row');head.append(el('h3','খোলা রুম'),button('↻ রিফ্রেশ',()=>send('room_list')));
    content.append(head);
    const list=el('div',undefined,'on-list');content.append(list);
    if(!rooms.length) list.append(el('p','এখন কোনো খোলা রুম নেই'));
    for(const r of rooms) list.append(button(r.code+' · '+mapName(r.mapId)+' · '+modeName(r.mode)+' · '+r.players+'/'+r.maxPlayers+' · '+r.hostName,
      ()=>send('room_join',{code:r.code})));
    send('room_list');
  } else if(tab===1) settingsForm(content,DEFAULT_SETTINGS,s=>send('room_create',{settings:s}),'রুম খুলি');
  else {
    const form=el('form',undefined,'on-row'),inputs=[];
    for(let i=0;i<4;i++) {
      const n=el('input');n.maxLength=4;n.className='on-code';n.setAttribute('aria-label','কোড '+(i+1));
      n.autocomplete='off';n.oninput=()=>{
        const chars=n.value.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,4-i);
        for(let j=0;j<chars.length;j++) if(inputs[i+j]) inputs[i+j].value=chars[j];
        if(chars) inputs[Math.min(3,i+chars.length)]?.focus();
      };
      n.onpaste=e=>{e.preventDefault();n.value=e.clipboardData.getData('text').trim();n.dispatchEvent(new Event('input'));};
      n.onkeydown=e=>{if(e.key==='Backspace' && !n.value && i) inputs[i-1].focus();};
      inputs.push(n);form.append(n);
    }
    const join=el('button','ঢুকি','on-btn');join.type='submit';form.append(join);
    form.onsubmit=e=>{e.preventDefault();send('room_join',{code:inputs.map(n=>n.value).join('')||'----'});};
    content.append(form);
  }
}
const mapName=id=>MAP_CATALOG.find(m=>m.id===id)?.name||id;
const modeName=m=>m==='team'?'টিম':'একা';
function settingsForm(parent,s,submit,submitText='সেভ করো') {
  const form=el('form',undefined,'on-form');parent.append(form);
  const mode=select(MODES.map(v=>[v,modeName(v)]),s.mode);
  const map=select(MAP_CATALOG.map(m=>[m.id,m.name]),s.mapId);
  const count=el('input');count.type='range';count.min=2;count.max=MAP_CATALOG.find(m=>m.id===s.mapId)?.maxPlayers||12;count.value=s.maxPlayers;
  const countLabel=el('span','খেলোয়াড় '+count.value);
  count.oninput=()=>countLabel.textContent='খেলোয়াড় '+count.value;
  map.onchange=()=>{count.max=MAP_CATALOG.find(m=>m.id===map.value).maxPlayers;count.oninput();};
  const time=select(TIME_LIMITS.map(v=>[v,v/60+' মি']),s.timeLimitSec);
  const score=select(SCORE_LIMITS.map(v=>[v,String(v)]),s.scoreLimit);
  const pub=select([['true','সবার জন্য খোলা'],['false','শুধু কোড দিয়ে']],s.isPublic);
  function choices(title,control,items,thumbs=false) {
    const group=el('div',undefined,'on-choices'),row=el('div',undefined,'on-choice-row');
    group.append(el('span',title),row);
    for(const [value,text] of items) {
      const b=button(text,()=>{
        control.value=String(value);
        control.dispatchEvent(new Event('change'));
        for(const other of row.children) other.setAttribute('aria-pressed',String(other===b));
      });
      b.setAttribute('aria-pressed',String(control.value===String(value)));
      if(thumbs) {
        const cv=el('canvas');cv.width=160;cv.height=90;
        const m=window.guliDebug?.MAPS.find(x=>x.id===value);
        if(m && window.guliDebug.drawMapThumb) {window.guliDebug.drawMapThumb(cv,m);b.prepend(cv);}
      }
      row.append(b);
    }
    return group;
  }
  form.append(choices('মোড',mode,MODES.map(v=>[v,modeName(v)])),
    choices('ম্যাপ',map,MAP_CATALOG.map(m=>[m.id,m.name]),true),
    label(countLabel.textContent,count),choices('সময়',time,TIME_LIMITS.map(v=>[v,v/60+' মি'])),
    choices('স্কোর',score,SCORE_LIMITS.map(v=>[v,String(v)])),
    choices('রুম',pub,[['true','সবার জন্য খোলা'],['false','শুধু কোড দিয়ে']]));
  count.parentElement.firstChild.replaceWith(countLabel);
  const save=el('button',submitText,'on-btn');save.type='submit';form.append(save);
  form.onsubmit=e=>{
    e.preventDefault();submit({mode:mode.value,mapId:map.value,maxPlayers:Number(count.value),timeLimitSec:Number(time.value),scoreLimit:Number(score.value),isPublic:pub.value==='true'});
  };
}
function popup(title) {
  closeModal();modal=el('div',undefined,'on-modal');const box=el('section',undefined,'on-dialog');
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
  box.append(el('h3',title),button('বন্ধ',closeModal));modal.append(box);root.append(modal);return box;
}
function startReason() {
  if(!room || room.players.length<2) return 'not_enough_players';
  if(room.settings.mode==='team' && !['blue','red'].every(t=>room.players.some(p=>p.team===t))) return 'team_empty';
  if(room.players.some(p=>p.id!==room.hostId && !p.ready)) return 'not_all_ready';
  return null;
}
function renderLobby(body) {
  if(!room) return;
  const host=room.hostId===youId,s=room.settings,me=room.players.find(p=>p.id===youId);
  const row=el('div',undefined,'on-row');row.append(el('strong',room.code,'on-room-code'));
  row.append(button('কপি',async()=>{try{await navigator.clipboard.writeText(room.code);toast('কোড কপি হয়েছে');}catch{toast(room.code);}}));
  if(navigator.share) row.append(button('শেয়ার',()=>navigator.share({text:room.code}).catch(()=>{})));
  body.append(row,el('p',[modeName(s.mode),mapName(s.mapId),room.players.length+'/'+s.maxPlayers,s.timeLimitSec/60+' মি',s.scoreLimit,s.isPublic?'খোলা':'প্রাইভেট'].join(' · '),'on-summary'));
  const list=el('div',undefined,'on-list on-players');body.append(list);
  const groups=s.mode==='team'?['blue','red']:[null];
  for(const team of groups) {
    if(team) list.append(el('h3',(team==='blue'?'নীল':'লাল')+' ('+room.players.filter(p=>p.team===team).length+')'));
    for(const p of room.players.filter(p=>!team || p.team===team)) {
      const item=el('div',undefined,'on-player'+(p.id===youId?' self':''));
      if(team) item.classList.add(team);
      item.append(portrait(p.characterId),el('span',(p.id===room.hostId?'♛ ':'')+p.name),
        el('span',p.offline?'অফলাইন':(p.ready?'✓ তৈরি':'তৈরি নয়'),p.offline?'ping-bad':''),
        el('span',p.offline?'':p.pingMs+' ms',p.pingMs<80?'ping-good':p.pingMs<160?'ping-mid':'ping-bad'));
      if(host && p.id!==youId) item.append(button('বের করো',()=>{
        const box=popup('এই খেলোয়াড়কে বের করবে?');box.append(button('নিশ্চিত করো',()=>{send('kick',{playerId:p.id});closeModal();}));
      }));
      list.append(item);
    }
  }
  const actions=el('div',undefined,'on-row');body.append(actions);
  if(s.mode==='team') actions.append(button('টিম বদলাও',()=>send('team_swap',{team:me?.team==='blue'?'red':'blue'})));
  if(host) {
    actions.append(button('সেটিংস',()=>{
      const box=popup('রুমের সেটিংস');settingsEditing=true;
      settingsForm(box,s,settings=>{send('settings_update',{settings});closeModal();});
    }),button('শুরু করো',()=>send('start'),!!startReason()));
    const reason=startReason();if(reason) body.append(el('p',errors[reason],'on-summary'));
  } else actions.append(button(me?.ready?'তৈরি না':'তৈরি',()=>send('ready',{ready:!me?.ready})));
  actions.append(button('বের হও',()=>{
    const box=popup('রুম থেকে বের হবে?');box.append(button('হ্যাঁ',()=>{closeModal();back();}));
  }));
}
function renderResults(body) {
  if(!result) {body.append(el('p','ফলাফল নেই'));return;}
  const rows=(result.sc||[]).slice().sort((a,b)=>b[1]-a[1]||b[2]-a[2]||b[3]-a[3]);
  const winner=result.winner===null||result.winner===undefined?null:lastPlayers.find(p=>p.slot===result.winner);
  const teamMode=room?.settings.mode==='team';
  const teamName=t=>t==='blue'?'নীল দল':t==='red'?'লাল দল':'';
  const head=el('div',undefined,'on-result-head');
  const winText=teamMode?(result.team?teamName(result.team):'ড্র'):(winner?'বিজয়ী: '+winner.name:'ড্র');
  head.append(el('h3',winText),
    el('p',result.reason==='sudden'?'সাডেন ডেথে জিতল':result.reason==='score'?'স্কোর সীমায় পৌঁছে গেল':'সময় শেষ'+(result.sudden?' · সাডেন ডেথ':''),'on-summary'));
  if(teamMode) {
    const ts={blue:0,red:0};
    for(const [slot,score] of result.sc||[]) {const p=lastPlayers.find(x=>x.slot===slot);if(p?.team==='red') ts.red+=score;else ts.blue+=score;}
  head.append(el('p','নীল '+ts.blue+' : '+ts.red+' লাল','on-summary'));
  }
  body.append(head);
  const table=el('div',undefined,'on-results');
  const cols='grid-template-columns:34px 44px minmax(70px,1fr) 52px 44px 52px 64px';
  const row=(cells,cls)=>{
    const r=el('div',undefined,'on-result-row'+(cls?' '+cls:''));r.style.cssText=cols;
    for(const c of cells) r.append(typeof c==='string'?el('span',c):c);
    return r;
  };
  table.append(row(['#','','খেলোয়াড়','পয়েন্ট','কিল','মৃত্যু','পতাকা'],'head'));
  rows.forEach(([slot,score,kills,deaths,holdMs],i)=>{
    const p=lastPlayers.find(x=>x.slot===slot)||{name:'',characterId:'durjoy'};
    const mvp=i===0 && (score>0 || rows.length===1);
    const teamTag=p.team==='blue'?'নীল ':p.team==='red'?'লাল ':'';
    const name=el('span',(mvp?'★ ':'')+(teamMode&&teamTag?'['+teamTag.trim()+'] ':'')+p.name);
    table.append(row([String(i+1),portrait(p.characterId),name,String(score),String(kills),String(deaths),Math.round((holdMs||0)/1000)+' সে.'],slot===sceneSlot()?'self':''));
  });
  body.append(table);
  const actions=el('div',undefined,'on-row');
  if(room?.hostId===youId) actions.append(button('আবার খেলি',()=>send('rematch')));
  actions.append(button('লবিতে ফিরি',()=>{result=null;screen='lobby';render();}));
  body.append(actions);
}
function sceneSlot() {return lastPlayers.find(p=>p.id===youId)?.slot;}
function renderMatch(body) {
  const countdown=room?.state==='countdown';
  if(countdown) {
    const n=el('div','৫','on-countdown');body.append(n);
    const update=()=>{n.textContent=String(Math.max(0,Math.ceil((endsAt-(net?.serverNow()??Date.now()+clockOffset))/1000)));};
    update();clearInterval(clockTimer);clockTimer=setInterval(update,100);
  } else {
    clearInterval(clockTimer);body.append(el('h2','ম্যাচ শুরু হয়েছে'),el('p','(এখানে খেলা আসবে, পরের ধাপে)'),el('p',room?.code||''));
    if(room?.hostId===youId) body.append(button('লবিতে ফিরি',()=>send('return_lobby')));
    else body.append(el('p','হোস্টের জন্য অপেক্ষা...'));
  }
}
let endsAt=0,clockOffset=0;
function connect() {
  if(!net) return;
  status='connecting';message='';render();net.connect();
}
function bind(url) {
  net=new NetClient(url,identity);
  net.addEventListener('status',e=>{status=e.detail;render();});
  net.addEventListener('welcome',e=>{
    // Keep the reconnect token for this tab so a dropped connection can resume the seat.
    try {sessionStorage.setItem('guli.resume',e.detail.resumeToken);} catch {}
    screen='online';room=null;render();
  });
  net.addEventListener('joined',e=>{youId=e.detail.youId;screen='lobby';result=null;message='';render();});
  net.addEventListener('room_list',e=>{rooms=e.detail.rooms;if(screen==='online' && tab===0 && status==='ready') renderList();});
  net.addEventListener('lobby_state',e=>{
    room=e.detail;
    // Keep the result table visible while the room waits in the lobby after a match.
    if(screen==='results' && room.state==='lobby') return;
    if(room.state==='lobby') stopScene();
    clockOffset=room.serverTime-Date.now();screen=room.state==='lobby'?'lobby':'match';
    if(!settingsEditing) render();
  });
  net.addEventListener('match_start',e=>beginScene(e.detail));
  net.addEventListener('snap',e=>sceneView?.receive(e.detail));
  net.addEventListener('place',e=>{if(sceneView) window.guliDebug?.placeOnlinePlayer(e.detail);});
  net.addEventListener('player_left',e=>sceneView?.left(e.detail.slot));
  for(const type of ['bullet_spawn','hit','damage','explosion','death','respawn','pickup_taken','pickup_spawn','loadout','nade_shot','melee','match_info','flag_event','player_joined','chat_preset']) net.addEventListener(type,e=>sceneView?.onEvent(type,e.detail));
  net.addEventListener('match_end',e=>{
    result=e.detail;stopScene();screen='results';closeModal();message='';
    if(matchNotice) {matchNotice.remove();matchNotice=null;}
    render();
  });
  net.addEventListener('match_state',e=>{
    const m=e.detail;endsAt=m.endsAt||0;
    if(m.state==='waiting') {waitingNotice();return;}
    if(m.state==='ended') {if(!result && screen!=='results') {stopScene();message='সময় শেষ';} return;}
    if(screen==='results' && (m.state==='lobby' || m.state==='running')) return;
    screen=m.state==='lobby'?'lobby':'match';if(!settingsEditing) render();
  });
  net.addEventListener('error',e=>{
    const m=e.detail;
    if(m.code==='kicked' || (m.code==='room_not_found' && room)) {room=null;result=null;screen='online';closeModal();render();}
    toast(errors[m.reason]||errors[m.code]||m.code);
  });
  net.addEventListener('disconnected',()=>{stopScene();room=null;screen='online';closeModal();});
  refreshTimer=setInterval(()=>{
    if(status==='ready' && screen==='online' && tab===0) send('room_list');
    const chip=root?.querySelector('.on-chip');if(chip && status==='ready') chip.textContent='সংযুক্ত · '+net.rtt+' ms';
  },5000);
}
function renderList() {
  const list=root?.querySelector('.on-list');if(!list) return;
  list.replaceChildren();
  if(!rooms.length) list.append(el('p','এখন কোনো খোলা রুম নেই'));
  for(const r of rooms) list.append(button(r.code+' · '+mapName(r.mapId)+' · '+modeName(r.mode)+' · '+r.players+'/'+r.maxPlayers+' · '+r.hostName,
    ()=>send('room_join',{code:r.code})));
}
export async function openOnline() {
  if(root) return;
  const serial=++openSerial;
  identity={name:sanitizeName(window.guliDebug?.Settings?.name||localStorage.getItem('guli.name')||'বন্ধু')||'বন্ধু',
    characterId:window.guliDebug?.Settings?.character||localStorage.getItem('guli.character')||'durjoy'};
  try {const token=sessionStorage.getItem('guli.resume');if(token) identity.resumeToken=token;} catch {}
  // A restored page (app backgrounded then resumed) must not try to resume a dead connection; the server decides.
  if(!CHARACTER_IDS.includes(identity.characterId)) identity.characterId='durjoy';
  root=el('div',undefined,'on-root');document.body.append(root);
  if(new URLSearchParams(location.search).get('debug')==='net') {
    debugPanel=createClockDebug(()=>net);
    debugTimer=setInterval(()=>debugPanel?.update(),500);
  }
  screen='online';tab=0;rooms=[];message='';status='connecting';render();
  const cfg=await loadRemoteConfig();
  if(serial!==openSerial) return;
  if(compareVersions(cfg.minAppVersion,APP_VERSION)>0) {
    root.replaceChildren(el('h2','অ্যাপ আপডেট করো'),el('p',cfg.message),button('ফিরে যাও',close));return;
  }
  const url=developmentOverride()||cfg.onlineServerUrl;
  if(!url) {status='closed';message='অনলাইন সার্ভার সেট করা নেই';render();return;}
  bind(url);connect();
}
window.addEventListener('guli-online-open',openOnline);
window.addEventListener('keydown',e=>{
  if(root && !sceneView && e.key==='Escape') {e.preventDefault();e.stopImmediatePropagation();back();}
},true);
window.guliOnlineBack=()=>{if(!root || sceneView) return false;back();return true;};
function syncOffline() {
  const card=document.querySelector('[data-mode="online"]');if(!card) return;
  card.disabled=!navigator.onLine;card.classList.toggle('soon',!navigator.onLine);
  card.classList.toggle('ready',navigator.onLine);
  const tag=card.querySelector('.mode-tag');
  const text=navigator.onLine?'অনলাইন':'ইন্টারনেট নেই';
  if(tag && tag.textContent!==text) tag.textContent=text;
}
window.addEventListener('online',syncOffline);window.addEventListener('offline',syncOffline);
new MutationObserver(syncOffline).observe(document.body,{childList:true,subtree:true});
