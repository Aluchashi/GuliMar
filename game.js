/* Guli Mar — a desi 2D jetpack shooter (Mini Militia style). Vanilla JS + Canvas. */
(() => {
  'use strict';

  // ---------- Setup ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const VIEW_W = 1280, VIEW_H = 720;
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  const WORLD = { w: 2600, h: 1300 };
  const GRAVITY = 1900;
  const MOVE_ACCEL = 2800, MOVE_MAX = 330;
  const JET_ACCEL = 4200, JET_MAX_RISE = 420;
  const FUEL_MAX = 100, FUEL_BURN = 34, FUEL_REGEN = 22, FUEL_REGEN_DELAY = 0.35;
  const EW = 30, EH = 46;
  const MATCH_TIME = 300;
  const RESPAWN_TIME = 2.5;
  const PICKUP_RESPAWN = 14;
  const KIT_RESPAWN = 20;
  const GRENADE_MAX = 2;
  const MELEE_CD = 0.55;
  const MELEE_RANGE = 86;

  const IS_TOUCH = location.search.indexOf('touch') !== -1 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  if (IS_TOUCH) document.body.classList.add('touch');

  // ---------- Player profile / settings (saved in localStorage) ----------
  const Settings = { nick: '', skin: 'rickshaw', bots: 3, muted: false, sens: 1 };
  try { Object.assign(Settings, JSON.parse(localStorage.getItem('gulimar_profile') || '{}')); } catch (err) { /* ignore */ }
  Settings.sens = Math.max(0.5, Math.min(2, Number(Settings.sens) || 1));
  Settings.bots = Math.max(2, Math.min(4, Math.round(Number(Settings.bots) || 3)));
  Settings.muted = !!Settings.muted;
  function saveProfile() {
    try { localStorage.setItem('gulimar_profile', JSON.stringify(Settings)); } catch (err) { /* ignore */ }
  }

  const SKINS = [
    { id: 'rickshaw', name: 'রিকশাওয়ালা', color: '#ffc93c' },
    { id: 'jele',     name: 'জেলে',       color: '#1fa9e0' },
    { id: 'krishok',  name: 'কৃষক',       color: '#0b8f6a' },
    { id: 'chhatro',  name: 'ছাত্র',       color: '#ff5d8f' },
    { id: 'captain',  name: 'ক্যাপ্টেন',   color: '#f42a41' },
  ];

  // ---------- Weapons ----------
  // mag = ekbar reload-e koto guli, reserve = reload-er jonno baki guli (Infinity = shesh hoy na)
  const WEAPONS = {
    gulel:    { name: 'গুলেল',    dmg: 16, cooldown: 0.22, speed: 1250, spread: 0.03,  pellets: 1, mag: 12, reload: 0.9, reserve: Infinity, auto: true,  kick: 0,   color: '#ffc93c', kind: 'pistol',  snd: 'pistol' },
    taktak:   { name: 'ট্যাক ট্যাক',  dmg: 13, cooldown: 0.11, speed: 1500, spread: 0.05,  pellets: 1, mag: 30, reload: 1.5, reserve: 90,       auto: true,  kick: 15,  color: '#1fa9e0', kind: 'rifle',   snd: 'rifle' },
    dhishum:  { name: 'ধিশুম',  dmg: 11, cooldown: 0.8,  speed: 1150, spread: 0.22,  pellets: 7, mag: 6,  reload: 1.9, reserve: 18,       auto: false, kick: 300, color: '#ff7b3d', kind: 'shotgun', snd: 'shotgun' },
    nishana:  { name: 'নিশানা',  dmg: 65, cooldown: 1.3,  speed: 2400, spread: 0.004, pellets: 1, mag: 4,  reload: 2.2, reserve: 8,        auto: false, kick: 150, color: '#ff5d8f', kind: 'sniper',  snd: 'sniper' },
    bajrapat: { name: 'বজ্রপাত', dmg: 70, cooldown: 1.4,  speed: 800,  spread: 0.01,  pellets: 1, mag: 2,  reload: 2.4, reserve: 4,        auto: false, kick: 320, color: '#f42a41', kind: 'rocket',  snd: 'rocket' },
  };

  const PICKUP_WEAPONS = ['taktak', 'dhishum', 'nishana', 'bajrapat'];
  const BOT_WEAPONS = ['taktak', 'dhishum', 'nishana', 'taktak', 'dhishum', 'bajrapat'];

  const KILL_LINES = {
    gulel:    ['গুলেল ঠিক ঠিক!', 'ছোট গুলি!'],
    taktak:   ['ট্যাক ট্যাক ট্যাক!', 'একদম ট্যাক!'],
    dhishum:  ['ধিশুম!', 'ধিশুম খেয়ে দেখ!'],
    nishana:  ['নিশানা একদম!', 'এক গুলি, এক শেষ!'],
    bajrapat: ['বজ্রপাত!', 'উড়ে গেল!'],
    bomaa:    ['বোমা ফাটল!', 'ধুম!'],
    lathi:    ['লাঠির বাড়ি!', 'ঝাড়ু দিয়ে ঠিক!'],
    water:    ['জলে পড়ল!', 'স্রোতে ভেসে গেল!'],
  };

  // ---------- Map data ----------
  const WORLD_H = 1300;

  // Dhaka-r Chhad
  const DHAKA = {
    id: 'dhaka',
    name: 'ঢাকার ছাদ',
    sub: 'গোধূলির আলো, টিনের শেড, ছাদ থেকে ছাদ',
    desc: 'ঢাকার ছাদ: গোধূলির আলো, টিনের শেড, পানির ট্যাংক, টিভি অ্যান্টেনা, ঝুলন্ত তার, আর নিচে রিকশা। ছাদ থেকে ছাদ লাফিয়ে লড়াই।',
    bg: { stops: ['#2a1a4a', '#a8403f', '#f08a3c', '#ffd27a'], sun: [0.66, 0.55, 160], skyline: 'city', haze: 'rgba(255,150,80,0.18)' },
    water: null,
    blocks: [
      { x: 0,    y: 1180, w: WORLD.w, h: 120, style: 'road' },
      { x: 80,   y: 820,  w: 420, h: 360, style: 'roof', tank: true, antenna: true },
      { x: 680,  y: 960,  w: 360, h: 220, style: 'tin' },
      { x: 1200, y: 760,  w: 480, h: 420, style: 'roof', tank: true, flag: true },
      { x: 1860, y: 900,  w: 380, h: 280, style: 'roof', billboard: true },
      { x: 520,  y: 660,  w: 190, h: 18,  style: 'plank' },
      { x: 1060, y: 640,  w: 170, h: 18,  style: 'plank' },
      { x: 1720, y: 680,  w: 180, h: 18,  style: 'plank' },
      { x: 420,  y: 520,  w: 160, h: 18,  style: 'plank' },
      { x: 2060, y: 600,  w: 150, h: 18,  style: 'plank' },
      { x: 1430, y: 470,  w: 180, h: 18,  style: 'plank' },
    ],
    spawns: [
      { x: 290,  y: 797 }, { x: 860,  y: 937 }, { x: 1440, y: 737 }, { x: 2050, y: 877 },
      { x: 600,  y: 1157 }, { x: 1120, y: 1157 }, { x: 1760, y: 1157 }, { x: 2450, y: 1157 },
    ],
    pickups: [
      { x: 615,  y: 640 }, { x: 1145, y: 620 }, { x: 1810, y: 660 }, { x: 500,  y: 500 },
      { x: 2135, y: 580 }, { x: 1520, y: 450 }, { x: 1130, y: 1150 }, { x: 2400, y: 1150 },
    ],
    kits: [{ x: 960, y: 936 }, { x: 1980, y: 876 }],
    wires: [
      { x1: 100,  y1: 520, x2: 900,  y2: 580, sag: 70 },
      { x1: 900,  y1: 580, x2: 1700, y2: 480, sag: 90 },
      { x1: 1700, y1: 480, x2: 2560, y2: 560, sag: 60 },
    ],
    rickshaw: { x: 2350, y: 1180 },
  };

  // Sundarbans
  const SUNDARBANS = {
    id: 'sundarbans',
    name: 'সুন্দরবন',
    sub: 'কুয়াশা, গাছের ডাল, কালো পানি',
    desc: 'সুন্দরবন: কুয়াশায় ঢাকা জঙ্গল, কাদার মতো প্ল্যাটফর্ম, গাছের ডাল, আর নিচে কালো পানি। পড়ে গেলে জলেই সব শেষ।',
    bg: { stops: ['#0f2e2b', '#1f5c4d', '#7fb38b', '#dbe7c6'], sun: [0.7, 0.45, 210], skyline: 'trees', haze: 'rgba(200,230,190,0.22)' },
    water: { y: 1060 },
    blocks: [
      { x: 0,    y: 1060, w: 420, h: 240, style: 'mud' },
      { x: 880,  y: 1060, w: 400, h: 240, style: 'mud' },
      { x: 1880, y: 1060, w: 720, h: 240, style: 'mud' },
      { x: 650,  y: 430,  w: 46,  h: 650, style: 'trunk', canopy: true },
      { x: 1560, y: 370,  w: 46,  h: 720, style: 'trunk', canopy: true },
      { x: 2300, y: 480,  w: 46,  h: 600, style: 'trunk', canopy: true },
      { x: 420,  y: 900,  w: 260, h: 18, style: 'branch' },
      { x: 300,  y: 700,  w: 280, h: 18, style: 'branch' },
      { x: 760,  y: 660,  w: 260, h: 18, style: 'branch' },
      { x: 1040, y: 520,  w: 300, h: 18, style: 'branch' },
      { x: 1300, y: 860,  w: 300, h: 18, style: 'branch' },
      { x: 1700, y: 700,  w: 280, h: 18, style: 'branch' },
      { x: 1900, y: 840,  w: 280, h: 18, style: 'branch' },
      { x: 1980, y: 560,  w: 300, h: 18, style: 'branch' },
      { x: 2400, y: 760,  w: 180, h: 18, style: 'branch' },
      { x: 560,  y: 250,  w: 250, h: 18, style: 'branch' },
    ],
    spawns: [
      { x: 200,  y: 1037 }, { x: 1080, y: 1037 }, { x: 2100, y: 1037 }, { x: 1450, y: 837 },
      { x: 880,  y: 637 },  { x: 1180, y: 497 },  { x: 1840, y: 677 },  { x: 2120, y: 537 },
    ],
    pickups: [
      { x: 550,  y: 880 },  { x: 880,  y: 640 },  { x: 1190, y: 500 }, { x: 1450, y: 840 },
      { x: 1840, y: 680 },  { x: 2130, y: 540 },  { x: 1000, y: 1040 }, { x: 2460, y: 1040 },
    ],
    kits: [{ x: 300, y: 1040 }, { x: 1420, y: 840 }],
    wires: [],
  };

  // Sadarghat-er Launch
  const LAUNCH = {
    id: 'launch',
    name: 'সদরঘাটের লঞ্চ',
    sub: 'তিনতলা লঞ্চ, পতাকা, দুই পাশে নৌকা',
    desc: 'সদরঘাটের লঞ্চ: বড় তিনতলা লঞ্চ, উপরে দেশের পতাকা, দুই পাশে ছোট নৌকা। পড়ে গেলে নদীর পানি।',
    bg: { stops: ['#1b1446', '#5b2a6e', '#d9556a', '#f9b36b'], sun: [0.5, 0.6, 170], skyline: 'far', haze: 'rgba(255,140,110,0.16)' },
    water: { y: 1050 },
    blocks: [
      { x: 520,  y: 900, w: 1560, h: 150, style: 'hull' },
      { x: 700,  y: 700, w: 1200, h: 26,  style: 'deck' },
      { x: 740,  y: 726, w: 22,   h: 174, style: 'pillar' },
      { x: 1030, y: 726, w: 22,   h: 174, style: 'pillar' },
      { x: 1540, y: 726, w: 22,   h: 174, style: 'pillar' },
      { x: 1838, y: 726, w: 22,   h: 174, style: 'pillar' },
      { x: 960,  y: 500, w: 720,  h: 26,  style: 'deck' },
      { x: 1000, y: 526, w: 22,   h: 174, style: 'pillar' },
      { x: 1618, y: 526, w: 22,   h: 174, style: 'pillar' },
      { x: 1220, y: 340, w: 200,  h: 160, style: 'cabin' },
      { x: 120,  y: 990, w: 300,  h: 22,  style: 'boat' },
      { x: 2140, y: 990, w: 320,  h: 22,  style: 'boat' },
    ],
    spawns: [
      { x: 640,  y: 877 }, { x: 1800, y: 877 }, { x: 820,  y: 677 }, { x: 1760, y: 677 },
      { x: 1080, y: 477 }, { x: 1560, y: 477 }, { x: 260,  y: 967 }, { x: 2300, y: 967 },
    ],
    pickups: [
      { x: 700,  y: 880 }, { x: 1820, y: 880 }, { x: 900,  y: 680 }, { x: 1700, y: 680 },
      { x: 1140, y: 480 }, { x: 1520, y: 480 }, { x: 180,  y: 968 }, { x: 2380, y: 968 },
    ],
    kits: [{ x: 1400, y: 880 }, { x: 1320, y: 480 }],
    wires: [],
  };

  const MAPS = [DHAKA, SUNDARBANS, LAUNCH];
  let selectedMap = DHAKA;
  let map = DHAKA;

  // ---------- Helpers ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const randPick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- Art direction: poster palette + fonts ----------
  const PAL = {
    ink: '#0b2a24', green: '#006a4e', greenLt: '#0b8f6a', red: '#f42a41',
    redDk: '#b3162a', yellow: '#ffc93c', pink: '#ff5d8f', blue: '#1fa9e0', cream: '#fff4dc',
  };
  const FONT_DISP = '"Baloo Da 2", "Hind Siliguri", "Nirmala UI", "Noto Sans Bengali", sans-serif';
  const FONT_BODY = '"Hind Siliguri", "Nirmala UI", "Noto Sans Bengali", sans-serif';

  // Cream panel with ink outline and one hard poster shadow.
  function panel(x, y, w, h, r = 16, fill = PAL.cream) {
    ctx.fillStyle = PAL.ink;
    roundRect(x, y + 4, w, h, r); ctx.fill();
    ctx.fillStyle = fill;
    roundRect(x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
    roundRect(x, y, w, h, r); ctx.stroke();
  }

  // Text with optional ink outline (strokeW = 0 means no outline).
  function label(text, x, y, font, fill, stroke = PAL.ink, strokeW = 4, align = 'left') {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (strokeW > 0) {
      ctx.strokeStyle = stroke; ctx.lineWidth = strokeW;
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  function pointInBlock(x, y) {
    for (const bl of map.blocks) {
      if (x > bl.x && x < bl.x + bl.w && y > bl.y && y < bl.y + bl.h) return true;
    }
    return false;
  }

  function overlapsBlock(f, bl) {
    return f.x + f.w / 2 > bl.x && f.x - f.w / 2 < bl.x + bl.w &&
           f.y + f.h / 2 > bl.y && f.y - f.h / 2 < bl.y + bl.h;
  }

  function lineBlocked(x1, y1, x2, y2) {
    const steps = 20;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (pointInBlock(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return true;
    }
    return false;
  }

  // Deterministic far skyline for parallax.
  const SKYLINE = (() => {
    let s = 987654321;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const arr = [];
    for (let x = -300; x < 3800; x += 70 + r() * 90) {
      const w = 70 + r() * 80;
      const h = 90 + r() * 190;
      const windows = [];
      for (let wy = 14; wy < h - 12; wy += 22) {
        for (let wx = 8; wx < w - 10; wx += 18) {
          if (r() < 0.32) windows.push([wx, wy]);
        }
      }
      arr.push({ x, w, h, windows });
    }
    return arr;
  })();

  const TREES = (() => {
    let s = 42424242;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const arr = [];
    for (let x = -300; x < 3900; x += 110 + r() * 110) {
      arr.push({ x, h: 110 + r() * 150, r: 46 + r() * 44 });
    }
    return arr;
  })();

  // ---------- Sound (WebAudio synth, no files) ----------
  const Sound = {
    ac: null, master: null, noiseBuf: null, jetGain: null, muted: false,
    init() {
      if (this.ac) {
        if (this.ac.state === 'suspended') this.ac.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ac = new AC();
        this.master = this.ac.createGain();
        this.master.gain.value = 0.28;
        this.master.connect(this.ac.destination);
        const len = Math.floor(this.ac.sampleRate * 1.0);
        const buf = this.ac.createBuffer(1, len, this.ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
        // Jetpack loop
        const src = this.ac.createBufferSource();
        src.buffer = buf; src.loop = true;
        const f = this.ac.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.8;
        const g = this.ac.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(this.master); src.start();
        this.jetGain = g;
      } catch (err) {
        this.ac = null;
      }
    },
    setJet(on) {
      if (!this.ac || !this.jetGain) return;
      this.jetGain.gain.setTargetAtTime(on && !this.muted ? 0.45 : 0, this.ac.currentTime, 0.05);
    },
    tone(freq, endFreq, dur, type, vol, delay = 0) {
      if (!this.ac || this.muted) return;
      const t = this.ac.currentTime + delay;
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(1, freq), t);
      if (endFreq && endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + dur);
      g.gain.setValueAtTime(Math.max(0.0001, vol), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.03);
    },
    hiss(dur, vol, freq, type = 'lowpass', delay = 0) {
      if (!this.ac || this.muted) return;
      const t = this.ac.currentTime + delay;
      const s = this.ac.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = this.ac.createBiquadFilter();
      f.type = type; f.frequency.value = freq;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(Math.max(0.0001, vol), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.03);
    },
    play(name) {
      if (!this.ac || this.muted) return;
      if (this.ac.state === 'suspended') this.ac.resume();
      switch (name) {
        case 'pistol': this.tone(620, 160, 0.09, 'square', 0.2); this.hiss(0.04, 0.14, 3000, 'highpass'); break;
        case 'rifle': this.tone(430, 130, 0.06, 'square', 0.15); this.hiss(0.05, 0.16, 2200, 'bandpass'); break;
        case 'shotgun': this.hiss(0.22, 0.5, 900, 'lowpass'); this.tone(140, 50, 0.18, 'sine', 0.35); break;
        case 'sniper': this.hiss(0.3, 0.38, 3000, 'highpass'); this.tone(900, 90, 0.22, 'sawtooth', 0.2); break;
        case 'rocket': this.hiss(0.45, 0.38, 500, 'lowpass'); this.tone(180, 60, 0.3, 'sawtooth', 0.2); break;
        case 'boom': this.hiss(0.7, 0.8, 420, 'lowpass'); this.tone(110, 32, 0.55, 'sine', 0.55); break;
        case 'hit': this.tone(260, 140, 0.05, 'square', 0.09); break;
        case 'kill': this.tone(660, 660, 0.1, 'triangle', 0.24); this.tone(990, 990, 0.16, 'triangle', 0.24, 0.09); break;
        case 'swing': this.hiss(0.14, 0.24, 1200, 'bandpass'); break;
        case 'whack': this.tone(150, 60, 0.12, 'square', 0.28); this.hiss(0.08, 0.28, 800, 'lowpass'); break;
        case 'pickup': this.tone(660, 990, 0.14, 'triangle', 0.24); this.tone(990, 1320, 0.12, 'triangle', 0.2, 0.1); break;
        case 'reload': this.tone(320, 220, 0.05, 'square', 0.11); break;
        case 'throw': this.hiss(0.12, 0.2, 1800, 'bandpass'); break;
        case 'click': this.tone(520, 780, 0.07, 'triangle', 0.22); break;
      }
    },
  };

  // ---------- Input ----------
  const keys = Object.create(null);
  const mouse = { sx: VIEW_W / 2, sy: VIEW_H / 2, x: 0, y: 0, down: false, prevDown: false };
  const touch = { left: false, right: false, jet: false, fire: false };

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat && state && !state.over) {
      const p = state.player;
      if (!p.dead) {
        if (e.code === 'KeyQ') toggleWeapon(p);
        else if (e.code === 'Digit1') switchWeapon(p, 0);
        else if (e.code === 'Digit2') switchWeapon(p, 1);
        else if (e.code === 'KeyR') startReload(p);
        else if (e.code === 'KeyF' || e.code === 'KeyV') melee(p);
        else if (e.code === 'KeyG' || e.code === 'KeyE') throwGrenade(p);
      }
    }
    if (!e.repeat && e.code === 'KeyM') {
      Sound.muted = !Sound.muted;
      if (Sound.muted) Sound.setJet(false);
      Settings.muted = Sound.muted;
      saveProfile();
    }
    keys[e.code] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    mouse.down = false;
    mouse.prevDown = false;
    touch.left = touch.right = touch.jet = touch.fire = false;
  });

  function updateMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
    mouse.sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
  }
  canvas.addEventListener('mousemove', updateMousePos);
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) {
      if (state && !state.over && !state.player.dead) melee(state.player);
      return;
    }
    if (e.button !== 0) return;
    updateMousePos(e);
    mouse.down = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch buttons
  function onTouchBtn(k, down) {
    if (k === 'left') touch.left = down;
    else if (k === 'right') touch.right = down;
    else if (k === 'jet') touch.jet = down;
    else if (k === 'fire') touch.fire = down;
    else if (down && state && !state.over && !state.player.dead) {
      const p = state.player;
      if (k === 'switch') toggleWeapon(p);
      else if (k === 'reload') startReload(p);
      else if (k === 'melee') melee(p);
      else if (k === 'nade') throwGrenade(p);
    }
  }
  document.querySelectorAll('#touch .tbtn').forEach((btn) => {
    const k = btn.dataset.k;
    const down = (e) => {
      e.preventDefault();
      Sound.init();
      btn.classList.add('on');
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      onTouchBtn(k, true);
    };
    const up = (e) => {
      e.preventDefault();
      btn.classList.remove('on');
      onTouchBtn(k, false);
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // ---------- Match state ----------
  let state = null;

  function gulelSlot() {
    return { key: 'gulel', mag: WEAPONS.gulel.mag, reserve: Infinity };
  }

  function makeFighter(name, color, isPlayer, sp) {
    return {
      name, color, isPlayer, skin: null,
      x: sp.x, y: sp.y, vx: 0, vy: 0, w: EW, h: EH,
      hp: 100, maxHp: 100,
      fuel: FUEL_MAX, fuelWait: 0,
      grounded: false, jetting: false, blockedX: 0,
      aim: 0,
      slots: [gulelSlot(), { key: null, mag: 0, reserve: 0 }],
      idx: 0,
      cooldown: 0, reloadT: 0,
      grenades: GRENADE_MAX, nadeCd: 0,
      meleeCd: 0, meleeSwing: 0,
      dead: false, respawnTimer: 0, hitFlash: 0,
      kills: 0, deaths: 0, shootTimer: 0, nadeTimer: 2,
    };
  }

  function curSlot(f) { return f.slots[f.idx]; }
  function curDef(f) {
    const slot = curSlot(f);
    return slot && slot.key ? WEAPONS[slot.key] : null;
  }

  function resetLoadout(f) {
    if (f.isPlayer) {
      f.slots = [gulelSlot(), { key: null, mag: 0, reserve: 0 }];
      f.idx = 0;
    } else {
      const k = randPick(BOT_WEAPONS);
      const d = WEAPONS[k];
      f.slots = [{ key: k, mag: d.mag, reserve: d.reserve }, gulelSlot()];
      f.idx = 0;
    }
    f.reloadT = 0;
    f.cooldown = 0;
    f.grenades = GRENADE_MAX;
    f.nadeCd = 0;
    f.meleeCd = 0;
    f.meleeSwing = 0;
    f.nadeTimer = 2 + Math.random() * 3;
  }

  function newMatch(m) {
    map = m;
    const skin = SKINS.find((s) => s.id === Settings.skin) || SKINS[0];
    const pname = (Settings.nick || '').trim().slice(0, 12) || 'তুমি';
    const player = makeFighter(pname, skin.color, true, m.spawns[0]);
    player.skin = skin.id;
    resetLoadout(player);
    const allBots = [
      makeFighter('রিকশাওয়ালা', '#f42a41', false, m.spawns[2]),
      makeFighter('জেলে', '#1fa9e0', false, m.spawns[3]),
      makeFighter('কৃষক', '#0b8f6a', false, m.spawns[7]),
      makeFighter('ক্যাপ্টেন', '#ff5d8f', false, m.spawns[5]),
    ];
    allBots[0].skin = 'band';
    allBots[1].skin = 'cap';
    allBots[2].skin = 'gamcha';
    allBots[3].skin = 'cap';
    const bots = allBots.slice(0, Settings.bots);
    bots.forEach(resetLoadout);
    const pickups = m.pickups.map((p) => ({
      x: p.x, y: p.y, w: 40, h: 40,
      weapon: randPick(PICKUP_WEAPONS),
      active: true, timer: 0,
    }));
    const kits = m.kits.map((k) => ({ x: k.x, y: k.y, active: true, timer: 0 }));
    state = {
      time: MATCH_TIME, elapsed: 0, over: false,
      map: m,
      player,
      fighters: [player, ...bots],
      bullets: [], grenades: [], effects: [], pickups, kits, feed: [],
      camera: { x: 0, y: 0 },
      shake: 0,
    };
    touch.left = touch.right = touch.jet = touch.fire = false;
    mouse.down = false; mouse.prevDown = false;
    const cam = state.camera;
    cam.x = clamp(player.x - VIEW_W / 2, 0, WORLD.w - VIEW_W);
    cam.y = clamp(player.y - VIEW_H / 2 + 40, 0, WORLD.h - VIEW_H);
  }

  function addFeed(text, color) {
    state.feed.unshift({ text, color, t: 0 });
    if (state.feed.length > 5) state.feed.pop();
  }

  function distToPlayer(e) {
    const p = state.player;
    return Math.hypot(e.x - p.x, e.y - p.y);
  }

  // ---------- Weapons logic ----------
  function switchWeapon(f, idx) {
    if (idx === f.idx) return;
    const slot = f.slots[idx];
    if (!slot || !slot.key) return;
    f.idx = idx;
    f.reloadT = 0;
    f.cooldown = Math.max(f.cooldown, 0.18);
    if (f.isPlayer) Sound.play('reload');
  }

  function toggleWeapon(f) {
    switchWeapon(f, f.idx === 0 ? 1 : 0);
  }

  function startReload(f) {
    if (f.dead || f.reloadT > 0) return;
    const slot = curSlot(f);
    if (!slot || !slot.key) return;
    const def = WEAPONS[slot.key];
    if (slot.mag >= def.mag || slot.reserve <= 0) return;
    f.reloadT = def.reload;
    if (f.isPlayer) Sound.play('reload');
  }

  function finishReload(f) {
    const slot = curSlot(f);
    if (!slot || !slot.key) return;
    const def = WEAPONS[slot.key];
    const need = def.mag - slot.mag;
    if (slot.reserve === Infinity) {
      slot.mag = def.mag;
    } else {
      const take = Math.min(need, slot.reserve);
      slot.mag += take;
      slot.reserve -= take;
    }
  }

  function fire(e) {
    if (e.dead || e.cooldown > 0 || e.reloadT > 0) return;
    const slot = curSlot(e);
    if (!slot || !slot.key) return;
    const def = WEAPONS[slot.key];
    if (slot.mag <= 0) {
      if (slot.reserve > 0) startReload(e);
      else if (e.idx !== 0) switchWeapon(e, 0);
      return;
    }
    e.cooldown = def.cooldown;
    const ox = e.x + Math.cos(e.aim) * 24, oy = e.y - 6 + Math.sin(e.aim) * 24;
    for (let i = 0; i < def.pellets; i++) {
      const a = e.aim + (Math.random() - 0.5) * 2 * def.spread;
      const speed = def.speed * (def.pellets > 1 ? 0.85 + Math.random() * 0.3 : 1);
      state.bullets.push({
        x: ox, y: oy,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        owner: e, dmg: def.dmg,
        life: def.kind === 'rocket' ? 3 : 1.4,
        kind: def.kind, color: def.color,
      });
    }
    slot.mag--;
    if (def.kick) {
      e.vx -= Math.cos(e.aim) * def.kick;
      e.vy -= Math.sin(e.aim) * def.kick;
    }
    state.effects.push({ type: 'flash', x: ox, y: oy, color: def.color, t: 0, life: 0.07 });
    if (state.effects.length > 400) state.effects.splice(0, state.effects.length - 400);
    if (e.isPlayer || distToPlayer(e) < 700) Sound.play(def.snd);
    if (slot.mag === 0) {
      if (slot.reserve > 0) startReload(e);
      else if (e.idx !== 0) switchWeapon(e, 0);
    }
  }

  function melee(f) {
    if (f.dead || f.meleeCd > 0) return;
    f.meleeCd = MELEE_CD;
    f.meleeSwing = 0.18;
    if (f.isPlayer || distToPlayer(f) < 700) Sound.play('swing');
    state.effects.push({ type: 'swing', x: f.x, y: f.y - 6, a: f.aim, t: 0, life: 0.16 });
    let hit = false;
    for (const t of state.fighters) {
      if (t === f || t.dead) continue;
      const dx = t.x - f.x, dy = t.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d > MELEE_RANGE) continue;
      let diff = Math.atan2(dy, dx) - f.aim;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 1.15) continue;
      damage(t, 45, f, 'lathi');
      const d2 = d || 1;
      t.vx += (dx / d2) * 520;
      t.vy += (dy / d2) * 420 - 180;
      hit = true;
    }
    if (hit) Sound.play('whack');
  }

  function throwGrenade(f) {
    if (f.dead || f.grenades <= 0 || f.nadeCd > 0) return;
    f.grenades--;
    f.nadeCd = 0.5;
    state.grenades.push({
      x: f.x + Math.cos(f.aim) * 22,
      y: f.y - 8 + Math.sin(f.aim) * 22,
      vx: Math.cos(f.aim) * 700 + f.vx * 0.4,
      vy: Math.sin(f.aim) * 700 - 140,
      fuse: 1.6, owner: f, spin: 0,
    });
    if (f.isPlayer || distToPlayer(f) < 700) Sound.play('throw');
  }

  function damage(f, amount, source, kind) {
    if (f.dead) return;
    f.hp -= amount;
    f.hitFlash = 0.15;
    if ((source && source.isPlayer) || f.isPlayer) Sound.play('hit');
    if (f.hp <= 0) kill(f, source, kind);
  }

  function kill(victim, killer, kind) {
    victim.dead = true;
    victim.deaths++;
    victim.respawnTimer = RESPAWN_TIME;
    victim.vx = 0; victim.vy = 0; victim.jetting = false; victim.hp = 0;
    const lines = KILL_LINES[kind] || ['ধপাস!'];
    let line, color = PAL.cream;
    if (killer && killer !== victim) {
      killer.kills++;
      color = killer.color;
      line = (killer.isPlayer ? 'তুমি' : killer.name) + '  »  ' + victim.name + '  —  ' + randPick(lines);
      if (killer.isPlayer) Sound.play('kill');
    } else {
      line = victim.name + ' — ' + randPick(lines);
    }
    addFeed(line, color);
  }

  function explode(x, y, owner, radius = 170, dmg = 70, kind = 'bajrapat') {
    state.effects.push({ type: 'boom', x, y, maxR: radius * 0.9, t: 0, life: 0.35 });
    state.shake = Math.max(state.shake, radius > 175 ? 16 : 14);
    Sound.play('boom');
    for (const f of state.fighters) {
      if (f.dead) continue;
      const dx = f.x - x, dy = f.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const fall = 1 - d / radius;
        const nx = dx / d, ny = dy / d;
        const push = 620 * fall + 120;
        f.vx += nx * push;
        f.vy += ny * push - 140 * fall;
        if (f !== owner && d < radius * 0.88) {
          damage(f, Math.round(dmg * fall) + 10, owner, kind);
        }
      }
    }
  }

  function respawn(f) {
    const sp = randPick(map.spawns);
    f.x = sp.x; f.y = sp.y;
    f.vx = 0; f.vy = 0;
    f.hp = f.maxHp;
    f.fuel = FUEL_MAX; f.fuelWait = 0;
    f.dead = false; f.hitFlash = 0; f.jetting = false;
    f.grounded = false; f.blockedX = 0;
    f.aim = 0;
    resetLoadout(f);
  }

  // ---------- Physics ----------
  function stepFighter(f, move, wantJet, dt) {
    if (move !== 0) {
      f.vx += move * MOVE_ACCEL * dt;
      if (Math.sign(f.vx) === move && Math.abs(f.vx) > MOVE_MAX && Math.abs(f.vx - move * MOVE_ACCEL * dt) <= MOVE_MAX) {
        f.vx = move * MOVE_MAX;
      }
    } else {
      const drag = f.grounded ? 10 : 1.2;
      f.vx -= f.vx * Math.min(1, drag * dt);
    }
    if (Math.abs(f.vx) < 5 && move === 0) f.vx = 0;

    const canJet = wantJet && f.fuel > 0;
    f.jetting = canJet;
    if (canJet) {
      f.fuel = Math.max(0, f.fuel - FUEL_BURN * dt);
      f.fuelWait = FUEL_REGEN_DELAY;
      f.vy -= JET_ACCEL * dt;
      if (f.vy < -JET_MAX_RISE) f.vy = -JET_MAX_RISE;
      if (Math.random() < 0.6) {
        state.effects.push({
          type: 'puff',
          x: f.x + (Math.random() - 0.5) * 10, y: f.y + 16,
          vx: (Math.random() - 0.5) * 50, vy: 80 + Math.random() * 80,
          t: 0, life: 0.3, r: 4 + Math.random() * 4,
        });
      }
    } else {
      f.fuelWait -= dt;
      if (f.fuelWait <= 0) f.fuel = Math.min(FUEL_MAX, f.fuel + FUEL_REGEN * dt);
    }

    f.vy += GRAVITY * dt;
    if (f.vy > 1100) f.vy = 1100;

    f.grounded = false;
    f.blockedX = 0;

    // X axis
    f.x += f.vx * dt;
    for (const bl of map.blocks) {
      if (!overlapsBlock(f, bl)) continue;
      if (f.vx > 0) { f.x = bl.x - f.w / 2; f.blockedX = 1; }
      else if (f.vx < 0) { f.x = bl.x + bl.w + f.w / 2; f.blockedX = -1; }
      f.vx = 0;
    }
    if (f.x < f.w / 2) { f.x = f.w / 2; f.blockedX = -1; if (f.vx < 0) f.vx = 0; }
    if (f.x > WORLD.w - f.w / 2) { f.x = WORLD.w - f.w / 2; f.blockedX = 1; if (f.vx > 0) f.vx = 0; }

    // Y axis
    f.y += f.vy * dt;
    for (const bl of map.blocks) {
      if (!overlapsBlock(f, bl)) continue;
      if (f.vy > 0) { f.y = bl.y - f.h / 2; f.vy = 0; f.grounded = true; }
      else if (f.vy < 0) { f.y = bl.y + bl.h + f.h / 2; f.vy = 0; }
    }

    // Water hazard
    if (map.water && f.y + f.h / 2 > map.water.y + 14 && !f.dead) {
      state.effects.push({ type: 'splash', x: f.x, y: map.water.y, t: 0, life: 0.5 });
      Sound.play('throw');
      kill(f, null, 'water');
      return;
    }

    if (f.hitFlash > 0) f.hitFlash -= dt;
    if (f.cooldown > 0) f.cooldown -= dt;
    if (f.nadeCd > 0) f.nadeCd -= dt;
    if (f.meleeCd > 0) f.meleeCd -= dt;
    if (f.meleeSwing > 0) f.meleeSwing -= dt;
    if (f.reloadT > 0) {
      f.reloadT -= dt;
      if (f.reloadT <= 0) {
        f.reloadT = 0;
        finishReload(f);
      }
    }
  }

  // ---------- Player update ----------
  function autoAimTarget(p) {
    let best = null, bestD = Infinity, visBest = null, visD = Infinity;
    for (const f of state.fighters) {
      if (f === p || f.dead) continue;
      const d = Math.hypot(f.x - p.x, f.y - p.y);
      if (d < bestD) { bestD = d; best = f; }
      if (!lineBlocked(p.x, p.y - 8, f.x, f.y - 8) && d < visD) { visD = d; visBest = f; }
    }
    return visBest || best;
  }

  // Aim turns toward a target; speed depends on the sensitivity setting.
  function turnToward(f, want, rate, dt) {
    let diff = want - f.aim;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    f.aim += diff * Math.min(1, rate * dt);
  }

  function updatePlayer(p, dt) {
    if (p.dead) {
      p.respawnTimer -= dt;
      Sound.setJet(false);
      if (p.respawnTimer <= 0) respawn(p);
      mouse.prevDown = false;
      return;
    }
    const left = keys['KeyA'] || keys['ArrowLeft'] || (IS_TOUCH && touch.left);
    const right = keys['KeyD'] || keys['ArrowRight'] || (IS_TOUCH && touch.right);
    const jet = keys['KeyW'] || keys['Space'] || keys['ArrowUp'] || (IS_TOUCH && touch.jet);
    const move = (right ? 1 : 0) - (left ? 1 : 0);

    if (IS_TOUCH) {
      const t = autoAimTarget(p);
      if (t) turnToward(p, Math.atan2((t.y - 4) - (p.y - 8), t.x - p.x), 18 * Settings.sens, dt);
    } else {
      mouse.x = state.camera.x + mouse.sx;
      mouse.y = state.camera.y + mouse.sy;
      turnToward(p, Math.atan2(mouse.y - (p.y - 8), mouse.x - p.x), 14 + 14 * Settings.sens, dt);
    }

    stepFighter(p, move, jet, dt);
    Sound.setJet(p.jetting && !state.over);

    const held = IS_TOUCH ? touch.fire : (mouse.down || keys['KeyJ']);
    const pressed = held && !mouse.prevDown;
    const def = curDef(p);
    if (def && ((def.auto && held) || (!def.auto && pressed))) fire(p);
    mouse.prevDown = held;
  }

  // ---------- Bot update ----------
  function updateBot(b, dt) {
    if (b.dead) {
      b.respawnTimer -= dt;
      if (b.respawnTimer <= 0) respawn(b);
      return;
    }
    b.shootTimer -= dt;
    b.nadeTimer -= dt;

    let target = null, best = Infinity;
    for (const f of state.fighters) {
      if (f === b || f.dead) continue;
      const d = Math.hypot(f.x - b.x, f.y - b.y);
      if (d < best) { best = d; target = f; }
    }

    let move = 0, wantJet = false;
    if (target) {
      const def = curDef(b);
      const dx = target.x - b.x, dy = target.y - b.y;
      const adx = Math.abs(dx);
      const aimTarget = Math.atan2(target.y - b.y, dx);
      let diff = aimTarget - b.aim;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      b.aim += diff * Math.min(1, 9 * dt);

      const kind = def ? def.kind : 'pistol';
      const pref = kind === 'shotgun' ? 110 : kind === 'sniper' ? 420 : 250;
      if (adx > pref + 40) move = Math.sign(dx);
      else if (adx < pref - 40) move = -Math.sign(dx);

      if (dy < -60 && b.fuel > 5) wantJet = true;
      if (b.blockedX !== 0 && move !== 0 && b.blockedX === move && b.fuel > 5) wantJet = true;

      const visible = best < 760 && !lineBlocked(b.x, b.y - 8, target.x, target.y - 8);
      if (best < 64 && b.meleeCd <= 0) {
        b.aim = aimTarget;
        melee(b);
      } else if (visible && b.shootTimer <= 0 && b.cooldown <= 0 && b.reloadT <= 0) {
        const err = kind === 'sniper' ? 0.03 : 0.09;
        b.aim = aimTarget + (Math.random() - 0.5) * 2 * err;
        fire(b);
        b.shootTimer = 0.25 + Math.random() * 0.45;
      }
      if (b.grenades > 0 && b.nadeTimer <= 0 && best > 160 && best < 520 && !visible) {
        b.aim = Math.atan2((target.y - 20) - (b.y - 8), dx);
        throwGrenade(b);
        b.nadeTimer = 5 + Math.random() * 4;
      }
    }

    stepFighter(b, move, wantJet, dt);
  }

  // ---------- Projectiles ----------
  function updateBullets(dt) {
    const arr = state.bullets;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i];
      b.life -= dt;
      if (b.life <= 0) {
        if (b.kind === 'rocket') explode(b.x, b.y, b.owner);
        arr.splice(i, 1);
        continue;
      }
      const total = Math.hypot(b.vx, b.vy) * dt;
      const steps = Math.max(1, Math.ceil(total / 10));
      const sdt = dt / steps;
      let dead = false;
      for (let s = 0; s < steps && !dead; s++) {
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        if (b.x < 0 || b.x > WORLD.w || b.y < -400 || b.y > WORLD.h + 200) {
          if (b.kind === 'rocket') explode(b.x, b.y, b.owner);
          dead = true;
          break;
        }
        if (map.water && b.y > map.water.y + 4) {
          if (b.kind === 'rocket') explode(b.x, b.y, b.owner);
          else state.effects.push({ type: 'splash', x: b.x, y: map.water.y, t: 0, life: 0.35 });
          dead = true;
          break;
        }
        let hitBlock = false;
        for (const bl of map.blocks) {
          if (b.x > bl.x && b.x < bl.x + bl.w && b.y > bl.y && b.y < bl.y + bl.h) {
            if (b.kind === 'rocket') explode(b.x, b.y, b.owner);
            else state.effects.push({ type: 'spark', x: b.x, y: b.y, color: b.color, t: 0, life: 0.12 });
            hitBlock = true;
            break;
          }
        }
        if (hitBlock) { dead = true; break; }
        for (const f of state.fighters) {
          if (f === b.owner || f.dead) continue;
          if (b.x > f.x - f.w / 2 && b.x < f.x + f.w / 2 && b.y > f.y - f.h / 2 && b.y < f.y + f.h / 2) {
            if (b.kind === 'rocket') explode(b.x, b.y, b.owner);
            else {
              damage(f, b.dmg, b.owner, b.kind);
              state.effects.push({ type: 'spark', x: b.x, y: b.y, color: '#ffd166', t: 0, life: 0.12 });
            }
            dead = true;
            break;
          }
        }
      }
      if (dead) arr.splice(i, 1);
    }
  }

  function updateGrenades(dt) {
    const arr = state.grenades;
    for (let i = arr.length - 1; i >= 0; i--) {
      const g = arr[i];
      g.fuse -= dt;
      g.spin += dt * 9;
      if (g.fuse <= 0) {
        explode(g.x, g.y, g.owner, 185, 95, 'bomaa');
        arr.splice(i, 1);
        continue;
      }
      g.vy += 1500 * dt;
      const nx = g.x + g.vx * dt;
      if (pointInBlock(nx, g.y)) g.vx *= -0.45;
      else g.x = nx;
      const ny = g.y + g.vy * dt;
      if (pointInBlock(g.x, ny)) {
        if (g.vy > 0) g.vy *= -0.38;
        else g.vy = 0;
        g.vx *= 0.7;
        if (Math.abs(g.vy) < 30) g.vy = 0;
      } else {
        g.y = ny;
      }
      if (map.water && g.y > map.water.y + 8) {
        state.effects.push({ type: 'splash', x: g.x, y: map.water.y, t: 0, life: 0.4 });
        arr.splice(i, 1);
      }
    }
  }

  // ---------- Pickups, kits, effects, camera ----------
  function updatePickups(dt) {
    const p = state.player;
    for (const pk of state.pickups) {
      if (!pk.active) {
        pk.timer -= dt;
        if (pk.timer <= 0) {
          pk.active = true;
          pk.weapon = randPick(PICKUP_WEAPONS);
        }
        continue;
      }
      if (!p.dead &&
          Math.abs(p.x - pk.x) < (p.w + pk.w) / 2 &&
          Math.abs(p.y - pk.y) < (p.h + pk.h) / 2) {
        const w = WEAPONS[pk.weapon];
        p.slots[1] = { key: pk.weapon, mag: w.mag, reserve: w.reserve };
        p.idx = 1;
        p.reloadT = 0;
        p.cooldown = 0;
        pk.active = false;
        pk.timer = PICKUP_RESPAWN;
        addFeed('পেলি ' + w.name + '!', w.color);
        state.effects.push({ type: 'flash', x: pk.x, y: pk.y, color: w.color, t: 0, life: 0.2 });
        Sound.play('pickup');
      }
    }
  }

  function updateKits(dt) {
    const p = state.player;
    for (const k of state.kits) {
      if (!k.active) {
        k.timer -= dt;
        if (k.timer <= 0) k.active = true;
        continue;
      }
      if (!p.dead && p.hp < p.maxHp &&
          Math.abs(p.x - k.x) < (p.w + 32) / 2 &&
          Math.abs(p.y - k.y) < (p.h + 32) / 2) {
        p.hp = Math.min(p.maxHp, p.hp + 50);
        k.active = false;
        k.timer = KIT_RESPAWN;
        addFeed('স্বাস্থ্য কিট! +50', '#0b8f6a');
        Sound.play('pickup');
      }
    }
  }

  function updateEffects(dt) {
    const arr = state.effects;
    for (let i = arr.length - 1; i >= 0; i--) {
      const e = arr[i];
      e.t += dt;
      if (e.type === 'puff') {
        e.x += (e.vx || 0) * dt;
        e.y += (e.vy || 0) * dt;
      }
      if (e.t >= e.life) arr.splice(i, 1);
    }
  }

  function updateCamera(dt) {
    const p = state.player;
    const cam = state.camera;
    const tx = clamp(p.x - VIEW_W / 2, 0, WORLD.w - VIEW_W);
    const ty = clamp(p.y - VIEW_H / 2 + 40, 0, WORLD.h - VIEW_H);
    const k = Math.min(1, 7 * dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
  }

  // ---------- Main update ----------
  function update(dt) {
    if (!state) { menuT += dt; return; }
    updateEffects(dt);
    state.shake = Math.max(0, state.shake - 55 * dt);
    for (const f of state.feed) f.t += dt;
    state.feed = state.feed.filter((f) => f.t < 5);

    if (state.over) {
      Sound.setJet(false);
      updateCamera(dt);
      return;
    }

    state.elapsed += dt;
    state.time -= dt;
    if (state.time <= 0) {
      state.time = 0;
      endMatch();
      return;
    }

    updatePlayer(state.player, dt);
    for (const f of state.fighters) if (!f.isPlayer) updateBot(f, dt);
    updateBullets(dt);
    updateGrenades(dt);
    updatePickups(dt);
    updateKits(dt);
    updateCamera(dt);
  }

  // ---------- Rendering: background ----------
  function drawBackground(cx, cy) {
    const bg = map.bg;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.stops.forEach((c, i) => sky.addColorStop(i / (bg.stops.length - 1), c));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Sun / glow
    if (bg.sun) {
      const sunX = VIEW_W * bg.sun[0] - cx * 0.06, sunY = VIEW_H * bg.sun[1] - cy * 0.05;
      const rr = bg.sun[2];
      const g = ctx.createRadialGradient(sunX, sunY, rr * 0.08, sunX, sunY, rr);
      g.addColorStop(0, 'rgba(255,245,205,0.95)');
      g.addColorStop(0.35, 'rgba(255,205,120,0.7)');
      g.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sunX, sunY, rr, 0, Math.PI * 2); ctx.fill();
    }

    if (bg.skyline === 'city') {
      const baseY = VIEW_H * 0.9 - cy * 0.12;
      const offX = -cx * 0.25 - 100;
      for (const b of SKYLINE) {
        const bx = b.x + offX;
        if (bx + b.w < 0 || bx > VIEW_W) continue;
        ctx.fillStyle = '#3a2148';
        ctx.fillRect(bx, baseY - b.h, b.w, b.h + 40);
        ctx.fillStyle = 'rgba(255,205,120,0.5)';
        for (const w of b.windows) ctx.fillRect(bx + w[0], baseY - b.h + w[1], 6, 8);
      }
    } else if (bg.skyline === 'trees') {
      const baseY = VIEW_H * 0.88 - cy * 0.12;
      const offX = -cx * 0.28 - 100;
      for (const t of TREES) {
        const tx = t.x + offX;
        if (tx + t.r * 2 < 0 || tx - t.r * 2 > VIEW_W) continue;
        ctx.fillStyle = '#134037';
        ctx.fillRect(tx - 7, baseY - t.h * 0.6, 14, t.h * 0.6 + 60);
        ctx.beginPath();
        ctx.arc(tx, baseY - t.h * 0.62, t.r, 0, Math.PI * 2);
        ctx.arc(tx - t.r * 0.7, baseY - t.h * 0.45, t.r * 0.75, 0, Math.PI * 2);
        ctx.arc(tx + t.r * 0.7, baseY - t.h * 0.48, t.r * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Far river bank
      const baseY = VIEW_H * 0.82 - cy * 0.1;
      const offX = -cx * 0.2 - 100;
      ctx.fillStyle = '#2a1f52';
      ctx.fillRect(0, baseY, VIEW_W, VIEW_H - baseY);
      for (const b of SKYLINE) {
        const bx = b.x + offX;
        if (bx + b.w < 0 || bx > VIEW_W) continue;
        ctx.fillStyle = '#2a1f52';
        ctx.fillRect(bx, baseY - b.h * 0.42, b.w, b.h * 0.42 + 4);
        ctx.fillStyle = 'rgba(255,200,140,0.35)';
        for (const w of b.windows) ctx.fillRect(bx + w[0], baseY - b.h * 0.42 + w[1] * 0.5, 5, 6);
      }
      // crane masts at the dock
      ctx.strokeStyle = '#2a1f52';
      ctx.lineWidth = 5;
      for (let mx = 150 - cx * 0.3; mx < VIEW_W + 200; mx += 520) {
        ctx.beginPath();
        ctx.moveTo(mx, baseY + 4); ctx.lineTo(mx, baseY - 130);
        ctx.lineTo(mx + 90, baseY - 130);
        ctx.stroke();
      }
    }

    if (bg.haze) {
      const haze = ctx.createLinearGradient(0, VIEW_H * 0.45, 0, VIEW_H);
      haze.addColorStop(0, 'rgba(255,255,255,0)');
      haze.addColorStop(1, bg.haze);
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  function drawWater() {
    const y = map.water.y;
    const g = ctx.createLinearGradient(0, y - 20, 0, y + 260);
    g.addColorStop(0, '#16323b');
    g.addColorStop(1, '#06161c');
    ctx.fillStyle = g;
    ctx.fillRect(-200, y, WORLD.w + 400, WORLD.h - y + 120);
    ctx.fillStyle = 'rgba(190,240,240,0.12)';
    ctx.fillRect(-200, y, WORLD.w + 400, 4);
    ctx.strokeStyle = 'rgba(180,230,240,0.16)';
    ctx.lineWidth = 2;
    const tt = state ? state.elapsed : 0;
    for (let i = 0; i < 30; i++) {
      const wy = y + 14 + i * 8;
      const off = Math.sin(tt * 0.8 + i * 1.7) * 34;
      const x0 = ((i * 173) % WORLD.w) + off;
      ctx.beginPath();
      ctx.moveTo(x0, wy);
      ctx.lineTo(x0 + 70 + (i % 3) * 22, wy);
      ctx.stroke();
    }
  }

  // ---------- Rendering: map props ----------
  function drawWaterTank(bx, by) {
    ctx.fillStyle = '#5b6475';
    ctx.fillRect(bx - 22, by - 12, 5, 12);
    ctx.fillRect(bx + 17, by - 12, 5, 12);
    ctx.fillStyle = '#9aa5b1';
    ctx.fillRect(bx - 28, by - 62, 56, 50);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(bx - 28, by - 62, 12, 50);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(bx - 28, by - 42, 56, 4);
    ctx.fillRect(bx - 28, by - 24, 56, 4);
    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.ellipse(bx, by - 62, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawAntenna(bx, by) {
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 86); ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const yy = by - 38 - i * 14, ww = 24 - i * 4;
      ctx.beginPath(); ctx.moveTo(bx - ww, yy); ctx.lineTo(bx + ww, yy); ctx.stroke();
    }
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(bx, by - 88, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawFlag(bx, by) {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(bx - 2, by - 112, 4, 112);
    ctx.fillStyle = '#006a4e';
    ctx.fillRect(bx + 2, by - 112, 48, 30);
    ctx.fillStyle = '#f42a41';
    ctx.beginPath(); ctx.arc(bx + 20, by - 97, 9, 0, Math.PI * 2); ctx.fill();
  }

  function drawBillboard(bx, by) {
    ctx.fillStyle = '#374151';
    ctx.fillRect(bx - 54, by - 76, 8, 76);
    ctx.fillRect(bx + 46, by - 76, 8, 76);
    ctx.fillStyle = '#4c1d1d';
    roundRect(bx - 92, by - 140, 184, 68, 6); ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    roundRect(bx - 92, by - 140, 184, 68, 6); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 34px ' + FONT_DISP;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('গুলিমার', bx, by - 105);
  }

  function drawRickshaw(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 8, 0, 0, Math.PI * 2); ctx.fill();
    for (const wx of [-34, 34]) {
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(wx, -20, 19, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(wx, -20);
        ctx.lineTo(wx + Math.cos(i * Math.PI / 3) * 17, -20 + Math.sin(i * Math.PI / 3) * 17);
        ctx.stroke();
      }
      ctx.fillStyle = '#d1d5db';
      ctx.beginPath(); ctx.arc(wx, -20, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-34, -20); ctx.lineTo(-18, -50); ctx.lineTo(34, -20); ctx.stroke();
    ctx.fillStyle = '#1f2937'; ctx.fillRect(-24, -56, 40, 10);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-40, -52); ctx.quadraticCurveTo(-44, -94, 6, -94); ctx.lineTo(6, -52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-40, -72, 46, 6);
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(4, -94, 6, 46);
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(34, -56); ctx.lineTo(52, -74); ctx.stroke();
    ctx.restore();
  }

  function drawBlock(bl) {
    const x = bl.x, y = bl.y, w = bl.w, h = bl.h;

    switch (bl.style) {
      case 'road': {
        ctx.fillStyle = '#2d2f3a'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#4a4d5c'; ctx.fillRect(x, y, w, 10);
        ctx.fillStyle = '#f2c94c';
        for (let dx = 20; dx < w; dx += 120) ctx.fillRect(x + dx, y + 52, 60, 7);
        return;
      }
      case 'plank': {
        ctx.fillStyle = '#b45309';
        roundRect(x, y, w, h, 4); ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(x + 2, y + 2, w - 4, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let dx = 14; dx < w - 6; dx += 28) ctx.fillRect(x + dx, y + 6, 3, h - 8);
        return;
      }
      case 'tin': {
        ctx.fillStyle = '#1f4f4a'; ctx.fillRect(x, y + 14, w, h - 14);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let dx = 8; dx < w; dx += 16) ctx.fillRect(x + dx, y + 14, 4, h - 14);
        ctx.fillStyle = '#b5483a'; ctx.fillRect(x - 6, y, w + 12, 16);
        ctx.fillStyle = '#e07a5f'; ctx.fillRect(x - 6, y, w + 12, 5);
        ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x + w * 0.42, y + 46, 34, 30);
        ctx.fillStyle = '#111827'; ctx.fillRect(x + w * 0.42 + 16, y + 46, 2, 30);
        return;
      }
      case 'mud': {
        ctx.fillStyle = '#2f3a24'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#4d5e33'; ctx.fillRect(x, y, w, 16);
        ctx.fillStyle = '#6b7f45'; ctx.fillRect(x, y, w, 4);
        ctx.fillStyle = '#6b7f45';
        for (let dx = 6; dx < w; dx += 14) ctx.fillRect(x + dx, y - 6, 3, 7);
        return;
      }
      case 'trunk': {
        ctx.fillStyle = '#3b2a1e'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        for (let dy = 30; dy < h; dy += 48) ctx.fillRect(x + 7, y + dy, w - 14, 4);
        ctx.fillStyle = '#b45309'; ctx.fillRect(x, y, w, 8);
        if (bl.canopy) {
          ctx.fillStyle = '#14532d';
          ctx.beginPath(); ctx.arc(x + w / 2, y - 8, 60, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#166534';
          ctx.beginPath(); ctx.arc(x + w / 2 - 36, y + 2, 40, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x + w / 2 + 38, y + 0, 42, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case 'branch': {
        ctx.fillStyle = '#5b3a29';
        roundRect(x, y, w, h, 6); ctx.fill();
        ctx.fillStyle = '#7c4a32'; ctx.fillRect(x + 2, y + 2, w - 4, 5);
        ctx.fillStyle = '#166534';
        ctx.beginPath(); ctx.arc(x + 10, y - 2, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + w - 10, y - 2, 10, 0, Math.PI * 2); ctx.fill();
        return;
      }
      case 'hull': {
        ctx.fillStyle = '#1e3a5f'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#27496d'; ctx.fillRect(x, y, w, 10);
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x, y + 28, w, 6);
        ctx.fillStyle = '#f97316'; ctx.fillRect(x, y + 42, w, 6);
        for (let dx = 60; dx < w - 40; dx += 110) {
          ctx.fillStyle = '#93c5fd';
          ctx.beginPath(); ctx.arc(x + dx, y + 82, 15, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(x + dx, y + 82, 10, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case 'deck': {
        ctx.fillStyle = '#64748b'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x, y, w, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + 13, w, 4);
        ctx.fillStyle = '#94a3b8';
        for (let dx = 12; dx < w; dx += 48) ctx.fillRect(x + dx, y - 12, 4, 12);
        ctx.fillRect(x, y - 12, w, 3);
        return;
      }
      case 'pillar': {
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + w - 7, y, 7, h);
        return;
      }
      case 'cabin': {
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#1e3a5f'; ctx.fillRect(x, y, w, 16);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x + 18, y + 42, 54, 46);
        ctx.fillRect(x + w - 72, y + 42, 54, 46);
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(x + 24, y + 46, 20, 38);
        ctx.fillRect(x + w - 66, y + 46, 20, 38);
        // Flag on top
        ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x + w / 2 - 2, y - 62, 4, 62);
        ctx.fillStyle = '#006a4e'; ctx.fillRect(x + w / 2 + 2, y - 62, 46, 28);
        ctx.fillStyle = '#f42a41';
        ctx.beginPath(); ctx.arc(x + w / 2 + 19, y - 48, 8.5, 0, Math.PI * 2); ctx.fill();
        return;
      }
      case 'boat': {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(x - 8, y + 16); ctx.lineTo(x + w + 8, y + 16);
        ctx.lineTo(x + w - 18, y + 58); ctx.lineTo(x + 18, y + 58); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(x + 2, y, w - 4, 16);
        ctx.fillStyle = '#dc2626'; ctx.fillRect(x + 14, y + 26, w - 50, 6);
        ctx.fillStyle = '#155e75'; ctx.fillRect(x + 26, y + 42, w - 70, 6);
        return;
      }
      default: {
        // Roof building
        ctx.fillStyle = '#2b3350'; ctx.fillRect(x, y + 12, w, h - 12);
        const cols = Math.floor((w - 40) / 46);
        const rows = Math.floor((h - 80) / 58);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const wx = x + 26 + c * 46, wy = y + 44 + r * 58;
            const lit = ((r * 7 + c * 13 + Math.floor(x)) % 5) < 2;
            ctx.fillStyle = lit ? '#ffd98a' : '#1b2238';
            ctx.fillRect(wx, wy, 28, 34);
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.fillRect(wx, wy + 16, 28, 2);
          }
        }
        ctx.fillStyle = '#aab2c5'; ctx.fillRect(x - 4, y, w + 8, 12);
        ctx.fillStyle = '#e3e8f2'; ctx.fillRect(x - 4, y, w + 8, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + 12, w, 5);
        if (bl.tank) drawWaterTank(x + 40, y);
        if (bl.antenna) drawAntenna(x + w - 70, y);
        if (bl.flag) drawFlag(x + w - 50, y);
        if (bl.billboard) drawBillboard(x + w / 2, y);
        return;
      }
    }
  }

  function drawWires() {
    if (!map.wires || !map.wires.length) return;
    ctx.strokeStyle = 'rgba(20,15,35,0.65)';
    ctx.lineWidth = 2;
    for (const w of map.wires) {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.quadraticCurveTo((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2 + w.sag * 2, w.x2, w.y2);
      ctx.stroke();
    }
  }

  // ---------- Rendering: actors ----------
  function drawPickup(pk) {
    if (!pk.active) return;
    const w = WEAPONS[pk.weapon];
    const bob = Math.sin(state.elapsed * 3 + pk.x * 0.01) * 3;
    ctx.save();
    ctx.translate(pk.x, pk.y - 10 + bob);
    ctx.globalAlpha = 0.28 + Math.sin(state.elapsed * 4 + pk.x) * 0.08;
    ctx.fillStyle = w.color;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1f2937';
    roundRect(-18, -18, 36, 36, 6); ctx.fill();
    ctx.strokeStyle = w.color; ctx.lineWidth = 3;
    roundRect(-18, -18, 36, 36, 6); ctx.stroke();
    ctx.fillStyle = PAL.ink;
    ctx.font = '800 20px ' + FONT_DISP;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(w.name[0], 0, 1);
    label(w.name, 0, -32, '700 15px ' + FONT_BODY, PAL.cream, PAL.ink, 4, 'center');
    ctx.restore();
  }

  function drawKit(k) {
    if (!k.active) return;
    const bob = Math.sin(state.elapsed * 3 + k.x * 0.01) * 2;
    ctx.save();
    ctx.translate(k.x, k.y - 8 + bob);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f8fafc';
    roundRect(-14, -14, 28, 28, 6); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-3, -9, 6, 18);
    ctx.fillRect(-9, -3, 18, 6);
    ctx.restore();
  }

  function drawFighter(f) {
    if (f.dead) return;
    const flash = f.hitFlash > 0;

    ctx.save();
    ctx.translate(f.x, f.y);
    const back = Math.cos(f.aim) >= 0 ? -1 : 1;

    // Jetpack tank on the back
    ctx.fillStyle = '#475569';
    roundRect(back * 13 - 5, -13, 10, 24, 3); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(back * 13 - 5, -13, 10, 5);

    // Jet flame
    if (f.jetting) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(back * 13 - 5, 12);
      ctx.lineTo(back * 13 + 5, 12);
      ctx.lineTo(back * 13, 30 + Math.random() * 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(back * 13 - 2, 12);
      ctx.lineTo(back * 13 + 2, 12);
      ctx.lineTo(back * 13, 22 + Math.random() * 6);
      ctx.closePath(); ctx.fill();
    }

    // Legs
    ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
    roundRect(-11, 10, 22, 13, 3); ctx.fill();

    // Torso
    ctx.fillStyle = flash ? '#ffffff' : f.color;
    roundRect(-12, -12, 24, 25, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    roundRect(-12, -12, 24, 25, 6); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-11, 4, 22, 3);

    // Head
    ctx.fillStyle = flash ? '#ffffff' : '#e8b98c';
    ctx.beginPath(); ctx.arc(0, -19, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : f.color;
    ctx.beginPath(); ctx.arc(0, -19, 9.5, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
    const dir = Math.cos(f.aim) >= 0 ? 1 : -1;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(dir * 4, -18, 1.8, 0, Math.PI * 2); ctx.fill();

    // Skin headwear (gamcha band, cap, hair tuft)
    if (!flash) {
      if (f.skin === 'rickshaw' || f.skin === 'gamcha') {
        ctx.fillStyle = PAL.cream;
        roundRect(-10, -29, 20, 7, 3); ctx.fill();
        ctx.fillStyle = PAL.red;
        ctx.fillRect(-10, -26, 20, 2);
        if (f.skin === 'gamcha') { ctx.fillStyle = PAL.red; ctx.fillRect(-back * 10 - 3, -27, 5, 15); }
      } else if (f.skin === 'cap' || f.skin === 'jele' || f.skin === 'captain') {
        ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(0, -21, 10, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = PAL.ink;
        roundRect(dir * 3 - 2, -24, 13, 4, 2); ctx.fill();
      } else if (f.skin === 'chhatro') {
        ctx.fillStyle = PAL.ink;
        ctx.beginPath(); ctx.arc(0, -27, 6, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
      }
    }

    // Gun or lathi swing
    if (f.meleeSwing > 0) {
      const q = 1 - f.meleeSwing / 0.18;
      ctx.save();
      ctx.translate(0, -6);
      ctx.rotate(f.aim - 1.0 + q * 1.9);
      ctx.fillStyle = '#b45309';
      roundRect(6, -3, 46, 6, 3); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(48, -3, 6, 6);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(0, -6);
      ctx.rotate(f.aim);
      ctx.fillStyle = '#e2e8f0';
      roundRect(4, -3.5, 28, 7, 2); ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(26, -2, 8, 4);
      ctx.fillStyle = '#475569';
      ctx.fillRect(8, 2, 5, 6);
      ctx.restore();
    }
    ctx.restore();

    // Name and health bar
    const topY = f.y - f.h / 2 - 14;
    label(f.name, f.x, topY - 6, '700 15px ' + FONT_BODY, f.isPlayer ? PAL.cream : f.color, PAL.ink, 4, 'center');
    const bw = 42, bx = f.x - bw / 2, by = topY;
    ctx.fillStyle = PAL.ink; ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
    ctx.fillStyle = '#fff4dc'; ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = f.hp > 50 ? PAL.greenLt : f.hp > 25 ? PAL.yellow : PAL.red;
    ctx.fillRect(bx, by, bw * Math.max(0, f.hp) / f.maxHp, 5);
  }

  function drawBullets() {
    for (const b of state.bullets) {
      if (b.kind === 'rocket') {
        ctx.fillStyle = 'rgba(255,140,60,0.35)';
        ctx.beginPath(); ctx.arc(b.x, b.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#374151';
        ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      const len = b.kind === 'sniper' ? 0.045 : b.kind === 'shotgun' ? 0.02 : 0.025;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.kind === 'sniper' ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * len, b.y - b.vy * len);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function drawGrenades() {
    for (const g of state.grenades) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.spin);
      ctx.fillStyle = '#166534';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(-1.5, -10, 3, 5);
      ctx.restore();
      if (g.fuse < 0.5 && Math.floor(g.fuse * 16) % 2 === 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(g.x, g.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawEffects() {
    for (const e of state.effects) {
      const p = e.t / e.life;
      if (e.type === 'puff') {
        ctx.globalAlpha = (1 - p) * 0.5;
        ctx.fillStyle = '#e5e7eb';
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + p * 10, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'flash') {
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(e.x, e.y, 12 * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'spark') {
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(e.x, e.y, 2 + 4 * (1 - p), 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'swing') {
        ctx.globalAlpha = (1 - p) * 0.8;
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 66, e.a - 1.0 + p * 1.1, e.a + 0.15 + p * 1.1);
        ctx.stroke();
      } else if (e.type === 'splash') {
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 20 + p * 40, 6 + p * 10, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === 'boom') {
        const r = e.maxR * Math.pow(p, 0.5);
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, r + 4, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Rendering: HUD ----------
  function drawHUD() {
    const p = state.player;
    ctx.textBaseline = 'middle';

    // Health, fuel and kills panel
    panel(16, 14, 300, 104);

    const hpPct = clamp(p.hp / p.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(11,42,36,0.14)';
    roundRect(28, 26, 248, 28, 8); ctx.fill();
    if (hpPct > 0) {
      ctx.fillStyle = hpPct > 0.5 ? PAL.greenLt : hpPct > 0.25 ? PAL.yellow : PAL.red;
      roundRect(28, 26, Math.max(10, 248 * hpPct), 28, 8); ctx.fill();
    }
    label('প্রাণ', 38, 41, '700 16px ' + FONT_BODY, PAL.cream, PAL.ink, 4);
    label(String(Math.max(0, Math.ceil(p.hp))), 266, 41, '800 24px ' + FONT_DISP, PAL.cream, PAL.ink, 4, 'right');

    const fuelPct = clamp(p.fuel / FUEL_MAX, 0, 1);
    ctx.fillStyle = 'rgba(11,42,36,0.14)';
    roundRect(28, 62, 248, 18, 6); ctx.fill();
    if (fuelPct > 0) {
      ctx.fillStyle = PAL.yellow;
      roundRect(28, 62, Math.max(8, 248 * fuelPct), 18, 6); ctx.fill();
    }
    label('জ্বালানি', 38, 72, '700 14px ' + FONT_BODY, PAL.ink, PAL.ink, 0);

    label('কিল', 30, 98, '700 17px ' + FONT_BODY, PAL.green, PAL.ink, 0);
    label(String(p.kills), 86, 98, '800 24px ' + FONT_DISP, PAL.redDk, PAL.ink, 0);

    // Timer and map name
    const mm = Math.floor(state.time / 60);
    const ss = Math.floor(state.time % 60);
    const tstr = mm + ':' + (ss < 10 ? '0' : '') + ss;
    panel(VIEW_W / 2 - 100, 14, 200, 72);
    label(tstr, VIEW_W / 2, 43, '800 34px ' + FONT_DISP, state.time <= 30 ? PAL.red : PAL.ink, PAL.ink, 0, 'center');
    label(map.name, VIEW_W / 2, 70, '700 15px ' + FONT_BODY, PAL.green, PAL.ink, 0, 'center');

    // Kill feed
    ctx.textAlign = 'right';
    ctx.font = '700 16px ' + FONT_BODY;
    let fy = 44;
    for (const f of state.feed) {
      const alpha = clamp((5 - f.t) / 0.8, 0, 1);
      ctx.globalAlpha = alpha;
      const tw = ctx.measureText(f.text).width;
      ctx.fillStyle = 'rgba(11,42,36,0.88)';
      roundRect(VIEW_W - 20 - tw - 30, fy - 18, tw + 30, 36, 12); ctx.fill();
      ctx.fillStyle = f.color || PAL.yellow;
      roundRect(VIEW_W - 20 - tw - 30, fy - 18, 8, 36, 4); ctx.fill();
      ctx.fillStyle = PAL.cream;
      ctx.fillText(f.text, VIEW_W - 32, fy + 1);
      fy += 44;
    }
    ctx.globalAlpha = 1;

    // Weapon panel
    const px = 16, py = VIEW_H - 132, pw = 430, ph = 116;
    panel(px, py, pw, ph);

    for (let i = 0; i < 2; i++) {
      const s = p.slots[i];
      const sx = px + 14 + i * 128, sy = py + 12;
      const active = p.idx === i && !!s.key;
      ctx.fillStyle = active ? PAL.yellow : 'rgba(11,42,36,0.10)';
      roundRect(sx, sy, 120, 28, 10); ctx.fill();
      ctx.strokeStyle = active ? PAL.ink : 'rgba(11,42,36,0.35)';
      ctx.lineWidth = active ? 3 : 2;
      roundRect(sx, sy, 120, 28, 10); ctx.stroke();
      ctx.font = '700 15px ' + FONT_BODY;
      ctx.textAlign = 'left';
      ctx.fillStyle = s.key ? PAL.ink : 'rgba(11,42,36,0.45)';
      ctx.fillText((i + 1) + '  ' + (s.key ? WEAPONS[s.key].name : 'খালি'), sx + 10, sy + 15);
    }

    const def = curDef(p);
    const slot = curSlot(p);
    if (def && slot) {
      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.arc(px + 24, py + 62, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3; ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = PAL.ink;
      ctx.font = '800 27px ' + FONT_DISP;
      ctx.fillText(def.name, px + 40, py + 62);
      ctx.textAlign = 'right';
      ctx.fillStyle = PAL.ink;
      ctx.font = '800 28px ' + FONT_DISP;
      const resTxt = slot.reserve === Infinity ? '∞' : String(slot.reserve);
      ctx.fillText(slot.mag + ' / ' + resTxt, px + pw - 16, py + 62);
      if (p.reloadT > 0 && def.reload > 0) {
        const q = clamp(1 - p.reloadT / def.reload, 0, 1);
        ctx.fillStyle = 'rgba(11,42,36,0.14)';
        roundRect(px + 16, py + 88, pw - 32, 9, 4); ctx.fill();
        ctx.fillStyle = PAL.red;
        roundRect(px + 16, py + 88, Math.max(6, (pw - 32) * q), 9, 4); ctx.fill();
      } else {
        ctx.textAlign = 'left';
        ctx.fillStyle = PAL.green;
        ctx.font = '700 15px ' + FONT_BODY;
        ctx.fillText(IS_TOUCH ? 'হাতিয়ার বদলাতে "হাতিয়ার" চাপো' : 'Q — হাতিয়ার বদল   R — রিলোড', px + 16, py + 92);
      }
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = PAL.redDk;
    ctx.font = '800 19px ' + FONT_DISP;
    ctx.fillText('বোমা ×' + p.grenades, px + pw - 16, py + 27);

    // Control hint (desktop only)
    if (!IS_TOUCH) {
      label('A/D চলো · W/Space জেটপ্যাক · ক্লিক গুলি · Q হাতিয়ার · R রিলোড · F লাঠি · G বোমা · M শব্দ', VIEW_W / 2 + 60, VIEW_H - 15, '600 15px ' + FONT_BODY, PAL.cream, PAL.ink, 4, 'center');
    }

    // Death message
    if (p.dead) {
      ctx.fillStyle = 'rgba(11,42,36,0.78)';
      ctx.fillRect(0, VIEW_H / 2 - 66, VIEW_W, 132);
      label('তুই মরে গেলি!', VIEW_W / 2, VIEW_H / 2 - 20, '800 48px ' + FONT_DISP, PAL.yellow, PAL.ink, 8, 'center');
      label('আবার আসছিস ' + Math.max(0, p.respawnTimer).toFixed(1) + ' সেকেন্ডে...', VIEW_W / 2, VIEW_H / 2 + 30, '600 22px ' + FONT_BODY, PAL.cream, PAL.ink, 0, 'center');
    }
  }

  // ---------- Render ----------
  function render() {
    if (!state) {
      drawMenuBackdrop(menuT);
      return;
    }
    const cam = state.camera;
    let sx = 0, sy = 0;
    if (state.shake > 0.3) {
      sx = (Math.random() - 0.5) * state.shake;
      sy = (Math.random() - 0.5) * state.shake;
    }
    const cx = Math.round(cam.x + sx), cy = Math.round(cam.y + sy);

    drawBackground(cx, cy);

    ctx.save();
    ctx.translate(-cx, -cy);

    if (map.water) drawWater();
    drawWires();

    for (const bl of map.blocks) {
      if (bl.x + bl.w < cx - 20 || bl.x > cx + VIEW_W + 20) continue;
      if (bl.y + bl.h < cy - 20 || bl.y > cy + VIEW_H + 20) continue;
      drawBlock(bl);
    }

    if (map.rickshaw) drawRickshaw(map.rickshaw.x, map.rickshaw.y);

    for (const pk of state.pickups) drawPickup(pk);
    for (const k of state.kits) drawKit(k);
    for (const f of state.fighters) drawFighter(f);
    drawBullets();
    drawGrenades();
    drawEffects();

    ctx.restore();

    drawHUD();
  }

  // ---------- Menu and results ----------
  const overlay = document.getElementById('overlay');
  const overlayBody = document.getElementById('overlay-body');
  const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // ---------- Animated menu backdrop: Dhaka sunset, drifting clouds, flying fighters ----------
  let menuT = 0;
  const menuMouse = { x: 0, y: 0 };
  window.addEventListener('mousemove', (e) => {
    menuMouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
    menuMouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  const CLOUDS = [
    { x: 80,   y: 92,  s: 1.1,  sp: 10 },
    { x: 520,  y: 152, s: 0.8,  sp: 7 },
    { x: 900,  y: 74,  s: 1.3,  sp: 13 },
    { x: 1280, y: 190, s: 0.9,  sp: 8 },
    { x: 1640, y: 112, s: 1.0,  sp: 11 },
    { x: 2020, y: 162, s: 0.75, sp: 6 },
  ];

  function drawCloud(x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255,244,220,0.82)';
    roundRect(-70, -14, 140, 28, 14); ctx.fill();
    ctx.beginPath(); ctx.arc(-30, -12, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -20, 28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(40, -10, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawMiniFighter(x, y, s, color, dir, skin) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * dir, s);
    const wob = Math.sin(menuT * 15 + x * 0.02) * 1.2;
    // jet flame
    ctx.fillStyle = PAL.yellow;
    ctx.beginPath();
    ctx.moveTo(-18, 10); ctx.lineTo(-7, 10); ctx.lineTo(-12.5, 38 + wob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.cream;
    ctx.beginPath();
    ctx.moveTo(-15.5, 10); ctx.lineTo(-9.5, 10); ctx.lineTo(-12.5, 25);
    ctx.closePath(); ctx.fill();
    // jetpack tank
    ctx.fillStyle = PAL.ink;
    roundRect(-20, -14, 12, 26, 4); ctx.fill();
    ctx.fillStyle = '#9fb8b0';
    roundRect(-18, -12, 8, 22, 3); ctx.fill();
    // legs
    ctx.fillStyle = PAL.ink;
    roundRect(-9, 9, 21, 13, 4); ctx.fill();
    // body
    ctx.fillStyle = color;
    roundRect(-12, -13, 24, 26, 8); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
    roundRect(-12, -13, 24, 26, 8); ctx.stroke();
    // head
    ctx.fillStyle = '#f2c59b';
    ctx.beginPath(); ctx.arc(0, -21, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3; ctx.stroke();
    // hair
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, -22, 11, Math.PI * 1.02, Math.PI * 2.02); ctx.closePath(); ctx.fill();
    // gamcha band or cap
    if (skin === 'gamcha' || skin === 'band') {
      ctx.fillStyle = PAL.cream;
      roundRect(-11, -27, 22, 7, 3); ctx.fill();
      ctx.fillStyle = PAL.red;
      ctx.fillRect(-11, -24, 22, 2);
    } else if (skin === 'cap') {
      ctx.fillStyle = PAL.ink;
      roundRect(4, -26, 16, 5, 2); ctx.fill();
    }
    // eye
    ctx.fillStyle = PAL.ink;
    ctx.beginPath(); ctx.arc(5, -20, 2, 0, Math.PI * 2); ctx.fill();
    // gun
    ctx.fillStyle = '#d7e2dd';
    roundRect(8, -8, 28, 8, 3); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5;
    roundRect(8, -8, 28, 8, 3); ctx.stroke();
    ctx.restore();
  }

  function drawMenuBackdrop(t) {
    const mx = menuMouse.x, my = menuMouse.y;
    // sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#052622');
    sky.addColorStop(0.36, '#0b5a48');
    sky.addColorStop(0.62, '#e2703a');
    sky.addColorStop(0.82, '#ffc93c');
    sky.addColorStop(1, '#ffe9a8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // sun with flat poster rings
    const sx = VIEW_W * 0.68 + mx * 14, sy = VIEW_H * 0.62 + my * 8;
    ctx.fillStyle = 'rgba(255,201,60,0.20)';
    ctx.beginPath(); ctx.arc(sx, sy, 235, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,201,60,0.34)';
    ctx.beginPath(); ctx.arc(sx, sy, 172, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.yellow;
    ctx.beginPath(); ctx.arc(sx, sy, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.cream;
    ctx.beginPath(); ctx.arc(sx, sy, 86, 0, Math.PI * 2); ctx.fill();

    // drifting clouds (slow parallax)
    for (const c of CLOUDS) {
      const cx = ((c.x + t * c.sp) % (VIEW_W + 500)) - 250 + mx * 10;
      drawCloud(cx, c.y + my * 6, c.s);
    }

    // far skyline
    const baseY = VIEW_H * 0.8;
    const off = -t * 5 + mx * 12 - 150;
    for (const b of SKYLINE) {
      const bx = (((b.x + off + 300) % 4100) + 4100) % 4100 - 300;
      if (bx + b.w < -20 || bx > VIEW_W + 20) continue;
      const bh = b.h * 0.85;
      ctx.fillStyle = '#0a3d35';
      ctx.fillRect(bx, baseY - bh, b.w, bh + 30);
      ctx.fillStyle = 'rgba(255,201,60,0.6)';
      for (const w of b.windows) ctx.fillRect(bx + w[0], baseY - bh + w[1], 6, 8);
    }

    // mid rooftops, tanks, antennae, flags
    const roofY = VIEW_H * 0.88;
    const moff = -t * 12 + mx * 20 - 120;
    const roofs = [[0, 300, 120], [360, 240, 88], [660, 320, 140], [1040, 260, 100], [1360, 280, 130], [1700, 300, 92]];
    for (const r of roofs) {
      const x = (((r[0] + moff) % 2000) + 2000) % 2000 - 200;
      const rw = r[1], rh = r[2];
      ctx.fillStyle = '#072e29';
      ctx.fillRect(x, roofY - rh, rw, rh + VIEW_H - roofY);
      ctx.fillStyle = '#0b3f38';
      ctx.fillRect(x - 8, roofY - rh - 10, rw + 16, 12);
      ctx.fillStyle = 'rgba(255,201,60,0.7)';
      for (let wx = x + 22; wx < x + rw - 30; wx += 46) {
        for (let wy = roofY - rh + 24; wy < roofY - 26; wy += 46) {
          if ((Math.floor(wx + wy)) % 3 < 2) ctx.fillRect(wx, wy, 16, 20);
        }
      }
      // water tank on some roofs
      if (r === roofs[2] || r === roofs[4]) {
        ctx.fillStyle = '#0b3f38';
        ctx.fillRect(x + 30, roofY - rh - 44, 34, 34);
        ctx.fillStyle = '#072e29';
        ctx.fillRect(x + 27, roofY - rh - 48, 40, 7);
        ctx.fillStyle = '#0b3f38';
        ctx.fillRect(x + 34, roofY - rh - 10, 5, 4);
        ctx.fillRect(x + 55, roofY - rh - 10, 5, 4);
      }
    }

    // fluttering flags on two roofs
    for (const fx of [250 + moff, 1150 + moff]) {
      const x = (((fx + 200) % 2000) + 2000) % 2000 - 200;
      ctx.fillStyle = '#0b3f38';
      ctx.fillRect(x, roofY - 210, 4, 70);
      ctx.fillStyle = PAL.green;
      const wave = Math.sin(t * 3 + fx) * 4;
      ctx.beginPath();
      ctx.moveTo(x + 4, roofY - 210);
      ctx.lineTo(x + 54, roofY - 204 + wave);
      ctx.lineTo(x + 52, roofY - 178 + wave);
      ctx.lineTo(x + 4, roofY - 172);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PAL.red;
      ctx.beginPath(); ctx.arc(x + 25, roofY - 190 + wave * 0.5, 9, 0, Math.PI * 2); ctx.fill();
    }

    // flying characters across the sky
    const fly = [
      { lane: (t * 46 + 140) % (VIEW_W + 420) - 210, y: 252, s: 1.0, c: PAL.yellow, skin: 'gamcha', dir: 1 },
      { lane: VIEW_W - ((t * 34 + 520) % (VIEW_W + 420) - 210), y: 188, s: 0.8, c: PAL.red, skin: 'cap', dir: -1 },
      { lane: (t * 27 + 780) % (VIEW_W + 420) - 210, y: 332, s: 0.66, c: PAL.blue, skin: 'band', dir: 1 },
    ];
    for (const f of fly) {
      const fy = f.y + Math.sin(t * 1.7 + f.lane * 0.01) * 22 + my * 8;
      drawMiniFighter(f.lane + mx * 24, fy, f.s, f.c, f.dir, f.skin);
    }

    // foreground roof edge
    ctx.fillStyle = '#041b18';
    ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
    ctx.fillStyle = '#ffc93c';
    for (let i = 0; i < 10; i++) ctx.fillRect(40 + i * 130, VIEW_H - 22, 60, 6);
  }

  // ---------- Small map preview art for the menu cards ----------
  function drawMapThumb(cv, m) {
    const t = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const rr = (x, y, w, h, r) => {
      t.beginPath(); t.moveTo(x + r, y);
      t.arcTo(x + w, y, x + w, y + h, r); t.arcTo(x + w, y + h, x, y + h, r);
      t.arcTo(x, y + h, x, y, r); t.arcTo(x, y, x + w, y, r); t.closePath();
    };
    const stops = {
      dhaka: ['#0b4a3e', '#e2703a', '#ffc93c'],
      sundarbans: ['#0b3b2e', '#1f7a5a', '#cfe8a8'],
      launch: ['#103c48', '#d9556a', '#ffc93c'],
    }[m.id] || ['#0b4a3e', '#e2703a', '#ffc93c'];
    const g = t.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, stops[0]); g.addColorStop(0.55, stops[1]); g.addColorStop(1, stops[2]);
    t.fillStyle = g; t.fillRect(0, 0, W, H);

    if (m.id === 'dhaka') {
      t.fillStyle = '#fff4dc'; t.beginPath(); t.arc(238, 78, 30, 0, Math.PI * 2); t.fill();
      for (const b of [[0, 46, 70], [42, 38, 96], [84, 52, 62], [132, 40, 88], [178, 50, 70], [246, 44, 92], [284, 36, 60]]) {
        t.fillStyle = '#0a3d35'; t.fillRect(b[0], 150 - b[2], b[1], b[2]);
        t.fillStyle = 'rgba(255,201,60,0.75)';
        for (let wy = 150 - b[2] + 12; wy < 140; wy += 20) {
          for (let wx = b[0] + 8; wx < b[0] + b[1] - 10; wx += 16) t.fillRect(wx, wy, 6, 8);
        }
      }
      t.fillStyle = '#072e29'; t.fillRect(0, 142, W, 38);
      t.fillStyle = '#0b3f38'; t.fillRect(10, 114, 96, 28); t.fillRect(150, 122, 86, 20); t.fillRect(250, 106, 70, 36);
      t.fillStyle = '#b5483a'; t.fillRect(6, 106, 104, 10); t.fillRect(246, 98, 78, 10);
      t.fillStyle = '#9fb8b0'; t.fillRect(42, 94, 16, 12);
      t.fillStyle = '#fff4dc'; t.fillRect(292, 62, 3, 40);
      t.fillStyle = '#006a4e'; t.fillRect(295, 62, 22, 14);
      t.fillStyle = '#f42a41'; t.beginPath(); t.arc(303, 69, 4, 0, Math.PI * 2); t.fill();
    } else if (m.id === 'sundarbans') {
      t.fillStyle = '#fff4dc'; t.beginPath(); t.arc(250, 52, 24, 0, Math.PI * 2); t.fill();
      t.fillStyle = '#0d4a35';
      for (const c of [[40, 92, 46], [110, 76, 54], [186, 88, 48], [262, 70, 52], [312, 96, 38]]) {
        t.beginPath(); t.arc(c[0], c[1], c[2], 0, Math.PI * 2); t.fill();
      }
      t.fillStyle = '#3b2a1e'; t.fillRect(100, 96, 14, 68); t.fillRect(248, 88, 14, 76);
      t.fillStyle = '#b45309'; rr(152, 108, 74, 8, 3); t.fill();
      t.fillStyle = '#1a7a5c'; t.fillRect(0, 146, W, 16);
      t.fillStyle = '#0e4a40'; t.fillRect(0, 160, W, 22);
      t.strokeStyle = 'rgba(190,240,240,0.45)'; t.lineWidth = 2;
      for (let i = 0; i < 4; i++) { t.beginPath(); t.moveTo(24 + i * 42, 166 + (i % 2) * 6); t.lineTo(94 + i * 42, 166 + (i % 2) * 6); t.stroke(); }
    } else {
      t.fillStyle = '#fff4dc'; t.beginPath(); t.arc(228, 66, 28, 0, Math.PI * 2); t.fill();
      t.fillStyle = '#173f4a'; t.fillRect(0, 128, W, 10);
      t.fillStyle = '#0f4a52'; t.fillRect(0, 136, W, 46);
      t.strokeStyle = 'rgba(190,240,240,0.4)'; t.lineWidth = 2;
      for (let i = 0; i < 4; i++) { t.beginPath(); t.moveTo(20 + i * 44, 148 + (i % 2) * 8); t.lineTo(90 + i * 44, 148 + (i % 2) * 8); t.stroke(); }
      t.fillStyle = '#fff4dc'; t.beginPath(); t.moveTo(70, 138); t.lineTo(252, 138); t.lineTo(238, 162); t.lineTo(88, 162); t.closePath(); t.fill();
      t.fillStyle = '#006a4e'; t.fillRect(70, 140, 182, 5);
      t.fillStyle = '#f42a41'; t.fillRect(70, 150, 168, 4);
      t.fillStyle = '#fff4dc'; t.fillRect(96, 110, 130, 26); t.strokeStyle = '#0b2a24'; t.lineWidth = 2; t.strokeRect(96, 110, 130, 26);
      t.fillRect(116, 86, 92, 22); t.strokeRect(116, 86, 92, 22);
      t.fillStyle = '#006a4e'; t.fillRect(140, 62, 44, 22); t.strokeRect(140, 62, 44, 22);
      t.fillStyle = '#0b2a24'; t.fillRect(160, 30, 3, 32);
      t.fillStyle = '#006a4e'; t.fillRect(163, 32, 26, 16);
      t.fillStyle = '#f42a41'; t.beginPath(); t.arc(173, 40, 5, 0, Math.PI * 2); t.fill();
      t.fillStyle = '#ffc93c'; t.fillRect(26, 142, 36, 7); t.fillRect(262, 144, 34, 7);
    }
    t.strokeStyle = '#0b2a24'; t.lineWidth = 6; t.strokeRect(0, 0, W, H);
  }

  // ---------- Menu popups (help, settings, credits) ----------
  const MASCOT_SVG = `<svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">
    <path d="M34 96 L48 96 L41 140 Z" fill="#ffc93c"/>
    <path d="M37 96 L45 96 L41 122 Z" fill="#fff4dc"/>
    <rect x="24" y="46" width="17" height="46" rx="7" fill="#0b2a24"/>
    <rect x="27" y="49" width="11" height="40" rx="5" fill="#9fb8b0"/>
    <rect x="34" y="86" width="36" height="22" rx="8" fill="#0b2a24"/>
    <rect x="38" y="42" width="44" height="46" rx="14" fill="#ffc93c" stroke="#0b2a24" stroke-width="6"/>
    <rect x="42" y="74" width="36" height="7" rx="3" fill="#006a4e"/>
    <circle cx="68" cy="34" r="22" fill="#f2c59b" stroke="#0b2a24" stroke-width="6"/>
    <path d="M46 32 A22 22 0 0 1 90 32 Z" fill="#ffc93c" stroke="#0b2a24" stroke-width="6"/>
    <rect x="44" y="22" width="48" height="13" rx="5" fill="#fff4dc" stroke="#0b2a24" stroke-width="5"/>
    <rect x="46" y="27" width="44" height="4" fill="#f42a41"/>
    <circle cx="81" cy="41" r="3.5" fill="#0b2a24"/>
    <rect x="86" y="56" width="30" height="11" rx="5" fill="#d7e2dd" stroke="#0b2a24" stroke-width="5"/>
  </svg>`;

  function uiSound() {
    Sound.init();
    Sound.play('click');
  }

  function openModal(title, body, onMount) {
    let m = document.getElementById('modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'modal';
      overlayBody.appendChild(m);
    }
    m.className = 'modal';
    m.innerHTML = `
      <div class="sheet panel">
        <div class="mhead">
          <div class="mtitle">${title}</div>
          <button class="ibtn small" id="modal-close" aria-label="বন্ধ">✕</button>
        </div>
        <div class="mbody">${body}</div>
      </div>`;
    const close = () => { m.className = 'modal hidden'; uiSound(); };
    m.querySelector('#modal-close').addEventListener('click', close);
    m.addEventListener('click', (e) => { if (e.target === m) close(); });
    if (onMount) onMount(m);
  }

  function openHelp() {
    openModal('কীভাবে খেলবে', `
      <div class="controls">
        <div><b>A / D</b> চলো</div>
        <div><b>W / Space</b> জেটপ্যাক</div>
        <div><b>মাউস + ক্লিক</b> নিশানা, গুলি</div>
        <div><b>Q / 1 2</b> হাতিয়ার বদল</div>
        <div><b>R</b> রিলোড</div>
        <div><b>F / ডান ক্লিক</b> লাঠি</div>
        <div><b>G</b> বোমা ছোড়ো</div>
        <div><b>M</b> শব্দ চালু / বন্ধ</div>
      </div>
      <p class="rules">গুলেলের গুলি শেষ হয় না। বাক্স থেকে নতুন হাতিয়ার, ডাক্তারবাক্স থেকে স্বাস্থ্য কিট। ফোনে নিজে থেকেই নিশানা হয়। পানিতে পড়লে শেষ!</p>`);
  }

  function openSettings() {
    openModal('সেটিংস', `
      <div class="setrow">
        <span>শব্দ</span>
        <button class="chip ${Settings.muted ? '' : 'on'}" id="set-sound">${Settings.muted ? 'বন্ধ' : 'চালু'}</button>
      </div>
      <div class="setrow">
        <span>নিশানার সংবেদনশীলতা</span>
        <input id="set-sens" type="range" min="50" max="200" step="5" value="${Math.round(Settings.sens * 100)}" />
        <b id="set-sens-val">${Math.round(Settings.sens * 100)}%</b>
      </div>
      <p class="rules">সংবেদনশীলতা বেশি হলে নিশানা দ্রুত ঘোরে।</p>`, (m) => {
      const sb = m.querySelector('#set-sound');
      sb.addEventListener('click', () => {
        Settings.muted = !Settings.muted;
        Sound.muted = Settings.muted;
        if (Sound.muted) Sound.setJet(false);
        sb.textContent = Settings.muted ? 'বন্ধ' : 'চালু';
        sb.classList.toggle('on', !Settings.muted);
        saveProfile();
        uiSound();
      });
      const sl = m.querySelector('#set-sens'), sv = m.querySelector('#set-sens-val');
      sl.addEventListener('input', () => {
        Settings.sens = Number(sl.value) / 100;
        sv.textContent = sl.value + '%';
        saveProfile();
      });
    });
  }

  function openCredits() {
    openModal('ক্রেডিট', `
      <div class="credit-text">
        <p><b>গুলিমার</b> — একটি দেশি জেটপ্যাক শুটার। ছাদ, লঞ্চ, সুন্দরবন আর রিকশা-আর্টের গল্প।</p>
        <p>কোড, আঁকা, শব্দ: সব Canvas আর WebAudio দিয়ে নিজে বানানো। কোনো ছবি বা অডিও ফাইল নেই।</p>
        <p>ফন্ট: Baloo Da 2 আর Hind Siliguri (Google Fonts)।</p>
        <p>খেলার জন্য ধন্যবাদ!</p>
      </div>`);
  }

  function showMenu() {
    state = null;
    Sound.muted = Settings.muted;
    const cards = MAPS.map((m) => `
      <button class="map-card ${m.id === selectedMap.id ? 'sel' : ''}" data-map="${m.id}">
        <canvas class="mthumb" width="320" height="180" data-thumb="${m.id}"></canvas>
        <span class="mname">${escapeHtml(m.name)}</span>
        <span class="msub">${escapeHtml(m.sub)}</span>
      </button>`).join('');
    const skinChips = SKINS.map((s) => `
      <button class="chip ${s.id === Settings.skin ? 'on' : ''}" data-skin="${s.id}"><span class="cdot" style="background:${s.color}"></span>${escapeHtml(s.name)}</button>`).join('');
    const botChips = [2, 3, 4].map((n) => `
      <button class="chip ${n === Settings.bots ? 'on' : ''}" data-bots="${n}">${n}</button>`).join('');
    overlayBody.innerHTML = `
      <div class="menu">
        <div class="hero">
          <div class="logo-wrap">
            <div class="title-bn">গুলিমার</div>
            <div class="subtitle">গুলির লড়াই</div>
          </div>
          <div class="mascot" aria-hidden="true">${MASCOT_SVG}</div>
        </div>
        <div class="maps" id="map-pick">${cards}</div>
        <div class="setup">
          <label class="field">
            <span class="flabel">নাম</span>
            <input id="nick" type="text" maxlength="12" placeholder="তুমি" value="${escapeHtml(Settings.nick || '')}" autocomplete="off" spellcheck="false" />
          </label>
          <div class="field">
            <span class="flabel">চরিত্র</span>
            <div class="chips" id="skin-pick">${skinChips}</div>
          </div>
          <div class="field">
            <span class="flabel">বট</span>
            <div class="chips" id="bot-pick">${botChips}</div>
          </div>
          <div class="field">
            <span class="flabel">মোড</span>
            <div class="chips" id="mode-pick">
              <button class="chip on" data-mode="solo">সোলো</button>
              <button class="chip" data-mode="lan" disabled title="LAN শীঘ্রই আসছে">LAN <small>শীঘ্রই</small></button>
            </div>
          </div>
        </div>
        <p class="rules">৫ মিনিটের ম্যাচ · সবচেয়ে বেশি কিল যে করবে, সে-ই জিতবে।</p>
        <div class="actions">
          <button class="btn" id="start-btn">খেলা শুরু</button>
          <button class="ibtn" id="help-btn" title="কীভাবে খেলবে" aria-label="কীভাবে খেলবে">?</button>
          <button class="ibtn" id="settings-btn" title="সেটিংস" aria-label="সেটিংস">⚙</button>
          <button class="ibtn" id="credits-btn" title="ক্রেডিট" aria-label="ক্রেডিট">★</button>
        </div>
      </div>`;
    overlay.classList.remove('hidden');

    document.querySelectorAll('#map-pick .mthumb').forEach((cv) => {
      const m = MAPS.find((x) => x.id === cv.dataset.thumb);
      if (m) drawMapThumb(cv, m);
    });
    document.querySelectorAll('#map-pick .map-card').forEach((c) => {
      c.addEventListener('click', () => {
        uiSound();
        selectedMap = MAPS.find((m) => m.id === c.dataset.map) || DHAKA;
        document.querySelectorAll('#map-pick .map-card').forEach((x) => x.classList.toggle('sel', x === c));
      });
    });
    const nick = document.getElementById('nick');
    nick.addEventListener('input', () => { Settings.nick = nick.value.slice(0, 12); });
    nick.addEventListener('change', saveProfile);
    document.querySelectorAll('#skin-pick .chip').forEach((b) => {
      b.addEventListener('click', () => {
        uiSound();
        Settings.skin = b.dataset.skin;
        saveProfile();
        document.querySelectorAll('#skin-pick .chip').forEach((x) => x.classList.toggle('on', x === b));
      });
    });
    document.querySelectorAll('#bot-pick .chip').forEach((b) => {
      b.addEventListener('click', () => {
        uiSound();
        Settings.bots = Number(b.dataset.bots);
        saveProfile();
        document.querySelectorAll('#bot-pick .chip').forEach((x) => x.classList.toggle('on', x === b));
      });
    });
    document.getElementById('help-btn').addEventListener('click', () => { uiSound(); openHelp(); });
    document.getElementById('settings-btn').addEventListener('click', () => { uiSound(); openSettings(); });
    document.getElementById('credits-btn').addEventListener('click', () => { uiSound(); openCredits(); });
    document.getElementById('start-btn').addEventListener('click', startGame);
  }

  function showResults() {
    const sorted = [...state.fighters].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    const top = sorted[0];
    const title = top.isPlayer ? 'তুমি জিতেছিস! আর একবার?' : escapeHtml(top.name) + ' জিতেছে! আর একবার?';
    const rows = sorted.map((f, i) => `
      <div class="rank-row ${i === 0 ? 'top' : ''}">
        <span class="dot" style="background:${f.color}"></span>
        <span class="rname">${i + 1}. ${escapeHtml(f.name)}</span>
        <span class="rstat">${f.kills} কিল · ${f.deaths} মৃত্যু</span>
      </div>`).join('');
    overlayBody.innerHTML = `
      <div class="panel">
        <div class="title-bn" style="font-size:44px">খেলা শেষ</div>
        <div class="winner">${escapeHtml(map.name)} — ${title}</div>
        <div class="ranks">${rows}</div>
        <div class="results-actions">
          <button class="btn" id="again-btn">আর একবার!</button>
          <button class="btn alt" id="menu-btn">ম্যাপ বদলাও</button>
        </div>
      </div>`;
    overlay.classList.remove('hidden');
    document.getElementById('again-btn').addEventListener('click', startGame);
    document.getElementById('menu-btn').addEventListener('click', () => { uiSound(); showMenu(); });
  }

  function startGame() {
    Settings.nick = (Settings.nick || '').trim().slice(0, 12);
    saveProfile();
    const md = document.getElementById('modal');
    if (md) md.className = 'modal hidden';
    overlay.classList.add('hidden');
    uiSound();
    newMatch(selectedMap);
  }

  function endMatch() {
    state.over = true;
    Sound.setJet(false);
    showResults();
  }

  // ---------- Loop ----------
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  showMenu();
  render();
  requestAnimationFrame(frame);
})();
