/* Guli Mar — canvas art for the four deshi maps (blocks, backgrounds, water, scenery, pads, ziplines, thumbnails).
   Loaded before the runtime, which calls window.GULI_MAPART. No per-frame allocations in hot loops. */
window.GULI_MAPART = (function () {
  'use strict';

  const U = 1280 / 90;
  const FONT = '"Hind Siliguri", "Nirmala UI", "Noto Sans Bengali", sans-serif';
  const INK = '#1a1220', CREAM = '#fff4dc';
  let curMap = null;

  function hash2(a, b) { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function poly(c, pts) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  }
  function ellipse(c, x, y, rx, ry, fill) {
    c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
  }
  function waterY() {
    return (curMap && curMap.water) ? curMap.water.y : null;
  }

  function rickshaw(c, x, y, col) {
    c.save(); c.translate(x, y); c.scale(0.58, 0.58);
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.beginPath(); c.ellipse(0, 2, 62, 8, 0, 0, Math.PI * 2); c.fill();
    for (const wx of [-34, 34]) {
      c.strokeStyle = '#111827'; c.lineWidth = 5;
      c.beginPath(); c.arc(wx, -20, 19, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#9ca3af'; c.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        c.beginPath(); c.moveTo(wx, -20);
        c.lineTo(wx + Math.cos(i * Math.PI / 3) * 17, -20 + Math.sin(i * Math.PI / 3) * 17); c.stroke();
      }
      c.fillStyle = '#d1d5db';
      c.beginPath(); c.arc(wx, -20, 4, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = col; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-34, -20); c.lineTo(-18, -50); c.lineTo(34, -20); c.stroke();
    c.fillStyle = '#1f2937'; c.fillRect(-24, -56, 40, 10);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-40, -52); c.quadraticCurveTo(-44, -94, 6, -94); c.lineTo(6, -52); c.closePath(); c.fill();
    c.fillStyle = '#fbbf24'; c.fillRect(-40, -72, 46, 6);
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(-8, -84, 8, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7f1d1d'; c.fillRect(4, -94, 6, 46);
    c.strokeStyle = '#111827'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(34, -56); c.lineTo(52, -74); c.stroke();
    c.restore();
  }

  function bunting(c, x0, x1, y, sag, size) {
    const cols = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#f72585', '#ff9f1c'];
    c.strokeStyle = 'rgba(20,14,26,0.85)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y); c.stroke();
    const n = Math.max(3, Math.round((x1 - x0) / (size || 34)));
    for (let i = 1; i < n; i++) {
      const tt = i / n, px = x0 + (x1 - x0) * tt;
      const py = y + Math.sin(tt * Math.PI) * sag * 2;
      c.fillStyle = cols[i % cols.length];
      c.beginPath(); c.moveTo(px - 6, py); c.lineTo(px + 6, py); c.lineTo(px, py + 13); c.closePath(); c.fill();
    }
  }

  function bulbString(c, x0, x1, y, sag, t) {
    c.strokeStyle = 'rgba(20,14,26,0.85)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y); c.stroke();
    const n = Math.max(4, Math.round((x1 - x0) / 42));
    for (let i = 1; i < n; i++) {
      const tt = i / n, px = x0 + (x1 - x0) * tt;
      const py = y + Math.sin(tt * Math.PI) * sag * 2 + 5;
      const gl = 0.65 + 0.35 * Math.sin(t * 4 + i * 1.7 + x0 * 0.02);
      c.fillStyle = 'rgba(255,214,110,' + (0.22 * gl).toFixed(2) + ')';
      c.beginPath(); c.arc(px, py + 2, 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = ['#ffe98a', '#ffb3c1', '#9be7ff', '#c8f7a0'][i % 4];
      c.beginPath(); c.arc(px, py + 2, 4.5, 0, Math.PI * 2); c.fill();
    }
  }

  // =====================================================================
  //  Block styles
  // =====================================================================
  const STYLES = {};

  // ---------------------------------------------------------------------
  //  Dhaka: old-town roofs, bazaar arcade, tin roof rooms, tanks, rickshaws
  // ---------------------------------------------------------------------
  STYLES.road = function (c, bl) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    c.fillStyle = '#33303c'; c.fillRect(x, y, w, h);
    c.fillStyle = '#4a4658'; c.fillRect(x, y, w, 8);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, y + h - 26, w, 26);
    // kerb cracks
    c.strokeStyle = 'rgba(15,12,22,0.45)'; c.lineWidth = 2;
    for (let dx = 90; dx < w; dx += 240) {
      c.beginPath(); c.moveTo(x + dx, y + 8); c.lineTo(x + dx + 14, y + h - 30); c.stroke();
    }
    // dashed centre line
    c.fillStyle = '#f2c94c';
    for (let dx = 20; dx < w - 40; dx += 150) {
      c.beginPath(); rr(c, x + dx, y + h * 0.58, 78, 8, 4); c.fill();
    }
    // scattered bricks / stains
    c.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 14; i++) c.fillRect(x + hash2(i, 2.1) * w, y + 12 + hash2(i, 5.3) * (h - 44), 26, 8);
    // edge lines
    c.strokeStyle = 'rgba(12,9,18,0.8)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + w, y + 1); c.stroke();
  };

  STYLES.bld = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    const body = bl.body || '#b9764a', trim = bl.trim || '#f0d9b0', seed = bl.seed || 1;
    if (!window.GuliDhakaDetails?.facade(c, bl, t)) {
    // body with side shade + light edge
    c.fillStyle = body; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x + w * 0.84, y, w * 0.16, h);
    c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(x, y + 12, 7, h - 12);
    // faint plaster stains
    for (let i = 0; i < 7; i++) {
      const sx = x + 14 + hash2(seed * 2.3, i * 1.7) * Math.max(10, w - 40);
      const sy = y + 18 + hash2(seed * 4.1, i * 3.3) * Math.max(10, h - 50);
      c.fillStyle = 'rgba(0,0,0,0.07)';
      c.fillRect(sx, sy, 10 + (i % 3) * 6, 30 + (i % 2) * 26);
    }
    // floor bands and windows
    const rows = Math.max(1, Math.round(h / (10.2 * U)));
    const rowH = h / rows;
    const cols = Math.max(2, Math.floor((w - 20) / (9.3 * U)));
    const ww = Math.max(10, Math.min(34, (w - 24) / cols - 16));
    const wh = Math.max(10, Math.min(46, rowH - 26));
    for (let r = 0; r < rows; r++) {
      const ry = y + r * rowH;
      c.fillStyle = 'rgba(0,0,0,0.10)'; c.fillRect(x, ry, w, 3);
      c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x, ry + 3, w, 2);
      const wy = ry + rowH * 0.5 - wh * 0.5 + 2;
      if (wy < y + 20 || wy + wh > y + h - 18 || wh < 9) continue;
      for (let cc = 0; cc < cols; cc++) {
        const wx = x + (w - cols * (ww + 16)) / 2 + cc * (ww + 16) + 2;
        const lit = hash2(seed * 3.1 + cc * 5.7, r * 2.3 + seed) < 0.42;
        c.fillStyle = trim; c.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        c.fillStyle = lit ? '#ffd56a' : '#241b33'; c.fillRect(wx, wy, ww, wh);
        if (lit) { c.fillStyle = 'rgba(255,248,205,0.55)'; c.fillRect(wx, wy, ww, 7); }
        c.strokeStyle = 'rgba(28,18,30,0.75)'; c.lineWidth = 2;
        c.strokeRect(wx - 3, wy - 3, ww + 6, wh + 6);
        c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh);
        c.moveTo(wx, wy + wh * 0.5); c.lineTo(wx + ww, wy + wh * 0.5); c.stroke();
        // occasional balcony or AC box
        const rv = hash2(seed + cc * 1.9, r + 9.1);
        if (rv < 0.30) {
          c.fillStyle = '#a56a48'; c.fillRect(wx - 7, wy + wh * 0.7, ww + 14, 4);
          c.strokeStyle = 'rgba(22,15,24,0.8)'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(wx - 7, wy + wh * 0.7 - 10); c.lineTo(wx + ww + 7, wy + wh * 0.7 - 10); c.stroke();
          for (let bx = wx - 4; bx < wx + ww + 6; bx += 6) { c.beginPath(); c.moveTo(bx, wy + wh * 0.7 - 10); c.lineTo(bx, wy + wh * 0.7); c.stroke(); }
        } else if (rv > 0.82) {
          c.fillStyle = '#cfd8e3'; c.fillRect(wx + ww - 13, wy + wh + 3, 15, 9);
          c.strokeStyle = INK; c.lineWidth = 1.5; c.strokeRect(wx + ww - 13, wy + wh + 3, 15, 9);
        }
      }
    }
    }
    // roof parapet + trim
    c.fillStyle = trim; c.fillRect(x - 4, y - 4, w + 8, 12);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x - 4, y + 8, w + 8, 4);
    c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x - 4, y - 4, w + 8, 12);
    c.fillStyle = '#ffe19a'; c.fillRect(x + 2, y - 1, w - 4, 2);
    c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x, y + 12, w, h - 12);
    // ground-floor bazaar arcade down to the road (visual only; the lane is walkable)
    const bot = y + h, base = bl.base || bot;
    if (base > bot + 8) {
      const gh = base - bot;
      c.fillStyle = '#2c1c24'; c.fillRect(x, bot, w, gh);
      const bays = Math.max(2, Math.round(w / (14.5 * U)));
      const bw = w / bays;
      const shutCols = ['#2ec4b6', '#e76f51', '#f4a261', '#8ac926', '#ef476f', '#4895ef'];
      const names = ['চা', 'মুদি', 'সেলাই', 'ফল', 'মিষ্টি', 'কাঁচা', 'দোরগা'];
      const signY = bot + gh * 0.065;
      for (let b = 0; b < bays; b++) {
        const bx = x + b * bw;
        const sc = shutCols[(b + seed) % shutCols.length];
        const open = hash2(seed * 1.7 + b * 3.7, 1.9) < 0.66;
        const innerX = bx + bw * 0.17, innerW = bw * 0.66;
        const topY = bot + gh * 0.22;
        const groundY = base - 2;
        // dark shop interior
        c.fillStyle = '#3a2024'; c.fillRect(innerX - 2, topY - 2, innerW + 4, groundY - topY + 2);
        if (open) {
          const wg = c.createLinearGradient(0, topY, 0, groundY);
          wg.addColorStop(0, 'rgba(255,214,120,0.85)');
          wg.addColorStop(0.55, 'rgba(255,165,85,0.42)');
          wg.addColorStop(1, 'rgba(40,20,20,0.12)');
          c.fillStyle = wg; c.fillRect(innerX + 2, topY + 4, innerW - 4, groundY - topY - 4);
          // shelves and jars
          c.fillStyle = 'rgba(58,28,24,0.72)';
          for (let sy = topY + gh * 0.3; sy < groundY - 16; sy += gh * 0.26) c.fillRect(innerX + 4, sy, innerW - 8, 4);
          for (let k = 0; k < 5; k++) {
            const jx = innerX + 6 + hash2(seed + b, k * 1.3) * Math.max(6, innerW - 22);
            const jy = groundY - 10 - (k % 3) * gh * 0.2;
            c.fillStyle = ['#ffd166', '#ef476f', '#06d6a0', '#f78c6b'][(b + k) % 4];
            c.fillRect(jx, jy - 11, 8, 11);
          }
          if ((b + seed) % 3 === 0) {
            c.fillStyle = 'rgba(30,14,20,0.78)';
            c.beginPath(); c.arc(innerX + innerW * 0.32, topY + gh * 0.34, 8, 0, Math.PI * 2); c.fill();
            c.fillRect(innerX + innerW * 0.32 - 10, topY + gh * 0.34 + 6, 20, gh * 0.42);
          }
        } else {
          // half-pulled shutter
          c.fillStyle = sc; c.fillRect(innerX, topY, innerW, gh * 0.34);
          c.fillStyle = 'rgba(0,0,0,0.24)';
          for (let yy = topY + 5; yy < topY + gh * 0.34; yy += 7) c.fillRect(innerX, yy, innerW, 2.5);
          c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(innerX, topY, innerW, gh * 0.34);
        }
        c.strokeStyle = 'rgba(18,10,18,0.8)'; c.lineWidth = 2.5;
        c.strokeRect(innerX - 2, topY - 2, innerW + 4, groundY - topY + 2);
        // striped awning
        const ay = topY - gh * 0.13;
        const ah = gh * 0.16;
        c.fillStyle = sc;
        c.beginPath(); c.moveTo(bx + 1, ay); c.lineTo(bx + bw - 1, ay); c.lineTo(bx + bw - 5, ay + ah); c.lineTo(bx + 5, ay + ah); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,250,235,0.55)';
        const ns = 5, sw = (bw - 10) / ns;
        for (let k = 0; k < ns; k += 2) {
          c.beginPath(); c.moveTo(bx + 3 + k * sw, ay + 1); c.lineTo(bx + 3 + (k + 1) * sw, ay + 1);
          c.lineTo(bx + 4 + (k + 1) * sw, ay + ah); c.lineTo(bx + 4 + k * sw, ay + ah); c.closePath(); c.fill();
        }
        c.strokeStyle = INK; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(bx + 1, ay); c.lineTo(bx + bw - 1, ay); c.lineTo(bx + bw - 5, ay + ah); c.lineTo(bx + 5, ay + ah); c.closePath(); c.stroke();
        // signboard on some bays
        if (bw > 110 && ((b + seed) % 2 === 0)) {
          const sw2 = Math.min(96, bw * 0.62), sh2 = Math.min(30, gh * 0.16);
          const sx = bx + (bw - sw2) / 2, sy2 = signY - 4;
          c.fillStyle = '#173a35'; rr(c, sx, sy2, sw2, sh2, 5); c.fill();
          c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; rr(c, sx, sy2, sw2, sh2, 5); c.stroke();
          c.fillStyle = '#ffe9a8'; c.font = '700 ' + Math.max(11, Math.min(19, sh2 * 0.66)) + 'px ' + FONT;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(names[(b + seed) % names.length], sx + sw2 / 2, sy2 + sh2 / 2 + 1);
        }
        // hanging bulb under the awning
        const gl = 0.7 + 0.3 * Math.sin(t * 3.4 + bx * 0.02);
        c.fillStyle = 'rgba(255,224,130,' + (0.22 * gl).toFixed(2) + ')';
        c.beginPath(); c.arc(bx + bw * 0.5, ay + ah + 10, 16, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffe98a';
        c.beginPath(); c.arc(bx + bw * 0.5, ay + ah + 10, 4.5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,14,22,0.8)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(bx + bw * 0.5, ay + ah); c.lineTo(bx + bw * 0.5, ay + ah + 6); c.stroke();
        // pillar on the left side of every bay after the first
        if (b > 0) {
          c.fillStyle = trim; c.fillRect(bx - 5, bot + 2, 10, gh - 2);
          c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(bx + 1, bot + 2, 4, gh - 2);
          c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(bx - 5, bot + 2, 10, gh - 2);
        }
      }
      // end pillars, sill shadow, base trim
      c.fillStyle = trim; c.fillRect(x, bot + 2, 8, gh - 2); c.fillRect(x + w - 8, bot + 2, 8, gh - 2);
      c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(x, bot + 2, 8, gh - 2); c.strokeRect(x + w - 8, bot + 2, 8, gh - 2);
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, bot, w, 5);
      c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x, bot + 1); c.lineTo(x + w, bot + 1); c.stroke();
    }
  };

  STYLES.roofroom = function (c, bl) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    c.fillStyle = '#e7d2ad'; c.fillRect(x, y + 10, w, h - 10);
    c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x + w * 0.78, y + 10, w * 0.22, h - 10);
    // tin roof slab
    c.fillStyle = '#b5483a'; c.fillRect(x - 5, y, w + 10, 10);
    c.fillStyle = '#e07a5f'; c.fillRect(x - 5, y, w + 10, 4);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x - 5, y + 10, w + 10, 4);
    c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(x - 5, y, w + 10, 10);
    // brick base strip + door + window
    c.fillStyle = 'rgba(120,70,50,0.35)'; c.fillRect(x, y + h - 16, w, 16);
    const dw = Math.min(46, w * 0.24), dh = Math.min(h - 34, h * 0.6);
    const dx = x + w * 0.18, dy = y + h - dh;
    c.fillStyle = '#5a3a26'; c.fillRect(dx - 3, dy - 3, dw + 6, dh + 3);
    c.fillStyle = '#3a2518'; c.fillRect(dx, dy, dw, dh);
    c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(dx + dw - 9, dy + dh * 0.52, 3, 0, Math.PI * 2); c.fill();
    if (w > 150) {
      const ww = Math.min(54, w * 0.24), wh = Math.min(42, h - 70);
      if (wh > 16) {
        const wx = x + w * 0.54, wy = y + 36;
        c.fillStyle = '#f3e2bd'; c.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        c.fillStyle = '#ffd56a'; c.fillRect(wx, wy, ww, wh);
        c.fillStyle = 'rgba(255,250,220,0.5)'; c.fillRect(wx, wy, ww, 6);
        c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(wx - 4, wy - 4, ww + 8, wh + 8);
        c.lineWidth = 2; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh);
        c.moveTo(wx, wy + wh / 2); c.lineTo(wx + ww, wy + wh / 2); c.stroke();
      }
    }
    c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x, y + 10, w, h - 10);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + h - 5, w, 5);
  };

  STYLES.tank = function (c, bl) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    // stand
    c.fillStyle = '#4b5563';
    c.fillRect(x + w * 0.14, y + h - 14, 7, 14); c.fillRect(x + w * 0.78, y + h - 14, 7, 14);
    c.strokeStyle = INK; c.lineWidth = 2;
    c.strokeRect(x + w * 0.14, y + h - 14, 7, 14); c.strokeRect(x + w * 0.78, y + h - 14, 7, 14);
    // blue plastic barrel
    const bx = x + 5, by = y + 6, bw = w - 10, bh = h - 18;
    c.fillStyle = '#3a6fd8'; rr(c, bx, by, bw, bh, Math.min(12, bh * 0.3)); c.fill();
    c.fillStyle = '#6c9af0'; rr(c, bx + 4, by + 4, bw * 0.26, bh - 8, 5); c.fill();
    c.fillStyle = '#1d3f8c'; c.fillRect(bx, by + bh * 0.42, bw, 5); c.fillRect(bx, by + bh * 0.7, bw, 4);
    c.fillStyle = '#1d3f8c'; c.beginPath(); c.ellipse(bx + bw / 2, by + 3, bw / 2, 6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#9dbcf7'; c.beginPath(); c.ellipse(bx + bw / 2, by + 2, bw / 2 - 5, 4, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.5; rr(c, bx, by, bw, bh, Math.min(12, bh * 0.3)); c.stroke();
  };

  STYLES.slab = function (c, bl) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    c.fillStyle = '#8a7a62'; c.fillRect(x, y, w, h);
    c.fillStyle = '#d6c7a1'; c.fillRect(x, y, w, Math.max(5, h * 0.34));
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x, y, w, 2);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, y + h - Math.max(3, h * 0.26), w, Math.max(3, h * 0.26));
    // slab joints
    c.strokeStyle = 'rgba(40,30,22,0.45)'; c.lineWidth = 2;
    for (let dx = 40; dx < w - 10; dx += 70) { c.beginPath(); c.moveTo(x + dx, y + 2); c.lineTo(x + dx, y + h - 2); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x, y, w, h);
  };

  STYLES.teastall = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    // back and side posts
    c.fillStyle = '#5a3a26';
    for (const px of [x + 6, x + w - 12]) { c.fillRect(px, y + 14, 6, h - 14); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(px, y + 14, 6, h - 14); }
    // striped canopy (the solid top)
    const ch = Math.min(30, h * 0.3);
    c.fillStyle = '#c93636'; rr(c, x - 4, y, w + 8, ch, 5); c.fill();
    c.fillStyle = '#fff4dc';
    const ns = 7;
    for (let k = 0; k < ns; k += 2) c.fillRect(x + 2 + k * (w - 8) / ns, y + 2, (w - 8) / ns, ch - 4);
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x - 4, y + ch - 5, w + 8, 5);
    c.strokeStyle = INK; c.lineWidth = 2.5; rr(c, x - 4, y, w + 8, ch, 5); c.stroke();
    // counter
    const cy = y + h * 0.58;
    c.fillStyle = '#8a5a34'; c.fillRect(x + 10, cy, w - 20, h - (cy - y));
    c.fillStyle = '#a97345'; c.fillRect(x + 10, cy, w - 20, 8);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    for (let dx = 18; dx < w - 14; dx += 26) c.fillRect(x + dx, cy + 12, 3, h - (cy - y) - 14);
    c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(x + 10, cy, w - 20, h - (cy - y));
    // kettle, glasses, 'চা' board
    const kx = x + w * 0.24;
    c.fillStyle = '#cbd5e1'; rr(c, kx - 13, cy - 20, 26, 22, 6); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; rr(c, kx - 13, cy - 20, 26, 22, 6); c.stroke();
    c.beginPath(); c.moveTo(kx + 13, cy - 12); c.lineTo(kx + 24, cy - 16); c.stroke();
    c.beginPath(); c.arc(kx, cy - 22, 8, Math.PI, 0); c.stroke();
    c.fillStyle = '#e8f1fa';
    for (let k = 0; k < 3; k++) { c.fillRect(x + w * 0.5 + k * 12, cy - 13, 7, 12); c.strokeRect(x + w * 0.5 + k * 12, cy - 13, 7, 12); }
    const sx = x + w * 0.68, sy = cy - 38;
    c.fillStyle = '#173a35'; rr(c, sx, sy, 44, 32, 6); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; rr(c, sx, sy, 44, 32, 6); c.stroke();
    c.fillStyle = '#ffe9a8'; c.font = '800 21px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('চা', sx + 22, sy + 17);
    // steam
    c.strokeStyle = 'rgba(255,250,235,0.5)'; c.lineWidth = 3; c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.9 + k * 0.33) % 1;
      const px = kx + Math.sin(t * 2 + k * 2) * 6 + (k - 1) * 8;
      const py = cy - 30 - ph * 28;
      c.globalAlpha = (1 - ph) * 0.6;
      c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + 7, py - 8, px, py - 15); c.stroke();
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
  };

  STYLES.rickshaw = function (c, bl) {
    rickshaw(c, bl.x + bl.w / 2, bl.y + bl.h - 2, bl.color || '#e63946');
  };
  // ---------------------------------------------------------------------
  //  Sundarbans: mangrove mud islands with stilt roots, gnarled boughs
  // ---------------------------------------------------------------------
  STYLES.mud = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    const wy = waterY() || (y + h + 150);
    // prop roots descending from the mud bank into the tide
    const n = Math.max(4, Math.round(w / 120));
    for (let i = 0; i < n; i++) {
      const fx = (i + 0.5) / n;
      const rx = x + w * (0.08 + fx * 0.84);
      const dir = (i % 2 ? 1 : -1);
      const spread = (0.55 + hash2(i, x * 0.01) * 0.9) * 46 * dir;
      const endY = wy + 30 + (i % 3) * 8;
      c.lineCap = 'round';
      c.strokeStyle = '#2f2118'; c.lineWidth = 15;
      c.beginPath(); c.moveTo(rx, y + h - 8);
      c.quadraticCurveTo(rx + spread * 0.55, y + h + (endY - y - h) * 0.45, rx + spread, endY); c.stroke();
      c.strokeStyle = '#4d3827'; c.lineWidth = 9;
      c.beginPath(); c.moveTo(rx, y + h - 8);
      c.quadraticCurveTo(rx + spread * 0.55, y + h + (endY - y - h) * 0.45, rx + spread, endY); c.stroke();
      c.strokeStyle = 'rgba(120,92,64,0.5)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(rx - 2, y + h - 8);
      c.quadraticCurveTo(rx + spread * 0.55 - 2, y + h + (endY - y - h) * 0.45, rx + spread - 2, endY - 4); c.stroke();
    }
    c.lineCap = 'butt';
    // mud body
    c.fillStyle = '#4a3527'; rr(c, x, y, w, h, 10); c.fill();
    c.fillStyle = '#3a2a1e'; rr(c, x + 2, y + h * 0.5, w - 4, h * 0.5 - 2, 8); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x + 10, y + h - 12, w - 20, 4);
    // wet shine streaks
    c.fillStyle = 'rgba(160,190,190,0.14)';
    for (let i = 0; i < 3; i++) c.fillRect(x + 30 + i * (w - 80) / 3, y + h * 0.62, 36, 4);
    // mossy top
    c.fillStyle = '#4f6b33'; rr(c, x - 2, y - 4, w + 4, Math.max(16, h * 0.3) + 4, 9); c.fill();
    c.fillStyle = '#6f9243'; rr(c, x + 4, y - 4, w - 8, 8, 4); c.fill();
    // grass tufts
    for (let i = 0; i < n * 5; i++) {
      const gx = x + 10 + ((i * 97 + 31) % Math.max(10, w - 20));
      const gh = 10 + (i * 7) % 12;
      c.strokeStyle = i % 3 ? '#6f9243' : '#8fb556'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(gx, y - 2); c.quadraticCurveTo(gx + (i % 2 ? 4 : -4), y - gh * 0.6, gx + (i % 2 ? 8 : -8), y - gh); c.stroke();
    }
    c.lineCap = 'butt';
    // outline
    c.strokeStyle = '#1e1610'; c.lineWidth = 3; rr(c, x, y, w, h, 10); c.stroke();
    // a little crab or two on the mud bank
    if (w > 400) {
      const cx = x + w * 0.72, cy = y + 20;
      c.fillStyle = '#c0392b'; c.beginPath(); c.ellipse(cx, cy, 10, 6, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#c0392b'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(cx - 8, cy - 2); c.lineTo(cx - 15, cy - 8); c.moveTo(cx + 8, cy - 2); c.lineTo(cx + 15, cy - 8); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.arc(cx - 3, cy - 2, 1.6, 0, Math.PI * 2); c.arc(cx + 3, cy - 2, 1.6, 0, Math.PI * 2); c.fill();
    }
  };

  STYLES.branch = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    // hanging vines and aerial roots (behind the bough)
    const nv = Math.max(2, Math.round(w / 150));
    for (let i = 0; i < nv; i++) {
      const vx = x + w * ((i + 0.35) / nv) + (hash2(i, x * 0.013) - 0.5) * 50;
      const vl = 46 + hash2(i, y * 0.017) * 90;
      const sway = Math.sin(t * 1.3 + i * 1.7 + x * 0.01) * 8;
      c.strokeStyle = '#2f4a2a'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(vx, y + h - 4); c.quadraticCurveTo(vx + sway * 0.4, y + h + vl * 0.55, vx + sway, y + h + vl); c.stroke();
      // leaves along the vine
      for (let k = 1; k <= 3; k++) {
        const tt = k / 4;
        const lx = vx + sway * tt * tt, ly = y + h + vl * tt;
        c.fillStyle = k % 2 ? '#3f8a4a' : '#2f7240';
        c.save(); c.translate(lx, ly); c.rotate((k % 2 ? 0.6 : -0.6) + sway * 0.01);
        c.beginPath(); c.ellipse(7, 0, 9, 3.6, 0, 0, Math.PI * 2); c.fill(); c.restore();
      }
      if (i % 2 === 0) {
        // pink blossom
        c.fillStyle = '#ff7aa2';
        const fx = vx + sway, fy = y + h + vl;
        for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(fx + Math.cos(k * 1.256) * 5, fy + Math.sin(k * 1.256) * 5, 3.4, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(fx, fy, 2.6, 0, Math.PI * 2); c.fill();
      }
    }
    // thick gnarled bough
    c.fillStyle = '#5a3a26'; rr(c, x, y + 3, w, h - 6, Math.min(18, h * 0.45)); c.fill();
    c.fillStyle = '#7a5538'; rr(c, x + 3, y + 5, w - 6, Math.max(6, h * 0.3), 8); c.fill();
    c.fillStyle = '#3a2416'; rr(c, x + 2, y + h * 0.62, w - 4, h * 0.34, 8); c.fill();
    // bark grain
    c.strokeStyle = 'rgba(35,20,12,0.5)'; c.lineWidth = 2.5;
    for (let dx = 26; dx < w - 16; dx += 46) {
      const off = (dx * 7) % 9;
      c.beginPath(); c.moveTo(x + dx, y + 6 + off * 0.4);
      c.quadraticCurveTo(x + dx + 12, y + h * 0.5, x + dx + 4, y + h - 5 - off * 0.3); c.stroke();
    }
    // knots
    for (let i = 0; i < Math.max(1, Math.floor(w / 260)); i++) {
      const kx = x + w * (0.25 + i * 0.5), ky = y + h * 0.58;
      c.fillStyle = '#432a1a'; c.beginPath(); c.ellipse(kx, ky, 12, Math.min(9, h * 0.22), 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(25,14,8,0.7)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(kx, ky, 7, Math.min(5, h * 0.13), 0, 0, Math.PI * 2); c.stroke();
    }
    c.strokeStyle = '#1e1610'; c.lineWidth = 3; rr(c, x, y + 3, w, h - 6, Math.min(18, h * 0.45)); c.stroke();
    // mossy/leafy top clumps
    const nc = Math.max(3, Math.round(w / 110));
    for (let i = 0; i < nc; i++) {
      const cx = x + 16 + (w - 32) * (i / Math.max(1, nc - 1)) + (hash2(i, y * 0.02) - 0.5) * 30;
      const cr = 14 + hash2(i, x * 0.03) * 10;
      c.fillStyle = i % 2 ? '#2f7a3f' : '#3f9350';
      c.beginPath(); c.arc(cx, y + 4, cr, Math.PI, 0); c.arc(cx - cr * 0.7, y + 6, cr * 0.62, Math.PI, 0);
      c.arc(cx + cr * 0.72, y + 6, cr * 0.6, Math.PI, 0); c.closePath(); c.fill();
      c.fillStyle = 'rgba(160,220,120,0.5)';
      c.beginPath(); c.arc(cx - cr * 0.25, y - cr * 0.35, cr * 0.4, 0, Math.PI * 2); c.fill();
    }
  };

  // ---------------------------------------------------------------------
  //  Haor: ice floes, snow-capped ice houses, bamboo plank bridges
  // ---------------------------------------------------------------------
  function iceShards(c, x, w, by, scale) {
    const n = Math.max(3, Math.round(w / 70));
    for (let i = 0; i < n; i++) {
      const sx = x + 12 + (w - 24) * ((i + 0.5) / n) + (hash2(i, x * 0.02) - 0.5) * 20;
      const len = (10 + hash2(i, by * 0.03) * 20) * (scale || 1);
      const hw = 6 + (i % 3) * 3;
      c.fillStyle = i % 2 ? '#6fa9cc' : '#8ac0de';
      c.beginPath(); c.moveTo(sx - hw, by); c.lineTo(sx + hw, by); c.lineTo(sx + (i % 2 ? 2 : -2), by + len); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.4)';
      c.beginPath(); c.moveTo(sx - hw * 0.4, by); c.lineTo(sx, by); c.lineTo(sx, by + len * 0.7); c.closePath(); c.fill();
    }
  }

  STYLES.ice = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    if (bl.shelf) {
      // long low shelf just above the water with warm steam vents
      iceShards(c, x + 12, w - 24, y + h - 10, 0.9);
      c.fillStyle = '#8fc6e4'; rr(c, x, y, w, h, 12); c.fill();
      c.fillStyle = '#aad9ef'; c.fillRect(x + 6, y + 10, w - 12, Math.max(4, h - 20));
      c.fillStyle = '#5d9cc2'; c.fillRect(x + 8, y + h - 14, w - 16, 8);
      // cracks
      c.strokeStyle = 'rgba(40,95,140,0.45)'; c.lineWidth = 2.5;
      for (let dx = 60; dx < w - 30; dx += 105) {
        c.beginPath(); c.moveTo(x + dx, y + 16); c.lineTo(x + dx + 12, y + h * 0.55); c.lineTo(x + dx - 5, y + h - 8); c.stroke();
      }
      // snow cap
      c.fillStyle = '#f4fbff'; rr(c, x - 2, y - 3, w + 4, 20, 9); c.fill();
      c.fillStyle = 'rgba(160,205,235,0.55)'; c.fillRect(x + 6, y + 13, w - 12, 4);
      // vent holes + steam
      for (const frac of [0.14, 0.5, 0.82]) {
        const vx = x + w * frac;
        c.fillStyle = '#3a6f92'; c.beginPath(); c.ellipse(vx, y + 2, 14, 5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,196,120,0.85)'; c.beginPath(); c.ellipse(vx, y + 2, 8, 2.8, 0, 0, Math.PI * 2); c.fill();
        for (let k = 0; k < 3; k++) {
          const ph = (t * 0.55 + k / 3 + frac * 2) % 1;
          const px = vx + Math.sin(t * 1.8 + k * 2 + frac * 9) * 12;
          const py = y - 6 - ph * 74;
          c.globalAlpha = (1 - ph) * 0.5;
          c.fillStyle = '#eef8ff';
          c.beginPath(); c.arc(px, py, 8 + ph * 16, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      }
      c.strokeStyle = '#17415f'; c.lineWidth = 3; rr(c, x, y, w, h, 12); c.stroke();
      return;
    }
    // hanging icicle skirt below the floe
    iceShards(c, x + 10, w - 20, y + h - 5, 1);
    // ice body
    c.fillStyle = '#7fb8d9'; rr(c, x, y, w, h, 13); c.fill();
    c.fillStyle = '#9bd0e9'; rr(c, x + 3, y + 10, w - 6, Math.max(4, h * 0.5), 9); c.fill();
    c.fillStyle = '#5d9bc2'; rr(c, x + 4, y + h * 0.66, w - 8, h * 0.32 - 3, 8); c.fill();
    // translucent facets
    for (let i = 0; i < 3; i++) {
      const fx = x + w * (0.12 + i * 0.3), fw = w * 0.12;
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.beginPath(); c.moveTo(fx, y + 16); c.lineTo(fx + fw, y + 16); c.lineTo(fx + fw * 0.6, y + h - 8); c.lineTo(fx - fw * 0.3, y + h - 8); c.closePath(); c.fill();
    }
    // fractures
    c.strokeStyle = 'rgba(35,90,135,0.5)'; c.lineWidth = 2.5;
    for (let dx = 52; dx < w - 30; dx += 92) {
      c.beginPath(); c.moveTo(x + dx, y + 16); c.lineTo(x + dx + 10, y + h * 0.5); c.lineTo(x + dx - 4, y + h - 8); c.stroke();
      c.beginPath(); c.moveTo(x + dx + 10, y + h * 0.5); c.lineTo(x + dx + 26, y + h * 0.66); c.stroke();
    }
    // snow cap on top
    c.fillStyle = '#f5fbff'; rr(c, x - 3, y - 4, w + 6, 20, 10); c.fill();
    c.fillStyle = 'rgba(170,212,238,0.6)'; c.fillRect(x + 5, y + 14, w - 10, 4);
    // snow sparkles
    c.fillStyle = '#ffffff';
    for (let i = 0; i < Math.min(9, Math.floor(w / 40)); i++) {
      const tw = 0.35 + 0.45 * Math.sin(t * 2.4 + i * 1.9 + x * 0.01);
      if (tw < 0.4) continue;
      c.globalAlpha = tw;
      c.beginPath(); c.arc(x + 14 + hash2(i, x * 0.02) * (w - 28), y + 2 + hash2(i, y * 0.02) * 9, 2.2, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    c.strokeStyle = '#17415f'; c.lineWidth = 3; rr(c, x, y, w, h, 13); c.stroke();
  };

  STYLES.icehouse = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    const roofH = Math.min(56, h * 0.24);
    const wallY = y + roofH - 2;
    // smoke from the chimney
    for (let k = 0; k < 4; k++) {
      const ph = (t * 0.32 + k / 4) % 1;
      const sx = x + w * 0.76 + Math.sin(t * 1.2 + k * 2) * 14;
      const sy = y - 14 - ph * 90;
      c.globalAlpha = (1 - ph) * 0.4;
      c.fillStyle = '#e8eef5';
      c.beginPath(); c.arc(sx, sy, 10 + ph * 20, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    // chimney
    c.fillStyle = '#6a4a34'; c.fillRect(x + w * 0.72, y - 12, 24, roofH + 2);
    c.fillStyle = '#f4fbff'; c.fillRect(x + w * 0.72 - 3, y - 16, 30, 9);
    c.strokeStyle = '#1e1610'; c.lineWidth = 2.5; c.strokeRect(x + w * 0.72, y - 12, 24, roofH + 2);
    // wooden plank walls
    c.fillStyle = '#7b4f2f'; c.fillRect(x + 6, wallY, w - 12, h - roofH - 2);
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + w - 26, wallY, 20, h - roofH - 2);
    c.strokeStyle = 'rgba(40,24,14,0.45)'; c.lineWidth = 2;
    for (let dx = x + 34; dx < x + w - 14; dx += 34) { c.beginPath(); c.moveTo(dx, wallY + 4); c.lineTo(dx, y + h - 4); c.stroke(); }
    c.fillStyle = '#5a3920'; c.fillRect(x + 6, wallY + 8, w - 12, 8); c.fillRect(x + 6, y + h - 22, w - 12, 8);
    c.strokeStyle = '#1e1610'; c.lineWidth = 3; c.strokeRect(x + 6, wallY, w - 12, h - roofH - 2);
    // door with a glowing window slit
    const dw = Math.min(74, w * 0.2), dh = Math.min(132, h - roofH - 28);
    const dx = x + w * 0.2, dy = y + h - dh - 8;
    c.fillStyle = '#c9a06a'; c.fillRect(dx - 5, dy - 5, dw + 10, dh + 5);
    c.fillStyle = '#4a2f1b'; c.fillRect(dx, dy, dw, dh);
    c.fillStyle = 'rgba(30,18,10,0.55)';
    for (let k = 1; k < 3; k++) c.fillRect(dx + k * dw / 3 - 1, dy + 4, 2, dh - 8);
    c.fillStyle = '#ffd27a'; c.fillRect(dx + 8, dy + 12, dw - 16, 26);
    c.fillStyle = 'rgba(255,214,130,0.28)'; c.beginPath(); c.arc(dx + dw / 2, dy + 26, 34, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#1e1610'; c.lineWidth = 2.5; c.strokeRect(dx + 8, dy + 12, dw - 16, 26);
    c.beginPath(); c.moveTo(dx + dw / 2, dy + 12); c.lineTo(dx + dw / 2, dy + 38); c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(dx + dw - 12, dy + dh * 0.62, 4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#1e1610'; c.lineWidth = 3; c.strokeRect(dx, dy, dw, dh);
    // lit window
    if (w > 280) {
      const ww = Math.min(86, w * 0.2), wh = Math.min(80, h - roofH - 54);
      const wx = x + w * 0.62, wy = wallY + (h - roofH) * 0.34;
      c.fillStyle = '#c9a06a'; c.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      c.fillStyle = '#ffd56a'; c.fillRect(wx, wy, ww, wh);
      c.fillStyle = 'rgba(255,248,210,0.6)'; c.fillRect(wx, wy, ww, 8);
      c.fillStyle = 'rgba(255,190,90,0.22)'; c.beginPath(); c.arc(wx + ww / 2, wy + wh / 2, 68, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#1e1610'; c.lineWidth = 3; c.strokeRect(wx - 6, wy - 6, ww + 12, wh + 12);
      c.lineWidth = 2.5; c.beginPath();
      c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh);
      c.moveTo(wx, wy + wh / 2); c.lineTo(wx + ww, wy + wh / 2); c.stroke();
      // icicles under the window sill
      iceShards(c, wx - 4, ww + 8, wy + wh + 8, 0.7);
      // hanging lantern
      const lx = x + w * 0.5, ly = wallY + 44;
      c.strokeStyle = '#2a1c12'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, wallY + 10); c.lineTo(lx, ly - 12); c.stroke();
      const gl = 0.75 + 0.25 * Math.sin(t * 3.2 + x * 0.01);
      c.fillStyle = 'rgba(255,206,110,' + (0.22 * gl).toFixed(2) + ')'; c.beginPath(); c.arc(lx, ly, 26, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffcf6e'; rr(c, lx - 8, ly - 12, 16, 24, 5); c.fill();
      c.strokeStyle = '#1e1610'; c.lineWidth = 2; rr(c, lx - 8, ly - 12, 16, 24, 5); c.stroke();
      c.fillStyle = '#4a2f1b'; c.fillRect(lx - 10, ly - 16, 20, 5);
    }
    // firewood stack beside the door
    if (w > 360) {
      const fx = x + w * 0.34, fy = y + h - 8;
      for (let k = 0; k < 3; k++) {
        c.fillStyle = k % 2 ? '#a06a3c' : '#8a5a30';
        c.beginPath(); c.arc(fx + k * 16, fy - 8, 9, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#2a1a10'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#d9b382'; c.beginPath(); c.arc(fx + k * 16, fy - 8, 4, 0, Math.PI * 2); c.fill();
      }
    }
    // snow-covered pitched roof (top stays flat where the block top is)
    c.fillStyle = '#5a3a24';
    c.beginPath(); c.moveTo(x - 8, wallY + 6); c.lineTo(x + 26, y + 6); c.lineTo(x + w - 26, y + 6); c.lineTo(x + w + 8, wallY + 6); c.closePath(); c.fill();
    c.fillStyle = '#f4fbff';
    c.beginPath(); c.moveTo(x - 10, wallY + 2); c.lineTo(x + 24, y); c.lineTo(x + w - 24, y); c.lineTo(x + w + 10, wallY + 2);
    c.quadraticCurveTo(x + w - 16, wallY + 18, x + w * 0.68, wallY + 6);
    c.quadraticCurveTo(x + w * 0.5, wallY + 20, x + w * 0.32, wallY + 6);
    c.quadraticCurveTo(x + w * 0.14, wallY + 18, x - 10, wallY + 2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(168,208,236,0.55)';
    c.beginPath(); c.moveTo(x + 26, y + 10); c.lineTo(x + w - 26, y + 10); c.lineTo(x + w - 18, wallY + 4); c.lineTo(x + 18, wallY + 4); c.closePath(); c.fill();
    c.strokeStyle = '#1e1610'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - 10, wallY + 6); c.lineTo(x + 24, y); c.lineTo(x + w - 24, y); c.lineTo(x + w + 10, wallY + 6); c.stroke();
    // icicles under the eaves
    iceShards(c, x + 2, w * 0.34, wallY + 8, 0.8);
    iceShards(c, x + w * 0.66, w * 0.32, wallY + 8, 0.8);
  };

  STYLES.plank = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    // bamboo supports below
    c.fillStyle = '#6e4726'; c.fillRect(x + 6, y + h - 8, 12, 22); c.fillRect(x + w - 18, y + h - 8, 12, 22);
    c.strokeStyle = '#1e1610'; c.lineWidth = 2.5; c.strokeRect(x + 6, y + h - 8, 12, 22); c.strokeRect(x + w - 18, y + h - 8, 12, 22);
    // deck
    c.fillStyle = '#c48a4c'; rr(c, x, y, w, h, 6); c.fill();
    c.fillStyle = '#e6b273'; c.fillRect(x + 3, y + 2, w - 6, Math.max(4, h * 0.32));
    c.fillStyle = '#8a5a30'; c.fillRect(x + 3, y + h - Math.max(5, h * 0.24), w - 6, Math.max(4, h * 0.24));
    // deck slats
    c.strokeStyle = 'rgba(50,30,14,0.5)'; c.lineWidth = 2;
    for (let dx = 26; dx < w - 10; dx += 30) { c.beginPath(); c.moveTo(x + dx, y + 3); c.lineTo(x + dx, y + h - 3); c.stroke(); }
    // snow patches
    c.fillStyle = '#f4fbff';
    for (let i = 0; i < Math.max(2, Math.round(w / 120)); i++) {
      const sx = x + 14 + hash2(i, x * 0.03) * (w - 70);
      rr(c, sx, y + 1, 34 + (i % 2) * 16, 7, 4); c.fill();
    }
    // rope lashing at both ends
    c.strokeStyle = '#5a3a22'; c.lineWidth = 4;
    for (const px of [x + 10, x + w - 10]) {
      c.beginPath(); c.moveTo(px, y - 2); c.lineTo(px, y + h + 2); c.stroke();
      c.fillStyle = '#8a5a30'; c.fillRect(px - 5, y - 10, 10, 12);
      c.strokeStyle = '#1e1610'; c.lineWidth = 2; c.strokeRect(px - 5, y - 10, 10, 12);
      c.strokeStyle = '#5a3a22'; c.lineWidth = 4;
    }
    c.strokeStyle = '#1e1610'; c.lineWidth = 3; rr(c, x, y, w, h, 6); c.stroke();
  };
  // ---------------------------------------------------------------------
  //  Chander Pahar: moonlit rock plateaus, ridges, the central summit, stone huts
  // ---------------------------------------------------------------------
  function moonRocks(c, x, y, w, h, seed, topH, radius) {
    rr(c, x, y, w, h, radius); c.fillStyle = '#3a3454'; c.fill();
    c.save(); rr(c, x, y, w, h, radius); c.clip();
    c.fillStyle = '#252037'; c.fillRect(x, y + h * 0.64, w, h * 0.4);
    const n = Math.max(4, Math.round(w / 95));
    for (let i = 0; i < n; i++) {
      const fx = x + (i / n) * w + hash2(seed + i, 1.3) * 26 - 10;
      const fw = (w / n) * (1.15 + hash2(seed + i, 2.7) * 0.7);
      const top = y + (i % 2 ? h * 0.34 : h * 0.5);
      c.fillStyle = i % 3 === 0 ? 'rgba(132,124,182,0.36)' : i % 3 === 1 ? 'rgba(16,12,30,0.36)' : 'rgba(88,82,134,0.30)';
      c.beginPath(); c.moveTo(fx, y + h); c.lineTo(fx + fw * 0.2, top);
      c.lineTo(fx + fw * 0.66, Math.max(y + topH, top - h * 0.08)); c.lineTo(fx + fw, y + h); c.closePath(); c.fill();
    }
    c.strokeStyle = 'rgba(12,10,24,0.5)'; c.lineWidth = 2.5;
    const cn = Math.max(2, Math.round(w / 170));
    for (let i = 0; i < cn; i++) {
      const cxx = x + ((i + 0.4) / cn) * w + (hash2(seed, i + 4.1) - 0.5) * 44;
      c.beginPath(); c.moveTo(cxx, y + topH + 2);
      c.lineTo(cxx + 12, y + topH + (h - topH) * 0.45);
      c.lineTo(cxx - 6, y + h - 6); c.stroke();
      c.beginPath(); c.moveTo(cxx + 12, y + topH + (h - topH) * 0.45);
      c.lineTo(cxx + 28, y + topH + (h - topH) * 0.72); c.stroke();
    }
    // moonlit top rim
    c.fillStyle = 'rgba(164,156,214,0.6)'; c.fillRect(x, y, w, topH);
    c.fillStyle = '#c9c3ea'; c.fillRect(x, y, w, 4);
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x, y, w, 2);
    // pebbles / dust on the top band
    c.fillStyle = 'rgba(20,16,36,0.4)';
    for (let i = 0; i < Math.max(3, Math.round(w / 130)); i++) {
      const px = x + 20 + hash2(seed + i, 7.7) * (w - 40);
      c.beginPath(); c.ellipse(px, y + topH * 0.62, 8 + (i % 3) * 3, 2.6, 0, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    c.strokeStyle = '#0c0a18'; c.lineWidth = 3; rr(c, x, y, w, h, radius); c.stroke();
  }

  STYLES.plateau = function (c, bl) {
    const w = bl.w, h = bl.h;
    moonRocks(c, bl.x, bl.y, w, h, (bl.x * 0.013 + bl.y * 0.021) % 7, Math.min(16, h * 0.14), Math.min(14, h * 0.14));
  };

  STYLES.ridge = function (c, bl) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    // tapering rock shelf with pointed ends
    c.beginPath();
    c.moveTo(x - 6, y + h * 0.72); c.lineTo(x + 14, y + 6); c.lineTo(x + 26, y);
    c.lineTo(x + w - 26, y); c.lineTo(x + w - 14, y + 6); c.lineTo(x + w + 6, y + h * 0.72);
    c.lineTo(x + w - 12, y + h); c.lineTo(x + 12, y + h); c.closePath();
    c.fillStyle = '#3a3454'; c.fill();
    c.save(); c.clip();
    c.fillStyle = '#252037'; c.fillRect(x, y + h * 0.62, w, h * 0.42);
    for (let i = 0; i < Math.max(3, Math.round(w / 110)); i++) {
      const fx = x + (i / 4) * w;
      c.fillStyle = i % 2 ? 'rgba(132,124,182,0.34)' : 'rgba(16,12,30,0.34)';
      c.beginPath(); c.moveTo(fx, y + h); c.lineTo(fx + 26, y + h * 0.34); c.lineTo(fx + 64, y + h * 0.2); c.lineTo(fx + 96, y + h); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(164,156,214,0.62)'; c.fillRect(x, y, w, Math.min(14, h * 0.28));
    c.fillStyle = '#c9c3ea'; c.fillRect(x + 12, y, w - 24, 3.5);
    c.restore();
    c.strokeStyle = '#0c0a18'; c.lineWidth = 3; c.stroke();
  };

  STYLES.peak = function (c, bl) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    // prayer flag line across the summit
    const fy = y - 26 + Math.sin(0.4) * 3;
    const fx0 = x + 46, fx1 = x + w - 46;
    c.strokeStyle = '#0c0a18'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(fx0, y); c.lineTo(fx0 - 2, y - 34); c.lineTo(fx1 + 2, y - 38); c.lineTo(fx1, y); c.stroke();
    c.strokeStyle = '#c9c3ea'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(fx0, y - 32); c.quadraticCurveTo((fx0 + fx1) / 2, y - 6, fx1, y - 36); c.stroke();
    const fcols = ['#4cc9f0', '#ffffff', '#f72585', '#4ade80', '#ffd166'];
    const fn = 9;
    for (let i = 1; i < fn; i++) {
      const tt = i / fn;
      const px = fx0 + (fx1 - fx0) * tt;
      const py = y - 32 + Math.sin(tt * Math.PI) * 24 - 2 + Math.sin(tt * (fx1 - fx0)) * -2;
      const wave = Math.sin(i * 1.4) * 4;
      c.fillStyle = fcols[i % fcols.length];
      c.beginPath(); c.moveTo(px - 11, py); c.lineTo(px + 11, py); c.lineTo(px + 9 + wave, py + 20); c.lineTo(px - 9 + wave, py + 20); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(12,10,24,0.65)'; c.lineWidth = 1.5; c.stroke();
    }
    // mountain body
    c.beginPath();
    c.moveTo(x, y + h); c.lineTo(x + 12, y + h * 0.66); c.lineTo(x + 30, y + h * 0.3); c.lineTo(x + 44, y);
    c.lineTo(x + w - 44, y); c.lineTo(x + w - 30, y + h * 0.3); c.lineTo(x + w - 12, y + h * 0.66); c.lineTo(x + w, y + h);
    c.closePath();
    c.fillStyle = '#373152'; c.fill();
    c.save(); c.clip();
    // dark right face
    c.fillStyle = '#211c33';
    c.beginPath(); c.moveTo(x + w * 0.52, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); c.lineTo(x + w * 0.42, y + h); c.closePath(); c.fill();
    // moonlit left facet
    c.fillStyle = 'rgba(140,132,194,0.42)';
    c.beginPath(); c.moveTo(x + 44, y); c.lineTo(x + w * 0.3, y); c.lineTo(x + w * 0.12, y + h); c.lineTo(x + 12, y + h * 0.66); c.closePath(); c.fill();
    // secondary facets
    c.fillStyle = 'rgba(90,84,140,0.42)';
    c.beginPath(); c.moveTo(x + w * 0.34, y + h * 0.12); c.lineTo(x + w * 0.55, y + h * 0.08); c.lineTo(x + w * 0.44, y + h * 0.62); c.lineTo(x + w * 0.3, y + h * 0.72); c.closePath(); c.fill();
    c.fillStyle = 'rgba(12,10,26,0.4)';
    c.beginPath(); c.moveTo(x + w * 0.56, y + h * 0.22); c.lineTo(x + w * 0.8, y + h * 0.4); c.lineTo(x + w * 0.74, y + h * 0.82); c.lineTo(x + w * 0.5, y + h * 0.66); c.closePath(); c.fill();
    // cracks
    c.strokeStyle = 'rgba(10,8,22,0.6)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + w * 0.4, y + 22); c.lineTo(x + w * 0.34, y + h * 0.28); c.lineTo(x + w * 0.4, y + h * 0.48); c.lineTo(x + w * 0.3, y + h * 0.7); c.stroke();
    c.beginPath(); c.moveTo(x + w * 0.66, y + 26); c.lineTo(x + w * 0.7, y + h * 0.32); c.lineTo(x + w * 0.62, y + h * 0.52); c.stroke();
    c.lineCap = 'butt';
    // summit rim
    c.fillStyle = 'rgba(170,162,220,0.7)'; c.fillRect(x + 30, y, w - 60, 18);
    c.fillStyle = '#d6d0f2'; c.fillRect(x + 44, y, w - 88, 4);
    c.restore();
    c.strokeStyle = '#0c0a18'; c.lineWidth = 3.5; c.stroke();
    // tiny cairn on the left summit edge
    const cxx = x + 78, cyy = y;
    c.fillStyle = '#8d86b8'; c.strokeStyle = '#0c0a18'; c.lineWidth = 2;
    rr(c, cxx - 16, cyy - 14, 32, 14, 6); c.fill(); c.stroke();
    rr(c, cxx - 12, cyy - 26, 24, 13, 6); c.fill(); c.stroke();
    rr(c, cxx - 8, cyy - 36, 16, 11, 5); c.fill(); c.stroke();
  };

  STYLES.stonehut = function (c, bl, t) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;
    // faint smoke from a roof vent
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.28 + k / 3) % 1;
      c.globalAlpha = (1 - ph) * 0.3;
      c.fillStyle = '#c9c3ea';
      c.beginPath(); c.arc(x + w * 0.8 + ph * 22 + Math.sin(t + k * 2) * 8, y - 16 - ph * 70, 8 + ph * 16, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    // stone walls
    const roofH = Math.min(18, h * 0.14);
    const wallY = y + roofH;
    c.fillStyle = '#514c70'; c.fillRect(x + 6, wallY, w - 12, h - roofH);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x + w - 28, wallY, 22, h - roofH);
    // rounded stones
    const sh = 26;
    const rows = Math.max(2, Math.floor((h - roofH - 26) / sh));
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 22;
      for (let dx = 10 + off; dx < w - 46; dx += 46) {
        const sy = wallY + 10 + r * sh;
        if (sy + 20 > y + h - 12) continue;
        const rv = hash2(dx * 0.07 + bl.x * 0.01, r * 1.9);
        c.fillStyle = rv < 0.33 ? '#6c6692' : rv < 0.66 ? '#5c5680' : '#474268';
        rr(c, x + dx, sy, 36 + (rv * 10 | 0), 19, 8); c.fill();
        c.strokeStyle = 'rgba(14,12,28,0.65)'; c.lineWidth = 2; rr(c, x + dx, sy, 36 + (rv * 10 | 0), 19, 8); c.stroke();
        if (rv > 0.5) { c.fillStyle = 'rgba(200,194,240,0.22)'; c.fillRect(x + dx + 5, sy + 2, 20, 3); }
      }
    }
    // plinth
    c.fillStyle = '#3a3554'; c.fillRect(x + 2, y + h - 18, w - 4, 18);
    c.strokeStyle = '#0c0a18'; c.lineWidth = 2.5; c.strokeRect(x + 2, y + h - 18, w - 4, 18);
    c.strokeStyle = '#0c0a18'; c.lineWidth = 3; c.strokeRect(x + 6, wallY, w - 12, h - roofH);
    // arched door
    const dw = Math.min(66, w * 0.2), dh = Math.min(112, h - roofH - 26);
    const dx = x + w * 0.24, dby = y + h - 16;
    c.fillStyle = '#2c2238';
    c.beginPath(); c.moveTo(dx - 5, dby); c.lineTo(dx - 5, dby - dh + 20); c.arc(dx - 5 + (dw + 10) / 2, dby - dh + 20, (dw + 10) / 2, Math.PI, 0); c.lineTo(dx + dw + 5, dby); c.closePath(); c.fill();
    c.fillStyle = '#4a3324';
    c.beginPath(); c.moveTo(dx, dby); c.lineTo(dx, dby - dh + 20); c.arc(dx + dw / 2, dby - dh + 20, dw / 2, Math.PI, 0); c.lineTo(dx + dw, dby); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(22,14,10,0.7)'; c.lineWidth = 2;
    for (let k = 1; k < 3; k++) { c.beginPath(); c.moveTo(dx + k * dw / 3, dby); c.lineTo(dx + k * dw / 3, dby - dh + 24); c.stroke(); }
    c.beginPath(); c.moveTo(dx, dby - dh * 0.42); c.lineTo(dx + dw, dby - dh * 0.42); c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(dx + dw - 11, dby - dh * 0.48, 3.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#0c0a18'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(dx - 5, dby); c.lineTo(dx - 5, dby - dh + 20); c.arc(dx + dw / 2, dby - dh + 20, dw / 2 + 5, Math.PI, 0); c.lineTo(dx + dw + 5, dby); c.stroke();
    // warm window + lantern glow
    const gw = Math.min(84, w * 0.24), gh2 = Math.min(72, h - roofH - 50);
    const gx = x + w * 0.56, gy = wallY + (h - roofH) * 0.32;
    c.fillStyle = 'rgba(255,200,110,0.16)'; c.beginPath(); c.arc(gx + gw / 2, gy + gh2 / 2, 74, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2c2238'; c.fillRect(gx - 7, gy - 7, gw + 14, gh2 + 14);
    c.fillStyle = '#ffd27a'; c.fillRect(gx, gy, gw, gh2);
    c.fillStyle = 'rgba(255,248,210,0.55)'; c.fillRect(gx, gy, gw, 7);
    c.strokeStyle = '#0c0a18'; c.lineWidth = 2.5; c.strokeRect(gx - 7, gy - 7, gw + 14, gh2 + 14);
    c.lineWidth = 2.5; c.beginPath();
    c.moveTo(gx + gw / 2, gy); c.lineTo(gx + gw / 2, gy + gh2);
    c.moveTo(gx, gy + gh2 / 2); c.lineTo(gx + gw, gy + gh2 / 2); c.stroke();
    // hanging lantern between door and window
    if (w > 380) {
      const lx = x + w * 0.5, ly = wallY + 40;
      const gl = 0.72 + 0.28 * Math.sin(t * 3 + x * 0.02);
      c.strokeStyle = '#0c0a18'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x + w * 0.46, wallY + 8); c.lineTo(lx, wallY + 8); c.lineTo(lx, ly - 12); c.stroke();
      c.fillStyle = 'rgba(255,206,110,' + (0.25 * gl).toFixed(2) + ')'; c.beginPath(); c.arc(lx, ly, 28, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffcf6e'; rr(c, lx - 8, ly - 12, 16, 24, 6); c.fill();
      c.strokeStyle = '#0c0a18'; c.lineWidth = 2; rr(c, lx - 8, ly - 12, 16, 24, 6); c.stroke();
      c.fillStyle = '#3a3048'; c.fillRect(lx - 10, ly - 16, 20, 5);
    }
    // flat slate roof slab with moonlit dusting
    c.fillStyle = '#8d86b8'; rr(c, x - 6, y, w + 12, roofH + 8, 6); c.fill();
    c.fillStyle = '#c9c3ea'; c.fillRect(x - 2, y, w + 4, 4);
    c.fillStyle = '#b9b2e0'; c.fillRect(x - 6, y + roofH - 2, w + 12, 5);
    c.fillStyle = 'rgba(0,0,0,0.24)'; c.fillRect(x + 2, y + roofH + 3, w - 4, 5);
    c.fillStyle = '#3a3554'; c.fillRect(x + w * 0.82, y - 12, 18, roofH + 12);
    c.fillStyle = '#c9c3ea'; c.fillRect(x + w * 0.82 - 3, y - 16, 24, 6);
    c.strokeStyle = '#0c0a18'; c.lineWidth = 2.5; c.strokeRect(x + w * 0.82, y - 12, 18, roofH + 12);
    c.strokeStyle = '#0c0a18'; c.lineWidth = 3; rr(c, x - 6, y, w + 12, roofH + 8, 6); c.stroke();
  };
  function block(c, bl, t) {
    const f = STYLES[bl.style];
    if (!f) return false;
    f(c, bl, t == null ? 0 : t);
    if (curMap?.id === 'dhaka') window.GuliDhakaDetails?.prop(c, bl, t || 0);
    return true;
  }

  // =====================================================================
  //  Screen-space backgrounds (fixed 1280x720 view; cam gives parallax)
  // =====================================================================
  const VW = 1280, VH = 720;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function skyGradient(c, stops) {
    const g = c.createLinearGradient(0, 0, 0, VH);
    for (let i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    return g;
  }

  // Precomputed skyline silhouettes for Dhaka (tiled across the view).
  const FAR_TILE = 2700, NEAR_TILE = 2800;
  const DHAKA_FAR = [], DHAKA_NEAR = [];
  (function () {
    for (let i = 0; i < 34; i++) {
      const w = 42 + hash2(i, 2.2) * 50, h = 54 + hash2(i, 3.3) * 128;
      const wins = [];
      for (let wy = 14; wy < h - 10; wy += 20) for (let wx = 8; wx < w - 10; wx += 16) if (hash2(i * 7.1 + wx, wy) < 0.3) wins.push([wx, wy]);
      DHAKA_FAR.push({ x: i * 79 + hash2(i, 1.1) * 26, w, h, wins, dome: i % 9 === 0, spire: i % 7 === 0 });
    }
    for (let i = 0; i < 22; i++) {
      const w = 68 + hash2(i, 5.2) * 64, h = 88 + hash2(i, 6.3) * 150;
      const wins = [];
      for (let wy = 18; wy < h - 14; wy += 24) for (let wx = 10; wx < w - 10; wx += 18) if (hash2(i * 4.3 + wx, wy + 3) < 0.38) wins.push([wx, wy]);
      DHAKA_NEAR.push({ x: i * 126 + hash2(i, 4.4) * 34, w, h, wins, tank: i % 4 === 0, ant: i % 5 === 2 });
    }
  })();

  const BG = {};

  BG.dhaka = function (c, map, cx, cy, vw, vh, t) {
    const px = clamp((cx + vw / 2) / map.w, 0, 1), py = clamp((cy + vh / 2) / map.h, 0, 1);
    c.fillStyle = skyGradient(c, map.bg.stops); c.fillRect(0, 0, VW, VH);
    // setting sun
    const sx = VW * (0.81 - px * 0.14), sy = VH * (0.60 - py * 0.10);
    let g = c.createRadialGradient(sx, sy, 8, sx, sy, 260);
    g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.32, 'rgba(255,176,96,0.55)'); g.addColorStop(1, 'rgba(255,120,70,0)');
    c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 260, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(sx, sy, 74, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,150,92,0.5)';
    c.fillRect(sx - 76, sy + 16, 152, 7); c.fillRect(sx - 76, sy + 34, 152, 10); c.fillRect(sx - 76, sy + 52, 152, 8);
    // warm streaked clouds
    for (let i = 0; i < 8; i++) {
      const cw = 190 + (i % 3) * 100;
      const x = ((i * 270 - t * (4 + (i % 3) * 3) - px * 140) % (VW + 520) + VW + 520) % (VW + 520) - 260;
      const y = 76 + (i % 4) * 52 + (i % 2) * 14;
      c.fillStyle = i % 2 ? 'rgba(255,196,142,0.26)' : 'rgba(116,52,96,0.34)';
      c.beginPath(); c.ellipse(x, y, cw / 2, 15, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(x + cw * 0.2, y - 9, cw / 3.4, 12, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,222,170,0.16)';
      c.beginPath(); c.ellipse(x - cw * 0.12, y + 7, cw * 0.36, 5, 0, 0, Math.PI * 2); c.fill();
    }
    // kites
    const kites = [[0.16, 86, '#ff4d6d'], [0.33, 142, '#ffd23f'], [0.5, 72, '#3ddc97'], [0.67, 152, '#4cc9f0'], [0.9, 98, '#f72585'], [0.1, 180, '#ff9f1c']];
    for (let i = 0; i < kites.length; i++) {
      const k = kites[i];
      const kx = k[0] * VW - (px - 0.5) * 90 + Math.sin(t * 0.7 + i) * 24;
      const ky = k[1] * VH + Math.cos(t * 0.9 + i) * 14 - (py - 0.5) * 40;
      const s = 22 + Math.sin(t * 1.6 + i) * 3;
      c.fillStyle = k[2];
      c.beginPath(); c.moveTo(kx, ky - s); c.lineTo(kx + s * 0.72, ky); c.lineTo(kx, ky + s); c.lineTo(kx - s * 0.72, ky); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(20,12,30,0.8)'; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.moveTo(kx, ky - s); c.lineTo(kx, ky + s); c.moveTo(kx - s * 0.72, ky); c.lineTo(kx + s * 0.72, ky); c.stroke();
      c.strokeStyle = 'rgba(22,14,32,0.65)'; c.lineWidth = 1.8;
      const sw = Math.sin(t * 2 + i) * 16;
      c.beginPath(); c.moveTo(kx, ky + s); c.quadraticCurveTo(kx + sw, ky + s + 46, kx - sw * 0.5, ky + s + 92); c.stroke();
      c.fillStyle = k[2];
      for (let n = 0; n < 3; n++) { const tx = kx + sw * Math.sin((n + 1) * 0.9) * 0.5, ty = ky + s + 28 + n * 24; c.fillRect(tx - 4, ty - 3, 8, 6); }
    }
    // far hazy skyline
    const hz = VH * 0.8;
    const offF = -px * 130 - 60;
    c.fillStyle = '#5b2b57';
    for (const b of DHAKA_FAR) {
      const bx = ((b.x + offF) % FAR_TILE + FAR_TILE) % FAR_TILE - 140;
      if (bx + b.w < -20 || bx > VW + 20) continue;
      c.fillStyle = '#5b2b57'; c.fillRect(bx, hz - b.h * 0.72, b.w, b.h * 0.72 + 30);
      if (b.dome) { c.beginPath(); c.arc(bx + b.w / 2, hz - b.h * 0.72, b.w * 0.32, Math.PI, 0); c.fill(); c.fillRect(bx + b.w / 2 - 1.5, hz - b.h * 0.72 - b.w * 0.32 - 14, 3, 14); }
      if (b.spire) { c.beginPath(); c.moveTo(bx + b.w * 0.3, hz - b.h * 0.72); c.lineTo(bx + b.w * 0.38, hz - b.h * 0.72 - 34); c.lineTo(bx + b.w * 0.46, hz - b.h * 0.72); c.fill(); }
      c.fillStyle = 'rgba(255,208,140,0.55)';
      for (const w of b.wins) c.fillRect(bx + w[0], hz - b.h * 0.72 + w[1], 4, 6);
    }
    // near skyline with water tanks and antennas
    const offN = -px * 210 - 40;
    for (const b of DHAKA_NEAR) {
      const bx = ((b.x + offN) % NEAR_TILE + NEAR_TILE) % NEAR_TILE - 160;
      if (bx + b.w < -20 || bx > VW + 20) continue;
      const top = hz + 28 - b.h * 0.72;
      c.fillStyle = '#2d1839'; c.fillRect(bx, top, b.w, b.h * 0.72 + 60);
      c.fillStyle = '#3a2045'; c.fillRect(bx - 3, top, b.w + 6, 6);
      c.fillStyle = 'rgba(255,206,120,0.78)';
      for (const w of b.wins) c.fillRect(bx + w[0], top + w[1], 6, 8);
      if (b.tank) {
        c.fillStyle = '#2d1839'; c.fillRect(bx + 12, top - 24, 24, 24);
        c.fillRect(bx + 15, top - 8, 4, 8); c.fillRect(bx + 29, top - 8, 4, 8);
        c.fillRect(bx + 10, top - 27, 28, 4);
      }
      if (b.ant) { c.strokeStyle = '#2d1839'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx + b.w - 18, top); c.lineTo(bx + b.w - 18, top - 44); c.stroke(); c.fillStyle = '#ff6b6b'; c.beginPath(); c.arc(bx + b.w - 18, top - 46, 3, 0, Math.PI * 2); c.fill(); }
    }
    // base haze and a few birds
    c.fillStyle = '#241430'; c.fillRect(0, hz + 48, VW, VH - hz - 48);
    g = c.createLinearGradient(0, hz - 110, 0, hz + 80);
    g.addColorStop(0, 'rgba(255,180,110,0)'); g.addColorStop(1, 'rgba(255,180,110,0.22)');
    c.fillStyle = g; c.fillRect(0, hz - 110, VW, 190);
    c.strokeStyle = 'rgba(30,16,36,0.7)'; c.lineWidth = 2.2; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 260 + t * 22 - px * 400) % (VW + 200) + VW + 200) % (VW + 200) - 100;
      const by = 130 + (i % 3) * 40 + Math.sin(t * 1.2 + i) * 10;
      const s = 9 + (i % 3) * 2, fl = Math.sin(t * 6 + i) * 4;
      c.beginPath(); c.moveTo(bx - s, by - fl); c.quadraticCurveTo(bx - s * 0.4, by - 2, bx, by);
      c.quadraticCurveTo(bx + s * 0.4, by - 2, bx + s, by - fl); c.stroke();
    }
    c.lineCap = 'butt';
    // warm bottom haze from map.bg
    g = c.createLinearGradient(0, VH * 0.5, 0, VH);
    g.addColorStop(0, 'rgba(255,170,110,0)'); g.addColorStop(1, 'rgba(255,190,120,0.16)');
    c.fillStyle = g; c.fillRect(0, VH * 0.5, VW, VH * 0.5);
  };

  // Precomputed mangrove canopy clusters for the Sundarbans skyline.
  const SUND_TREES = [];
  (function () {
    for (let i = 0; i < 26; i++) {
      const blobs = [];
      for (let k = 0; k < 5; k++) blobs.push({ dx: (hash2(i * 3.1, k * 1.7) - 0.5) * 190, dy: -hash2(i * 1.9, k * 2.9) * 46, r: 44 + hash2(i * 2.3, k * 3.7) * 42 });
      SUND_TREES.push({ x: i * 102 + hash2(i, 1.1) * 30, h: 80 + hash2(i, 4.2) * 120, blobs });
    }
  })();
  const SUND_TILE = 2660;

  BG.sundarbans = function (c, map, cx, cy, vw, vh, t) {
    const px = clamp((cx + vw / 2) / map.w, 0, 1), py = clamp((cy + vh / 2) / map.h, 0, 1);
    c.fillStyle = skyGradient(c, ['#082228', '#12403f', '#2f6c5c', '#c9c08a', '#f0dca4']); c.fillRect(0, 0, VW, VH);
    // hazy sun through the canopy
    const sx = VW * (0.54 - px * 0.12), sy = VH * (0.34 - py * 0.08);
    let g = c.createRadialGradient(sx, sy, 10, sx, sy, 300);
    g.addColorStop(0, 'rgba(255,246,208,0.9)'); g.addColorStop(0.25, 'rgba(255,224,150,0.45)'); g.addColorStop(1, 'rgba(255,210,130,0)');
    c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 300, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff3cd'; c.beginPath(); c.arc(sx, sy, 52, 0, Math.PI * 2); c.fill();
    // soft drifting mist bands
    for (let i = 0; i < 6; i++) {
      const x = ((i * 290 + t * (5 + (i % 3) * 3) - px * 150) % (VW + 460) + VW + 460) % (VW + 460) - 230;
      const y = 96 + (i % 4) * 58;
      c.fillStyle = 'rgba(232,240,214,' + (0.07 + (i % 3) * 0.03) + ')';
      c.beginPath(); c.ellipse(x, y, 210, 24, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(x + 90, y + 10, 140, 16, 0, 0, Math.PI * 2); c.fill();
    }
    // two canopy layers
    const layers = [
      { col: '#17473f', top: 0.78, par: 120, sc: 0.8, alpha: 1 },
      { col: '#0d312d', top: 0.86, par: 200, sc: 1.05, alpha: 1 },
    ];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const baseY = VH * L.top + 40;
      const off = -px * L.par - 80;
      for (const tr of SUND_TREES) {
        const bx = ((tr.x + off) % SUND_TILE + SUND_TILE) % SUND_TILE - 170;
        if (bx + 240 < -20 || bx - 240 > VW + 20) continue;
        const th = tr.h * L.sc * 0.82, ty = baseY - th;
        c.fillStyle = L.col;
        // trunk with arching roots
        c.fillRect(bx - 11, ty, 22, th + 44);
        c.beginPath(); c.moveTo(bx - 11, ty + th * 0.6); c.lineTo(bx - 46, baseY + 24); c.lineTo(bx - 28, baseY + 24); c.lineTo(bx - 2, ty + th * 0.86); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(bx + 11, ty + th * 0.56); c.lineTo(bx + 42, baseY + 24); c.lineTo(bx + 26, baseY + 24); c.lineTo(bx + 2, ty + th * 0.8); c.closePath(); c.fill();
        // canopy blobs
        for (const bl of tr.blobs) {
          const r = bl.r * L.sc;
          c.beginPath(); c.arc(bx + bl.dx * L.sc, ty + bl.dy * L.sc - 18, r, 0, Math.PI * 2); c.fill();
        }
        // hanging aerial roots
        c.strokeStyle = L.col; c.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const rx = bx - 50 + k * 46;
          c.beginPath(); c.moveTo(rx, ty + 30); c.quadraticCurveTo(rx + 8, ty + 100, rx - 6, ty + 150 + (k % 2) * 40); c.stroke();
        }
        if (li === 1) {
          // lighter leaf highlights on the near layer
          c.fillStyle = 'rgba(58,132,96,0.35)';
          for (let k = 0; k < 3; k++) {
            const bl = tr.blobs[k];
            c.beginPath(); c.arc(bx + bl.dx * L.sc - 10, ty + bl.dy * L.sc - 32, (bl.r * L.sc) * 0.44, 0, Math.PI * 2); c.fill();
          }
        }
      }
    }
    // ground mist over the water line
    const hz = VH * 0.84;
    g = c.createLinearGradient(0, hz - 120, 0, VH);
    g.addColorStop(0, 'rgba(210,228,200,0)'); g.addColorStop(0.6, 'rgba(210,228,200,0.12)'); g.addColorStop(1, 'rgba(180,214,190,0.22)');
    c.fillStyle = g; c.fillRect(0, hz - 120, VW, VH - hz + 120);
    // drifting fireflies in the backdrop
    for (let i = 0; i < 26; i++) {
      const fx = ((hash2(i, 1.3) * VW + Math.sin(t * 0.5 + i) * 30 - px * 180) % VW + VW) % VW;
      const fy = 180 + hash2(i, 2.7) * 430 + Math.cos(t * 0.4 + i * 1.6) * 18;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.9);
      c.globalAlpha = 0.25 + tw * 0.6;
      c.fillStyle = '#fff08a'; c.beginPath(); c.arc(fx, fy, 2.4, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
  };
  // Precomputed snowy hill silhouettes for the haor.
  const HAOR_HILLS = { far: [], near: [] };
  (function () {
    for (const name of ['far', 'near']) {
      const n = name === 'far' ? 13 : 10;
      for (let i = 0; i < n; i++) {
        const h = name === 'far' ? 96 + hash2(i, 3.1) * 110 : 52 + hash2(i + 20, 3.7) * 82;
        HAOR_HILLS[name].push({ x: i * (1920 / n) + hash2(i + (name === 'far' ? 2 : 30), 1.9) * 46, w: 190 + hash2(i, 5.2) * 150, h });
      }
    }
  })();

  BG.haor = function (c, map, cx, cy, vw, vh, t) {
    const px = clamp((cx + vw / 2) / map.w, 0, 1), py = clamp((cy + vh / 2) / map.h, 0, 1);
    c.fillStyle = skyGradient(c, map.bg.stops); c.fillRect(0, 0, VW, VH);
    // pale winter sun
    const sx = VW * (0.5 - (px - 0.5) * 0.1), sy = VH * (0.26 - py * 0.06);
    let g = c.createRadialGradient(sx, sy, 10, sx, sy, 300);
    g.addColorStop(0, 'rgba(255,250,232,0.95)'); g.addColorStop(0.25, 'rgba(232,240,250,0.55)'); g.addColorStop(1, 'rgba(180,208,232,0)');
    c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 300, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff7e2'; c.beginPath(); c.arc(sx, sy, 58, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,244,220,0.35)'; c.lineWidth = 5;
    c.beginPath(); c.arc(sx, sy, 88 + Math.sin(t * 0.8) * 6, 0, Math.PI * 2); c.stroke();
    // soft winter cloud bands
    for (let i = 0; i < 6; i++) {
      const x = ((i * 300 + t * (4 + (i % 3) * 3) - px * 140) % (VW + 460) + VW + 460) % (VW + 460) - 230;
      const y = 86 + (i % 4) * 46;
      c.fillStyle = 'rgba(244,250,255,' + (0.16 + (i % 3) * 0.05) + ')';
      c.beginPath(); c.ellipse(x, y, 210, 20, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(x + 70, y - 9, 130, 14, 0, 0, Math.PI * 2); c.fill();
    }
    // distant snowy ridges (two parallax layers)
    const baseY = VH * 0.66;
    const layers = [
      { list: HAOR_HILLS.far, tile: 1920, col: '#8cafd0', snow: '#eaf5ff', par: 0.10, y: baseY - 6, sc: 1 },
      { list: HAOR_HILLS.near, tile: 1920, col: '#6a93b9', snow: '#f4fbff', par: 0.2, y: baseY + 12, sc: 0.92 },
    ];
    for (const L of layers) {
      const off = -px * 240 * L.par - 60 - 40 * L.par;
      for (const h of L.list) {
        const bx = ((h.x + off) % L.tile + L.tile) % L.tile - 140;
        if (bx + h.w < -40 || bx - h.w > VW + 40) continue;
        const topY = L.y - h.h * L.sc;
        c.fillStyle = L.col;
        c.beginPath(); c.moveTo(bx - h.w * 0.5, L.y); c.lineTo(bx - h.w * 0.12, topY + h.h * 0.14);
        c.lineTo(bx + h.w * 0.02, topY); c.lineTo(bx + h.w * 0.2, topY + h.h * 0.22);
        c.lineTo(bx + h.w * 0.5, L.y); c.closePath(); c.fill();
        // snow cap
        c.fillStyle = L.snow;
        c.beginPath(); c.moveTo(bx - h.w * 0.12, topY + h.h * 0.14); c.lineTo(bx + h.w * 0.02, topY);
        c.lineTo(bx + h.w * 0.2, topY + h.h * 0.22); c.lineTo(bx + h.w * 0.11, topY + h.h * 0.3);
        c.lineTo(bx + h.w * 0.02, topY + h.h * 0.22); c.lineTo(bx - h.w * 0.05, topY + h.h * 0.32); c.closePath(); c.fill();
      }
    }
    // snow field band and tiny pines at the horizon
    g = c.createLinearGradient(0, baseY - 20, 0, VH);
    g.addColorStop(0, '#eef7ff'); g.addColorStop(0.4, '#d7e9f7'); g.addColorStop(1, '#b9d5ec');
    c.fillStyle = g; c.fillRect(0, baseY + 4, VW, VH - baseY);
    c.strokeStyle = '#6f8fa8'; c.lineWidth = 2;
    for (let i = 0; i < 20; i++) {
      const tx = ((i * 97 - px * 160) % (VW + 60) + VW + 60) % (VW + 60) - 30;
      const th = 14 + (i % 4) * 6;
      c.fillStyle = '#6f8fa8';
      c.beginPath(); c.moveTo(tx, baseY + 4); c.lineTo(tx + 7, baseY + 4 - th); c.lineTo(tx + 14, baseY + 4); c.closePath(); c.fill();
    }
    // distant mist band
    g = c.createLinearGradient(0, baseY - 70, 0, baseY + 60);
    g.addColorStop(0, 'rgba(240,248,255,0)'); g.addColorStop(1, 'rgba(240,248,255,0.42)');
    c.fillStyle = g; c.fillRect(0, baseY - 70, VW, 130);
    // snowfall
    for (let i = 0; i < 78; i++) {
      const near = i % 9 === 0;
      const r = near ? 4 + hash2(i, 8.1) * 1.8 : 1.3 + (i % 4) * 0.85;
      const sp = near ? 62 : 26 + (i % 5) * 12;
      const fx = hash2(i, 1.1) * VW, fy = hash2(i, 2.3) * VH;
      const x = ((fx + Math.sin(t * 0.7 + i * 1.3) * 28 - px * 100 + t * (4 + (i % 3) * 4)) % VW + VW) % VW;
      const y = ((fy + t * sp + py * 40) % VH);
      c.globalAlpha = (near ? 0.5 : 0.5 + 0.35 * hash2(i, 4.4)) * (0.8 + 0.2 * Math.sin(t * 2 + i));
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    g = c.createLinearGradient(0, VH * 0.5, 0, VH);
    g.addColorStop(0, 'rgba(232,244,255,0)'); g.addColorStop(1, 'rgba(232,244,255,0.22)');
    c.fillStyle = g; c.fillRect(0, VH * 0.5, VW, VH * 0.5);
  };

  // Precomputed night peaks for Chander Pahar.
  const CHANDER_PEAKS = { far: [], near: [] };
  (function () {
    for (const name of ['far', 'near']) {
      const n = name === 'far' ? 13 : 10;
      for (let i = 0; i < n; i++) {
        const h = name === 'far' ? 110 + hash2(i, 2.2) * 120 : 70 + hash2(i + 11, 2.8) * 96;
        CHANDER_PEAKS[name].push({ x: i * (2000 / n) + hash2(i + (name === 'far' ? 5 : 25), 1.2) * 50, w: 150 + hash2(i, 3.7) * 130, h });
      }
    }
  })();
  const MOON_CRATERS = [];
  (function () {
    for (let i = 0; i < 11; i++) {
      const a = hash2(i, 1.4) * Math.PI * 2, r = Math.sqrt(hash2(i, 2.6)) * 0.74;
      MOON_CRATERS.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, r: 0.07 + hash2(i, 3.9) * 0.16 });
    }
  })();

  BG.chander = function (c, map, cx, cy, vw, vh, t) {
    const px = clamp((cx + vw / 2) / map.w, 0, 1), py = clamp((cy + vh / 2) / map.h, 0, 1);
    const stops = map.bg.stops;
    const g0 = c.createLinearGradient(0, 0, 0, VH);
    g0.addColorStop(0, stops[0]); g0.addColorStop(0.36, stops[1]); g0.addColorStop(0.72, stops[2]);
    g0.addColorStop(1, '#5e5a8c');
    c.fillStyle = g0; c.fillRect(0, 0, VW, VH);
    // moon position
    const mx = VW * (0.8 - (px - 0.5) * 0.16), my = VH * (0.24 - (py - 0.5) * 0.12), R = 94;
    // stars
    for (let i = 0; i < 130; i++) {
      const sx = ((hash2(i, 1.3) * VW - (px - 0.5) * 40) % VW + VW) % VW;
      const sy = hash2(i, 2.7) * VH * 0.74;
      if (Math.hypot(sx - mx, sy - my) < R + 36) continue;
      const tw = 0.45 + 0.55 * Math.sin(t * (0.8 + hash2(i, 5.1) * 1.6) + i * 1.9);
      c.globalAlpha = 0.25 + 0.6 * Math.max(0, tw);
      c.fillStyle = i % 7 === 0 ? '#ffe9c4' : i % 5 === 0 ? '#cfe0ff' : '#ffffff';
      const r = 0.8 + hash2(i, 3.3) * 1.7;
      c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
      if (i % 19 === 0) {
        c.globalAlpha = 0.5 * Math.max(0, tw);
        c.fillRect(sx - 7, sy - 0.8, 14, 1.6); c.fillRect(sx - 0.8, sy - 7, 1.6, 14);
      }
    }
    c.globalAlpha = 1;
    // shooting star
    const cyc = 5.4, lt = t % cyc;
    if (lt < 0.85) {
      const n = Math.floor(t / cyc), k = lt / 0.85;
      const x0 = 120 + hash2(n, 1.7) * (VW * 0.5), y0 = 44 + hash2(n, 2.9) * 150;
      const dx = 280 * k, dy = 120 * k, fade = Math.sin(k * Math.PI);
      const tg = c.createLinearGradient(x0 + dx, y0 + dy, x0 + dx * 0.55, y0 + dy * 0.55);
      tg.addColorStop(0, 'rgba(255,255,255,' + (0.9 * fade).toFixed(2) + ')'); tg.addColorStop(1, 'rgba(255,255,255,0)');
      c.strokeStyle = tg; c.lineWidth = 3.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0 + dx, y0 + dy); c.lineTo(x0 + dx * 0.55, y0 + dy * 0.55); c.stroke();
      c.lineCap = 'butt';
      c.fillStyle = 'rgba(255,255,255,' + fade.toFixed(2) + ')';
      c.beginPath(); c.arc(x0 + dx, y0 + dy, 3.4, 0, Math.PI * 2); c.fill();
    }
    // big cratered moon + halo
    let g = c.createRadialGradient(mx, my, R * 0.5, mx, my, R * 3.6);
    g.addColorStop(0, 'rgba(214,216,255,0.42)'); g.addColorStop(0.4, 'rgba(150,160,230,0.16)'); g.addColorStop(1, 'rgba(120,130,220,0)');
    c.fillStyle = g; c.beginPath(); c.arc(mx, my, R * 3.6, 0, Math.PI * 2); c.fill();
    c.save();
    c.beginPath(); c.arc(mx, my, R, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#f3eeda'; c.fillRect(mx - R, my - R, R * 2, R * 2);
    g = c.createRadialGradient(mx - R * 0.35, my - R * 0.35, R * 0.1, mx - R * 0.2, my - R * 0.2, R * 1.55);
    g.addColorStop(0, 'rgba(255,255,248,0.9)'); g.addColorStop(0.55, 'rgba(240,235,214,0)'); g.addColorStop(1, 'rgba(110,110,160,0.5)');
    c.fillStyle = g; c.fillRect(mx - R, my - R, R * 2, R * 2);
    for (const cr of MOON_CRATERS) {
      const cxr = mx + cr.x * R, cyr = my + cr.y * R, crr = cr.r * R;
      c.fillStyle = 'rgba(146,142,168,0.38)'; c.beginPath(); c.arc(cxr, cyr, crr, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,252,238,0.32)'; c.beginPath(); c.arc(cxr - crr * 0.2, cyr - crr * 0.22, crr * 0.62, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(120,118,148,0.35)'; c.lineWidth = 2; c.beginPath(); c.arc(cxr, cyr, crr, 0.2, 2.4); c.stroke();
    }
    c.restore();
    c.fillStyle = 'rgba(255,253,238,0.55)'; c.beginPath(); c.arc(mx - R * 0.1, my - R * 0.1, R, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f3eeda'; c.beginPath(); c.arc(mx, my, R, 0, Math.PI * 2); c.fill();
    c.save();
    c.beginPath(); c.arc(mx, my, R, 0, Math.PI * 2); c.clip();
    c.fillStyle = 'rgba(120,120,168,0.32)'; c.beginPath(); c.arc(mx + R * 0.42, my + R * 0.36, R, 0, Math.PI * 2); c.fill();
    for (const cr of MOON_CRATERS) {
      const cxr = mx + cr.x * R, cyr = my + cr.y * R, crr = cr.r * R;
      c.fillStyle = 'rgba(136,132,160,0.38)'; c.beginPath(); c.arc(cxr, cyr, crr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(248,244,226,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(cxr - 2, cyr - 2, crr, Math.PI, Math.PI * 1.6); c.stroke();
    }
    c.restore();
    // thin clouds crossing the moon
    for (let i = 0; i < 4; i++) {
      const x = ((i * 380 + t * (7 + i * 2) - px * 160) % (VW + 500) + VW + 500) % (VW + 500) - 250;
      const y = my - 20 + i * 36;
      c.fillStyle = 'rgba(190,194,236,' + (0.10 + (i % 2) * 0.05) + ')';
      c.beginPath(); c.ellipse(x, y, 200, 12, 0, 0, Math.PI * 2); c.fill();
    }
    // far jagged mountains
    const hz = VH * 0.82;
    const layers = [
      { list: CHANDER_PEAKS.far, tile: 2000, col: '#1e244e', lit: 'rgba(160,168,224,0.30)', par: 0.10, y: hz + 6 },
      { list: CHANDER_PEAKS.near, tile: 2000, col: '#12162f', lit: 'rgba(150,158,214,0.24)', par: 0.22, y: hz + 26 },
    ];
    for (const L of layers) {
      const off = -px * 230 * L.par - 50;
      for (const h of L.list) {
        const bx = ((h.x + off) % L.tile + L.tile) % L.tile - 140;
        if (bx + h.w < -30 || bx - h.w > VW + 30) continue;
        const topY = L.y - h.h;
        c.fillStyle = L.col;
        c.beginPath(); c.moveTo(bx - h.w * 0.56, L.y); c.lineTo(bx - h.w * 0.16, topY + h.h * 0.28);
        c.lineTo(bx - h.w * 0.02, topY); c.lineTo(bx + h.w * 0.1, topY + h.h * 0.18);
        c.lineTo(bx + h.w * 0.26, topY + h.h * 0.36); c.lineTo(bx + h.w * 0.56, L.y); c.closePath(); c.fill();
        c.fillStyle = L.lit;
        c.beginPath(); c.moveTo(bx - h.w * 0.02, topY); c.lineTo(bx + h.w * 0.1, topY + h.h * 0.18);
        c.lineTo(bx + h.w * 0.26, topY + h.h * 0.36); c.lineTo(bx + h.w * 0.08, topY + h.h * 0.52); c.lineTo(bx + h.w * 0.02, topY + h.h * 0.3); c.closePath(); c.fill();
      }
    }
    // low cloud sea
    for (let i = 0; i < 14; i++) {
      const x = ((i * 190 + t * (8 + (i % 4) * 4) - px * 260) % (VW + 420) + VW + 420) % (VW + 420) - 210;
      const y = hz - 6 + (i % 5) * 16;
      c.fillStyle = 'rgba(148,158,214,' + (0.08 + (i % 3) * 0.035) + ')';
      c.beginPath(); c.ellipse(x, y, 170 + (i % 3) * 40, 20, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(x + 70, y - 8, 110, 14, 0, 0, Math.PI * 2); c.fill();
    }
    // bottom fade + haze
    g = c.createLinearGradient(0, VH * 0.55, 0, VH);
    g.addColorStop(0, 'rgba(20,24,58,0)'); g.addColorStop(1, 'rgba(14,16,40,0.55)');
    c.fillStyle = g; c.fillRect(0, VH * 0.55, VW, VH * 0.45);
  };

  // =====================================================================
  //  Water surfaces (world space)
  // =====================================================================
  function water(c, map, WORLD, t) {
    curMap = map;
    const y = map.water.y, top = map.water.top || '#16323b', bot = map.water.bottom || '#06161c';
    const g = c.createLinearGradient(0, y - 24, 0, y + 320);
    g.addColorStop(0, top); g.addColorStop(0.45, top); g.addColorStop(1, bot);
    c.fillStyle = g; c.fillRect(-260, y, WORLD.w + 520, WORLD.h - y + 180);
    if (map.id === 'sundarbans') {
      c.fillStyle = 'rgba(200,248,232,0.20)'; c.fillRect(-260, y, WORLD.w + 520, 5);
      c.fillStyle = 'rgba(8,36,34,0.35)'; c.fillRect(-260, y + 5, WORLD.w + 520, 6);
      // tidal ripples
      for (let i = 0; i < 34; i++) {
        const wy = y + 18 + i * 17;
        const off = Math.sin(t * 0.9 + i * 1.7) * 44;
        const x0 = ((i * 197) % (WORLD.w + 200)) + off - 80;
        c.strokeStyle = i % 3 === 0 ? 'rgba(190,240,225,0.20)' : 'rgba(170,230,215,0.11)';
        c.lineWidth = i % 3 === 0 ? 3.5 : 2.5;
        c.beginPath(); c.moveTo(x0, wy); c.lineTo(x0 + 80 + (i % 3) * 34, wy); c.stroke();
      }
      // dark reflections under the islands
      c.fillStyle = 'rgba(6,30,28,0.22)';
      for (let i = 0; i < 7; i++) c.beginPath(), c.ellipse((i * 877 + 260) % WORLD.w, y + 16 + (i % 3) * 22, 150 + (i % 3) * 50, 11, 0, 0, Math.PI * 2), c.fill();
      // lily pads and lotus
      for (let i = 0; i < 22; i++) {
        const lx = ((i * 311 + 90 + Math.sin(t * 0.4 + i) * 14) % (WORLD.w + 120)) - 60;
        const ly = y + 10 + (i % 4) * 11;
        c.fillStyle = i % 3 ? '#2f8a4a' : '#3ea55a';
        c.beginPath(); c.ellipse(lx, ly, 22, 6.5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(10,40,26,0.4)'; c.fillRect(lx - 20, ly + 1, 40, 2);
        if (i % 4 === 0) {
          c.fillStyle = '#ff9ec2'; c.beginPath(); c.arc(lx + 4, ly - 5, 6, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(lx + 4, ly - 5, 2.6, 0, Math.PI * 2); c.fill();
        }
      }
    } else if (map.id === 'haor') {
      c.fillStyle = 'rgba(236,250,255,0.55)'; c.fillRect(-260, y, WORLD.w + 520, 5);
      c.fillStyle = 'rgba(30,86,130,0.35)'; c.fillRect(-260, y + 5, WORLD.w + 520, 7);
      // cold glints
      for (let i = 0; i < 40; i++) {
        const wy = y + 20 + i * 12;
        const off = Math.sin(t * 1.1 + i * 1.9) * 30;
        const x0 = ((i * 173) % (WORLD.w + 160)) + off - 60;
        c.strokeStyle = i % 4 === 0 ? 'rgba(240,252,255,0.45)' : 'rgba(200,236,255,0.20)';
        c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(x0, wy); c.lineTo(x0 + 44 + (i % 4) * 18, wy); c.stroke();
      }
      // drifting broken ice chunks
      for (let i = 0; i < 34; i++) {
        const fx = ((i * 263 + 40 + Math.sin(t * 0.35 + i * 1.1) * 34 + t * 5) % (WORLD.w + 160) + WORLD.w + 160) % (WORLD.w + 160) - 80;
        const fy = y + 12 + (i % 6) * 15;
        const rx = 24 + (i % 4) * 12, ry = 6 + (i % 2) * 2.5;
        c.fillStyle = i % 3 ? 'rgba(242,251,255,0.85)' : 'rgba(196,230,248,0.8)';
        c.beginPath(); c.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(90,155,200,0.4)';
        c.beginPath(); c.ellipse(fx, fy + ry * 0.6, rx * 0.9, ry * 0.45, 0, 0, Math.PI * 2); c.fill();
      }
    } else if (map.id === 'chander') {
      c.fillStyle = 'rgba(170,180,240,0.16)'; c.fillRect(-260, y, WORLD.w + 520, 4);
      // moon-glint dashes on the dark water
      for (let i = 0; i < 22; i++) {
        const wy = y + 18 + i * 16;
        const off = Math.sin(t * 0.7 + i * 1.3) * 26;
        const x0 = ((i * 331) % (WORLD.w + 200)) + off - 80;
        c.strokeStyle = i % 4 === 0 ? 'rgba(198,206,255,0.25)' : 'rgba(150,164,230,0.13)';
        c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(x0, wy); c.lineTo(x0 + 60 + (i % 3) * 26, wy); c.stroke();
      }
      // cloud-sea billows drifting over the chasm
      for (let i = 0; i < 30; i++) {
        const fx = ((i * 247 + t * (9 + (i % 4) * 5) + Math.sin(t * 0.3 + i) * 30) % (WORLD.w + 440)) - 220;
        const fy = y + 14 + (i % 5) * 28;
        const rx = 130 + (i % 4) * 46;
        c.fillStyle = i % 3 === 0 ? 'rgba(164,176,226,0.16)' : 'rgba(130,142,200,0.12)';
        c.beginPath(); c.ellipse(fx, fy, rx, 20, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(fx + rx * 0.36, fy - 9, rx * 0.56, 15, 0, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = 'rgba(10,13,30,0.21)'; c.fillRect(-260, y + 120, WORLD.w + 520, WORLD.h - y + 60);
    }
  }
  // =====================================================================
  //  World-space scenery behind / in front of the blocks
  // =====================================================================
  const SC_BACK = {}, SC_FRONT = {};

  SC_BACK.dhaka = function (c, map, WORLD, t) {
    // bunting and bulb strings across the gaps between the buildings
    const spans = [
      [70, 82, 143, 151, 0.55],
      [148, 162, 134, 142, 0.6],
      [258, 272, 130, 138, 0.6],
      [338, 350, 139, 147, 0.55],
    ];
    for (let i = 0; i < spans.length; i++) {
      const s = spans[i];
      bunting(c, s[0] * U, s[1] * U, s[2] * U, 20, 28);
      bulbString(c, s[0] * U, s[1] * U, s[3] * U, 22, t);
    }
    // sideways bunting from the tall roofs down toward the street gaps
    bunting(c, 70 * U, 96 * U, 123 * U, 26, 32);
    bunting(c, 238 * U, 272 * U, 107 * U, 30, 32);
    bulbString(c, 142 * U, 174 * U, 104 * U, 30, t);
    bulbString(c, 338 * U, 368 * U, 112 * U, 26, t);
  };

  SC_BACK.sundarbans = function (c, map, WORLD, t) {
    const wy = map.water.y;
    function mangrove(x, topY, baseY, spread, r, seed) {
      // trunk
      c.fillStyle = '#22352a';
      c.beginPath();
      c.moveTo(x - spread * 0.22, baseY);
      c.quadraticCurveTo(x - spread * 0.1, (baseY + topY) / 2, x - 24, topY);
      c.lineTo(x + 24, topY);
      c.quadraticCurveTo(x + spread * 0.12, (baseY + topY) / 2, x + spread * 0.24, baseY);
      c.closePath(); c.fill();
      // bark highlights
      c.strokeStyle = 'rgba(74,104,78,0.5)'; c.lineWidth = 5;
      for (let k = -1; k <= 1; k++) {
        c.beginPath(); c.moveTo(x + k * spread * 0.12, baseY - 12);
        c.quadraticCurveTo(x + k * spread * 0.07, (baseY + topY) / 2, x + k * 14, topY + 10); c.stroke();
      }
      // arching stilt roots at the base
      c.strokeStyle = '#1b2b21'; c.lineWidth = 15; c.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        if (k === 0) continue;
        c.beginPath(); c.moveTo(x + k * 10, (baseY + topY) / 2 + 60);
        c.quadraticCurveTo(x + k * spread * 0.55, baseY - 70, x + k * spread * 0.86, baseY + 16); c.stroke();
      }
      c.lineCap = 'butt';
      // canopy
      const cy = topY - r * 0.35;
      const blobs = [[-r * 0.85, 0.15 * r, 0.72], [-0.3 * r, -0.3 * r, 0.86], [r * 0.45, -0.18 * r, 0.8], [r * 0.95, 0.12 * r, 0.66], [0, 0.26 * r, 0.75]];
      for (const b of blobs) ellipse(c, x + b[0], cy + b[1], r * b[2] * 1.15, r * b[2] * 0.82, '#113a2e');
      for (const b of blobs) ellipse(c, x + b[0] - r * 0.08, cy + b[1] - r * 0.10, r * b[2] * 0.84, r * b[2] * 0.56, '#1a5440');
      for (let k = 0; k < 3; k++) ellipse(c, x - r * 0.34 + k * r * 0.32, cy - r * 0.34 + (k % 2) * r * 0.2, r * 0.3, r * 0.16, 'rgba(66,132,96,0.5)');
      // hanging aerial roots & vines
      c.strokeStyle = '#284634'; c.lineWidth = 4; c.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const rx = x - r * 0.75 + k * r * 0.3, len = 46 + hash2(seed + k, 2.2) * 100;
        const sway = Math.sin(t * 0.9 + k * 1.7 + seed) * 8;
        c.beginPath(); c.moveTo(rx, cy + r * 0.36);
        c.quadraticCurveTo(rx + sway * 0.4 + 8, cy + r * 0.36 + len * 0.5, rx + sway, cy + r * 0.36 + len); c.stroke();
      }
      c.lineCap = 'butt';
    }
    mangrove(26 * U, 100 * U, wy, 3.2 * U, 8 * U, 1.3);
    mangrove(80 * U, 134 * U, wy, 2.4 * U, 5.6 * U, 4.1);
    mangrove(134 * U, 137 * U, 140 * U, 1.6 * U, 3.8 * U, 6.7);
    mangrove(214 * U, 83 * U, 146 * U, 4.2 * U, 11 * U, 2.9);
    mangrove(288 * U, 132 * U, wy, 2.4 * U, 5.6 * U, 8.3);
    mangrove(388 * U, 96 * U, wy, 3.2 * U, 8.5 * U, 5.5);
    // low tide mist
    for (let i = 0; i < 10; i++) {
      const x = ((i * 460 + Math.sin(t * 0.3 + i) * 60 + t * 6) % (WORLD.w + 300)) - 150;
      const y = wy - 12 + (i % 3) * 10;
      c.fillStyle = 'rgba(206,232,214,' + (0.07 + (i % 3) * 0.02) + ')';
      c.beginPath(); c.ellipse(x, y, 180 + (i % 3) * 50, 15, 0, 0, Math.PI * 2); c.fill();
    }
  };

  SC_BACK.haor = function (c, map, WORLD, t) {
    const wy = map.water.y;
    // rows of bamboo fishing stakes standing in the open water
    const clusters = [[27, 94], [342, 412]];
    for (let ci = 0; ci < clusters.length; ci++) {
      const a = clusters[ci][0] * U, b = clusters[ci][1] * U;
      const n = 7;
      for (let i = 0; i < n; i++) {
        const sx = a + (b - a) * (i / (n - 1)) + (hash2(ci * 3 + i, 1.7) - 0.5) * 34;
        const lean = (hash2(ci * 2 + i, 4.1) - 0.5) * 22;
        const len = (7.5 + hash2(ci + i, 2.9) * 5) * U;
        c.strokeStyle = '#2a2118'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(sx, wy + 10); c.lineTo(sx + lean, wy - len); c.stroke();
        c.strokeStyle = '#a3804a'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(sx, wy + 10); c.lineTo(sx + lean, wy - len); c.stroke();
        c.fillStyle = 'rgba(10,30,40,0.35)'; c.fillRect(sx - 8, wy + 12, 22, 4);
        // snow cap on the tip
        c.fillStyle = '#f4fbff'; c.beginPath(); c.arc(sx + lean, wy - len - 3, 8, 0, Math.PI * 2); c.fill();
      }
      // drooping rope between the stake tops
      const topY = wy - 10 * U;
      c.strokeStyle = 'rgba(30,24,20,0.7)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(a, topY); c.quadraticCurveTo((a + b) / 2, topY + 46, b, topY + 6); c.stroke();
      for (let k = 1; k < 8; k++) {
        const tt = k / 8, px = a + (b - a) * tt, py = topY + Math.sin(tt * Math.PI) * 46 + 4;
        c.fillStyle = k % 2 ? '#e76f51' : '#ffd166';
        c.beginPath(); c.moveTo(px - 7, py); c.lineTo(px + 7, py); c.lineTo(px, py + 16); c.closePath(); c.fill();
      }
    }
    // small moored wooden boat
    const bx = 58 * U, by = wy + 6 + Math.sin(t * 1.4) * 4;
    c.fillStyle = '#3e2a1c';
    c.beginPath(); c.moveTo(bx - 92, by - 22); c.lineTo(bx + 96, by - 26); c.quadraticCurveTo(bx + 62, by + 16, bx + 10, by + 16);
    c.quadraticCurveTo(bx - 52, by + 16, bx - 92, by - 22); c.closePath(); c.fill();
    c.fillStyle = '#d9c7a8'; c.fillRect(bx - 86, by - 22, 176, 9);
    c.fillStyle = '#f4fbff'; c.beginPath(); c.ellipse(bx + 40, by - 24, 34, 6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8a5a30'; c.fillRect(bx - 14, by - 44, 10, 24);
    c.strokeStyle = '#1a1220'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(bx + 30, by - 24); c.lineTo(bx + 92, by - 70); c.stroke();
  };

  SC_BACK.chander = function (c, map, WORLD, t) {
    const wy = map.water.y;
    function cliff(x, yBot, w, depth, seed) {
      const bw = w * 0.58, tw = w * 0.9;
      const jx = (hash2(seed, 1.7) - 0.5) * 26;
      c.beginPath();
      c.moveTo(x + (w - tw) / 2, yBot); c.lineTo(x + w - (w - tw) / 2, yBot);
      c.lineTo(x + (w + bw) / 2 + jx, yBot + depth * 0.45);
      c.lineTo(x + (w + bw * 0.7) / 2 + jx, yBot + depth);
      c.lineTo(x + (w - bw * 0.7) / 2 + jx, yBot + depth);
      c.lineTo(x + (w - bw) / 2 + jx, yBot + depth * 0.45);
      c.closePath();
      c.fillStyle = '#181530'; c.fill();
      // facets
      c.fillStyle = 'rgba(60,56,104,0.42)';
      c.beginPath(); c.moveTo(x + 10, yBot); c.lineTo(x + w * 0.34, yBot); c.lineTo(x + w * 0.36 + jx * 0.4, yBot + depth * 0.72); c.lineTo(x + w * 0.22 + jx * 0.4, yBot + depth * 0.48); c.closePath(); c.fill();
      c.fillStyle = 'rgba(6,5,16,0.42)';
      c.beginPath(); c.moveTo(x + w * 0.6, yBot); c.lineTo(x + w - 10, yBot); c.lineTo(x + w * 0.78 + jx * 0.4, yBot + depth * 0.55); c.lineTo(x + w * 0.68 + jx * 0.4, yBot + depth * 0.86); c.closePath(); c.fill();
      // cracks and moonlit left edge
      c.strokeStyle = 'rgba(8,7,20,0.6)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x + w * 0.42, yBot + 6); c.lineTo(x + w * 0.48 + jx * 0.5, yBot + depth * 0.5); c.lineTo(x + w * 0.42 + jx * 0.5, yBot + depth * 0.84); c.stroke();
      c.beginPath(); c.moveTo(x + w * 0.7, yBot + 10); c.lineTo(x + w * 0.64 + jx * 0.5, yBot + depth * 0.45); c.stroke();
      c.strokeStyle = 'rgba(150,146,208,0.25)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x + (w - tw) / 2 + 3, yBot + 4); c.lineTo(x + (w - bw) / 2 + jx + 3, yBot + depth * 0.45); c.lineTo(x + (w - bw * 0.7) / 2 + jx + 3, yBot + depth - 10); c.stroke();
    }
    for (const bl of map.blocks) {
      if (bl.style !== 'plateau' && bl.style !== 'ridge') continue;
      const yBot = bl.y + bl.h - 1;
      cliff(bl.x, yBot, bl.w, Math.max(80, wy + 70 - yBot), bl.x * 0.013 + bl.y * 0.021);
    }
    // lone rock spires at the map edges
    cliff(4 * U, 128 * U, 16 * U, wy + 70 - 128 * U, 3.3);
    cliff(462 * U, 122 * U, 15 * U, wy + 70 - 122 * U, 7.7);
    // low moonlit mist over the chasm
    for (let i = 0; i < 12; i++) {
      const x = ((i * 620 + Math.sin(t * 0.25 + i) * 70 + t * 8) % (WORLD.w + 400)) - 200;
      const y = wy - 10 + (i % 3) * 14;
      c.fillStyle = 'rgba(150,160,222,' + (0.05 + (i % 3) * 0.018) + ')';
      c.beginPath(); c.ellipse(x, y, 210 + (i % 3) * 60, 17, 0, 0, Math.PI * 2); c.fill();
    }
  };

  SC_FRONT.dhaka = function (c, map, WORLD, t) {
    // drifting warm dust motes
    for (let i = 0; i < 26; i++) {
      const bx = hash2(i, 1.1) * WORLD.w, by = (0.28 + hash2(i, 2.3) * 0.68) * WORLD.h;
      const x = bx + Math.sin(t * 0.5 + i * 1.7) * 46 + t * 6 % 80;
      const y = by + Math.cos(t * 0.4 + i * 2.1) * 30;
      const tw = 0.35 + 0.35 * Math.sin(t * 1.6 + i * 2.4);
      if (tw <= 0) continue;
      c.globalAlpha = tw; c.fillStyle = '#ffe6b0';
      c.beginPath(); c.arc(x, y, 2.6 + (i % 3), 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    // marigold petals drifting down
    for (let i = 0; i < 12; i++) {
      const bx = hash2(i, 5.5) * WORLD.w;
      const sp = 24 + (i % 4) * 12;
      const y = ((hash2(i, 3.1) * WORLD.h + t * sp) % (WORLD.h + 40)) - 20;
      const x = bx + Math.sin(t * 1.1 + i * 1.3) * 34;
      c.save(); c.translate(x, y); c.rotate(t * 0.8 + i);
      c.fillStyle = i % 2 ? '#ffb347' : '#ff8a5c';
      c.beginPath(); c.ellipse(0, 0, 7, 3.2, 0, 0, Math.PI * 2); c.fill();
      c.restore();
    }
  };

  SC_FRONT.sundarbans = function (c, map, WORLD, t) {
    // fireflies
    for (let i = 0; i < 64; i++) {
      const bx = hash2(i, 1.7) * WORLD.w, by = (0.1 + hash2(i, 3.3) * 0.84) * WORLD.h;
      const x = bx + Math.sin(t * 0.6 + i * 1.9) * 40 + Math.sin(t * 1.7 + i) * 12;
      const y = by + Math.cos(t * 0.5 + i * 2.7) * 26;
      const tw = Math.max(0, Math.sin(t * 2.1 + i * 1.9));
      if (tw < 0.06) continue;
      c.globalAlpha = tw * 0.26; c.fillStyle = '#fff08a';
      c.beginPath(); c.arc(x, y, 11, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.35 + tw * 0.65; c.fillStyle = '#fff7b8';
      c.beginPath(); c.arc(x, y, 3.4, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    // falling leaves
    for (let i = 0; i < 10; i++) {
      const sx = (hash2(i, 4.1) * WORLD.w + Math.sin(t * 0.9 + i) * 60 + t * 18) % WORLD.w;
      const sy = ((hash2(i, 2.7) * WORLD.h + t * (26 + (i % 3) * 12)) % (WORLD.h + 40)) - 20;
      c.save(); c.translate(sx, sy); c.rotate(t * 1.4 + i * 2);
      c.fillStyle = i % 3 ? '#4f9a52' : '#c9a23a';
      c.beginPath(); c.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(20,40,24,0.6)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.stroke();
      c.restore();
    }
  };

  SC_FRONT.haor = function (c, map, WORLD, t) {
    // larger near snowflakes drifting through the world
    for (let i = 0; i < 46; i++) {
      const sp = 34 + (i % 5) * 16;
      const sx = ((hash2(i, 1.9) * WORLD.w + Math.sin(t * 0.7 + i) * 42 + t * 12) % (WORLD.w + 40) + WORLD.w + 40) % (WORLD.w + 40) - 20;
      const sy = ((hash2(i, 3.7) * WORLD.h + t * sp) % (WORLD.h + 40)) - 20;
      c.globalAlpha = 0.4 + 0.35 * hash2(i, 4.6);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(sx, sy, 2.4 + (i % 4) * 1.1, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    // icy glints near the ice floes
    for (let i = 0; i < 22; i++) {
      const gx = hash2(i, 7.1) * WORLD.w, gy = (0.25 + hash2(i, 8.3) * 0.72) * WORLD.h;
      const tw = Math.sin(t * 2.2 + i * 1.8);
      if (tw < 0.55) continue;
      c.globalAlpha = (tw - 0.55) * 1.6;
      c.strokeStyle = '#f4fdff'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(gx - 6, gy); c.lineTo(gx + 6, gy); c.moveTo(gx, gy - 6); c.lineTo(gx, gy + 6); c.stroke();
    }
    c.globalAlpha = 1;
  };

  SC_FRONT.chander = function (c, map, WORLD, t) {
    const wy = map.water.y;
    // low drifting mist wisps
    for (let i = 0; i < 9; i++) {
      const x = ((i * 760 + Math.sin(t * 0.3 + i * 1.4) * 90 + t * 10) % (WORLD.w + 360)) - 180;
      const y = wy - 40 + (i % 4) * 24;
      c.fillStyle = 'rgba(176,186,238,' + (0.06 + (i % 3) * 0.02) + ')';
      c.beginPath(); c.ellipse(x, y, 150 + (i % 3) * 46, 14, 0, 0, Math.PI * 2); c.fill();
    }
    // floating moonlit motes
    for (let i = 0; i < 38; i++) {
      const bx = hash2(i, 1.3) * WORLD.w, by = (0.18 + hash2(i, 2.9) * 0.74) * WORLD.h;
      const x = bx + Math.sin(t * 0.4 + i * 1.6) * 44;
      const y = by - ((t * (7 + (i % 4) * 4)) % 160) + 60 + Math.cos(t * 0.5 + i) * 16;
      const tw = 0.25 + 0.45 * Math.sin(t * 1.8 + i * 2.2);
      if (tw <= 0) continue;
      c.globalAlpha = tw; c.fillStyle = i % 4 === 0 ? '#ffe9c4' : '#cfd8ff';
      c.beginPath(); c.arc(x, y, 2.2 + (i % 3) * 0.9, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
  };

  function sceneryBack(c, map, WORLD, t) {
    curMap = map;
    const f = SC_BACK[map.id];
    if (f) f(c, map, WORLD, t == null ? 0 : t);
  }
  function sceneryFront(c, map, WORLD, t) {
    curMap = map;
    const f = SC_FRONT[map.id];
    if (f) f(c, map, WORLD, t == null ? 0 : t);
  }
  // =====================================================================
  //  Gadgets: jump pads and ziplines with support masts
  // =====================================================================
  const MAST_COL = { dhaka: '#7a5236', sundarbans: '#8a6a3c', haor: '#a87d40', chander: '#5c5884' };

  function zipSupport(map, x, y) {
    let best = null, bestD = Infinity;
    const maxDrop = 14 * U;
    for (const b of map.blocks) {
      if (x < b.x - 6 || x > b.x + b.w + 6) continue;
      const d = b.y - y;
      if (d < -12 || d > maxDrop) continue;
      if (Math.abs(d) < Math.abs(bestD)) { bestD = d; best = b; }
    }
    return best;
  }

  function drawMast(c, x, y, sup, col) {
    const baseY = sup ? sup.y + 2 : y + 44;
    const topY = y - 26;
    if (baseY <= topY + 12) {
      c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.5;
      rr(c, x - 8, y - 22, 16, 24, 4); c.fill(); c.stroke();
      return;
    }
    c.lineCap = 'round';
    // diagonal brace + pole with ink edge
    c.strokeStyle = INK; c.lineWidth = 8;
    c.beginPath(); c.moveTo(x, topY + 18); c.lineTo(x + 24, baseY - 2); c.stroke();
    c.strokeStyle = col; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x, topY + 18); c.lineTo(x + 24, baseY - 2); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 11;
    c.beginPath(); c.moveTo(x, baseY); c.lineTo(x, topY); c.stroke();
    c.strokeStyle = col; c.lineWidth = 6.5;
    c.beginPath(); c.moveTo(x, baseY - 2); c.lineTo(x, topY + 2); c.stroke();
    c.lineCap = 'butt';
    // crossbar
    c.strokeStyle = INK; c.lineWidth = 8;
    c.beginPath(); c.moveTo(x - 15, topY + 13); c.lineTo(x + 15, topY + 13); c.stroke();
    c.strokeStyle = col; c.lineWidth = 4.5;
    c.beginPath(); c.moveTo(x - 15, topY + 13); c.lineTo(x + 15, topY + 13); c.stroke();
    // base plate
    c.fillStyle = '#3a2a22'; c.strokeStyle = INK; c.lineWidth = 2.5;
    rr(c, x - 16, baseY - 6, 32, 9, 4); c.fill(); c.stroke();
    // rope wraps
    c.strokeStyle = '#d9c48a'; c.lineWidth = 2.5;
    for (let k = 1; k <= 3; k++) {
      const wy = topY + 13 + k * ((baseY - topY - 22) / 4);
      c.beginPath(); c.moveTo(x - 5, wy); c.lineTo(x + 5, wy); c.stroke();
    }
  }

  function drawZip(c, z, map, t, col) {
    const s1 = zipSupport(map, z.x1, z.y1), s2 = zipSupport(map, z.x2, z.y2);
    drawMast(c, z.x1, z.y1, s1, col);
    drawMast(c, z.x2, z.y2, s2, col);
    // rope
    c.strokeStyle = INK; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(z.x1, z.y1); c.lineTo(z.x2, z.y2); c.stroke();
    c.strokeStyle = col; c.lineWidth = 4.5;
    c.beginPath(); c.moveTo(z.x1, z.y1); c.lineTo(z.x2, z.y2); c.stroke();
    // golden slide highlight dashes drifting downhill
    c.strokeStyle = '#ffe066'; c.lineWidth = 3.5;
    c.setLineDash([16, 18]); c.lineDashOffset = -((t * 100) % 34);
    c.beginPath(); c.moveTo(z.x1, z.y1); c.lineTo(z.x2, z.y2); c.stroke();
    c.setLineDash([]); c.lineDashOffset = 0; c.lineCap = 'butt';
    // end pulleys
    for (const p of [[z.x1, z.y1], [z.x2, z.y2]]) {
      c.fillStyle = '#2a1c13'; c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.arc(p[0], p[1], 10, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(p[0], p[1], 6, 0, Math.PI * 2); c.fill();
      c.fillStyle = INK; c.beginPath(); c.arc(p[0], p[1], 2.2, 0, Math.PI * 2); c.fill();
    }
    // arrow head showing the downhill slide direction
    const ax = z.x2 - z.ux * 52, ay = z.y2 - z.uy * 52;
    c.save(); c.translate(ax, ay); c.rotate(Math.atan2(z.uy, z.ux));
    c.fillStyle = '#ffe066'; c.strokeStyle = INK; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(13, 0); c.lineTo(-6, -10); c.lineTo(-2, 0); c.lineTo(-6, 10); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  function drawPad(c, pd, t) {
    const wob = Math.sin(t * 4 + pd.x * 0.01);
    // shadow and little feet
    ellipse(c, pd.x, pd.y + 3, 46, 8, 'rgba(0,0,0,0.25)');
    c.fillStyle = '#3a2a3a'; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';
    for (const dx of [-30, 30]) { rr(c, pd.x + dx - 6, pd.y - 8, 12, 10, 3); c.fill(); c.stroke(); }
    // pink tarp cushion
    ellipse(c, pd.x, pd.y - 5, 45, 13, '#c2187a');
    ellipse(c, pd.x, pd.y - 8 - wob, 42, 11, '#ff3fa4');
    ellipse(c, pd.x - 9, pd.y - 12 - wob, 24, 4, 'rgba(255,255,255,0.28)');
    // yellow hazard stripes
    c.fillStyle = '#ffd23f';
    for (let k = -2; k <= 2; k++) {
      c.save(); c.translate(pd.x + k * 15, pd.y - 8 - wob); c.rotate(-0.1);
      c.fillRect(-4, -8 + Math.abs(k) * 2.5, 7, 15); c.restore();
    }
    c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.ellipse(pd.x, pd.y - 5, 45, 13, 0, 0, Math.PI * 2); c.stroke();
    // bobbing up arrow
    const bob = Math.abs(Math.sin(t * 4.5 + pd.x * 0.013)) * 12;
    const ay = pd.y - 40 - bob;
    c.fillStyle = 'rgba(255,93,143,0.22)';
    c.beginPath(); c.arc(pd.x, ay, 27, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ff5d8f'; c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(pd.x, ay - 20); c.lineTo(pd.x + 17, ay + 2); c.lineTo(pd.x + 6, ay + 2);
    c.lineTo(pd.x + 6, ay + 16); c.lineTo(pd.x - 6, ay + 16); c.lineTo(pd.x - 6, ay + 2); c.lineTo(pd.x - 17, ay + 2);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffe66d'; c.fillRect(pd.x - 3, ay + 4, 6, 8);
  }

  function gadgets(c, map, t) {
    curMap = map;
    t = t || 0;
    const col = MAST_COL[map.id] || '#8a6238';
    if (map.zips) for (const z of map.zips) drawZip(c, z, map, t, col);
    if (map.pads) for (const pd of map.pads) drawPad(c, pd, t);
  }

  function background(c, map, cx, cy, vw, vh, t) {
    curMap = map;
    const f = BG[map.id];
    if (f) { f(c, map, cx, cy, vw || VW, vh || VH, t || 0); return; }
    c.fillStyle = skyGradient(c, ['#1d355f', '#4f7aa6', '#a8c9e0', '#f4e9cf']);
    c.fillRect(0, 0, VW, VH);
  }

  // =====================================================================
  //  Menu card thumbnail: the whole map scaled down with its own art
  // =====================================================================
  function thumbnail(c, m, W, H) {
    curMap = m;
    const stops = (m.bg && m.bg.stops) || ['#1d355f', '#4f7aa6', '#a8c9e0'];
    const g = c.createLinearGradient(0, 0, 0, H);
    for (let i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (m.id === 'dhaka') {
      const rg = c.createRadialGradient(W * 0.8, H * 0.34, 4, W * 0.8, H * 0.34, H * 0.6);
      rg.addColorStop(0, 'rgba(255,238,180,0.95)'); rg.addColorStop(0.4, 'rgba(255,170,95,0.45)'); rg.addColorStop(1, 'rgba(255,140,80,0)');
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(W * 0.8, H * 0.34, H * 0.11, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,150,92,0.5)';
      c.fillRect(W * 0.8 - H * 0.11, H * 0.34 + H * 0.03, H * 0.22, H * 0.014);
      c.fillRect(W * 0.8 - H * 0.11, H * 0.34 + H * 0.065, H * 0.22, H * 0.02);
    } else if (m.id === 'sundarbans') {
      c.fillStyle = 'rgba(255,244,205,0.6)'; c.beginPath(); c.arc(W * 0.54, H * 0.3, H * 0.1, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 6; i++) {
        c.fillStyle = 'rgba(13,49,45,0.85)';
        c.beginPath(); c.arc(i * W / 5 - 20 + (i % 2) * 30, H * (0.52 + (i % 3) * 0.05), H * (0.15 + (i % 3) * 0.04), 0, Math.PI * 2); c.fill();
      }
    } else if (m.id === 'haor') {
      c.fillStyle = '#fff6de'; c.beginPath(); c.arc(W * 0.5, H * 0.24, H * 0.09, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#8cafd0';
      c.beginPath(); c.moveTo(0, H * 0.52); c.lineTo(W * 0.14, H * 0.34); c.lineTo(W * 0.3, H * 0.5);
      c.lineTo(W * 0.62, H * 0.28); c.lineTo(W * 0.84, H * 0.48); c.lineTo(W, H * 0.36); c.lineTo(W, H * 0.62); c.lineTo(0, H * 0.62); c.closePath(); c.fill();
      c.fillStyle = '#f4fbff';
      c.beginPath(); c.moveTo(W * 0.14, H * 0.34); c.lineTo(W * 0.2, H * 0.41); c.lineTo(W * 0.15, H * 0.43); c.lineTo(W * 0.1, H * 0.39); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(W * 0.62, H * 0.28); c.lineTo(W * 0.69, H * 0.36); c.lineTo(W * 0.63, H * 0.39); c.lineTo(W * 0.57, H * 0.35); c.closePath(); c.fill();
    } else if (m.id === 'chander') {
      for (let i = 0; i < 28; i++) {
        c.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.5 * hash2(i, 4.2)).toFixed(2) + ')';
        c.beginPath(); c.arc(hash2(i, 1.2) * W, hash2(i, 2.4) * H * 0.6, 0.8 + hash2(i, 3.3) * 1.2, 0, Math.PI * 2); c.fill();
      }
      const rg = c.createRadialGradient(W * 0.8, H * 0.24, 4, W * 0.8, H * 0.24, H * 0.44);
      rg.addColorStop(0, 'rgba(214,218,255,0.5)'); rg.addColorStop(1, 'rgba(140,150,230,0)');
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
      c.fillStyle = '#f3eeda'; c.beginPath(); c.arc(W * 0.8, H * 0.24, H * 0.12, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(140,138,168,0.4)';
      c.beginPath(); c.arc(W * 0.8 - H * 0.035, H * 0.24 - H * 0.02, H * 0.026, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(W * 0.8 + H * 0.045, H * 0.24 + H * 0.035, H * 0.034, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(W * 0.8 + H * 0.015, H * 0.24 - H * 0.05, H * 0.018, 0, Math.PI * 2); c.fill();
    }
    // fit the whole world into the card and draw the real map art small
    const sc = Math.min(W / m.w, (H * 0.9) / m.h);
    const ox = (W - m.w * sc) / 2, oy = (H - m.h * sc) / 2 + H * 0.03;
    c.save();
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    c.translate(ox, oy); c.scale(sc, sc);
    if (m.water) water(c, m, m, 0.6);
    sceneryBack(c, m, m, 0.6);
    for (const bl of m.blocks) block(c, bl, 0.6);
    gadgets(c, m, 0.6);
    sceneryFront(c, m, m, 0.6);
    c.restore();
    // vignette + ink frame
    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.7);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,6,20,0.34)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#0b2a24'; c.lineWidth = 5; c.strokeRect(2.5, 2.5, W - 5, H - 5);
  }

  return { block, background, water, sceneryBack, sceneryFront, gadgets, thumbnail };
})();
