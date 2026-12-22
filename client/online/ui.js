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
const ICONS={
  back:'<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  quick:'<path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor"/>',
  plus:'<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  code:'<path d="M8 7l-5 5 5 5M16 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  share:'<circle cx="6" cy="12" r="3" fill="currentColor"/><circle cx="18" cy="6" r="3" fill="currentColor"/><circle cx="18" cy="18" r="3" fill="currentColor"/><path d="M8.5 10.5l7-3.5M8.5 13.5l7 3.5" stroke="currentColor" stroke-width="2.4"/>',
  gear:'<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  play:'<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  flag:'<path d="M6 3v18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M8 4h10l-2.5 4L18 12H8z" fill="currentColor"/>',
  exit:'<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  users:'<circle cx="9" cy="8" r="3.2" fill="currentColor"/><path d="M3 20a6 6 0 0 1 12 0z" fill="currentColor"/><circle cx="17" cy="9" r="2.6" fill="currentColor"/><path d="M15 20a5.5 5.5 0 0 1 6-4.8V20z" fill="currentColor"/>',
  user:'<circle cx="12" cy="8" r="3.6" fill="currentColor"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0z" fill="currentColor"/>',
  clock:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7v5l3.2 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  target:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/>',
  globe:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M3.5 12h17M12 3.5c2.8 2.5 2.8 14.5 0 17M12 3.5c-2.8 2.5-2.8 14.5 0 17" fill="none" stroke="currentColor" stroke-width="2"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.4" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.6"/>',
  map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="2.2"/>'
};
const icon=name=>`<span class="on-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${ICONS[name]||''}</svg></span>`;
const el=(tag,text,cls)=>{
  const n=document.createElement(tag);if(text!==undefined) n.textContent=text;if(cls) n.className=cls;return n;
};
const playerName=(name,cls,prefix='',suffix='')=>{
  const wrap=el('span',undefined,cls), raw=el('span',name);
  raw.dataset.noTranslate='';
  wrap.append(prefix,raw,suffix);
  return wrap;
};
const button=(text,fn,disabled=false,ico='')=>{
  const b=el('button',undefined,'on-btn');b.type='button';b.disabled=disabled;
  if(ico) b.insertAdjacentHTML('beforeend',icon(ico));
  b.append(el('span',text))
  b.onclick=fn;return b;
};
const select=(values,value)=>{
  const s=el('select');
  values.forEach(([v,t])=>{const o=el('option',t);o.value=String(v);s.append(o);});
  s.value=String(value);return s;
};
// +/- stepper for a fixed list of values (time, score).
function listStepper(values,get,set,format,ico) {
  const wrap=el('div',undefined,'stepper on-stepper');
  const dec=el('button','−','step-btn');dec.type='button';dec.setAttribute('aria-label','কমাও');
  const val=el('span',undefined,'step-val');val.setAttribute('aria-live','polite');
  const inc=el('button','+','step-btn');inc.type='button';inc.setAttribute('aria-label','বাড়াও');
  const sync=()=>{
    const i=values.indexOf(get());
    val.textContent=format(get());
    dec.disabled=i<=0;inc.disabled=i<0 || i>=values.length-1;
  };
  dec.onclick=()=>{const i=values.indexOf(get());if(i>0){set(values[i-1]);sync();}};
  inc.onclick=()=>{const i=values.indexOf(get());if(i>=0 && i<values.length-1){set(values[i+1]);sync();}};
  wrap.append(dec,val,inc);wrap.sync=sync;sync();return wrap;
}
// +/- stepper for a number range (players).
function rangeStepper(get,set,min,max,step,format) {
  const wrap=el('div',undefined,'stepper on-stepper');
  const dec=el('button','−','step-btn');dec.type='button';dec.setAttribute('aria-label','কমাও');
  const val=el('span',undefined,'step-val');val.setAttribute('aria-live','polite');
  const inc=el('button','+','step-btn');inc.type='button';inc.setAttribute('aria-label','বাড়াও');
  const sync=()=>{
    const v=get();
    val.textContent=format(v);
    dec.disabled=v<=min();inc.disabled=v>=max();
  };
  dec.onclick=()=>{const v=Math.max(min(),get()-step);if(v!==get()){set(v);sync();}};
  inc.onclick=()=>{const v=Math.min(max(),get()+step);if(v!==get()){set(v);sync();}};
  wrap.append(dec,val,inc);wrap.sync=sync;sync();return wrap;
}
let root,net,screen='online',tab=0,youId='',room=null,message='',refreshTimer,clockTimer,modal,identity,openSerial=0,status='idle',settingsEditing=false;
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
    }),false,'exit'));
    if(room?.hostId===youId && !room?.quick) pauseActions.append(button('লবিতে ফিরি',()=>send('return_lobby')));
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
  if(def && window.guliDebug?.portraitCanvas) wrap.append(window.guliDebug.portraitCanvas(def,48,true));
  else {wrap.textContent=(def?.nameBn||'দুর্জয়').slice(0,2);wrap.style.background=def?.colors?.primary||'#006a4e';}
  return wrap;
}
function send(t,data={}) {if(!net?.send(t,data)) toast('কানেকশন নেই');}
function shell(title) {
  root.replaceChildren();
  const header=el('header',undefined,'on-header');
  const backBtn=button('ফিরে যাও',back,false,'back');backBtn.classList.add('on-back');
  header.append(backBtn,el('h2',title,'on-title'));
  const right=el('div',undefined,'on-header-right');
  const language=el('button',undefined,'on-lang');
  window.GuliLang?.bindToggle(language);
  right.append(language);
  const chip=el('span',status==='ready'?'সংযুক্ত · '+(net?.rtt||0)+' ms':
    ({waking:'সার্ভার জাগছে...',reconnecting:'আবার কানেক্ট হচ্ছে...',connecting:'কানেক্ট হচ্ছে...',handshaking:'যাচাই হচ্ছে...'}[status]||'কানেকশন নেই'),'on-chip');
  right.append(chip);
  if(identity) {const me=el('span',undefined,'on-me');const name=el('span',identity.name,'on-me-name');name.dataset.noTranslate='';me.append(portrait(identity.characterId),name);right.append(me);}
  header.append(right);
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
    const wait=el('div',undefined,'on-wait');
    wait.append(el('p',status==='waking'?'সার্ভার জাগছে, একটু অপেক্ষা করো':
      status==='reconnecting'?'আবার কানেক্ট হচ্ছে...':status==='closed'?'কানেকশন নেই':'কানেক্ট হচ্ছে...'));
    wait.append(button(status==='closed'?'আবার চেষ্টা করো':'বাতিল',()=>{
      if(status!=='closed') back();
      else if(net) connect();
      else {close();openOnline();}
    },false,status==='closed'?'refresh':'back'));
    body.append(wait);
    return;
  }
  if(screen==='online') renderOnline(body);
  else if(screen==='lobby') renderLobby(body);
  else if(screen==='results') renderResults(body);
  else renderMatch(body);
}
function renderOnline(body) {
  const tabs=el('nav',undefined,'on-tabs');
  [['দ্রুত খেলা','quick'],['রুম খুলি','plus'],['কোড দিয়ে ঢুকি','code']].forEach(([name,ico],i)=>{
    const b=button(name,()=>{tab=i;message='';render();},false,ico);
    b.classList.add('on-tab');
    b.classList.toggle('active',tab===i);b.setAttribute('aria-pressed',String(tab===i));
    tabs.append(b);
  });
  body.append(tabs);
  const content=el('section',undefined,'on-content');body.append(content);
  if(tab===0) {
    const hero=el('div',undefined,'on-quick');
    const art=el('div',undefined,'on-quick-art');art.insertAdjacentHTML('beforeend',icon('users'));
    hero.append(art,el('h3','দ্রুত লবি'),el('p','র‍্যান্ডম খেলোয়াড়েরা একই লবিতে যোগ দেয়। ১৬ জন পর্যন্ত জায়গা, ২ জন হলেই ম্যাচ শুরু।','on-quick-sub'));
    const go=button('খেলা খুঁজো',()=>{toast('লবি খোঁজা হচ্ছে…');send('quick_match');},false,'search');
    go.classList.add('on-primary','on-big');
    hero.append(go);
    content.append(hero);
  } else if(tab===1) settingsForm(content,DEFAULT_SETTINGS,s=>send('room_create',{settings:s}),'রুম খুলি');
  else {
    const joinBox=el('div',undefined,'on-quick');
    joinBox.append(el('h3','রুম কোড দাও'),el('p','বন্ধুর দেওয়া ৪ অক্ষরের কোড লেখো।','on-quick-sub'));
    const form=el('form',undefined,'on-code-form'),inputs=[];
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
    const join=button('ঢুকি',()=>{},false,'flag');join.type='submit';join.classList.add('on-primary');form.append(join);
    form.onsubmit=e=>{e.preventDefault();send('room_join',{code:inputs.map(n=>n.value).join('')||'----'});};
    joinBox.append(form);content.append(joinBox);
  }
}
const mapName=id=>MAP_CATALOG.find(m=>m.id===id)?.name||id;
const modeName=m=>m==='team'?'টিম':'একা';
const mapDef=id=>MAP_CATALOG.find(m=>m.id===id)||MAP_CATALOG[0];
function section(title,ico,wide=false) {
  const sec=el('section',undefined,'on-section'+(wide?' on-section-wide':''));
  const head=el('h4');head.insertAdjacentHTML('beforeend',icon(ico));head.append(el('span',title));
  sec.append(head);return sec;
}
function settingsForm(parent,s,submit,submitText='সেভ করো') {
  const form=el('form',undefined,'on-form');parent.append(form);
  const grid=el('div',undefined,'on-form-grid');form.append(grid);
  let mode=s.mode,mapId=s.mapId,maxPlayers=s.maxPlayers,timeLimitSec=s.timeLimitSec,scoreLimit=s.scoreLimit,isPublic=s.isPublic;

  // Mode
  const modeSec=section('মোড','users');
  const modeRow=el('div',undefined,'on-choice-row');
  const modeBtns=MODES.map(v=>{
    const b=button(modeName(v),()=>{mode=v;syncModes();},false,v==='team'?'users':'user');
    modeRow.append(b);return b;
  });
  const syncModes=()=>modeBtns.forEach((b,i)=>b.setAttribute('aria-pressed',String(MODES[i]===mode)));
  modeSec.append(modeRow);grid.append(modeSec);

  // Visibility
  const roomSec=section('রুম','globe');
  const pubRow=el('div',undefined,'on-choice-row');
  const pubBtns=[['true','সবার জন্য খোলা','globe'],['false','শুধু কোড দিয়ে','lock']].map(([v,text,ico])=>{
    const b=button(text,()=>{isPublic=v==='true';syncPub();},false,ico);
    pubRow.append(b);return b;
  });
  const syncPub=()=>pubBtns.forEach((b,i)=>b.setAttribute('aria-pressed',String((b===pubBtns[0])===(isPublic==='true'||isPublic===true))));
  roomSec.append(pubRow);grid.append(roomSec);

  // Map cards with thumbnails
  const mapSec=section('ম্যাপ','map',true);
  const mapGrid=el('div',undefined,'on-map-grid');
  const mapBtns=MAP_CATALOG.map(m=>{
    const b=el('button',undefined,'on-map-btn');b.type='button';
    const cv=el('canvas');cv.width=160;cv.height=90;
    const md=window.guliDebug?.MAPS.find(x=>x.id===m.id);
    if(md && window.guliDebug.drawMapThumb) window.guliDebug.drawMapThumb(cv,md);
    b.append(cv,el('span',m.name));
    b.onclick=()=>{
      mapId=m.id;
      maxPlayers=Math.min(maxPlayers,mapDef(mapId).maxPlayers);
      syncMaps();playersStepper.sync();
    };
    mapGrid.append(b);return b;
  });
  const syncMaps=()=>mapBtns.forEach((b,i)=>b.setAttribute('aria-pressed',String(MAP_CATALOG[i].id===mapId)));
  mapSec.append(mapGrid);grid.append(mapSec);

  // Time
  const timeSec=section('সময়','clock');
  const timeStepper=listStepper(TIME_LIMITS,()=>timeLimitSec,v=>{timeLimitSec=v;},v=>(v/60)+' মিনিট');
  timeSec.append(timeStepper);grid.append(timeSec);

  // Score
  const scoreSec=section('স্কোর','target');
  const scoreStepper=listStepper(SCORE_LIMITS,()=>scoreLimit,v=>{scoreLimit=v;},v=>String(v)+' পয়েন্ট');
  scoreSec.append(scoreStepper);grid.append(scoreSec);

  // Players +/- instead of a slider
  const playerSec=section('খেলোয়াড়','users');
  const playersStepper=rangeStepper(()=>maxPlayers,v=>{maxPlayers=v;},()=>2,()=>mapDef(mapId).maxPlayers,1,
    v=>v+' / '+mapDef(mapId).maxPlayers);
  playerSec.append(playersStepper);grid.append(playerSec);

  const save=button(submitText,()=>{},false,'flag');save.type='submit';save.classList.add('on-primary','on-save');form.append(save);
  form.onsubmit=e=>{
    e.preventDefault();
    submit({mode,mapId,maxPlayers:Number(maxPlayers),timeLimitSec:Number(timeLimitSec),scoreLimit:Number(scoreLimit),isPublic:isPublic===true||isPublic==='true'});
  };
  syncModes();syncPub();syncMaps();playersStepper.sync();
}
function popup(title) {
  closeModal();modal=el('div',undefined,'on-modal');const box=el('section',undefined,'on-dialog');
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
  const head=el('div',undefined,'on-dialog-head');head.append(el('h3',title));
  box.append(head,button('বন্ধ',closeModal));modal.append(box);root.append(modal);return box;
}
function startReason() {
  if(!room || room.players.length<2) return 'not_enough_players';
  if(room.settings.mode==='team' && !['blue','red'].every(t=>room.players.some(p=>p.team===t))) return 'team_empty';
  if(room.players.some(p=>p.id!==room.hostId && !p.ready)) return 'not_all_ready';
  return null;
}
function summaryLine(parts) {
  const p=el('p',undefined,'on-summary');
  parts.filter(Boolean).forEach(([ico,text])=>{
    const s=el('span',undefined,'on-summary-item');
    s.insertAdjacentHTML('beforeend',icon(ico));s.append(el('span',text));p.append(s);
  });
  return p;
}
function renderQuickLobby(body) {
  const head=el('div',undefined,'on-lobby-head');
  head.append(el('h3','দ্রুত লবি','on-room-code'));
  head.append(summaryLine([['users',room.players.length+' / '+room.settings.maxPlayers+' খেলোয়াড়'],['map',mapName(room.settings.mapId)],['clock',(room.settings.timeLimitSec/60)+' মিনিট'],['target',room.settings.scoreLimit+' পয়েন্ট']]));
  body.append(head);
  const note=el('p',room.players.length<2?'খেলোয়াড় খোঁজা হচ্ছে… ২ জন হলেই ম্যাচ শুরু হবে।':'সবাই প্রস্তুত, ম্যাচ শুরু হচ্ছে…','on-lobby-note');
  body.append(note);
  const list=el('div',undefined,'on-list on-players on-quick-players');body.append(list);
  for(const p of room.players) {
    const item=el('div',undefined,'on-player'+(p.id===youId?' self':''));
    if(p.team) item.classList.add(p.team);
    item.append(portrait(p.characterId),playerName(p.name,'on-pname','',p.id===youId?' (তুমি)':''),el('span',p.offline?'অফলাইন':'অনলাইন',p.offline?'on-pstat ping-bad':'on-pstat ping-good'));
    list.append(item);
  }
  const actions=el('div',undefined,'on-actions');
  actions.append(button('লবি ছাড়ো',()=>{
    const box=popup('লবি থেকে বের হবে?');box.append(button('হ্যাঁ, বের হও',()=>{closeModal();back();},false,'exit'));
  },false,'exit'));
  body.append(actions);
}
function renderLobby(body) {
  if(!room) return;
  if(room.quick) {renderQuickLobby(body);return;}
  const host=room.hostId===youId,s=room.settings,me=room.players.find(p=>p.id===youId);
  const head=el('div',undefined,'on-lobby-head');
  head.append(el('strong',room.code,'on-room-code'));
  const row=el('div',undefined,'on-actions on-lobby-tools');
  row.append(button('কপি',async()=>{try{await navigator.clipboard.writeText(room.code);toast('কোড কপি হয়েছে');}catch{toast(room.code);}},false,'copy'));
  if(navigator.share) row.append(button('শেয়ার',()=>navigator.share({text:room.code}).catch(()=>{}),false,'share'));
  head.append(row);
  head.append(summaryLine([['users',room.players.length+'/'+s.maxPlayers],['map',mapName(s.mapId)],['clock',(s.timeLimitSec/60)+' মিনিট'],['target',s.scoreLimit+' পয়েন্ট'],[s.isPublic?'globe':'lock',s.isPublic?'খোলা':'প্রাইভেট']]));
  body.append(head);
  const list=el('div',undefined,'on-list on-players');body.append(list);
  const groups=s.mode==='team'?['blue','red']:[null];
  for(const team of groups) {
    if(team) list.append(el('h3',(team==='blue'?'নীল':'লাল')+' ('+room.players.filter(p=>p.team===team).length+')'));
    for(const p of room.players.filter(p=>!team || p.team===team)) {
      const item=el('div',undefined,'on-player'+(p.id===youId?' self':''));
      if(team) item.classList.add(team);
      item.append(portrait(p.characterId),playerName(p.name,'on-pname',p.id===room.hostId?'♛ ':''),
        el('span',p.offline?'অফলাইন':(p.ready?'✓ তৈরি':'তৈরি নয়'),'on-pstat '+(p.offline?'ping-bad':'')),
        el('span',p.offline?'':p.pingMs+' ms',p.pingMs<80?'ping-good':p.pingMs<160?'ping-mid':'ping-bad'));
      if(host && p.id!==youId) item.append(button('বের করো',()=>{
        const box=popup('এই খেলোয়াড়কে বের করবে?');box.append(button('নিশ্চিত করো',()=>{send('kick',{playerId:p.id});closeModal();},false,'exit'));
      }));
      list.append(item);
    }
  }
  const actions=el('div',undefined,'on-actions');body.append(actions);
  if(s.mode==='team') actions.append(button('টিম বদলাও',()=>send('team_swap',{team:me?.team==='blue'?'red':'blue'}),false,'users'));
  if(host) {
    actions.append(button('সেটিংস',()=>{
      const box=popup('রুমের সেটিংস');settingsEditing=true;
      settingsForm(box,s,settings=>{send('settings_update',{settings});closeModal();});
    },false,'gear'),button('শুরু করো',()=>send('start'),!!startReason(),'play'));
    const reason=startReason();if(reason) body.append(el('p',errors[reason],'on-lobby-note'));
  } else actions.append(button(me?.ready?'তৈরি না':'তৈরি',()=>send('ready',{ready:!me?.ready}),false,me?.ready?'user':'play'));
  actions.append(button('বের হও',()=>{
    const box=popup('রুম থেকে বের হবে?');box.append(button('হ্যাঁ',()=>{closeModal();back();},false,'exit'));
  },false,'exit'));
}
function renderResults(body) {
  if(!result) {body.append(el('p','ফলাফল নেই'));return;}
  const rows=(result.sc||[]).slice().sort((a,b)=>b[1]-a[1]||b[2]-a[2]||b[3]-a[3]);
  const winner=result.winner===null||result.winner===undefined?null:lastPlayers.find(p=>p.slot===result.winner);
  const teamMode=room?.settings.mode==='team';
  const teamName=t=>t==='blue'?'নীল দল':t==='red'?'লাল দল':'';
  const head=el('div',undefined,'on-lobby-head on-result-head');
  const winText=teamMode?(result.team?teamName(result.team):'ড্র'):(winner?'বিজয়ী: '+winner.name:'ড্র');
  head.append(el('h3',winText,'on-result-title'),
    el('p',result.reason==='sudden'?'সাডেন ডেথে জিতল':result.reason==='score'?'স্কোর সীমায় পৌঁছে গেল':'সময় শেষ'+(result.sudden?' · সাডেন ডেথ':''),'on-lobby-note'));
  if(teamMode) {
    const ts={blue:0,red:0};
    for(const [slot,score] of result.sc||[]) {const p=lastPlayers.find(x=>x.slot===slot);if(p?.team==='red') ts.red+=score;else ts.blue+=score;}
    head.append(el('p','নীল '+ts.blue+' : '+ts.red+' লাল','on-lobby-note'));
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
    const name=playerName(p.name,'', (mvp?'★ ':'')+(teamMode&&teamTag?'['+teamTag.trim()+'] ':''));
    table.append(row([String(i+1),portrait(p.characterId),name,String(score),String(kills),String(deaths),Math.round((holdMs||0)/1000)+' সে.'],slot===sceneSlot()?'self':''));
  });
  body.append(table);
  const actions=el('div',undefined,'on-actions');
  if(room?.hostId===youId && !room?.quick) actions.append(button('আবার খেলি',()=>send('rematch'),false,'refresh'));
  actions.append(button('লবিতে ফিরি',()=>{result=null;screen='lobby';render();},false,'users'));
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
    if(room?.hostId===youId && !room?.quick) body.append(button('লবিতে ফিরি',()=>send('return_lobby'),false,'users'));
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
  net.addEventListener('room_list',()=>{});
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
    const chip=root?.querySelector('.on-chip');if(chip && status==='ready') chip.textContent='সংযুক্ত · '+net.rtt+' ms';
  },5000);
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
  screen='online';tab=0;message='';status='connecting';render();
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
