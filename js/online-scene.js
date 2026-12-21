/* Movement-only scene adapter. The existing map renderer and movement step
   remain in game.js. This adapter never runs the offline match update. */
globalThis.createGuliOnlineScene=function(ctx) {
  const {getState,setState,setMap,setWorld,maps,character,step,keys,touch,isTouch,
    resetInput,resume,syncPause,camera,effects,clamp,canvas,viewSize,drawLabel}=ctx;
  function start(info,youId,view) {
    const map=maps.find(m=>m.id===info.mapId),me=info.players.find(p=>p.id===youId);
    if(!map || !me) return false;
    setMap(map);setWorld({w:map.w,h:map.h});
    for(const b of map.blocks) if(b.move) {b.x=b.move.x0;b.dx=0;}
    const def=character(me.characterId);
    const player={x:me.x,y:me.y,vx:0,vy:0,w:30,h:46,isPlayer:true,dead:false,
      charId:me.characterId,color:def.colors.primary,name:me.name,team:me.team,
      fuel:100,fuelWait:0,grounded:false,jetting:false,zip:null,zipCd:0,spikeCd:0,left:false};
    const online={info,view,sendTime:0,active:false,waiting:false,fadeUntil:0};
    const state={online,player,fighters:[player],map,camera:{x:0,y:0},effects:[],
      elapsed:0,shake:0,zoom:1,zoomTarget:4,over:false,countdown:0,goT:0};
    setState(state);resetInput();resume();
    const {w,h}=viewSize();
    state.camera.x=clamp(player.x-w/2,0,Math.max(0,map.w-w));
    state.camera.y=clamp(player.y-h/2+40,0,Math.max(0,map.h-h));
    document.body.classList.add('online-scene');syncPause();return true;
  }
  function update(dt,paused,rotatePaused) {
    const s=getState(),o=s.online,p=s.player,now=o.view.now();
    if(now<o.info.startAt) {camera(dt);return;}
    o.active=true;s.elapsed=(now-o.info.startAt)/1000;
    for(const b of s.map.blocks) if(b.move) {
      const m=b.move,nx=m.x0+Math.sin(s.elapsed*m.speed+m.phase)*m.range;
      b.dx=nx-b.x;b.x=nx;
    }
    if(!paused && !rotatePaused && !o.waiting) {
      let move=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
      if(isTouch && Math.abs(touch.moveX)>.24) move=touch.moveX;
      const jet=keys.KeyW||keys.Space||keys.ArrowUp||(isTouch && touch.jet);
      if(move) p.left=move<0;
      step(p,move,jet,dt);effects(dt);
      const inZone=(s.map.hazards||[]).some(z=>p.x>=z.x && p.x<=z.x+z.w && p.y>=z.y && p.y<=z.y+z.h);
      if(p.y>s.map.h+46 || inZone) o.waiting=o.view.requestRespawn();
    }
    o.sendTime+=dt;
    const interval=Math.abs(p.vx)>1 || Math.abs(p.vy)>1 || p.jetting ? .05 : .2;
    if(o.sendTime>=interval) {o.sendTime%=interval;o.view.sendLocal(p);}
    camera(dt);
  }
  function avatar(p,alpha=1) {
    const c=character(p.charId||p.characterId).colors;
    canvas.save();canvas.globalAlpha=alpha;canvas.translate(p.x,p.y);
    const left=p.left??!!(p.f&1),jet=p.jetting??!!(p.f&4);
    if(p.team) {
      canvas.strokeStyle=p.team==='blue'?'#1fa9e0':'#f42a41';canvas.lineWidth=4;
      canvas.beginPath();canvas.ellipse(0,24,20,5,0,0,Math.PI*2);canvas.stroke();
    }
    if(jet) {
      canvas.fillStyle='#ffc93c';canvas.beginPath();canvas.moveTo(-9,14);canvas.lineTo(0,38);canvas.lineTo(9,14);canvas.fill();
    }
    canvas.scale(left?-1:1,1);
    canvas.lineWidth=3;canvas.strokeStyle='#0b2a24';
    canvas.fillStyle=c.secondary;canvas.fillRect(-11,8,9,15);canvas.strokeRect(-11,8,9,15);
    canvas.fillRect(2,8,9,15);canvas.strokeRect(2,8,9,15);
    canvas.fillStyle=c.primary;canvas.beginPath();canvas.roundRect(-13,-11,26,25,5);canvas.fill();canvas.stroke();
    canvas.fillStyle=c.skin;canvas.beginPath();canvas.arc(0,-18,12,0,Math.PI*2);canvas.fill();canvas.stroke();
    canvas.fillStyle=c.accent;canvas.fillRect(-12,-25,24,5);
    canvas.restore();canvas.save();canvas.globalAlpha=alpha;
    if(!p.isPlayer) drawLabel(p.name,p.x,p.y-43,'700 15px sans-serif','#fff4dc','#0b2a24',4,'center');
    canvas.restore();
  }
  function draw() {
    const s=getState();avatar(s.player,s.online.fadeUntil>s.online.view.now()?.45:1);
    for(const r of s.online.view.avatars()) avatar(r,r.alpha);
  }
  function hud() {
    const s=getState(),{w,h}=viewSize(),now=s.online.view.now();
    drawLabel('পরীক্ষামূলক: এখন শুধু চলাচল',w/2,34,'700 22px sans-serif','#fff4dc','#0b2a24',5,'center');
    drawLabel('জ্বালানি '+Math.round(s.player.fuel)+' · '+s.online.view.net.rtt+' ms',w/2,62,'700 17px sans-serif','#fff4dc','#0b2a24',4,'center');
    if(now<s.online.info.startAt) drawLabel(String(Math.ceil((s.online.info.startAt-now)/1000)),w/2,h/2,'800 100px sans-serif','#ffc93c','#0b2a24',8,'center');
  }
  function place(msg) {
    const s=getState();if(!s?.online) return;
    Object.assign(s.player,{x:msg.x,y:msg.y,vx:0,vy:0,zip:null,zipCd:0,grounded:false,jetting:false,fuel:100});
    s.online.waiting=false;s.online.fadeUntil=s.online.view.now()+1000;
  }
  function stop() {document.body.classList.remove('online-scene');}
  return {start,update,draw,hud,place,stop};
};
