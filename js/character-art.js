/* Shared Canvas artwork for character portraits and the in-world rig. */
(function (root) {
  'use strict';
  const ink = '#1b2926';
  const hairColor = '#30231e';
  function shape(c, fill, stroke, width, trace) {
    c.beginPath();
    trace(c);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function line(c, color, width, trace) {
    c.beginPath(); trace(c); c.strokeStyle = color; c.lineWidth = width;
    c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function oval(c, x, y, rx, ry, fill, stroke, width) {
    shape(c, fill, stroke, width, p => p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2));
  }
  function head(c, def, t, blink, slack, flash, portrait = false) {
    const a = def.appearance, col = def.colors;
    const color = v => flash ? '#fff' : v;
    const hair = color(hairColor), skin = color(col.skin);
    const primary = color(col.primary), secondary = color(col.secondary), accent = color(col.accent);
    const rx = {round:6.8, angular:6.6, broad:7.5, narrow:5.9, square:7.2, long:6.2}[a.face] || 6.8;
    const ry = a.face === 'long' ? 7.8 : a.face === 'square' ? 6.8 : 7.1;
    c.save(); c.lineJoin = 'round';
    // Hair behind the face follows the rig's cloth spring.
    if (a.hair === 'braid' || a.hair === 'ponytail' || a.hair === 'wavy') {
      c.save(); c.translate(-rx + 1, 1); c.rotate((slack || 0) * 0.5);
      if (a.hair === 'braid') {
        for (let i = 0; i < 4; i++) oval(c, -1 - i * 0.5, i * 2.5, 2.3 - i * 0.25, 2.1, hair, ink, 0.9);
        oval(c, -2.5, 9.2, 1.1, 1.2, accent, ink, 0.7);
      } else {
        shape(c, hair, ink, 1.2, p => {
          p.moveTo(1,-4); p.quadraticCurveTo(-7,-5,-5,3);
          p.quadraticCurveTo(-4,8,-8,9); p.quadraticCurveTo(0,10,2,2);
        });
        oval(c, -1.6, -1.5, 1.2, 1.5, accent, ink, 0.7);
      }
      c.restore();
    }
    if (a.hair === 'bun') oval(c, -rx + 0.2, -5.6, 3.6, 3.6, hair, ink, 1.1);
    oval(c, -rx + 0.2, 0.3, 2.2, 2.8, skin, ink, 1);
    shape(c, skin, ink, 1.35, p => {
      p.moveTo(-rx, -1.8);
      p.quadraticCurveTo(-rx, -ry, 0, -ry);
      p.quadraticCurveTo(rx, -ry, rx, -1.2);
      p.quadraticCurveTo(rx + 0.4, 3, a.face === 'square' ? rx - 1 : rx * 0.52, ry - 0.6);
      p.quadraticCurveTo(0, ry + 1, -rx * 0.72, ry * 0.68);
      p.quadraticCurveTo(-rx - 0.7, 2, -rx, -1.8);
    });
    // Distinct hair silhouettes.
    if (a.hair !== 'grey' && a.headwear !== 'hood') {
      shape(c, hair, ink, 1.1, p => {
        p.moveTo(-rx, 0);
        p.quadraticCurveTo(-rx - 2, -ry - 3, -1, -ry - 1.7);
        if (a.hair === 'tuft') {
          p.lineTo(2,-ry-4); p.lineTo(3,-ry-1); p.lineTo(rx,-ry-2.6);
        } else if (a.hair === 'fringe') {
          p.quadraticCurveTo(5,-ry-3,rx,-ry+0.5);
        } else if (a.hair === 'crop') {
          p.quadraticCurveTo(3,-ry-2,rx,-ry+0.5);
        } else if (a.hair === 'wavy') {
          p.quadraticCurveTo(1,-ry-4,3,-ry-1.5);
          p.quadraticCurveTo(5,-ry-3,rx,-ry+0.5);
        } else if (a.hair === 'side' || a.hair === 'ponytail') {
          p.quadraticCurveTo(3,-ry-4,rx,-ry+0.5);
        } else {
          p.quadraticCurveTo(rx * 0.7,-ry-2.6,rx,-ry+0.5);
        }
        p.quadraticCurveTo(rx * 0.8,-ry+2,rx * 0.2,-ry+1.7);
        if (a.hair === 'fringe') {
          p.lineTo(-0.3,-ry+4.5); p.lineTo(-2,-ry+2.1);
        } else if (a.hair === 'side' || a.hair === 'braid') {
          p.quadraticCurveTo(-2,-ry+4,-rx+2,-ry+3);
        }
        p.quadraticCurveTo(-rx+1,-2,-rx,0);
      });
    } else if (a.hair === 'grey') {
      oval(c, -rx + 0.5, -2.7, 1.7, 3, color('#d8d1bf'), ink, 0.8);
      oval(c, -2.2, -ry + 0.3, 3.8, 1.1, color('#d8d1bf'), ink, 0.7);
    }
    const eyeY = -0.7;
    if (portrait) {
      if (blink > 0) line(c, ink, 1, p => { p.moveTo(-4.5,eyeY); p.lineTo(-1.4,eyeY); });
      else {
        oval(c, -2.8, eyeY, a.face === 'round' ? 1.5 : 1.25, 1.6, color('#fff0d5'), ink, 0.65);
        oval(c, -2.3, eyeY + 0.1, 0.7, 1.05, color(ink), null, 0);
      }
      line(c, ink, 0.95, p => {
        p.moveTo(-4.6,-3.1); p.quadraticCurveTo(-3,-4,-1.2,-3.3);
      });
      line(c, ink, 0.7, p => { p.moveTo(0.3,-0.2); p.lineTo(-0.5,1.6); p.lineTo(0.6,1.8); });
    }
    if (blink > 0) line(c, ink, 1, p => { p.moveTo(1.2,eyeY); p.lineTo(4.8,eyeY); });
    else {
      oval(c, 3.1, eyeY, a.face === 'round' ? 1.5 : 1.25, 1.6, color('#fff0d5'), ink, 0.65);
      oval(c, 3.7, eyeY + 0.1, 0.7, 1.05, color(ink), null, 0);
    }
    line(c, ink, 0.95, p => {
      p.moveTo(1.1,-3.3); p.quadraticCurveTo(3.2, a.face === 'angular' ? -2.5 : -4, 5,-3.1);
    });
    line(c, ink, 0.75, p => {
      if (portrait) { p.moveTo(-1.8,3.1); p.quadraticCurveTo(0.5,4.2,2.7,3); }
      else { p.moveTo(4.7,2.8); p.quadraticCurveTo(3.3,3.8,2,3.1); }
    });
    if (a.hair === 'moustache') {
      shape(c, hair, ink, 0.8, p => {
        p.moveTo(0.5,2); p.quadraticCurveTo(2,0.9,3.3,1.8);
        p.quadraticCurveTo(5,1,6.6,2.4); p.quadraticCurveTo(4.5,4,3.2,2.9);
        p.quadraticCurveTo(1,4,-0.3,2.8);
      });
    }
    if (def.id === 'nila' || def.id === 'rupa') {
      oval(c, -rx+0.3, 2.2, 0.9, 1.2, accent, ink, 0.6);
    }
    if (def.id === 'kalu' || def.id === 'jallad') {
      line(c, secondary, 0.8, p => { p.moveTo(0.6,3.6); p.lineTo(2.4,4.8); });
    }
    if (def.id === 'rickshawala' || def.id === 'baul') {
      line(c, accent, 0.7, p => { p.moveTo(0.2,1.3); p.lineTo(1.2,1.8); });
    }
    const wear = a.headwear;
    if (wear === 'glasses') {
      oval(c, 3.1, -0.7, 2.5, 2.5, null, ink, 0.9);
      if (portrait) {
        oval(c, -2.8, -0.7, 2.5, 2.5, null, ink, 0.9);
        line(c, ink, 0.8, p => { p.moveTo(-0.3,-1); p.lineTo(0.6,-1); });
      }
      line(c, ink, 0.8, p => { p.moveTo(0.7,-1); p.lineTo(-rx,-2); });
    } else if (wear === 'band' || wear === 'wrap' || wear === 'scarf') {
      const band = wear === 'band' ? primary : secondary;
      shape(c, band, ink, 1, p => {
        p.moveTo(-rx-0.7,-5.5); p.quadraticCurveTo(0,-8,rx+0.4,-5.4);
        p.lineTo(rx+0.2,-3.8); p.quadraticCurveTo(0,-5.4,-rx-0.7,-3.6);
      });
      line(c, accent, 0.7, p => { p.moveTo(-rx,-4.8); p.quadraticCurveTo(0,-6.6,rx,-4.8); });
      c.save(); c.translate(-rx,-4.4); c.rotate((slack || 0) * 0.45);
      shape(c, band, ink, 0.9, p => {
        p.moveTo(0,0); p.lineTo(-6,-1); p.lineTo(-5,1.4); p.lineTo(-7,3);
        p.lineTo(0,1.5);
      }); c.restore();
    } else if (wear === 'cap') {
      shape(c, primary, ink, 1.1, p => {
        p.moveTo(-rx-1,-4.8); p.quadraticCurveTo(-rx-1,-11,0,-10);
        p.quadraticCurveTo(rx,-10,rx,-5.8); p.lineTo(rx+3.6,-4.6);
        p.quadraticCurveTo(2,-3.7,-rx-1,-4.8);
      });
      line(c, accent, 0.8, p => { p.moveTo(-rx,-5.8); p.quadraticCurveTo(0,-7,rx,-5.8); });
    } else if (wear === 'turban') {
      oval(c, 0, -6.4, rx+1.6, 3.9, primary, ink, 1.1);
      line(c, accent, 0.9, p => { p.moveTo(-rx,-5); p.quadraticCurveTo(0,-8,rx,-8); });
    } else if (wear === 'straw') {
      shape(c, accent, ink, 1.1, p => {
        p.moveTo(-rx-5,-4); p.lineTo(0,-12); p.lineTo(rx+5,-4);
        p.quadraticCurveTo(0,-2,-rx-5,-4);
      });
      line(c, secondary, 0.8, p => { p.moveTo(-rx-2,-5); p.lineTo(rx+2,-5); });
    } else if (wear === 'hood') {
      line(c, secondary, 2.2, p => {
        p.moveTo(-rx,-0.5); p.quadraticCurveTo(-rx-4,-11,0,-10);
        p.quadraticCurveTo(6,-10,rx,-5.5);
      });
    } else if (wear === 'bun') {
      line(c, accent, 1, p => { p.moveTo(-rx,-4); p.quadraticCurveTo(0,-8,rx,-5); });
    } else if (wear === 'clip') {
      line(c, accent, 1.6, p => { p.moveTo(-rx+1,-4); p.lineTo(-rx+3.5,-6); });
    }
    c.restore();
  }
  function torso(c, def, shY, hipY, flash) {
    const a = def.appearance, col = def.colors;
    const color = v => flash ? '#fff' : v;
    const p = color(col.primary), s = color(col.secondary), ac = color(col.accent);
    const top = shY - 1.6, bottom = hipY + 3.4;
    const long = ['kurta','panjabi','robe','sash','wrap'].includes(a.outfit);
    const end = bottom + (long ? 2.3 : 0);
    c.save(); c.lineJoin = 'round';
    const outline = q => {
      q.moveTo(-5.3,top); q.quadraticCurveTo(0,top-1.7,5.3,top);
      q.quadraticCurveTo(7.8,top+1.2,7.2,top+5);
      q.lineTo(long ? 8.3 : 7.3,end); q.quadraticCurveTo(0,end+1.3,long ? -8.3 : -7.3,end);
      q.lineTo(-7.2,top+5); q.quadraticCurveTo(-7.8,top+1.2,-5.3,top);
    };
    shape(c, p, ink, 1.5, outline);
    c.save(); c.beginPath(); outline(c); c.closePath(); c.clip();
    if (a.outfit === 'vest' || a.outfit === 'jacket' || a.outfit === 'workcoat') {
      shape(c, s, ink, 0.8, q => {
        q.moveTo(-7,top); q.lineTo(-2,top); q.lineTo(0,top+7);
        q.lineTo(2,top); q.lineTo(7,top); q.lineTo(7,end+1); q.lineTo(-7,end+1);
      });
      line(c, ac, 0.9, q => { q.moveTo(0,top+7); q.lineTo(0,end); });
      if (a.outfit === 'jacket' || a.outfit === 'workcoat') {
        shape(c, p, ink, 0.8, q => {
          q.moveTo(-6,top+8); q.lineTo(-2,top+8); q.lineTo(-2,top+12); q.lineTo(-6,top+12);
        });
      }
    } else if (a.outfit === 'apron') {
      shape(c, s, ink, 1, q => {
        q.moveTo(-4,top+3); q.lineTo(4,top+3); q.lineTo(7,end+1); q.lineTo(-7,end+1);
      });
      line(c, ac, 1.2, q => { q.moveTo(-3,top); q.lineTo(-3,top+4); q.moveTo(3,top); q.lineTo(3,top+4); });
    } else if (a.outfit === 'sash' || a.outfit === 'wrap' || a.outfit === 'robe') {
      shape(c, s, ink, 0.9, q => {
        q.moveTo(-7,top); q.lineTo(-2,top); q.lineTo(8,end-2);
        q.lineTo(8,end+1); q.lineTo(3,end+1); q.lineTo(-7,top+4);
      });
      line(c, ac, 1, q => { q.moveTo(-5,top+1); q.lineTo(6,end); });
    } else if (a.outfit === 'coat' || a.outfit === 'workshirt') {
      shape(c, s, ink, 0.8, q => {
        q.moveTo(-5,top); q.lineTo(0,top+5); q.lineTo(5,top);
        q.lineTo(2,top+1); q.lineTo(0,top+3); q.lineTo(-2,top+1);
      });
      line(c, ac, 0.9, q => { q.moveTo(0,top+5); q.lineTo(0,end); });
      shape(c, s, ink, 0.7, q => {
        q.moveTo(1.8,top+6); q.lineTo(5.8,top+6); q.lineTo(5.8,top+10); q.lineTo(1.8,top+10);
      });
    } else {
      line(c, ac, 1, q => { q.moveTo(0,top+1); q.lineTo(0,top+7); });
    }
    // Small patterns remain readable at the normal world scale.
    const motif = a.motif;
    if (motif === 'checks' || motif === 'weave' || motif === 'stripes' || motif === 'seams') {
      const step = motif === 'checks' ? 3.8 : 4.5;
      for (let x=-8; x<=8; x+=step) line(c, ac, 0.55, q => { q.moveTo(x,top+3); q.lineTo(x+1,end); });
      if (motif === 'checks' || motif === 'weave') {
        for (let y=top+5; y<end; y+=3.8) line(c, ac, 0.55, q => { q.moveTo(-8,y); q.lineTo(8,y); });
      }
    } else if (motif === 'diamonds' || motif === 'floral' || motif === 'dots' || motif === 'circuit') {
      for (let y=top+5; y<end-1; y+=5) for (let x=-5; x<=5; x+=5) {
        if (motif === 'diamonds') shape(c, ac, null, 0, q => {
          q.moveTo(x,y-1.2); q.lineTo(x+1.2,y); q.lineTo(x,y+1.2); q.lineTo(x-1.2,y);
        });
        else oval(c, x, y, motif === 'floral' ? 1.05 : 0.65, 0.7, ac, null, 0);
      }
    } else if (motif === 'waves') {
      for (let y=top+5; y<end; y+=4) line(c, ac, 0.8, q => {
        q.moveTo(-8,y); q.quadraticCurveTo(-4,y-2,0,y); q.quadraticCurveTo(4,y+2,8,y);
      });
    }
    c.restore();
    shape(c, s, ink, 1, q => {
      q.moveTo(-7.6,end-2.4); q.quadraticCurveTo(0,end-1,7.6,end-2.4);
      q.lineTo(7.8,end); q.quadraticCurveTo(0,end+1.3,-7.8,end);
    });
    c.restore();
  }
  function leg(c, def, hx, hy, kx, ky, fx, fy, flash) {
    const col = def.colors, outfit = def.appearance.outfit;
    const accent = flash ? '#fff' : col.accent;
    const secondary = flash ? '#fff' : col.secondary;
    c.save();
    if (['kurta','panjabi','robe','wrap','sash'].includes(outfit)) {
      // A short moving hem follows the upper leg.
      shape(c, secondary, ink, 0.8, p => {
        p.moveTo(hx-3,hy-1); p.lineTo(hx+3,hy-1);
        p.lineTo(hx+(kx-hx)*0.65+3,hy+(ky-hy)*0.65);
        p.lineTo(hx+(kx-hx)*0.65-3,hy+(ky-hy)*0.65);
      });
      line(c, accent, 0.7, p => {
        p.moveTo(hx+(kx-hx)*0.57-2,hy+(ky-hy)*0.57);
        p.lineTo(hx+(kx-hx)*0.57+2,hy+(ky-hy)*0.57);
      });
    } else {
      line(c, accent, 0.75, p => {
        p.moveTo(hx-1.8,hy+1); p.lineTo(kx-1.8,ky);
      });
    }
    line(c, accent, 0.8, p => {
      p.moveTo(kx+(fx-kx)*0.82-1.6,ky+(fy-ky)*0.82);
      p.lineTo(kx+(fx-kx)*0.82+1.6,ky+(fy-ky)*0.82);
    });
    c.restore();
  }
  root.GuliCharacterArt = {head, torso, leg};
})(globalThis);
