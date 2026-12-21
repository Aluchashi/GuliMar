/* Online match scene adapter. The existing map renderer and movement step
   remain in game.js. Movement, aim and animation run on the client; combat
   results (damage, death, pickups) come from the server through MotionView. */
globalThis.createGuliOnlineScene=function(ctx) {
  const {getState,setState,setMap,setWorld,maps,character,step,keys,touch,isTouch,
    resetInput,resume,syncPause,camera,effects,clamp,canvas,viewSize,drawLabel,mouse,mouseMoved,play,bn}=ctx;
  const W=30,HH=46;
  function start(info,youId,view) {
    const map=maps.find(m=>m.id===info.mapId),me=info.players.find(p=>p.id===youId);
    if(!map || !me) return false;
    setMap(map);setWorld({w:map.w,h:map.h});
    view.mapW=map.w;view.mapH=map.h;
    for(const b of map.blocks) if(b.move) {b.x=b.move.x0;b.dx=0;}
    const def=character(me.characterId);
    const player={x:me.x,y:me.y,vx:0,vy:0,w:W,h:HH,isPlayer:true,dead:false,
      charId:me.characterId,color:def.colors.primary,name:me.name,team:me.team,aim:0,
      fuel:100,fuelWait:0,grounded:false,jetting:false,zip:null,zipCd:0,spikeCd:0,left:false};
    const online={info,view,sendTime:0,active:false,fadeUntil:0};
    const state={online,player,fighters:[player],map,camera:{x:0,y:0},effects:[],
      elapsed:0,shake:0,zoom:1,zoomTarget:4,over:false,countdown:0,goT:0};
    setState(state);resetInput();resume();
    window.guliPlaySound=play;
    const {w,h}=viewSize();
    state.camera.x=clamp(player.x-w/2,0,Math.max(0,map.w-w));
    state.camera.y=clamp(player.y-h/2+40,0,Math.max(0,map.h-h));
    document.body.classList.add('online-scene');syncPause();return true;
  }
  function aimFor(s,p) {
    if(isTouch && touch.aimActive && touch.aimMag>0.12) {p.aim=touch.aimAng;return;}
    const mouseActive=!isTouch || mouseMoved()<2500;
    if(mouseActive && mouse) {
      const z=s.zoom||1;
      const mx=s.camera.x+mouse.sx/z,my=s.camera.y+mouse.sy/z;
      p.aim=Math.atan2(my-(p.y-8),mx-p.x);return;
    }
    // Phones without aim input: gently face the nearest living player.
    const near=s.online.view.avatars().filter(a=>!a.dead && a.alpha>0.5).sort((a,b)=>
      Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
    if(near) {
      const want=Math.atan2(near.y-4-(p.y-8),near.x-p.x);
      let diff=want-p.aim;while(diff>Math.PI) diff-=Math.PI*2;while(diff<-Math.PI) diff+=Math.PI*2;
      p.aim+=diff*Math.min(1,18*0.05);
    }
  }
  function update(dt,paused,rotatePaused) {
    const s=getState(),o=s.online,v=o.view,p=s.player,self=v.self,now=v.now();
    if(!paused) v.update(dt);
    if(now<o.info.startAt) {camera(dt);return;}
    o.active=true;s.elapsed=(now-o.info.startAt)/1000;
    for(const b of s.map.blocks) if(b.move) {
      const m=b.move,nx=m.x0+Math.sin(s.elapsed*m.speed+m.phase)*m.range;
      b.dx=nx-b.x;b.x=nx;
    }
    p.dead=self.dead;
    if(!paused && !rotatePaused) {
      if(!self.dead) {
        aimFor(s,p);
        p.left=Math.cos(p.aim)<0;
        let move=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
        if(isTouch && Math.abs(touch.moveX)>.24) move=touch.moveX;
        const jet=keys.KeyW||keys.Space||keys.ArrowUp||(isTouch && touch.jet);
        step(p,move,jet,dt);effects(dt);
        v.applyCarrierPenalty(p,dt);
        v.setSelfPos(p);
        const held=mouse?.down || keys.KeyJ || (isTouch && touch.fire);
        if(held) v.triggerFire(p);
        const inZone=(s.map.hazards||[]).some(z=>p.x>=z.x && p.x<=z.x+z.w && p.y>=z.y && p.y<=z.y+z.h);
        if(p.y>s.map.h+HH || inZone) v.requestRespawn();
      } else {
        p.jetting=false;p.vx=0;p.vy=0;
      }
    }
    o.sendTime+=dt;
    const interval=!self.dead && (Math.abs(p.vx)>1 || Math.abs(p.vy)>1 || p.jetting) ? .05 : .2;
    if(o.sendTime>=interval) {o.sendTime%=interval;v.sendLocal(p);}
    camera(dt);
  }
  function avatar(p,alpha,hp,protect,carrying) {
    const c=character(p.charId||p.characterId).colors;
    if(carrying) {
      // Glowing marker so the flag carrier is visible to everybody.
      const g=canvas.createRadialGradient(p.x,p.y-4,4,p.x,p.y-4,52);
      g.addColorStop(0,'rgba(255,201,60,0.75)');g.addColorStop(1,'rgba(255,201,60,0)');
      canvas.fillStyle=g;canvas.beginPath();canvas.arc(p.x,p.y-4,52,0,Math.PI*2);canvas.fill();
    }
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
    if(protect) {
      canvas.strokeStyle='rgba(120,220,255,0.85)';canvas.lineWidth=3;
      canvas.beginPath();canvas.arc(p.x,p.y-4,34,0,Math.PI*2);canvas.stroke();
    }
    if(!p.isPlayer) {
      drawLabel(p.name,p.x,p.y-43,'700 15px sans-serif','#fff4dc','#0b2a24',4,'center');
      if(hp!==undefined && hp<100) {
        canvas.fillStyle='#0b2a24';canvas.fillRect(p.x-22,p.y-62,44,6);
        canvas.fillStyle=hp>50?'#7bd93a':hp>25?'#ffc93c':'#f42a41';canvas.fillRect(p.x-21,p.y-61,42*hp/100,4);
      }
    }
    canvas.restore();
  }
  function drawPickups(s) {
    const t=(s.elapsed||0);
    for(const pk of s.online.view.pickups) {
      if(!pk.active) continue;
      const bob=Math.sin(t*2.4+pk.x*0.01)*3;
      canvas.save();canvas.translate(pk.x,pk.y+bob);
      const col=pk.type==='health'?'#0b8f6a':pk.type==='fuel'?'#f59e0b':'#1fa9e0';
      canvas.fillStyle='rgba(255,244,220,0.92)';canvas.strokeStyle='#0b2a24';canvas.lineWidth=2.5;
      canvas.beginPath();canvas.roundRect(-15,-15,30,30,7);canvas.fill();canvas.stroke();
      canvas.fillStyle=col;
      if(pk.type==='health') {canvas.fillRect(-9,-3,18,6);canvas.fillRect(-3,-9,6,18);}
      else if(pk.type==='fuel') {canvas.beginPath();canvas.roundRect(-6,-9,12,18,3);canvas.fill();canvas.fillRect(-2,-12,4,4);}
      else {canvas.beginPath();canvas.arc(0,0,8,0,Math.PI*2);canvas.fill();canvas.fillStyle='#fff4dc';canvas.fillRect(-2,-5,4,10);canvas.fillRect(-5,-2,10,4);}
      canvas.restore();
    }
  }
  function drawBullets(s) {
    const v=s.online.view;
    for(const b of v.bullets) {
      const def=(window.GULI_WEAPONS?.WEAPONS||{})[b.w]||{};
      const col=def.color||'#ffc93c';
      if(b.kind==='flame') {
        canvas.globalAlpha=0.75;canvas.fillStyle=col;
        canvas.beginPath();canvas.arc(b.x,b.y,7,0,Math.PI*2);canvas.fill();canvas.globalAlpha=1;continue;
      }
      const sp=Math.hypot(b.vx,b.vy)||1, len=b.kind==='rocket'||b.kind==='potka'?26:Math.min(46,Math.max(12,sp*0.02));
      canvas.strokeStyle=col;canvas.lineWidth=b.kind==='rocket'||b.kind==='potka'?5:3;canvas.lineCap='round';
      canvas.beginPath();canvas.moveTo(b.x,b.y);canvas.lineTo(b.x-b.vx/sp*len,b.y-b.vy/sp*len);canvas.stroke();
    }
    for(const n of v.nades) {
      canvas.save();canvas.translate(n.x,n.y);canvas.rotate(n.spin);
      canvas.fillStyle=n.ty==='paad'?'#7bd93a':'#f42a41';canvas.strokeStyle='#0b2a24';canvas.lineWidth=2.5;
      canvas.beginPath();canvas.arc(0,0,9,0,Math.PI*2);canvas.fill();canvas.stroke();
      canvas.fillStyle='#ffc93c';canvas.fillRect(-2,-14,4,6);
      canvas.restore();
    }
  }
  function drawEffects(s) {
    const v=s.online.view;
    for(const g of v.gas) {
      const now=v.now(),age=Math.min(1,(now-(g.until-5600))/500);
      const rr=34+(g.r-34)*(1-(1-Math.max(0,age))*(1-Math.max(0,age)));
      const grd=canvas.createRadialGradient(g.x,g.y,rr*0.12,g.x,g.y,rr);
      grd.addColorStop(0,'rgba(160,245,90,0.46)');
      grd.addColorStop(0.55,'rgba(110,205,55,0.30)');
      grd.addColorStop(1,'rgba(70,150,30,0)');
      canvas.fillStyle=grd;
      canvas.beginPath();canvas.ellipse(g.x,g.y,rr,rr*0.85,0,0,Math.PI*2);canvas.fill();
      canvas.strokeStyle='rgba(200,245,96,0.95)';canvas.lineWidth=3;
      canvas.setLineDash([12,9]);canvas.lineDashOffset=-(now/1000)*28;
      canvas.beginPath();canvas.ellipse(g.x,g.y,rr,rr*0.85,0,0,Math.PI*2);canvas.stroke();
      canvas.setLineDash([]);
    }
    for(const e of v.effects) {
      const k=Math.min(1,e.t/e.life);
      if(e.type==='flash') {canvas.globalAlpha=1-k;canvas.fillStyle=e.color;canvas.beginPath();canvas.arc(e.x,e.y,12,0,Math.PI*2);canvas.fill();canvas.globalAlpha=1;}
      else if(e.type==='spark') {canvas.globalAlpha=1-k;canvas.fillStyle=e.color;canvas.beginPath();canvas.arc(e.x,e.y,4,0,Math.PI*2);canvas.fill();canvas.globalAlpha=1;}
      else if(e.type==='boom') {
        canvas.globalAlpha=0.85*(1-k);
        for(const [col,rf] of [['#ffc93c',1],['#ff7a18',0.7],['#f42a41',0.4]]) {
          canvas.fillStyle=col;canvas.beginPath();canvas.arc(e.x,e.y,Math.max(1,e.maxR*k*rf),0,Math.PI*2);canvas.fill();
        }
        canvas.globalAlpha=1;
      } else if(e.type==='swing') {
        canvas.globalAlpha=1-k;canvas.strokeStyle='#fff4dc';canvas.lineWidth=4;
        canvas.beginPath();canvas.arc(e.x,e.y,60,e.a-0.9+k*0.5,e.a+0.5+k*0.5);canvas.stroke();canvas.globalAlpha=1;
      }
    }
  }
  // The Bangladesh flag: green field, red circle, on a pole. Base point is the bottom of the pole.
  function drawFlag(x,y,t,scale=1) {
    canvas.save();canvas.translate(x,y);canvas.scale(scale,scale);
    canvas.strokeStyle='#0b2a24';canvas.lineWidth=4;canvas.lineCap='round';
    canvas.beginPath();canvas.moveTo(0,0);canvas.lineTo(0,-58);canvas.stroke();
    const wave=Math.sin(t*4)*3;
    canvas.fillStyle='#006a4e';canvas.strokeStyle='#0b2a24';canvas.lineWidth=3;
    canvas.beginPath();canvas.roundRect(2,-58+wave,46,30,4);canvas.fill();canvas.stroke();
    canvas.fillStyle='#f42a41';canvas.beginPath();canvas.arc(21,-43+wave,9,0,Math.PI*2);canvas.fill();
    canvas.restore();
  }
  // Preset quick-chat speech bubble above a head.
  function drawBubble(x,y,text,age) {
    const pop=Math.min(1,age*8);
    canvas.save();
    canvas.font='700 15px Hind Siliguri, Noto Sans Bengali, sans-serif';
    const tw=canvas.measureText(text).width,bw=tw+22,bh=30;
    const bx=x-bw/2,by=y-bh-10*pop;
    canvas.globalAlpha=Math.max(0,Math.min(1,(1.8-age)/0.3));
    canvas.fillStyle='#fff4dc';canvas.strokeStyle='#0b2a24';canvas.lineWidth=3;
    canvas.beginPath();canvas.roundRect(bx,by,bw,bh,10);canvas.fill();canvas.stroke();
    canvas.beginPath();canvas.moveTo(x-7,by+bh-1);canvas.lineTo(x,by+bh+9);canvas.lineTo(x+7,by+bh-1);canvas.closePath();canvas.fill();canvas.stroke();
    canvas.fillStyle='#0b2a24';canvas.textAlign='center';canvas.textBaseline='middle';
    canvas.fillText(text,x,by+bh/2+1);
    canvas.restore();
  }
  function draw() {
    const s=getState(),v=s.online.view,now=v.now(),self=v.self,t=s.elapsed;
    drawPickups(s);
    const f=v.flag;
    if(v.matchInfo && f.st!==1) {
      if(f.st===2) {
        canvas.strokeStyle='rgba(255,201,60,0.9)';canvas.lineWidth=3;
        canvas.beginPath();canvas.arc(f.x,f.y,30+Math.sin(t*6)*4,0,Math.PI*2);canvas.stroke();
      }
      drawFlag(f.x+8,f.y+22,t);
    }
    drawBullets(s);
    for(const r of v.avatars()) {
      if(r.dead) continue;
      avatar(r,r.alpha,r.hp,false,r.carrying);
      if(r.carrying) drawFlag(r.x+14,r.y-6,t,0.9);
    }
    if(!self.dead) {
      avatar(s.player,1,self.hp,now<self.protectUntil,self.carrying);
      if(self.carrying) drawFlag(s.player.x+14,s.player.y-6,t,0.9);
    }
    drawEffects(s);
    // Speech bubbles from preset quick chat.
    for(const r of v.avatars()) {
      if(r.dead) continue;
      const ch=v.chats.get(r.slot);
      if(ch) drawBubble(r.x,r.y-34,ch.text,ch.t);
    }
    const own=v.chats.get(v.meSlot);
    if(own && !self.dead) drawBubble(s.player.x,s.player.y-34,own.text,own.t);
  }
  function hud() {
    const s=getState(),v=s.online.view,{w,h}=viewSize(),now=v.now(),self=v.self;
    const font=(px)=>'700 '+px+'px Hind Siliguri, Noto Sans Bengali, sans-serif';
    // Kill feed: same wording as offline ("killer মারছে victimকে weapon দিয়ে").
    let fy=100;
    for(const f of v.feed) {
      const alpha=clamp((2.8-f.t)/0.9,0,1)*0.85;
      canvas.globalAlpha=alpha;
      let text,col;
      if(f.killer!==undefined) {
        const wn=window.guliDebug?.weaponNameBn?.(f.kind)||'';
        text=f.killer&&f.victim?f.killer+' মারছে '+f.victim+'কে'+(wn?' '+wn+' দিয়ে':''):(f.victim||'')+' মারা গেল';
        col=f.ownKill?'#ffc93c':(f.own?'#ff9a9f':'#fff4dc');
      } else {text=f.text;col=f.color||'#ffc93c';}
      drawLabel(text,w/2,fy,font(15),col,'#0b2a24',3,'center');
      fy+=22;
    }
    canvas.globalAlpha=1;
    // Own health, weapon and ammo: bottom strip.
    const bx=18,by=64,bw=220,bh=14;
    canvas.fillStyle='rgba(11,42,36,0.72)';canvas.beginPath();canvas.roundRect(bx-8,by-22,bw+16,54,10);canvas.fill();
    canvas.fillStyle='#fff4dc';canvas.font=font(15);canvas.textAlign='left';canvas.textBaseline='alphabetic';
    canvas.fillText(self.dead?'মৃত্যু':s.player.name,bx,by-5);
    canvas.fillStyle='#0b2a24';canvas.fillRect(bx,by,bw,bh);
    canvas.fillStyle=self.hp>50?'#7bd93a':self.hp>25?'#ffc93c':'#f42a41';
    canvas.fillRect(bx+1,by+1,(bw-2)*Math.max(0,self.hp)/100,bh-2);
    const slot=self.slots[self.idx],def=slot?.key?(window.GULI_WEAPONS?.WEAPONS||{})[slot.key]:null;
    const ammo=self.dead?'':def?((now<self.reloadUntil?'রিলোড...':String(slot.mag))+' / '+(slot.reserve===-1?'∞':String(slot.reserve))):'';
    drawLabel((def?def.name:'')+(ammo?'  '+ammo:''),bx+bw+12,by+8,font(16),'#fff4dc','#0b2a24',4,'left');
    drawLabel('বোমা ×'+(bn?bn(self.nades):String(self.nades)),bx+bw+12,by+24,font(13),'#ffc93c','#0b2a24',3,'left');
    // Ping.
    drawLabel((v.net.rtt||0)+' ms',w-16,26,font(14),'#fff4dc','#0b2a24',3,'right');
    // Timer, score, top three and flag status (Phase 4).
    const info=v.matchInfo;
    if(info) {
      const remain=Math.max(0,(info.endsAt-now)/1000);
      const mm=String(Math.floor(remain/60)).padStart(2,'0'),ss=String(Math.floor(remain%60)).padStart(2,'0');
      drawLabel(info.sudden?'সাডেন ডেথ!':mm+':'+ss,w/2,30,font(info.sudden?20:24),info.sudden?'#ffc93c':'#fff4dc','#0b2a24',5,'center');
      const f=v.flag;
      const status=f.st===1?'পতাকা বাহক: '+(v.names.get(f.by)||''):f.st===2?'পতাকা পড়ে আছে · '+Math.max(0,Math.ceil((f.at-now)/1000))+' সে.':'পতাকা ঘরে আছে';
      drawLabel(status,w/2,62,font(17),f.st===1?'#ffc93c':'#fff4dc','#0b2a24',4,'center');
      const rows=info.sc||[];
      const mine=rows.find(r=>r[0]===v.meSlot);
      const target=s.online.info.settings.scoreLimit;
      const teamMode=s.online.info.settings.mode==='team';
      if(teamMode && info.ts) {
        // Team mode: Blue vs Red team scores.
        drawLabel('নীল '+info.ts[0],w/2-100,32,font(16),'#8fd6ff','#0b2a24',4,'right');
        drawLabel('লাল '+info.ts[1],w/2+100,32,font(16),'#ff9a9f','#0b2a24',4,'left');
        drawLabel('আমার অবদান: '+(mine?mine[1]:0),w-16,48,font(15),'#ffc93c','#0b2a24',4,'right');
      } else {
        drawLabel('আমার পয়েন্ট: '+(mine?mine[1]:0)+' / '+target,w-16,48,font(15),'#ffc93c','#0b2a24',4,'right');
        const top=rows.slice().sort((a,b)=>b[1]-a[1]||b[2]-a[2]).slice(0,3);
        let rankY=72;
        for(let i=0;i<top.length;i++) {
          const r=top[i];
          drawLabel((i+1)+'. '+(v.names.get(r[0])||'')+'  '+r[1],w-16,rankY,font(14),r[0]===v.meSlot?'#ffc93c':'#fff4dc','#0b2a24',4,'right');
          rankY+=20;
        }
      }
      // Arrow towards the flag (hidden while you carry it).
      if(!(f.st===1 && f.by===v.meSlot) && (f.st!==1 || v.avatars().some(a=>a.slot===f.by))) {
        let fx=f.x,fy=f.y;
        if(f.st===1) {const a=v.avatars().find(r=>r.slot===f.by);fx=a.x;fy=a.y-30;}
        const z=s.zoom||1;
        const sx=(fx-s.camera.x)*z,sy=(fy-s.camera.y)*z;
        const inView=sx>50 && sx<w-50 && sy>50 && sy<h-50;
        let ax,ay,ang;
        if(inView) {ax=sx;ay=sy-74+Math.sin((s.elapsed||0)*5)*4;ang=Math.PI/2;}
        else {
          const dx=sx-w/2,dy=sy-h/2;
          const k=Math.min((w/2-50)/Math.max(1,Math.abs(dx)),(h/2-50)/Math.max(1,Math.abs(dy)));
          ax=w/2+dx*k;ay=h/2+dy*k;ang=Math.atan2(dy,dx);
        }
        canvas.save();canvas.translate(ax,ay);canvas.rotate(ang);
        canvas.fillStyle='#ffc93c';canvas.strokeStyle='#0b2a24';canvas.lineWidth=3;
        canvas.beginPath();canvas.moveTo(14,0);canvas.lineTo(-8,-10);canvas.lineTo(-8,10);canvas.closePath();canvas.fill();canvas.stroke();
        canvas.restore();
      }
    }
    // Hit marker.
    if(self.hitmark) {
      const k=self.hitmark, a=clamp(k.t/0.2,0,1);
      canvas.strokeStyle=k.kill?'#f42a41':'#fff4dc';canvas.lineWidth=3;canvas.globalAlpha=a;
      for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
        canvas.beginPath();canvas.moveTo(w/2+dx*10,h/2+dy*10);canvas.lineTo(w/2+dx*20,h/2+dy*20);canvas.stroke();
      }
      canvas.globalAlpha=1;
    }
    // Hurt flash.
    const hurt=v.effects.find(e=>e.type==='hurt');
    if(hurt) {canvas.fillStyle='rgba(244,42,65,'+(0.22*(1-hurt.t/hurt.life)).toFixed(3)+')';canvas.fillRect(0,0,w,h);}
    // Death card with respawn countdown.
    if(self.dead) {
      const cw=400,ch=114,cx0=w/2-cw/2,cy0=h/2-120;
      canvas.fillStyle='rgba(255,244,220,0.95)';canvas.strokeStyle='#0b2a24';canvas.lineWidth=4;
      canvas.beginPath();canvas.roundRect(cx0,cy0,cw,ch,18);canvas.fill();canvas.stroke();
      drawLabel('তুমি মরে গেছ!',w/2,cy0+30,font(28),'#b3162a','#0b2a24',0,'center');
      const secs=Math.max(0,(self.respawnAt-now)/1000);
      drawLabel('ফিরে আসছি '+(bn?bn(secs.toFixed(1)):secs.toFixed(1))+' সেকেন্ডে',w/2,cy0+66,font(18),'#0b2a24','#0b2a24',0,'center');
    }
    if(now<s.online.info.startAt) drawLabel(String(Math.ceil((s.online.info.startAt-now)/1000)),w/2,h/2,font(100),'#ffc93c','#0b2a24',8,'center');
  }
  function place(msg) {
    const s=getState();if(!s?.online) return;
    Object.assign(s.player,{x:msg.x,y:msg.y,vx:0,vy:0,zip:null,zipCd:0,grounded:false,jetting:false,fuel:100});
    s.online.view.self.nextFireAt=0;
    s.online.fadeUntil=s.online.view.now()+1000;
  }
  function key(code) {
    const s=getState();if(!s?.online) return;
    const v=s.online.view,p=s.player;
    if(code==='KeyG'||code==='KeyE') v.throwNade(p,v.self.nadeType||'bomaa');
    else if(code==='KeyR') v.reload();
    else if(code==='KeyQ') v.switchSlot(v.self.idx===0?1:0);
    else if(code==='KeyF'||code==='KeyV') v.melee(p);
  }
  function action(k) {
    const s=getState();if(!s?.online) return;
    const v=s.online.view,p=s.player;
    if(k==='nade') v.throwNade(p,v.self.nadeType||'bomaa');
    else if(k==='melee') v.melee(p);
    else if(k==='reload') v.reload();
    else if(k==='switch') v.switchSlot(v.self.idx===0?1:0);
  }
  function stop() {document.body.classList.remove('online-scene');}
  return {start,update,draw,hud,place,key,action,stop};
};
