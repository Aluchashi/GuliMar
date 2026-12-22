/* Painted architectural details for Dhaka. All details stay inside existing blocks. */
(function (root) {
  'use strict';
  const ink = '#302333';
  const designs = {
    1: {name:'বকুল বাড়ি', trim:'#e6b481', shade:'#785049', glass:'#423044', style:'arch'},
    2: {name:'নীলকুঠি', trim:'#b8d6de', shade:'#486678', glass:'#28475a', style:'shutter'},
    3: {name:'ঘড়িবাড়ি', trim:'#efc1bd', shade:'#85485c', glass:'#563247', style:'clock'},
    33: {name:'বাজার', trim:'#d69b9b', shade:'#754553', glass:'#513346', style:'shutter'},
    4: {name:'সোনালি বাড়ি', trim:'#f0d29a', shade:'#89663d', glass:'#574432', style:'veranda'},
    5: {name:'সবুজ বাড়ি', trim:'#b6d4aa', shade:'#476d57', glass:'#315449', style:'garden'}
  };
  function rect(c, color, x, y, w, h) {
    if (w <= 0 || h <= 0) return;
    c.fillStyle = color; c.fillRect(x,y,w,h);
  }
  function stroke(c, color, width, x, y, x2, y2) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.stroke();
  }
  function arch(c, x, y, w, h) {
    const r = Math.min(w / 2, h * .42);
    c.beginPath(); c.moveTo(x,y+h); c.lineTo(x,y+r);
    c.quadraticCurveTo(x,y,x+w/2,y); c.quadraticCurveTo(x+w,y,x+w,y+r);
    c.lineTo(x+w,y+h); c.closePath();
  }
  function clock(c, x, y, r, d) {
    c.fillStyle=d.trim; c.strokeStyle=ink; c.lineWidth=2;
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); c.stroke();
    c.fillStyle='#fff0ce'; c.beginPath(); c.arc(x,y,r*.76,0,Math.PI*2); c.fill();
    for (let i=0;i<4;i++) {
      const a=i*Math.PI/2;
      stroke(c,d.shade,1.5,x+Math.cos(a)*r*.53,y+Math.sin(a)*r*.53,
        x+Math.cos(a)*r*.68,y+Math.sin(a)*r*.68);
    }
    stroke(c,ink,2,x,y,x-r*.28,y-r*.32);
    stroke(c,ink,2,x,y,x+r*.4,y-r*.16);
  }
  function windowPanel(c, x, y, w, h, d, lit) {
    const curved = d.style === 'arch' || d.style === 'clock' || d.style === 'veranda';
    const path = (a,b,ww,hh) => {
      if (curved) arch(c,a,b,ww,hh);
      else { c.beginPath(); c.rect(a,b,ww,hh); }
    };
    path(x-3,y-3,w+6,h+6); c.fillStyle=d.trim; c.fill();
    c.strokeStyle=d.shade; c.lineWidth=2; c.stroke();
    path(x,y,w,h); c.fillStyle=lit ? '#e8b873' : d.glass; c.fill();
    c.save(); path(x,y,w,h); c.clip();
    rect(c,'rgba(255,233,185,.17)',x+3,y+2,w*.22,h);
    stroke(c,d.shade,2,x+w/2,y,x+w/2,y+h);
    stroke(c,d.shade,2,x,y+h*.55,x+w,y+h*.55);
    if (d.style === 'shutter') {
      for (let yy=y+h*.25;yy<y+h-3;yy+=7) stroke(c,d.trim,1,x+3,yy,x+w-3,yy);
    }
    c.restore();
    rect(c,d.trim,x-5,y+h+2,w+10,4);
    rect(c,'rgba(37,24,35,.23)',x-5,y+h+6,w+10,3);
  }
  function facade(c, b, t) {
    const d=designs[b.seed];
    if (!d || b.h < 65) return false;
    const {x,y,w,h}=b;
    c.save(); c.beginPath(); c.rect(x,y+8,w,h-8); c.clip();
    rect(c,b.body || d.shade,x,y+8,w,h-8);
    rect(c,'rgba(39,24,38,.16)',x+w*.84,y+12,w*.16,h-12);
    rect(c,'rgba(255,237,198,.17)',x+5,y+12,5,h-12);
    const floors=Math.max(1,Math.round(h/145));
    const floorH=(h-15)/floors;
    const count=Math.max(2,Math.floor(w/135)), bay=w/count;
    for (let row=0;row<floors;row++) {
      const fy=y+15+row*floorH;
      rect(c,d.shade,x,fy,w,4);
      rect(c,d.trim,x,fy+4,w,2);
      for (let col=0;col<count;col++) {
        const bx=x+col*bay;
        const ww=Math.min(58,bay*.49), wh=Math.min(64,floorH*.53);
        const wx=bx+(bay-ww)/2, wy=fy+Math.max(8,(floorH-wh)*.34);
        if (d.style === 'clock' && row === 0 && col === Math.floor(count/2)) {
          clock(c,bx+bay/2,wy+wh/2,Math.min(wh*.48,25),d);
        } else {
          const lit=((col*5+row*3+b.seed)%7)<2;
          windowPanel(c,wx,wy,ww,wh,d,lit);
        }
        if (d.style === 'veranda' || d.style === 'garden') {
          const ry=wy+wh+10;
          stroke(c,d.shade,2,wx-6,ry,wx+ww+6,ry);
          for (let xx=wx-4;xx<wx+ww+6;xx+=9) stroke(c,d.shade,1.5,xx,ry,xx,ry+9);
          stroke(c,d.trim,3,wx-7,ry+10,wx+ww+7,ry+10);
          if (d.style === 'garden') {
            rect(c,'#a35d40',wx+3,ry-4,15,5);
            c.fillStyle='#547d50'; c.beginPath(); c.ellipse(wx+10,ry-7,9,5,0,0,Math.PI*2); c.fill();
          }
        }
        // Recessed columns and small plaster marks stay within the wall.
        rect(c,'rgba(255,234,191,.16)',bx+3,fy+7,3,floorH-9);
      }
      rect(c,d.trim,x,fy+floorH-5,w,3);
    }
    if (h > 100 && w > 200) {
      const pw=Math.min(118,w*.24), px=x+(w-pw)/2, py=y+h-25;
      rect(c,d.shade,px-2,py-2,pw+4,20);
      rect(c,d.trim,px,py,pw,16);
      c.fillStyle=ink; c.font='700 13px "Hind Siliguri", "Nirmala UI", sans-serif';
      c.textAlign='center'; c.textBaseline='middle'; c.fillText(d.name,px+pw/2,py+8);
    }
    c.restore();
    return true;
  }
  function prop(c, b, t) {
    const {x,y,w,h}=b;
    if (b.style === 'slab' && w > 40 && h > 4) {
      // Highlight the existing surface without extending the platform.
      rect(c,'#f5d496',x+2,y+1,w-4,Math.min(3,h-2));
    } else if (b.style === 'tank' && w > 50 && h > 32) {
      // Painted bands and a small water mark on the existing tank.
      c.save(); c.globalAlpha=.8;
      const cx=x+w*.62, cy=y+h*.48, r=Math.min(9,h*.13);
      c.fillStyle='#a8d8ed'; c.beginPath(); c.moveTo(cx,cy-r);
      c.quadraticCurveTo(cx+r*1.5,cy+r,cx,cy+r);
      c.quadraticCurveTo(cx-r*1.5,cy+r,cx,cy-r); c.fill(); c.restore();
    } else if (b.style === 'roofroom' && w > 100 && h > 55) {
      // Vent slats on the wall beneath the tin roof.
      const vx=x+w*.78, vy=y+19, vw=Math.min(28,w*.15);
      rect(c,'#766356',vx,vy,vw,9);
      stroke(c,'#d9c3a1',1,vx+2,vy+4,vx+vw-2,vy+4);
    }
  }
  root.GuliDhakaDetails={facade,prop};
  if (typeof module !== 'undefined' && module.exports) module.exports=root.GuliDhakaDetails;
})(globalThis);
