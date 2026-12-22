/* A small, independent movement practice room. No match state is changed. */
(function (root) {
  'use strict';
  const KEY = 'gulimar_movement_practice_v1';
  const steps = [
    ['চলা শেখো', 'A / D বা ← / → চাপো। ফোনে বাঁ ও ডান বাটন ধরে রাখো। দুই দিকেই একটু করে চলো।'],
    ['জাম্প প্যাড', 'হলুদ প্যাডের ওপর দিয়ে হাঁটো। প্যাড তোমাকে উপরে তুলে দেবে।'],
    ['উপরে ওঠো', 'W / Space / ↑ ধরে জেট চালাও। ফোনে উপরে বাটন ধরে রাখো।'],
    ['ছাদে নামো', 'ডানের উঁচু ছাদে ওঠো। জেট ছেড়ে দিলে নিচে নামবে। ছাদের চিহ্নে পৌঁছাও।']
  ];
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function createRoom() {
    return {x:100, y:250, vy:0, fuel:1, grounded:true, padCooldown:0};
  }
  // Coordinates describe the practice room in canvas units. y is the player's feet.
  function advance(p, input, dt) {
    dt = clamp(dt, 0, 0.04);
    const oldY = p.y;
    p.x = clamp(p.x + clamp(input.move || 0, -1, 1) * 190 * dt, 14, 786);
    p.padCooldown = Math.max(0, p.padCooldown - dt);
    if (p.grounded && p.x >= 340 && p.x <= 397 && p.padCooldown === 0) {
      p.vy = -420; p.grounded = false; p.padCooldown = 0.7;
    }
    const thrust = !!input.jet && p.fuel > 0;
    if (thrust) { p.vy = Math.max(-220, p.vy - 760 * dt); p.fuel = Math.max(0, p.fuel - dt * .48); }
    else p.vy = Math.min(360, p.vy + 650 * dt);
    p.y += p.vy * dt;
    p.grounded = false;
    // Land on the roof when descending across its top.
    const surface = p.x >= 565 && p.x <= 765 && oldY <= 155 && p.y >= 155 ? 155 : 250;
    if (p.y >= surface && p.vy >= 0) { p.y = surface; p.vy = 0; p.grounded = true; }
    if (p.grounded && !thrust) p.fuel = Math.min(1, p.fuel + dt * .8);
    return thrust;
  }
  function load(storage) {
    try {
      const data = JSON.parse(storage.getItem(KEY) || '{}');
      return {step: Number.isInteger(data.step) ? clamp(data.step, 0, steps.length) : 0, dismissed: data.dismissed === true};
    } catch (_) { return {step:0, dismissed:false}; }
  }
  function save(storage, data) { try { storage.setItem(KEY, JSON.stringify(data)); } catch (_) {} }
  const core = {createRoom, advance, load, save, steps};
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;

  const storage = {getItem:k => root.localStorage.getItem(k), setItem:(k,v) => root.localStorage.setItem(k,v)};
  const progress = load(storage);
  const persist = () => save(storage, progress);
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  let panel, raf = 0, last = 0, room, held = new Set(), touch = new Map(), left = false, right = false;
  let returnFocus, jetHeight = 0, moveOrigin = 100, focusTarget;
  function close() {
    if (!panel) return;
    cancelAnimationFrame(raf); panel.remove(); panel = null;
    held.clear(); touch.clear(); last = 0;
    document.body.classList.remove('practice-open');
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
  }
  function dismiss() { progress.dismissed = true; persist(); close(); }
  function draw() {
    const canvas = panel.querySelector('canvas'), c = canvas.getContext('2d');
    const r = room;
    c.fillStyle = '#f8d598'; c.fillRect(0,0,800,300);
    c.fillStyle = '#f9e6ae'; c.beginPath(); c.arc(685,55,33,0,Math.PI*2); c.fill();
    c.fillStyle = '#c98b73';
    for (let i=0;i<12;i++) { const h=28+(i*31%65); c.fillRect(i*72,250-h,54,h); }
    c.fillStyle = '#785365'; c.fillRect(0,250,800,50); c.fillRect(565,155,200,95);
    c.fillStyle = '#f4b759'; c.fillRect(0,246,800,5); c.fillRect(565,151,200,5);
    c.fillStyle = '#f9d367'; c.fillRect(340,239,57,11);
    c.fillStyle = '#624036';
    for (let x=345;x<390;x+=14) { c.beginPath(); c.moveTo(x,247); c.lineTo(x+6,240); c.lineTo(x+12,247); c.fill(); }
    c.fillStyle = '#e3b58b';
    for (let x=580;x<750;x+=32) { c.fillRect(x,175,17,25); c.fillRect(x,211,17,20); }
    c.strokeStyle = '#ffe9a1'; c.lineWidth = 3;
    c.strokeRect(670,139,58,12);
    c.fillStyle = '#233d37'; c.beginPath(); c.arc(r.x,r.y-24,12,0,Math.PI*2); c.fill();
    c.fillStyle = '#e45644'; c.fillRect(r.x-10,r.y-15,20,11);
    c.fillStyle = '#233d37'; c.fillRect(r.x-9,r.y-4,7,4); c.fillRect(r.x+2,r.y-4,7,4);
    c.fillStyle = '#ffe3aa'; c.beginPath(); c.arc(r.x+2,r.y-24,7,0,Math.PI*2); c.fill();
    c.fillStyle = '#294a3e'; c.fillRect(12,12,124,10);
    c.fillStyle = '#73c995'; c.fillRect(12,12,124*r.fuel,10);
  }
  function renderStep() {
    const n = progress.step;
    const title = panel.querySelector('h2'), desc = panel.querySelector('.practice-desc');
    const controls = panel.querySelector('.practice-controls');
    panel.querySelector('.practice-count').textContent = n === steps.length ? 'সম্পন্ন' : 'ধাপ ' + bn(n+1) + ' / ' + bn(steps.length);
    title.textContent = n === steps.length ? 'অনুশীলন শেষ!' : steps[n][0];
    desc.textContent = n === steps.length ? 'এখন খেলতে প্রস্তুত। চাইলে আবার অনুশীলন করতে পারো।' : steps[n][1];
    controls.hidden = n === steps.length;
    panel.querySelector('.practice-replay').hidden = n !== steps.length;
    panel.querySelector('.practice-done').hidden = n !== steps.length;
    panel.querySelector('.practice-skip').textContent = n === steps.length ? 'বন্ধ করো' : 'স্কিপ করো';
    left = right = false; jetHeight = 0; moveOrigin = room.x;
  }
  function next() { progress.step++; progress.dismissed = true; persist(); renderStep(); }
  function frame(t) {
    if (!panel) return;
    const dt = last ? clamp((t-last)/1000,0,.04) : 0; last = t;
    const codes = [...touch.values()];
    const l = held.has('KeyA') || held.has('ArrowLeft') || codes.includes('left');
    const r = held.has('KeyD') || held.has('ArrowRight') || codes.includes('right');
    const jet = held.has('KeyW') || held.has('Space') || held.has('ArrowUp') || codes.includes('jet');
    if (progress.step < steps.length) {
      const thrust = advance(room, {move:Number(r)-Number(l),jet}, dt);
      if (progress.step === 0) {
        left ||= room.x < moveOrigin-15; right ||= room.x > moveOrigin+15;
        if (left && right) next();
      } else if (progress.step === 1 && room.padCooldown > 0) next();
      else if (progress.step === 2) {
        if (thrust && room.y < 185) jetHeight += dt;
        if (jetHeight > .12) next();
      } else if (progress.step === 3 && room.grounded && room.y === 155 && room.x >= 670) next();
    }
    draw();
    if (progress.step < steps.length) raf = requestAnimationFrame(frame);
  }
  function open() {
    if (panel) return;
    returnFocus = document.activeElement;
    panel = document.createElement('div'); panel.className = 'practice-panel';
    panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true'); panel.setAttribute('aria-label','চলার অনুশীলন');
    panel.tabIndex = -1;
    panel.innerHTML = `<div class="practice-card">
      <div class="practice-count" aria-live="polite"></div><h2></h2><p class="practice-desc"></p>
      <canvas width="800" height="300" aria-label="অনুশীলনের ঘর"></canvas>
      <div class="practice-controls"><button type="button" data-input="left">← বাঁ</button>
      <button type="button" data-input="right">ডান →</button><button type="button" data-input="jet">↑ উপরে</button></div>
      <div class="practice-actions"><button type="button" class="practice-skip"></button>
      <button type="button" class="practice-replay" hidden>আবার করো</button>
      <button type="button" class="practice-done" hidden>মেনুতে যাও</button></div></div>`;
    document.body.append(panel); document.body.classList.add('practice-open');
    room = createRoom(); held.clear(); touch.clear(); last = 0;
    panel.querySelectorAll('[data-input]').forEach(b => {
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); b.setPointerCapture(e.pointerId); touch.set(e.pointerId,b.dataset.input);
      });
      for (const event of ['pointerup','pointercancel','lostpointercapture'])
        b.addEventListener(event, e => touch.delete(e.pointerId));
    });
    panel.querySelector('.practice-skip').onclick = dismiss;
    panel.querySelector('.practice-done').onclick = close;
    panel.querySelector('.practice-replay').onclick = () => {
      progress.step = 0; persist(); room = createRoom(); last = 0;
      renderStep(); panel.focus(); raf = requestAnimationFrame(frame);
    };
    renderStep(); panel.focus();
    if (progress.step < steps.length) raf = requestAnimationFrame(frame); else draw();
  }
  const valid = new Set(['KeyA','KeyD','ArrowLeft','ArrowRight','KeyW','Space','ArrowUp']);
  root.addEventListener('keydown', e => {
    if (!panel) return;
    if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); dismiss(); return; }
    if (e.code === 'Tab') {
      const buttons = [...panel.querySelectorAll('button')].filter(b => !b.hidden && !b.parentElement.hidden);
      if (e.shiftKey && document.activeElement === buttons[0]) { e.preventDefault(); buttons.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === buttons.at(-1)) { e.preventDefault(); buttons[0].focus(); }
      e.stopImmediatePropagation(); return;
    }
    if (valid.has(e.code) && !(e.code === 'Space' && e.target.tagName === 'BUTTON')) {
      e.preventDefault(); e.stopImmediatePropagation(); held.add(e.code);
    }
  }, true);
  root.addEventListener('keyup', e => { held.delete(e.code); }, true);
  root.addEventListener('blur', () => { held.clear(); touch.clear(); });
  root.GuliPractice = {open, showPrompt:() => !progress.dismissed && progress.step < steps.length,
    dismissPrompt:() => { progress.dismissed = true; persist(); }};
})(globalThis);
