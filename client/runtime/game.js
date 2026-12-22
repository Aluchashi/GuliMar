/* Guli Mar — a desi 2D jetpack shooter (Mini Militia style). Vanilla JS + Canvas. */
(() => {
  'use strict';

  // ---------- Setup ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let VIEW_W = 1280, VIEW_H = 720;
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  let WORLD = { w: 5973, h: 2631 };
  // Cheap deterministic hash for decoration placement (no allocations).
  function hash2(a, b) { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); }
  const GRAVITY = 1300;
  const MOVE_ACCEL = 1100, MOVE_MAX = 250;
  const JET_ACCEL = 2600, JET_MAX_RISE = 300;
  const FUEL_MAX = 100, FUEL_BURN = 34, FUEL_REGEN = 22, FUEL_REGEN_DELAY = 0.35;
  const EW = 30, EH = 46;
  const MATCH_TIME = 300;
  const MATCH_MINUTES = [3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  const MATCH_MINUTES_DEFAULT = 5;
  const RESPAWN_TIME = 2.5;
  const PICKUP_RESPAWN = 14;
  const KIT_RESPAWN = 20;
  const GRENADE_MAX = 2;
  const MELEE_CD = 0.55;
  const MELEE_RANGE = 86;

  // Bot difficulty levels: bots react slower, aim worse, shoot less often and do less damage on easier settings.
  const BOT_LEVELS = {
    easy:   { react: 0.85, aimErr: 0.30, snipeErr: 0.13, shotMin: 0.9, shotMax: 1.8, dmg: 0.5 },
    normal: { react: 0.5,  aimErr: 0.17, snipeErr: 0.07, shotMin: 0.5, shotMax: 1.05, dmg: 0.7 },
    hard:   { react: 0.3,  aimErr: 0.09, snipeErr: 0.035, shotMin: 0.3, shotMax: 0.7, dmg: 1.0 },
  };
  const BOT_DIFF_BN = { easy: 'সহজ', normal: 'মাঝারি', hard: 'কঠিন' };
  const SPAWN_PROTECT = 3;
  const PAD_LAUNCH = 1050;
  const ZIP_SPEED = 350;
  const SPIKE_DMG = 25;             // spike / hot funnel damage

  const IS_TOUCH = location.search.indexOf('touch') !== -1 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  if (IS_TOUCH) document.body.classList.add('touch');

  // ---------- Characters & names (from characters.js) ----------
  const CHARACTERS = Array.isArray(window.GULI_CHARACTERS) ? window.GULI_CHARACTERS.slice() : [];
  const NAMES = Array.isArray(window.GULI_NAMES) && window.GULI_NAMES.length ? window.GULI_NAMES.slice() : ['কালু'];
  const DEFAULT_CHAR = 'durjoy';
  if (!CHARACTERS.length) {
    CHARACTERS.push({
      id: 'durjoy', nameBn: 'দুর্জয়', nameEn: 'Durjoy', hat: 'headband', scale: 1, tagline: '',
      colors: { primary: '#C93636', secondary: '#3F7D7E', accent: '#E0A93B', skin: '#C8905A' },
      melee: { nameBn: 'গুলতি', sprite: 'melee_slingshot' },
      lines: { kill: ['গুলিমার!'], die: ['আবার আসছি!'] },
      drawOrder: null, secondary: [], art: null,
    });
  }
  function charById(id) {
    for (const c of CHARACTERS) if (c.id === id) return c;
    return CHARACTERS[0];
  }

  // Name rules: Bangla conjuncts count as one character (grapheme cluster), max 12.
  const SEGMENTER = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('bn', { granularity: 'grapheme' }) : null;
  function graphemes(str) {
    if (SEGMENTER) { const out = []; for (const s of SEGMENTER.segment(str)) out.push(s.segment); return out; }
    return Array.from(str);
  }
  function cleanName(raw) {
    let s = String(raw == null ? '' : raw)
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '')
      .replace(/[^\u0980-\u09FFA-Za-z0-9 ]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^\s+/, '');
    const g = graphemes(s);
    if (g.length > 12) s = g.slice(0, 12).join('');
    return s.replace(/\s+$/, '');
  }
  function randomName() { return NAMES[Math.floor(Math.random() * NAMES.length)]; }

  // ---------- Player profile / settings ----------
  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const preferences = window.GuliPreferences.create({
    defaultCharacter: DEFAULT_CHAR, characters: CHARACTERS, defaultMinutes: MATCH_MINUTES_DEFAULT,
    minutes: MATCH_MINUTES, difficulties: BOT_LEVELS, cleanName, randomName,
    reducedMotion: motionQuery.matches, storage: () => localStorage
  });
  const Settings = preferences.settings;
  const meter = window.GuliPerformance.createMeter();
  const performanceBadge = document.getElementById('performance-indicator');
  function syncPerformanceBadge() {
    if (performanceBadge) performanceBadge.hidden = !Settings.showPerformance || !state || paused || rotatePaused || document.hidden;
  }
  const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  function bnDigits(v) { return String(v).replace(/[0-9]/g, (d) => BN_DIGITS[+d]); }
  let applyAudio = () => {};
  const saveProfile = () => { preferences.save(); applyAudio(); };
  saveProfile();
  document.body.classList.toggle('reduced-motion', Settings.reducedMotion);

  let matchHistory = [], savedBadges = [];
  try { savedBadges = window.GuliProgress.loadBadges(localStorage); matchHistory = window.GuliProgress.load(localStorage); } catch (_) { /* storage unavailable */ }

  // Best results per map (most kills in one match), kept in localStorage.
  const BEST_KEY = 'gulimar_best';
  const bestByMap = {};
  try { const raw = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); if (raw && typeof raw === 'object') Object.assign(bestByMap, raw); } catch (err) { /* ignore */ }
  function bestFor(mapId) { return mapId && bestByMap[mapId] ? bestByMap[mapId] : null; }
  function updateBest(mapId, kills) {
    if (!mapId) return;
    const cur = bestByMap[mapId];
    if (!cur || Number(kills) > Number(cur.kills || 0)) {
      bestByMap[mapId] = { kills: Number(kills) || 0 };
      try { localStorage.setItem(BEST_KEY, JSON.stringify(bestByMap)); } catch (err) { /* ignore */ }
    }
  }

  // ---------- Weapons data (js/weapons.js) ----------
  const WDATA = window.GULI_WEAPONS || { WEAPONS: {}, PICKUP_WEAPONS: [], BOT_WEAPONS: [], KILL_LINES: {} };
  const { WEAPONS, PICKUP_WEAPONS, BOT_WEAPONS, KILL_LINES } = WDATA;
  const ZOOM_LEVELS = Array.isArray(WDATA.ZOOM_LEVELS) && WDATA.ZOOM_LEVELS.length ? WDATA.ZOOM_LEVELS.slice() : [1, 2, 4, 7];
  const GRENADES = WDATA.GRENADES || {
    bomaa: { name: 'বোমা', color: '#f42a41', fuse: 1.6, radius: 185, dmg: 95 },
    paad: { name: 'পাদ', color: '#7bd93a', fuse: 1.15, radius: 132, dmg: 14 },
  };

  // ---------- Map data ----------
  const MAPS = Array.isArray(window.GULI_MAPS) && window.GULI_MAPS.length ? window.GULI_MAPS : [];
  let selectedMap = MAPS[0] || null;
  let map = selectedMap;

  // ---------- HUD layout (top bar + corner buttons) ----------
  // Top bar: [life + fuel] [timer] [gun card + bomb/gas chip]. Corners: small zoom (left) and settings (right).
  const ZOOMUI = { x: 14, y: 14, w: 112, h: 56 };
  const SETUI = { x: VIEW_W - 16 - 64, y: 14, w: 64, h: 56 };
  const MUTEUI = { x: SETUI.x - 10 - 64, y: 14, w: 64, h: 56 };
  const HUD_CARDS = {
    fuel: { x: 326, y: 14, w: 208, h: 60 },
    time: { x: 542, y: 14, w: 116, h: 60 },
    ammo: { x: 666, y: 14, w: 288, h: 60 },
  };
  const GUN_HIT = { x: HUD_CARDS.ammo.x + 5, y: HUD_CARDS.ammo.y + 5, w: 188, h: 50 };
  const NADE_HIT = { x: HUD_CARDS.ammo.x + 198, y: HUD_CARDS.ammo.y + 5, w: 84, h: 50 };
  let HUD_SCALE = 1.35;
  function applyVisualSettings() {
    HUD_SCALE = 1.35 * Math.min(1.15, Settings.uiScale);
    document.body.classList.toggle('high-contrast', Settings.highContrast);
    document.body.classList.toggle('color-assist', Settings.colorAssist);
    document.documentElement.style.setProperty('--ui-scale', String(Settings.uiScale));
  }
  applyVisualSettings();
  function resizeViewport() {
    const aspect = innerWidth / Math.max(1, innerHeight);
    VIEW_W = aspect >= 1 ? Math.round(Math.max(1280, 720 * aspect)) : 1280;
    VIEW_H = aspect >= 1 ? Math.round(Math.max(720, 1280 / aspect)) : 720;
    canvas.width = VIEW_W; canvas.height = VIEW_H;
    const shift = (VIEW_W - 1280) / 2;
    HUD_CARDS.fuel.x = 326 + shift; HUD_CARDS.time.x = 542 + shift; HUD_CARDS.ammo.x = 666 + shift;
    GUN_HIT.x = HUD_CARDS.ammo.x + 5; NADE_HIT.x = HUD_CARDS.ammo.x + 198;
    SETUI.x = VIEW_W - 16 - SETUI.w; MUTEUI.x = SETUI.x - 10 - MUTEUI.w;
  }
  resizeViewport();
  window.addEventListener('resize', resizeViewport);
  function cardPoint(sx, sy) {
    return { x: (sx - VIEW_W / 2) / HUD_SCALE + VIEW_W / 2, y: sy / HUD_SCALE };
  }
  // Zoom level -> render scale. 1x = most zoom in (closest), 7x = most zoom out (widest).
  const ZOOM_SCALES = { 1: 2.0, 2: 1.45, 4: 1.0, 7: 0.62 };
  function zoomScaleForLevel(level) { return ZOOM_SCALES[level] || 1; }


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
  const FONT_DISP = '"Hind Siliguri", "Nirmala UI", "Noto Sans Bengali", sans-serif';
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
    for (let x = -300; x < 5200; x += 70 + r() * 90) {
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
    for (let x = -300; x < 5300; x += 110 + r() * 110) {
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
        applyAudio();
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
        applyAudio();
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
        case 'flame': this.hiss(0.14, 0.24, 950, 'bandpass'); break;
        case 'potka': this.tone(540, 190, 0.08, 'square', 0.18); this.hiss(0.09, 0.16, 1900, 'bandpass'); break;
        case 'gas': this.hiss(0.6, 0.42, 650, 'bandpass'); this.tone(96, 52, 0.42, 'sawtooth', 0.14); break;
        case 'boom': this.hiss(0.7, 0.8, 420, 'lowpass'); this.tone(110, 32, 0.55, 'sine', 0.55); break;
        case 'hit': this.tone(260, 140, 0.05, 'square', 0.09); break;
        case 'hitmark': this.tone(980, 700, 0.035, 'square', 0.12); break;
        case 'pad': this.tone(220, 720, 0.16, 'sine', 0.3); this.hiss(0.08, 0.2, 1400, 'bandpass'); break;
        case 'zip': this.hiss(0.24, 0.16, 2600, 'bandpass'); break;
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
  const music = window.GuliMusic.createMusic();
  applyAudio = () => {
    Sound.muted = Settings.muted;
    if (Sound.master && Sound.ac) {
      Sound.master.gain.setTargetAtTime(Settings.muted ? 0 : .28 * Settings.effectsVolume, Sound.ac.currentTime, .04);
    }
    music.sync(Sound.ac, Settings.musicVolume, Settings.muted, document.hidden);
  };
  document.addEventListener('visibilitychange', applyAudio);
  applyAudio();

  // ---------- Input ----------
  const keys = Object.create(null);
  const mouse = { sx: VIEW_W / 2, sy: VIEW_H / 2, x: 0, y: 0, down: false, prevDown: false };
  let mouseMoveT = -1e9;
  const touch = {
    moveX: 0, moveY: 0, moveJet: false, jetBtn: false, jet: false,
    fire: false, aimActive: false, aimAng: 0, aimMag: 0,
  };

  function isEditing(target) {
    return !!target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
  }
  window.addEventListener('keydown', (e) => {
    if (isEditing(e.target) && e.code !== 'Escape') return;
    const modal = document.getElementById('modal');
    if (e.code === 'Escape' && !e.repeat && modal && !modal.classList.contains('hidden')) {
      e.preventDefault(); modal.querySelector('#modal-close').click(); return;
    }
    if (!state && e.code === 'Escape' && !e.repeat && backFromOverlay()) { e.preventDefault(); return; }
    if (state && !state.over && !hintOpen && !(modal && !modal.classList.contains('hidden')) && e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      if (paused) forceResume(); else setPaused(true);
      return;
    }
    if (paused || (modal && !modal.classList.contains('hidden')) || hintOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    if (state && !state.over && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (state && state.online) {
      if (!paused && !e.ctrlKey && !e.metaKey && !e.altKey) {
        keys[e.code] = true;
        if (!e.repeat) onlineScene.key(e.code);
      }
      return;
    }
    if (!e.repeat && state && !state.over) {
      const p = state.player;
      if (!p.dead) {
        if (e.code === 'KeyX') requestNearbyPickup();
        else if (e.code === 'KeyQ') toggleWeapon(p);
        else if (e.code === 'Digit1') switchWeapon(p, 0);
        else if (e.code === 'Digit2') switchWeapon(p, 1);
        else if (e.code === 'KeyR') startReload(p);
        else if (e.code === 'KeyF' || e.code === 'KeyV') melee(p);
        else if (e.code === 'KeyG' || e.code === 'KeyE') throwGrenade(p);
        else if (e.code === 'KeyB') { toggleNadeType(p); Sound.play('click'); }
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'Equal' || e.code === 'NumpadAdd') cycleZoom(1);
        else if (e.code === 'Minus' || e.code === 'NumpadSubtract') cycleZoom(-1);
        else if (e.code === 'Digit0' || e.code === 'Numpad0') resetZoom();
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
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || !e.pointerType) mouseMoveT = performance.now(); });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    mouse.down = false;
    mouse.prevDown = false;
    resetTouchInput();
    if (state && !state.over && !state.online) setPaused(true);
  });

  // Sound unlocks on the first tap / key anywhere (mobile browsers need a user gesture).
  window.addEventListener('pointerdown', () => Sound.init(), { passive: true });
  window.addEventListener('touchstart', () => Sound.init(), { passive: true });
  window.addEventListener('keydown', () => Sound.init());

  // ---------- Pause on tab/app switch, first-time hint, portrait rotate hint ----------
  const pauseButton = document.getElementById('match-pause');
  if (pauseButton) pauseButton.addEventListener('click', () => { if (state && !state.over) setPaused(true); });
  function syncPauseButton() {
    if (pauseButton) pauseButton.classList.toggle('hidden', !state || state.over || paused || hintOpen);
  }
  const HINT_KEY = 'gulimar_hint_seen';
  let paused = false, rotatePaused = false, hintOpen = false;

  function setPaused(on) {
    if (!state || state.over || hintOpen || rotatePaused) on = false;
    paused = !!on;
    syncPauseButton();
    const el = document.getElementById('pause-screen');
    if (el) el.classList.toggle('hidden', !paused);
    if (paused) {
      const prompt = document.getElementById('pickup-prompt');
      if (prompt) prompt.classList.add('hidden');
      const resume = document.getElementById('resume-btn');
      if (resume) resume.focus();
      Sound.setJet(false);
      for (const k in keys) keys[k] = false;
      mouse.down = false; mouse.prevDown = false;
      resetTouchInput();
    }
  }
  function forceResume() {
    paused = false;
    syncPauseButton();
    const el = document.getElementById('pause-screen');
    if (el) el.classList.add('hidden');
  }
  function hintSeen() {
    try { return localStorage.getItem(HINT_KEY) === '1'; } catch (err) { return true; }
  }
  function showFirstHint() {
    if (!state || state.over || hintSeen()) { hintOpen = false; return; }
    hintOpen = true;
    syncPauseButton();
    const el = document.getElementById('first-hint');
    if (el) el.classList.remove('hidden');
    const practice = document.getElementById('practice-keys');
    if (!IS_TOUCH && practice) practice.focus();
    else document.getElementById('first-hint-ok').focus();
    resetTouchInput();
    mouse.down = false; mouse.prevDown = false;
  }
  function hideFirstHint(markSeen) {
    hintOpen = false;
    syncPauseButton();
    const el = document.getElementById('first-hint');
    if (el) el.classList.add('hidden');
    if (markSeen) { try { localStorage.setItem(HINT_KEY, '1'); } catch (err) { /* ignore */ } }
  }
  function hideMatchOverlays() {
    const prompt = document.getElementById('pickup-prompt');
    if (prompt) prompt.classList.add('hidden');
    requestedPickup = null;
    hideFirstHint(false);
    forceResume();
    updateRotateHint();
  }
  function updateRotateHint() {
    const el = document.getElementById('rotate-hint');
    const show = IS_TOUCH && !!state && !state.over && window.innerHeight > window.innerWidth;
    rotatePaused = show;
    if (el) el.classList.toggle('show', show);
    if (show) {
      forceResume();
      Sound.setJet(false);
      for (const k in keys) keys[k] = false;
      mouse.down = false; mouse.prevDown = false;
      resetTouchInput();
    }
  }
  window.addEventListener('resize', updateRotateHint);
  window.addEventListener('orientationchange', () => setTimeout(updateRotateHint, 120));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state && !state.over && !state.online) setPaused(true);
    else updateRotateHint();
  });
  window.addEventListener('keydown', (e) => {
    if (!hintOpen) return;
    const key = { KeyA: 'left', KeyD: 'right', Space: 'jump' }[e.code];
    if (!key || (e.code === 'Space' && e.target.tagName === 'BUTTON')) return;
    e.preventDefault();
    const el = document.querySelector('[data-practice="' + key + '"]');
    if (el) el.classList.add('practiced');
  });
  // Keep keyboard focus inside the active dialog.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const modal = document.getElementById('modal');
    const dialog = modal && !modal.classList.contains('hidden') ? modal :
      hintOpen ? document.getElementById('first-hint') :
      paused ? document.getElementById('pause-screen') : null;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]'));
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      e.preventDefault(); first.focus();
    }
  });
  const hintOkBtn = document.getElementById('first-hint-ok');
  if (hintOkBtn) hintOkBtn.addEventListener('click', () => { Sound.init(); Sound.play('click'); hideFirstHint(true); });
  const resumeBtn = document.getElementById('resume-btn');
  if (resumeBtn) resumeBtn.addEventListener('click', () => { Sound.init(); Sound.play('click'); forceResume(); });

  function updateMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
    mouse.sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
  }
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    if (toggleGadgetAt((e.clientX - r.left) * VIEW_W / r.width, (e.clientY - r.top) * VIEW_H / r.height)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  function zoomHit(sx, sy) {
    return sx >= ZOOMUI.x && sx <= ZOOMUI.x + ZOOMUI.w && sy >= ZOOMUI.y && sy <= ZOOMUI.y + ZOOMUI.h;
  }
  function setHit(sx, sy) {
    return sx >= SETUI.x && sx <= SETUI.x + SETUI.w && sy >= SETUI.y && sy <= SETUI.y + SETUI.h;
  }
  function muteHit(sx, sy) {
    return sx >= MUTEUI.x && sx <= MUTEUI.x + MUTEUI.w && sy >= MUTEUI.y && sy <= MUTEUI.y + MUTEUI.h;
  }
  function gunHit(sx, sy) {
    const pt = cardPoint(sx, sy); sx = pt.x; sy = pt.y;
    return sx >= GUN_HIT.x && sx <= GUN_HIT.x + GUN_HIT.w && sy >= GUN_HIT.y && sy <= GUN_HIT.y + GUN_HIT.h;
  }
  function nadeHit(sx, sy) {
    const pt = cardPoint(sx, sy); sx = pt.x; sy = pt.y;
    return sx >= NADE_HIT.x && sx <= NADE_HIT.x + NADE_HIT.w && sy >= NADE_HIT.y && sy <= NADE_HIT.y + NADE_HIT.h;
  }
  function overHud(sx, sy) {
    return zoomHit(sx, sy) || setHit(sx, sy) || muteHit(sx, sy) || gunHit(sx, sy) || nadeHit(sx, sy);
  }
  function hudClick(sx, sy) {
    if (!state || state.over) return false;
    const pt = cardPoint(sx, sy), tc = HUD_CARDS.time;
    if (pt.x >= tc.x && pt.x <= tc.x + tc.w && pt.y >= tc.y && pt.y <= tc.y + tc.h) {
      const rows = state.fighters.slice().sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
        .map(f => `<div class="rank-row"><span class="rname">${escapeHtml(f.name)}</span>
          <span class="rstat">কিল ${bnDigits(f.kills)} · মৃত্যু ${bnDigits(f.deaths)} · পার্থক্য ${bnDigits(f.kills - f.deaths)}</span></div>`).join('');
      openModal('ম্যাচের স্কোর', `<div class="ranks">${rows}</div>`);
      return true;
    }
    if (zoomHit(sx, sy)) {
      Sound.init();
      cycleZoom(1, true);
      Sound.play('click');
      return true;
    }
    if (setHit(sx, sy)) {
      Sound.init(); Sound.play('click');
      openSettings(true);
      return true;
    }
    if (muteHit(sx, sy)) {
      Sound.init();
      Settings.muted = !Settings.muted;
      Sound.muted = Settings.muted;
      if (Sound.muted) Sound.setJet(false);
      saveProfile();
      if (!Settings.muted) Sound.play('click');
      return true;
    }
    const p = state.player;
    if (p && !p.dead) {
      if (gunHit(sx, sy)) {
        Sound.init();
        if (p.slots[1] && p.slots[1].key) toggleWeapon(p);
        else Sound.play('click');
        return true;
      }
      if (nadeHit(sx, sy)) {
        Sound.init();
        toggleNadeType(p);
        Sound.play('click');
        return true;
      }
    }
    return false;
  }

  canvas.addEventListener('mousemove', (e) => {
    updateMousePos(e);
    if (state && !state.over) canvas.style.cursor = overHud(mouse.sx, mouse.sy) ? 'pointer' : 'crosshair';
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) {
      if (state && !state.over && !state.player.dead) {
        if (state.online) onlineScene.action('melee'); else melee(state.player);
      }
      return;
    }
    if (e.button !== 0) return;
    updateMousePos(e);
    if (hudClick(mouse.sx, mouse.sy)) return;
    mouse.down = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // Touch / pen taps on the canvas HUD chips (zoom pill, settings, gun chip, bomb chip).
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (!state || state.over) return;
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
    const sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
    if (hudClick(sx, sy)) e.preventDefault();
  });
  window.addEventListener('wheel', (e) => {
    if (!state || state.over || !state.player || state.player.dead) return;
    if (e.deltaY === 0) return;
    e.preventDefault();
    cycleZoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  // ---------- Touch controls: move joystick (left), aim+fire joystick (right), action buttons ----------
  const joystickResets = [];
  function resetTouchInput() {
    joystickResets.forEach(reset => reset());
    touch.moveX = 0; touch.moveY = 0; touch.moveJet = false; touch.jetBtn = false; touch.jet = false;
    touch.fire = false; touch.aimActive = false; touch.aimMag = 0;
    document.querySelectorAll('#touch .tjoy').forEach((el) => {
      el.classList.remove('on');
      const k = el.querySelector('.tknob');
      if (k) k.style.transform = 'translate(0px, 0px)';
    });
    document.querySelectorAll('#touch .tbtn').forEach((b) => b.classList.remove('on'));
  }
  function syncTouchNadeLabel() {
    const btn = document.getElementById('btn-nade');
    if (!btn) return;
    const p = state && state.player;
    const type = p && p.nadeType === 'paad' ? 'paad' : 'bomaa';
    btn.setAttribute('aria-label', GRENADES[type] ? GRENADES[type].name : 'বোমা');
    btn.classList.toggle('gas', type === 'paad');
  }
  function onTouchBtn(k, down) {
    if (k === 'jet') {
      touch.jetBtn = down;
      touch.jet = down || touch.moveJet;
      return;
    }
    if (!down || !state || state.over || !state.player || state.player.dead) return;
    const p = state.player;
    if (state.online) { onlineScene.action(k); return; }
    if (k === 'switch') toggleWeapon(p);
    else if (k === 'reload') startReload(p);
    else if (k === 'melee') melee(p);
    else if (k === 'nade') throwGrenade(p);
  }
  const JOY_R = 40;
  function setupJoystick(id, onMove) {
    const el = document.getElementById(id);
    if (!el) return;
    const knob = el.querySelector('.tknob');
    let pid = null;
    const apply = (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const radius = id === 'joy-move' ? GuliMovement.radius(r) : JOY_R;
      const v = GuliMovement.vector(dx, dy, radius);
      if (knob) knob.style.transform = 'translate(' + (v.x * radius).toFixed(1) + 'px, ' + (v.y * radius).toFixed(1) + 'px)';
      onMove(v.x, v.y, v.magnitude, false);
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (pid !== null) return;
      pid = e.pointerId;
      Sound.init();
      el.classList.add('on');
      try { el.setPointerCapture(pid); } catch (err) { /* ignore */ }
      apply(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      e.preventDefault();
      apply(e);
    });
    const reset = () => {
      if (pid === null) return;
      const captured = pid;
      pid = null;
      try { if (el.hasPointerCapture(captured)) el.releasePointerCapture(captured); } catch (_) {}
      el.classList.remove('on');
      if (knob) knob.style.transform = 'translate(0px, 0px)';
      onMove(0, 0, 0, true);
    };
    joystickResets.push(reset);
    const end = (e) => { if (e.pointerId === pid) reset(); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  setupJoystick('joy-move', (x, y, mag, reset) => {
    if (reset) {
      touch.moveX = 0; touch.moveY = 0; touch.moveJet = false;
      touch.jet = touch.jetBtn;
      return;
    }
    const sample = GuliMovement.moveSample(x, y, touch.moveJet);
    touch.moveX = sample.moveX; touch.moveY = sample.moveY; touch.moveJet = sample.moveJet;
    touch.jet = touch.jetBtn || touch.moveJet;
  });
  setupJoystick('joy-aim', (x, y, mag, reset) => {
    if (reset) {
      touch.aimActive = false; touch.fire = false; touch.aimMag = 0;
      return;
    }
    touch.aimActive = true;
    touch.fire = true;
    touch.aimMag = mag;
    if (mag > 0.12) touch.aimAng = Math.atan2(y, x);
  });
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
  // Platform graph for the current map (built in buildNav, read by the bot controller).
  let NAV = null;

  // Per-weapon discrete zoom levels (1x, 2x, 4x, 7x). state.camera is the top-left visible world point.
  function zoomCfgFor(f) {
    const levels = zoomLevelsFor(f);
    return { min: levels[0], max: levels[levels.length - 1], levels };
  }
  function zoomKeyFor(f) {
    const slot = f && f.slots ? f.slots[f.idx] : null;
    return (slot && slot.key) || 'gulel';
  }
  function zoomLevelsFor(f) {
    // Every weapon cycles the same four levels with the single zoom button: 1x → 2x → 4x → 7x.
    const levels = ZOOM_LEVELS.filter((v, i) => ZOOM_LEVELS.indexOf(v) === i).sort((a, b) => a - b);
    return levels.length ? levels : [1];
  }
  function retargetZoom(f, snap) {
    if (!state || !f || !f.isPlayer) return;
    const levels = zoomLevelsFor(f), key = zoomKeyFor(f);
    if (!state.zoomPrefs) state.zoomPrefs = {};
    let z = state.zoomPrefs[key];
    if (levels.indexOf(z) === -1) z = levels[0];
    state.zoomPrefs[key] = z;
    state.zoomTarget = z;
    if (snap || state.zoom == null) state.zoom = zoomScaleForLevel(z);
  }
  function cycleZoom(dir, wrap) {
    if (!state || state.over || !state.player) return;
    const levels = zoomLevelsFor(state.player), key = zoomKeyFor(state.player);
    if (!state.zoomPrefs) state.zoomPrefs = {};
    const cur = state.zoomTarget != null ? state.zoomTarget : levels[0];
    let idx = levels.indexOf(cur);
    if (idx < 0) {
      idx = 0;
      for (let i = 0; i < levels.length; i++) if (levels[i] <= cur) idx = i;
    }
    let nextIdx = idx + (dir >= 0 ? 1 : -1);
    if (wrap) nextIdx = (nextIdx + levels.length) % levels.length;
    else nextIdx = clamp(nextIdx, 0, levels.length - 1);
    const next = levels[nextIdx];
    state.zoomPrefs[key] = next;
    state.zoomTarget = next;
  }
  function resetZoom() {
    if (!state || state.over || !state.player) return;
    const levels = zoomLevelsFor(state.player), key = zoomKeyFor(state.player);
    if (!state.zoomPrefs) state.zoomPrefs = {};
    state.zoomPrefs[key] = levels[0];
    state.zoomTarget = levels[0];
  }
  function toggleNadeType(f) {
    if (!f) return;
    f.nadeType = f.nadeType === 'paad' ? 'bomaa' : 'paad';
    if (f.isPlayer) syncTouchNadeLabel();
  }
  function nadeTypeName(f) {
    return f && f.nadeType === 'paad' ? 'পাদ' : 'বোমা';
  }

  function gulelSlot() {
    return { key: 'gulel', mag: WEAPONS.gulel.mag, reserve: Infinity };
  }

  function makeFighter(name, color, isPlayer, sp) {
    return {
      name, color, isPlayer, charId: DEFAULT_CHAR, rig: makeRig(), bubble: null, lastLine: '',
      x: sp.x, y: sp.y, vx: 0, vy: 0, w: EW, h: EH,
      hp: 100, maxHp: 100,
      fuel: FUEL_MAX, fuelWait: 0,
      grounded: false, jetting: false, blockedX: 0,
      aim: 0,
      slots: [gulelSlot(), { key: null, mag: 0, reserve: 0 }],
      idx: 0,
      cooldown: 0, reloadT: 0,
      grenades: GRENADE_MAX, nadeCd: 0, nadeType: 'bomaa',
      meleeCd: 0, meleeSwing: 0,
      dead: false, respawnTimer: 0, hitFlash: 0, spawnProtect: 0,
      kills: 0, deaths: 0, shootTimer: 0, nadeTimer: 2, focus: null, seenT: 0,
      zip: null, zipCd: 0, spikeCd: 0,
      death: null,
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
      const d = WEAPONS[k] || WEAPONS.gulel;
      f.slots = [gulelSlot(), { key: k, mag: d.mag, reserve: d.reserve }];
      f.idx = 1;
    }
    f.reloadT = 0;
    f.cooldown = 0;
    f.grenades = GRENADE_MAX;
    f.nadeCd = 0;
    if (!f.isPlayer) f.nadeType = Math.random() < 0.4 ? 'paad' : 'bomaa';
    f.meleeCd = 0;
    f.meleeSwing = 0;
    f.nadeTimer = 2 + Math.random() * 3;
    f.focus = null; f.seenT = 0;
    f.zip = null; f.zipCd = 0; f.spikeCd = 0;
    // reset bot navigation state
    f.navPath = null; f.navNode = -1; f.navGoalNode = -1; f.fly = null;
    f.stuckT = 0; f.unstickT = 0; f.unstickDir = 0; f.chk = 0;
    f.lootGoal = null; f.lootT = 0; f.repathT = 0; f.banNode = -1; f.banT = 0;
    f.strafeDir = 0; f.strafeT = 0; f.navWait = false;
    f.lastX = f.x; f.lastY = f.y;
  }

  function newMatch(m) {
    map = m;
    for (const pd of m.pads || []) pd.direction = 0;
    for (const z of m.zips || []) {
      if (z.reversed) reverseZip(z);
      z.switchX = z.x1; z.switchY = z.y1 - 24;
    }
    WORLD = { w: m.w, h: m.h };
    NAV = buildNav(m);
    // Put moving platforms back at their start position.
    for (const bl of m.blocks) if (bl.move) { bl.x = bl.move.x0; bl.dx = 0; }
    const pdef = charById(Settings.character);
    const pname = cleanName(Settings.name) || randomName();
    const player = makeFighter(pname, pdef.colors.accent, true, m.spawns[0]);
    player.charId = pdef.id;
    player.nadeType = 'bomaa';
    resetLoadout(player);
    // Bots: different characters (never the player's) and random names from the list.
    const botChars = CHARACTERS.filter((c) => c.id !== pdef.id);
    for (let i = botChars.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = botChars[i]; botChars[i] = botChars[j]; botChars[j] = tmp; }
    const botNames = NAMES.slice();
    for (let i = botNames.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = botNames[i]; botNames[i] = botNames[j]; botNames[j] = tmp; }
    const botSpawns = [2, 4, 7, 8];
    const bots = [];
    for (let i = 0; i < 1; i++) {
      const bdef = botChars[i % botChars.length];
      let bname = cleanName(botNames[i % botNames.length]) || randomName();
      if (bname === pname) bname = randomName();
      const b = makeFighter(bname, bdef.colors.accent, false, m.spawns[botSpawns[i]]);
      b.charId = bdef.id;
      resetLoadout(b);
      bots.push(b);
    }
    const pickups = m.pickups.map((p) => ({
      x: p.x, y: p.y, w: 40, h: 40,
      weapon: randPick(PICKUP_WEAPONS),
      active: true, timer: 0,
    }));
    const kits = m.kits.map((k) => ({ x: k.x, y: k.y, active: true, timer: 0 }));
    state = {
      time: Settings.matchMinutes * 60, elapsed: 0, over: false, countdown: 3, cdShown: 4, goT: 0,
      map: m,
      player,
      fighters: [player, ...bots],
      bullets: [], grenades: [], gasClouds: [], effects: [], pickups, kits, feed: [], hitmark: null,
      fuels: (m.fuels || []).map((p) => ({ x: p.x, y: p.y, active: true, timer: 0 })),
      camera: { x: 0, y: 0 },
      zoom: 1, zoomTarget: 1, zoomPrefs: {},
      shake: 0,
    };
    resetTouchInput();
    syncTouchNadeLabel();
    mouse.down = false; mouse.prevDown = false;
    forceResume();
    showFirstHint();
    updateRotateHint();
    retargetZoom(player, true);
    const cam = state.camera;
    const z0 = state.zoom, visW = VIEW_W / z0, visH = VIEW_H / z0;
    cam.x = clamp(player.x - visW / 2, 0, Math.max(0, WORLD.w - visW));
    cam.y = clamp(player.y - visH / 2 + 40, 0, Math.max(0, WORLD.h - visH));
  }

  function reverseZip(z) {
    [z.x1, z.x2] = [z.x2, z.x1];
    [z.y1, z.y2] = [z.y2, z.y1];
    z.dx = -z.dx; z.dy = -z.dy; z.ux = -z.ux; z.uy = -z.uy;
    z.reversed = !z.reversed;
  }

  function toggleGadgetAt(sx, sy) {
    if (!state || state.over || paused || rotatePaused || state.player.dead) return false;
    const z = (map.zips || []).find(z => {
      const x = (z.switchX - state.camera.x) * state.zoom;
      const y = (z.switchY - state.camera.y) * state.zoom;
      return Math.hypot(sx - x, sy - y) < 23 * state.zoom &&
        Math.hypot(state.player.x - z.switchX, state.player.y - z.switchY) < 150 &&
        !state.fighters.some(f => f.zip && f.zip.z === z);
    });
    if (!z) {
      let pad = null, padSide = 0;
      for (const pd of map.pads || []) {
        for (const sd of [-1, 1]) {
          const x = pd.x + sd * (pd.r + 15), y = pd.y - 20;
          if (Math.hypot(sx - (x - state.camera.x) * state.zoom, sy - (y - state.camera.y) * state.zoom) < 20 * state.zoom &&
            Math.hypot(state.player.x - x, state.player.y - y) < 150) { pad = pd; padSide = sd; break; }
        }
        if (pad) break;
      }
      if (!pad) return false;
      pad.direction = pad.direction === padSide ? 0 : padSide;
      uiSound();
      return true;
    }
    reverseZip(z);
    NAV = buildNav(map);
    uiSound();
    return true;
  }

  function drawGadgetSwitches() {
    for (const z of map.zips || []) {
      if (z.switchX == null) continue;
      const x = z.switchX, y = z.switchY;
      ctx.save();
      ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#0b2a24'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0b2a24'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(z.reversed ? '↶' : '↷', x, y + 1);
      ctx.restore();
    }
    for (const pd of map.pads || []) {
      for (const sd of [-1, 1]) {
        const x = pd.x + sd * (pd.r + 15), y = pd.y - 20;
        const active = pd.direction === sd;
        ctx.save();
        ctx.globalAlpha = active ? 1 : 0.82;
        ctx.fillStyle = active ? '#ffc93c' : PAL.cream;
        ctx.strokeStyle = '#0b2a24'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0b2a24'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(sd < 0 ? '↖' : '↗', x, y + 1);
        ctx.restore();
      }
    }
  }

  // Match population grows with elapsed time and the player's progress.
  function updatePopulation() {
    const level = 1 + Math.floor(state.player.kills / 5);
    const target = Math.min(4, 1 + Math.floor(state.elapsed / 60) + level - 1);
    while (state.fighters.length - 1 < target) {
      const i = state.fighters.length - 1;
      const def = CHARACTERS.filter(c => c.id !== state.player.charId)[i % Math.max(1, CHARACTERS.length - 1)] || CHARACTERS[0];
      const sp = map.spawns[(i * 2 + 2) % map.spawns.length];
      const bot = makeFighter(randomName(), def.colors.accent, false, sp);
      bot.charId = def.id;
      bot.spawnProtect = SPAWN_PROTECT;
      resetLoadout(bot);
      state.fighters.push(bot);
    }
  }

  function addFeed(text, color) {
    state.feed.unshift({ text, color, t: 0 });
    if (state.feed.length > 3) state.feed.pop();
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
    if (f.isPlayer) {
      Sound.play('reload');
      retargetZoom(f, false);
    }
  }

  function toggleWeapon(f) {
    switchWeapon(f, f.idx === 0 ? 1 : 0);
  }

  function startReload(f) {
    if (f.dead || f.reloadT > 0) return;
    const slot = curSlot(f);
    if (!slot || !slot.key) return;
    const def = WEAPONS[slot.key];
    if (!def) return;
    if (slot.mag >= def.mag || slot.reserve <= 0) return;
    f.reloadT = def.reload;
    if (f.isPlayer) Sound.play('reload');
  }

  function finishReload(f) {
    const slot = curSlot(f);
    if (!slot || !slot.key) return;
    const def = WEAPONS[slot.key];
    if (!def) return;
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
    if (!def) return;
    if (slot.mag <= 0) {
      if (slot.reserve > 0) startReload(e);
      else if (e.idx !== 0) switchWeapon(e, 0);
      return;
    }
    e.cooldown = def.cooldown;
    if (e.rig) e.rig.recoil = 1;
    const ox = e.x + Math.cos(e.aim) * 24, oy = e.y - 6 + Math.sin(e.aim) * 24;
    const baseLife = def.life || (def.kind === 'rocket' ? 3 : 1.4);
    for (let i = 0; i < def.pellets; i++) {
      const a = e.aim + (Math.random() - 0.5) * 2 * def.spread;
      const speed = def.speed * (def.pellets > 1 || def.kind === 'flame' ? 0.85 + Math.random() * 0.3 : 1);
      const shot = {
        x: ox, y: oy,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        owner: e, dmg: e.isPlayer ? def.dmg : Math.max(1, Math.round(def.dmg * (BOT_LEVELS[Settings.difficulty] || BOT_LEVELS.normal).dmg)),
        life: baseLife * (def.pellets > 1 || def.kind === 'flame' ? 0.85 + Math.random() * 0.3 : 1),
        kind: def.kind, color: def.color, wkey: slot.key,
      };
      if (def.boomR) { shot.boomR = def.boomR; shot.boomDmg = def.boomDmg; }
      if (def.kind === 'flame') { shot.life0 = baseLife; shot.r = 6 + Math.random() * 5; }
      state.bullets.push(shot);
    }
    slot.mag--;
    if (def.kick) {
      e.vx -= Math.cos(e.aim) * def.kick;
      e.vy -= Math.sin(e.aim) * def.kick;
    }
    if (def.kind !== 'flame') state.effects.push({ type: 'flash', x: ox, y: oy, color: def.color, t: 0, life: 0.085 });
    if (state.effects.length > 480) state.effects.splice(0, state.effects.length - 480);
    if (e.isPlayer || distToPlayer(e) < 700) {
      if (def.kind !== 'flame' || Math.random() < 0.2) Sound.play(def.snd);
    }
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

  function currentNadeType(f) {
    return f && f.nadeType === 'paad' ? 'paad' : 'bomaa';
  }

  function throwGrenade(f) {
    if (f.dead || f.grenades <= 0 || f.nadeCd > 0) return;
    const type = currentNadeType(f);
    const gd = GRENADES[type] || GRENADES.bomaa;
    f.grenades--;
    f.nadeCd = 0.5;
    const sp = 660;
    state.grenades.push({
      x: f.x + Math.cos(f.aim) * 24,
      y: f.y - 8 + Math.sin(f.aim) * 24,
      vx: Math.cos(f.aim) * sp + f.vx * 0.3,
      vy: Math.sin(f.aim) * sp + f.vy * 0.2 - 30,
      fuse: gd.fuse || 1.6, type, owner: f, spin: 0,
    });
    if (f.isPlayer || distToPlayer(f) < 700) Sound.play('throw');
  }

  function damage(f, amount, source, kind) {
    if (f.dead) return;
    if (f.spawnProtect > 0) return; // spawn shield after respawn
    f.hp -= amount;
    f.hitFlash = 0.15;
    if (f.rig) f.rig.flash = 0.08;
    if ((source && source.isPlayer) || f.isPlayer) {
      if (kind !== 'mashal' || Math.random() < 0.2) Sound.play('hit');
    }
    if (f.hp <= 0) kill(f, source, kind);
  }

  function weaponNameBn(kind) {
    if (!kind) return '';
    const extra = { bomaa: 'বোমা', paad: 'পাদ', rocket: 'রকেট', lathi: 'লাঠি', spike: 'কাঁটা', water: 'পানি' };
    if (WEAPONS && WEAPONS[kind] && WEAPONS[kind].name) return WEAPONS[kind].name;
    return extra[kind] || '';
  }

  function kill(victim, killer, kind) {
    victim.dead = true;
    victim.deaths++;
    victim.respawnTimer = RESPAWN_TIME;
    victim.vx = 0; victim.vy = 0; victim.jetting = false; victim.hp = 0;
    victim.bubble = null;
    victim.death = { by: killer && killer !== victim ? killer.name : '', kind: kind || '' };
    let entry;
    if (killer && killer !== victim) {
      killer.kills++;
      const kdef = charById(killer.charId);
      const killLine = randPick(kdef.lines.kill);
      killer.bubble = { text: killLine, t: 0 };
      entry = { t: 0, kills: true, killer, victim, line: killLine, own: killer.isPlayer || victim.isPlayer, ownKill: killer.isPlayer, kind: kind || '' };
      if (killer.isPlayer) Sound.play('kill');
    } else {
      const lines = KILL_LINES[kind] || (kind === 'rocket' ? KILL_LINES.bajrapat : null) || ['ধপাস!'];
      entry = { t: 0, kills: true, killer: null, victim, text: randPick(lines), own: victim.isPlayer, ownKill: false, kind: kind || '' };
    }
    // Same killer + victim + weapon message already showing: replace it instead of repeating.
    const dedupeKey = (killer && killer !== victim ? killer.name : '') + '>' + victim.name + '>' + (kind || '');
    state.feed = state.feed.filter((e) => !(e.kills && e.dedupeKey === dedupeKey));
    entry.dedupeKey = dedupeKey;
    state.feed.unshift(entry);
    if (state.feed.length > 5) state.feed.pop();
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
          const k = owner && !owner.isPlayer ? (BOT_LEVELS[Settings.difficulty] || BOT_LEVELS.normal).dmg : 1;
          damage(f, Math.max(1, Math.round((dmg * fall + 10) * k)), owner, kind);
        }
      }
    }
  }

  // Pick a spawn away from living enemies and the spot the fighter just died on.
  function pickSpawn(f) {
    const list = map.spawns;
    if (!list || !list.length) return { x: 0, y: 0 };
    const dx0 = f.x, dy0 = f.y;
    let best = list[0], bestScore = -Infinity;
    for (let i = 0; i < list.length; i++) {
      const sp = list[i];
      let minE = 99999;
      for (const o of state.fighters) {
        if (o === f || o.dead) continue;
        const d = Math.hypot(o.x - sp.x, o.y - sp.y);
        if (d < minE) minE = d;
      }
      let score = Math.min(minE, 900);
      if (minE < 260) score -= (260 - minE) * 4.5;
      const dDeath = Math.hypot(sp.x - dx0, sp.y - dy0);
      if (dDeath < 170) score -= (170 - dDeath) * 2.2;
      // mild preference for spawns nobody is standing on / near
      for (const o of state.fighters) {
        if (o === f) continue;
        const d = Math.hypot(o.x - sp.x, o.y - sp.y);
        if (d < 70) score -= 300;
      }
      score += Math.random() * 28;
      if (score > bestScore) { bestScore = score; best = sp; }
    }
    return best;
  }

  function respawn(f) {
    const sp = pickSpawn(f);
    f.x = sp.x; f.y = sp.y;
    f.vx = 0; f.vy = 0;
    f.hp = f.maxHp;
    f.fuel = FUEL_MAX; f.fuelWait = 0;
    f.dead = false; f.hitFlash = 0; f.jetting = false; f.spawnProtect = SPAWN_PROTECT;
    f.grounded = false; f.blockedX = 0;
    f.aim = 0; f.focus = null; f.seenT = 0;
    f.bubble = null;
    if (f.rig) {
      f.rig.deadT = 0; f.rig.spawnT = 0.7; f.rig.flash = 0; f.rig.recoil = 0; f.rig.meleeP = -1;
      f.rig.slack[0] = f.rig.slack[1] = f.rig.slack[2] = f.rig.slack[3] = 0;
      f.rig.slackV[0] = f.rig.slackV[1] = f.rig.slackV[2] = f.rig.slackV[3] = 0;
    }
    resetLoadout(f);
    if (f.isPlayer) retargetZoom(f, true);
  }

  // ---------- Physics ----------
  function stepFighter(f, move, wantJet, dt) {
    // Zipline: grab a rope in the air (not while jetting) and slide to its low end. Jet lets go.
    if (f.zip) {
      const z = f.zip.z;
      f.zip.t += (ZIP_SPEED * dt) / z.len;
      if (f.zip.t >= 1 || wantJet) {
        f.vx = z.ux * ZIP_SPEED * (wantJet ? 0.4 : 0.8);
        f.vy = z.uy * ZIP_SPEED * (wantJet ? 0.4 : 0.8) - (wantJet ? 170 : 0);
        f.zip = null; f.zipCd = 0.5;
      } else {
        const t = f.zip.t;
        f.x = z.x1 + z.dx * t;
        f.y = z.y1 + z.dy * t + 18;
        f.vx = z.ux * ZIP_SPEED; f.vy = z.uy * ZIP_SPEED;
        f.grounded = false; f.jetting = false;
        if (f.isPlayer) Sound.setJet(false);
        return;
      }
    } else if (map.zips && !f.grounded && !wantJet && f.zipCd <= 0) {
      for (const z of map.zips) {
        if (f.x < z.minx - 40 || f.x > z.maxx + 40) continue;
        if (f.y - 18 < Math.min(z.y1, z.y2) - 70 || f.y - 18 > Math.max(z.y1, z.y2) + 50) continue;
        const tt = clamp(((f.x - z.x1) * z.dx + ((f.y - 18) - z.y1) * z.dy) / z.len2, 0, 1);
        const px = z.x1 + z.dx * tt, py = z.y1 + z.dy * tt;
        if (Math.hypot(f.x - px, (f.y - 18) - py) < 32) {
          f.zip = { z, t: tt };
          f.vy = 0;
          if (f.isPlayer) Sound.play('zip');
          break;
        }
      }
    }
    // Ride moving platforms (the Sundarbans nouka).
    if (f.grounded) {
      for (const bl of map.blocks) {
        if (!bl.move || !bl.dx) continue;
        if (f.x + f.w / 2 > bl.x && f.x - f.w / 2 < bl.x + bl.w && Math.abs(f.y + f.h / 2 - bl.y) < 4) f.x += bl.dx;
      }
    }
    if (move !== 0) {
      const target = clamp(move, -1, 1) * MOVE_MAX;
      const delta = clamp(target - f.vx, -MOVE_ACCEL * dt, MOVE_ACCEL * dt);
      f.vx += delta;
    } else {
      const drag = f.grounded ? 8 : 2;
      f.vx *= Math.exp(-drag * dt);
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
      if (f.vx > 0) { f.x = bl.x - f.w / 2 - 0.01; f.blockedX = 1; }
      else if (f.vx < 0) { f.x = bl.x + bl.w + f.w / 2 + 0.01; f.blockedX = -1; }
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

    // Jump pads (bouncy tarpaulin) launch fighters up.
    if (map.pads) {
      for (const pd of map.pads) {
        if (Math.abs(f.x - pd.x) < pd.r && f.y + f.h / 2 > pd.y - 26 && f.y + f.h / 2 < pd.y + 20 && f.vy >= -80) {
          f.vy = -PAD_LAUNCH;
          if (pd.direction) f.vx = pd.direction * MOVE_MAX;
          f.grounded = false;
          if (f.isPlayer || distToPlayer(f) < 900) Sound.play('pad');
          state.effects.push({ type: 'puff', x: pd.x, y: pd.y - 6, vx: 0, vy: -90, t: 0, life: 0.3, r: 9 });
          break;
        }
      }
    }
    if (state && state.online) return;
    // Spikes and hot funnels hurt and knock the fighter away.
    if (map.hazards && f.spikeCd <= 0) {
      for (const hz of map.hazards) {
        if (f.x + f.w / 2 > hz.x && f.x - f.w / 2 < hz.x + hz.w && f.y + f.h / 2 > hz.y && f.y - f.h / 2 < hz.y + hz.h) {
          f.spikeCd = 0.7;
          f.vy = -560;
          f.vx += (f.x < hz.x + hz.w / 2 ? -1 : 1) * 260;
          f.grounded = false;
          Sound.play('whack');
          damage(f, SPIKE_DMG, null, 'spike');
          break;
        }
      }
    }

    // Water hazard
    if (map.water && f.y + f.h / 2 > map.water.y + 14 && !f.dead) {
      state.effects.push({ type: 'splash', x: f.x, y: map.water.y, t: 0, life: 0.5 });
      Sound.play('throw');
      kill(f, null, 'water');
      return;
    }

    if (f.zipCd > 0) f.zipCd -= dt;
    if (f.spikeCd > 0) f.spikeCd -= dt;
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
    const kLeft = keys['KeyA'] || keys['ArrowLeft'];
    const kRight = keys['KeyD'] || keys['ArrowRight'];
    let move = (kRight ? 1 : 0) - (kLeft ? 1 : 0);
    if (IS_TOUCH && touch.moveX !== 0) move = touch.moveX;
    const jet = keys['KeyW'] || keys['Space'] || keys['ArrowUp'] || (IS_TOUCH && touch.jet);

    // Aim: right aim joystick (touch) > mouse (when recently moved) > gentle auto-aim on phones.
    const mouseActive = !IS_TOUCH || (performance.now() - mouseMoveT < 2500);
    if (IS_TOUCH && touch.aimActive && touch.aimMag > 0.12) {
      p.aim = touch.aimAng;
    } else if (mouseActive) {
      // Direct aim: the gun points straight at the cursor, with no turn delay.
      const z = state.zoom || 1;
      mouse.x = state.camera.x + mouse.sx / z;
      mouse.y = state.camera.y + mouse.sy / z;
      p.aim = Math.atan2(mouse.y - (p.y - 8), mouse.x - p.x);
    } else {
      const t = autoAimTarget(p);
      if (t) turnToward(p, Math.atan2((t.y - 4) - (p.y - 8), t.x - p.x), 18 * Settings.sens, dt);
    }

    stepFighter(p, move, jet, dt);
    Sound.setJet(p.jetting && !state.over);

    // Holding fire (mouse, J or the aim joystick) shoots again as soon as the cooldown ends, for every weapon.
    const held = mouse.down || keys['KeyJ'] || (IS_TOUCH && touch.fire);
    const def = curDef(p);
    if (!p.dead && def && held) fire(p);
    mouse.prevDown = held;
  }

  // ---------- Bot navigation ----------
  function navOverlapBox(x, y, bl, hw, hh) {
    return x + hw > bl.x && x - hw < bl.x + bl.w && y + hh > bl.y && y - hh < bl.y + bl.h;
  }
  const isLowProp = (bl) => bl.style === 'teastall' || bl.style === 'rickshaw';
  const navClampX = (x, n) => Math.max(n.x0, Math.min(n.x1, x));

  // Approximate the real fighter physics for jump pad and zipline exit trajectories.
  function navSimFlight(m, st, moveDir, maxT) {
    const dt = 1 / 60, hw = EW / 2, hh = EH / 2;
    let x = st.x, y = st.y, vx = st.vx, vy = st.vy, t = 0;
    for (; t < maxT; t += dt) {
      if (moveDir !== 0) {
        vx += moveDir * MOVE_ACCEL * dt;
        if (Math.sign(vx) === moveDir && Math.abs(vx) > MOVE_MAX) vx = moveDir * MOVE_MAX;
      } else if (vx !== 0) vx -= vx * Math.min(1, 1.2 * dt);
      vy += GRAVITY * dt; if (vy > 1100) vy = 1100;
      x += vx * dt;
      for (const bl of m.blocks) {
        if (!navOverlapBox(x, y, bl, hw, hh)) continue;
        if (vx > 0) x = bl.x - hw - 0.01; else if (vx < 0) x = bl.x + bl.w + hw + 0.01;
        vx = 0;
      }
      if (x < hw) { x = hw; if (vx < 0) vx = 0; }
      if (x > m.w - hw) { x = m.w - hw; if (vx > 0) vx = 0; }
      y += vy * dt;
      for (let bi = 0; bi < m.blocks.length; bi++) {
        const bl = m.blocks[bi];
        if (!navOverlapBox(x, y, bl, hw, hh)) continue;
        if (vy > 0) return { res: 'land', bi, x, y: bl.y - hh, t };
        if (vy < 0) { y = bl.y + bl.h + hh; vy = 0; }
      }
      if (m.water && y + hh > m.water.y + 14) return { res: 'water', x, y, t };
    }
    return { res: 'timeout', x, y, t };
  }

  // Build the platform graph for a map: nodes are walkable block-top spans, edges are
  // walk / drop / jetpack / jump pad / zipline moves. Called once per match.
  function buildNav(m) {
    const nodes = [];
    m.blocks.forEach((A, i) => {
      if (isLowProp(A)) return;
      const lo = A.x + EW / 2 + 0.5, hi = A.x + A.w - EW / 2 - 0.5;
      if (hi - lo < 12) return;
      const cuts = [];
      m.blocks.forEach((B, j) => {
        if (i === j || isLowProp(B)) return;
        if (B.y < A.y - 2 && B.y + B.h > A.y - (EH + 2)) cuts.push([B.x - EW / 2 - 1, B.x + B.w + EW / 2 + 1]);
      });
      cuts.sort((a, b) => a[0] - b[0]);
      let segs = [[lo, hi]];
      for (const c of cuts) {
        const out = [];
        for (const s of segs) {
          if (c[1] <= s[0] || c[0] >= s[1]) { out.push(s); continue; }
          if (c[0] > s[0]) out.push([s[0], c[0]]);
          if (c[1] < s[1]) out.push([c[1], s[1]]);
        }
        segs = out;
      }
      for (const s of segs) {
        if (s[1] - s[0] < 16) continue;
        nodes.push({
          bi: i, x0: s[0], x1: s[1], top: A.y, style: A.style,
          rawX0: A.x, rawX1: A.x + A.w, edges: [],
        });
      }
    });
    const nodeAt = (bi, x, margin) => {
      margin = margin || 0;
      for (let k = 0; k < nodes.length; k++) {
        const n = nodes[k];
        if (n.bi === bi && x >= n.x0 - margin && x <= n.x1 + margin) return k;
      }
      return -1;
    };
    const addEdge = (i, j, e) => { e.to = j; nodes[i].edges.push(e); };
    const spanGap = (a, b) => Math.max(0, b.x0 - a.x1, a.x0 - b.x1);
    const rawGap = (a, b) => Math.max(0, b.rawX0 - a.rawX1, a.rawX0 - b.rawX1);
    const landIn = (a, b) => {
      if (a.x1 < b.x0) return b.x0 + 6;
      if (a.x0 > b.x1) return b.x1 - 6;
      return (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2;
    };

    // Walk across touching tops of two different blocks (never between cut spans of one block).
    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const a = nodes[i], b = nodes[j];
        if (a.bi === b.bi) continue;
        const dy = b.top - a.top;
        if (Math.abs(dy) > 2) continue;
        if (rawGap(a, b) > 1) continue;
        if (spanGap(a, b) > EW + 2) continue; // a wall/overhead cut blocks the seam
        let landX;
        if (b.x0 > a.x1) landX = Math.min(b.x1, b.x0 + 4);
        else if (b.x1 < a.x0) landX = Math.max(b.x0, b.x1 - 4);
        else landX = (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2;
        addEdge(i, j, { type: 'walk', landX, cost: (spanGap(a, b) + 24) / MOVE_MAX });
      }
    }

    // Stepping off an open physical block edge and steering in the air toward tx.
    // Returns { ok, t } when the fighter lands on node block b inside its open span.
    function simDrop(A, side, tx, b) {
      const dt = 1 / 60, hw = EW / 2, hh = EH / 2;
      let x = side < 0 ? A.x - hw + 1 : A.x + A.w + hw - 1;
      let y = A.y - hh - 0.01;
      let vx = side * MOVE_MAX * 0.85, vy = 0, t = 0;
      for (; t < 2.6; t += dt) {
        const dx = tx - x;
        const move = Math.abs(dx) > 5 ? (dx > 0 ? 1 : -1) : 0;
        if (move !== 0) {
          vx += move * MOVE_ACCEL * dt;
          if (Math.sign(vx) === move && Math.abs(vx) > MOVE_MAX) vx = move * MOVE_MAX;
        } else if (vx !== 0) {
          vx -= vx * Math.min(1, 1.2 * dt);
          if (Math.abs(vx) < 5) vx = 0;
        }
        vy += GRAVITY * dt; if (vy > 1100) vy = 1100;
        // X axis against blocks
        x += vx * dt;
        for (let bi = 0; bi < m.blocks.length; bi++) {
          const bl = m.blocks[bi];
          if (!navOverlapBox(x, y, bl, hw, hh)) continue;
          if (vx > 0) x = bl.x - hw - 0.01; else if (vx < 0) x = bl.x + bl.w + hw + 0.01;
          vx = 0;
        }
        if (x < hw) { x = hw; if (vx < 0) vx = 0; }
        if (x > m.w - hw) { x = m.w - hw; if (vx > 0) vx = 0; }
        // Y axis against blocks
        y += vy * dt;
        for (let bi = 0; bi < m.blocks.length; bi++) {
          const bl = m.blocks[bi];
          if (!navOverlapBox(x, y, bl, hw, hh)) continue;
          if (vy > 0) {
            if (bi === b.bi && vy > 40) {
              if (x >= b.x0 + 2 && x <= b.x1 - 2) return { ok: true, t };
              return { ok: false };
            }
            y = bl.y - hh; vy = 0;
          } else if (vy < 0) {
            y = bl.y + bl.h + hh; vy = 0;
          }
        }
        if (m.water && y + hh > m.water.y + 6) return { ok: false };
      }
      return { ok: false };
    }

    // Drop off an open physical edge of a block (a cut span end under a block is a wall).
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i], A = m.blocks[a.bi];
      const sides = [];
      if (a.x0 <= A.x + EW / 2 + 2) sides.push(-1);
      if (a.x1 >= A.x + A.w - EW / 2 - 2) sides.push(1);
      if (!sides.length) continue;
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const b = nodes[j];
        if (b.top <= a.top + 2) continue;
        if (b.bi === a.bi) continue;
        let found = null;
        for (const side of sides) {
          const edgeX = side < 0 ? A.x - EW / 2 : A.x + A.w + EW / 2;
          const maxDX = MOVE_MAX * 2.6 + 160;
          if (b.x1 < edgeX - maxDX || b.x0 > edgeX + maxDX) continue;
          const lo = b.x0 + 6, hi = b.x1 - 6;
          if (hi < lo) continue;
          const cands = [clamp(edgeX + side * 170, lo, hi), clamp(edgeX, lo, hi), (lo + hi) / 2, lo, hi];
          let best = null;
          for (const tx of cands) {
            const r = simDrop(A, side, tx, b);
            if (!r.ok) continue;
            const c = 0.35 + r.t * 1.1 + Math.abs(tx - edgeX) / (MOVE_MAX * 8);
            if (!best || c < best.cost) best = { type: 'drop', side, landX: tx, exitX: edgeX, cost: c };
          }
          if (best) { found = best; break; }
        }
        if (found) addEdge(i, j, found);
      }
    }

    // Jump pads: simulate launching from each side of the pad.
    for (const pd of m.pads || []) {
      const launches = [];
      nodes.forEach((n, k) => {
        if (Math.abs(n.top - pd.y) <= 14 && pd.x >= n.x0 - 46 && pd.x <= n.x1 + 46) launches.push(k);
      });
      for (const li of launches) {
        for (const dir of [-1, 1]) {
          const sx = pd.x - dir * 46;
          if (sx < nodes[li].x0 - 2 || sx > nodes[li].x1 + 2) continue;
          const r = navSimFlight(m, { x: sx, y: pd.y - EH / 2 - 2, vx: dir * MOVE_MAX, vy: -PAD_LAUNCH }, dir, 4);
          if (r.res !== 'land' || r.t <= 0.15) continue;
          const tj = nodeAt(r.bi, r.x, 22);
          if (tj < 0 || tj === li) continue;
          addEdge(li, tj, { type: 'pad', pad: pd, dir, sx, landX: navClampX(r.x, nodes[tj]), cost: 1.1 + r.t * 0.12 });
        }
      }
    }

    // Ziplines: ride to the low end and land where the exit velocity carries you.
    for (const z of m.zips || []) {
      const launches = [];
      nodes.forEach((n, k) => {
        const dx = z.x1 < n.x0 ? n.x0 - z.x1 : z.x1 > n.x1 ? z.x1 - n.x1 : 0;
        const dy = n.top - z.y1;
        if (dx <= 44 && dy >= 6 && dy <= 150) launches.push(k);
      });
      if (!launches.length) continue;
      const r = navSimFlight(m, { x: z.x2, y: z.y2 + 18, vx: z.ux * ZIP_SPEED * 0.8, vy: z.uy * ZIP_SPEED * 0.8 }, 0, 4);
      if (r.res !== 'land') continue;
      const tj = nodeAt(r.bi, r.x, 22);
      if (tj < 0) continue;
      for (const li of launches) {
        if (li !== tj) addEdge(li, tj, { type: 'zip', zip: z, landX: navClampX(r.x, nodes[tj]), cost: 1.2 + z.len / 3500 });
      }
    }

    // Jetpack hops: climb above the target lip from a takeoff point outside its footprint.
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const b = nodes[j];
        const left = clamp(b.rawX0 - 30, a.x0, a.x1);
        const right = clamp(b.rawX1 + 30, a.x0, a.x1);
        const leftOk = left < b.rawX0 - 22 || left > b.rawX1 + 22;
        const rightOk = right < b.rawX0 - 22 || right > b.rawX1 + 22;
        if (!leftOk && !rightOk) continue;
        let takeoffX;
        if (leftOk && rightOk) takeoffX = Math.abs(left - (b.x0 + b.x1) / 2) <= Math.abs(right - (b.x0 + b.x1) / 2) ? left : right;
        else takeoffX = leftOk ? left : right;
        let landX;
        if (takeoffX < b.x0 - 4) landX = b.x0 + 8;
        else if (takeoffX > b.x1 + 4) landX = b.x1 - 8;
        else landX = (b.x0 + b.x1) / 2;
        landX = navClampX(landX, b);
        const dxc = Math.abs(landX - takeoffX);
        if (dxc > 1300) continue;
        const rise = a.top - b.top;
        if (dxc < 25 && rise > -20 && rise < 25) continue;
        const xlo = Math.min(takeoffX, landX) - 24, xhi = Math.max(takeoffX, landX) + 24;
        const floorY = Math.min(a.top, b.top);
        let blocked = false;
        for (let k = 0; k < m.blocks.length; k++) {
          if (k === a.bi || k === b.bi) continue;
          const B = m.blocks[k];
          if (B.x + B.w <= xlo || B.x >= xhi) continue;
          // Only count blocks that actually reach into the flight band (from the floor
          // up to the fighter's head). A platform far above the hop does not block it.
          if (B.y < floorY + 10 && B.y + B.h > floorY - (EH + 16)) { blocked = true; break; }
        }
        if (blocked) continue;
        let fuelTime;
        if (rise >= 0) {
          const climbH = rise + 55;
          const tClimb = 0.18 + Math.max(0, climbH - 38) / 420;
          const covered = MOVE_MAX * (tClimb + 0.22) * 0.9;
          fuelTime = tClimb + Math.max(0, dxc - covered) / MOVE_MAX * 1.25 + 0.1;
        } else {
          const drop = -rise;
          const tNeed = dxc / MOVE_MAX + 0.12;
          const tNat = Math.sqrt(2 * (drop + 45) / GRAVITY);
          fuelTime = Math.max(0, tNeed - tNat) * 1.35 + 0.15;
        }
        const fuelEst = 34 * fuelTime + 5;
        if (fuelEst > 90) continue;
        addEdge(i, j, { type: 'jet', takeoffX, landX, rise, fuelEst,
          cost: Math.max(0.4, fuelTime * 1.15 + (dxc / MOVE_MAX) * 0.3) + 0.3 });
      }
    }
    return { nodes };
  }

  function edgeCost(e, b) {
    let c = e.cost;
    if (e.type === 'pad' && b) {
      const side = b.x <= e.pad.x ? 1 : -1;
      if (e.dir !== side) c += 12;
    }
    if (e.type === 'jet' && b && e.fuelEst > b.fuel + 3) c += 1.2;
    if (b && b.banT > 0 && b.banNode === e.to) c += 30;
    return c;
  }

  function findEdge(i, j, b) {
    if (!NAV || i < 0 || i >= NAV.nodes.length) return null;
    let best = null, bc = Infinity;
    for (const e of NAV.nodes[i].edges) {
      if (e.to !== j) continue;
      const c = edgeCost(e, b);
      if (c < bc) { bc = c; best = e; }
    }
    return best;
  }

  function navPathTo(from, to, b) {
    if (!NAV || from < 0 || to < 0) return null;
    const nodes = NAV.nodes;
    if (from === to) return [from];
    const dist = new Array(nodes.length).fill(Infinity);
    const prev = new Array(nodes.length).fill(-1);
    const done = new Array(nodes.length).fill(false);
    dist[from] = 0;
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0 || u === to) break;
      done[u] = true;
      for (const e of nodes[u].edges) {
        const nd = dist[u] + edgeCost(e, b);
        if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u; }
      }
    }
    if (!isFinite(dist[to])) return null;
    const out = [];
    for (let k = to; k >= 0; k = prev[k]) { out.push(k); if (k === from) break; }
    if (out[out.length - 1] !== from) return null;
    out.reverse();
    return out;
  }

  // Node the fighter is standing on (or the support just below a low prop).
  function nodeAtFighter(f) {
    if (!NAV) return -1;
    const nodes = NAV.nodes, feet = f.y + f.h / 2, x = f.x;
    let best = -1, bestScore = Infinity;
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k];
      const dx = x < n.x0 ? n.x0 - x : x > n.x1 ? x - n.x1 : 0;
      if (dx > 26) continue;
      const dy = n.top - feet;
      if (dy < -10 || dy > 230) continue;
      let score;
      if (dy <= 8) score = Math.abs(dy) * 2 + dx * 1.5;
      else score = 40 + Math.abs(dy) * 0.06 + dx;
      if (score < bestScore) { bestScore = score; best = k; }
    }
    return best;
  }

  function destNodeFor(x, y) {
    if (!NAV) return -1;
    const nodes = NAV.nodes;
    let best = -1, bestScore = Infinity;
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k];
      const dx = x < n.x0 ? n.x0 - x : x > n.x1 ? x - n.x1 : 0;
      const dy = Math.abs(n.top - (y + EH / 2));
      if (dx > 90 || dy > 190) continue;
      const score = dy * 1.6 + dx;
      if (score < bestScore) { bestScore = score; best = k; }
    }
    return best;
  }

  // Like destNodeFor, but never fails: if an enemy/loot is high in the air or over a
  // gap, head for the platform closest to it so the bot keeps hunting instead of idling.
  function goalNodeFor(x, y) {
    const n = destNodeFor(x, y);
    if (n >= 0 || !NAV) return n;
    const nodes = NAV.nodes, ty = y + EH / 2;
    let best = -1, bestScore = Infinity;
    for (let k = 0; k < nodes.length; k++) {
      const nd = nodes[k];
      const dx = x < nd.x0 ? nd.x0 - x : x > nd.x1 ? x - nd.x1 : 0;
      const dy = Math.abs(nd.top - ty);
      const score = dx + dy * 0.2;
      if (score < bestScore) { bestScore = score; best = k; }
    }
    return best;
  }

  function nearestLandingNode(f) {
    if (!NAV) return -1;
    const nodes = NAV.nodes, feet = f.y + f.h / 2;
    let best = -1, bestScore = Infinity;
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k];
      const dx = f.x < n.x0 ? n.x0 - f.x : f.x > n.x1 ? f.x - n.x1 : 0;
      const below = n.top - feet;
      if (below < -30) continue;
      const score = dx + Math.max(0, below) * 0.45 + (below < 0 ? -below * 6 : 0);
      if (score < bestScore) { bestScore = score; best = k; }
    }
    return best;
  }

  function pickLoot(b) {
    let best = null, bestScore = Infinity;
    const consider = (type, obj, weight, maxD) => {
      const d = Math.hypot(obj.x - b.x, obj.y - b.y);
      if (d > maxD) return;
      const score = d * weight;
      if (score < bestScore) { bestScore = score; best = { type, x: obj.x, y: obj.y, ref: obj }; }
    };
    if (b.hp < 68) for (const k of state.kits) if (k.active) consider('kit', k, 0.75, 1500);
    const special = b.slots[1];
    const onGulel = !special || !special.key || (special.mag <= 0 && special.reserve <= 0);
    if (onGulel) for (const pk of state.pickups) if (pk.active) consider('pickup', pk, 1.0, 1400);
    if (b.fuel < 46) for (const fp of state.fuels) if (fp.active) consider('fuel', fp, 0.9, 1300);
    return best;
  }

  function lootValid(b, loot) {
    if (!loot || !loot.ref || !loot.ref.active) return false;
    if (loot.type === 'kit' && b.hp >= b.maxHp) return false;
    if (loot.type === 'fuel' && b.fuel >= FUEL_MAX - 2) return false;
    return true;
  }

  // Flight controller for drop / hop / jet / pad / zip moves. Returns [move, wantJet].
  function botFlyControl(b, dt) {
    const f = b.fly;
    if (!f) return [0, false];
    f.t += dt;
    const nodes = NAV.nodes;
    const feet = b.y + EH / 2;
    // Landed after an air phase?
    if (b.grounded && f.airborne && f.t > 0.05) {
      const cn = nodeAtFighter(b);
      b.fly = null;
      if (f.type === 'hop') return [0, false];
      if (f.type === 'drop' && cn === f.to) { b.navPath = [cn]; b.repathT = 0; return [0, false]; }
      const pi = cn >= 0 && b.navPath ? b.navPath.indexOf(cn) : -1;
      if (pi > 0) { b.navPath = b.navPath.slice(pi); b.repathT = 0.2; }
      else {
        b.navPath = null;
        b.repathT = 0;
        if (f.to != null && cn !== f.to) { b.banNode = f.to; b.banT = 2.5; }
      }
      return [0, false];
    }
    if (!b.grounded) f.airborne = true;
    let move = 0, wantJet = false;

    if (f.type === 'drop') {
      if (!f.airborne) {
        // Walk to the open block edge before stepping off.
        const dxE = (f.exitX != null ? f.exitX : f.landX) - b.x;
        move = Math.abs(dxE) > 4 ? Math.sign(dxE) : (f.side || Math.sign(f.landX - b.x) || 1);
        if (f.t > 3.2) { b.fly = null; b.navPath = null; b.repathT = 0.2; }
        return [move, false];
      }
      const dx = f.landX - b.x;
      if (Math.abs(dx) > 7) move = Math.sign(dx);
      if (b.fuel > 6) {
        const drop = feet - f.landTop;
        if (drop > 0) {
          const tRem = Math.abs(dx) / MOVE_MAX;
          const tFall = Math.sqrt(2 * drop / GRAVITY);
          if (tRem > tFall * 0.92 && b.vy > 120) wantJet = true;
        }
      }
      if (f.t > 3.4) { b.fly = null; b.navPath = null; b.repathT = 0.2; }
      return [move, wantJet];
    }

    if (f.type === 'hop') {
      move = f.dir;
      // Keep the jet on until we are clearly above the low prop (60-90 px tall),
      // otherwise the bot bounces off the prop's side forever.
      wantJet = b.fuel > 2 && f.t < 0.55 && (f.t < 0.06 || b.vy > -300);
      if (f.t > 1.4) { b.fly = null; b.navPath = null; }
      return [move, wantJet];
    }

    if (f.type === 'jet') {
      const target = nodes[f.to];
      if (f.phase === 'takeoff') {
        if (b.grounded) {
          const tx = f.takeoffX - b.x;
          if (Math.abs(tx) > 7) return [Math.sign(tx), false];
          f.phase = 'fly';
        } else f.phase = 'fly';
      }
      const dx = f.landX - b.x;
      const adx = Math.abs(dx);
      move = adx > 5 ? Math.sign(dx) : 0;
      if (f.rise > 0) {
        const clearance = target.top - 12;
        if (feet > clearance) {
          // climbing: pulse the jet to keep rising fast along the wall
          wantJet = b.fuel > 0 && b.vy > -300;
        } else {
          // above the lip: coast over and settle
          wantJet = b.fuel > 0 && feet > target.top - 6 && adx > 12 && b.vy > 40;
        }
      } else {
        const drop = feet - target.top;
        if (drop < -4) wantJet = b.fuel > 0;
        else if (b.fuel > 0) {
          const tRem = adx / MOVE_MAX;
          const tFall = Math.sqrt(2 * (drop + 6) / GRAVITY);
          if (tRem > tFall * 0.82 && (b.vy > -120 || adx < 60)) wantJet = true;
          if (b.vy > 620 && adx > 30) wantJet = true;
        }
      }
      if (map.water && feet > map.water.y - 80 && b.fuel > 0) wantJet = true;
      if (f.t > 5.5) { b.fly = null; b.navPath = null; b.repathT = 0; b.banNode = f.to; b.banT = 2; }
      return [move, wantJet];
    }

    if (f.type === 'pad') {
      const pd = f.pad, dir = f.dir;
      if (!f.airborne) {
        if ((b.x - pd.x) * dir > 6) { b.fly = null; b.navPath = null; b.repathT = 0; return [0, false]; }
        if (b.vy < -500) f.airborne = true;
        if (f.t > 4) { b.fly = null; b.navPath = null; b.repathT = 0; }
        return [dir, false];
      }
      if (f.t > 5) { b.fly = null; b.navPath = null; b.repathT = 0; }
      return [dir, false];
    }

    if (f.type === 'zip') {
      const z = f.zip;
      if (b.zip) {
        if (b.zip.z !== z) f.wrongZip = true;
        f.onZip = true;
        f.airborne = true;
        return [0, false];
      }
      if (f.onZip) {
        f.onZip = false;
        const dx = f.landX - b.x;
        move = Math.abs(dx) > 8 ? Math.sign(dx) : 0;
        if (map.water && feet > map.water.y - 80 && b.fuel > 0) wantJet = true;
        if (f.t > 7) { b.fly = null; b.navPath = null; b.repathT = 0; }
        return [move, wantJet];
      }
      if (f.wrongZip) { b.fly = null; b.navPath = null; b.repathT = 0; return [0, false]; }
      const ax = Math.max(f.fromX0 + 2, Math.min(f.fromX1 - 2, z.x1));
      const dx = ax - b.x;
      if (b.grounded && Math.abs(dx) > 14) return [Math.sign(dx), false];
      if (b.grounded) return [0, true]; // hop straight up under the rope end
      const targetCy = z.y1 + 18;
      const ex = z.x1 - b.x;
      move = Math.abs(ex) > 10 ? Math.sign(ex) : 0;
      // Below the rope: jet up. In the grab window: release so the rope catches us.
      if (b.y > targetCy + 20) wantJet = b.fuel > 0 && b.vy > -160;
      else wantJet = false;
      if (f.t > 5) { b.fly = null; b.navPath = null; b.repathT = 0; b.banNode = f.to; b.banT = 1.5; }
      return [move, wantJet];
    }

    b.fly = null;
    return [0, false];
  }

  // ---------- Bot update ----------
  function updateBot(b, dt) {
    if (b.dead) {
      b.respawnTimer -= dt;
      if (b.respawnTimer <= 0) respawn(b);
      return;
    }
    const bt = BOT_LEVELS[Settings.difficulty] || BOT_LEVELS.normal;
    b.shootTimer -= dt;
    b.nadeTimer -= dt;
    if (b.repathT > 0) b.repathT -= dt;
    if (b.lootT > 0) b.lootT -= dt;
    if (b.banT > 0) b.banT -= dt;
    if (b.strafeT > 0) b.strafeT -= dt;
    b.navWait = false;

    // A bot holding an empty special slot switches to its infinite gulel; if it has a
    // loaded special weapon sitting in slot 2, use it.
    if (b.idx === 0 && b.slots[1] && b.slots[1].key && (b.slots[1].mag > 0 || b.slots[1].reserve > 0)) switchWeapon(b, 1);

    // ---- choose target ----
    let target = null, best = Infinity, visibleTarget = null, visDist = Infinity;
    for (const f of state.fighters) {
      if (f === b || f.dead) continue;
      const d = Math.hypot(f.x - b.x, f.y - b.y);
      if (d < best) { best = d; target = f; }
      if (d < 900 && !lineBlocked(b.x, b.y - 8, f.x, f.y - 8) && d < visDist) { visDist = d; visibleTarget = f; }
    }
    const def = curDef(b);
    const kind = def ? def.kind : 'pistol';
    const visRange = kind === 'sniper' || kind === 'bansh' ? 920 : kind === 'shotgun' ? 420 : kind === 'rocket' || kind === 'potka' ? 600 : kind === 'flame' ? 300 : 600;
    const pref = kind === 'shotgun' || kind === 'flame' ? 110 : kind === 'sniper' || kind === 'bansh' ? 540 : kind === 'rocket' || kind === 'potka' ? 330 : 260;
    const enemyVisible = !!visibleTarget && visDist < visRange;
    const foe = enemyVisible ? visibleTarget : target;
    const foeDist = enemyVisible ? visDist : best;

    let move = 0, wantJet = false;

    // Timed reload when the magazine is nearly empty.
    const curS = curSlot(b);
    if (curS && curS.key && b.reloadT <= 0 && b.cooldown <= 0 && curS.reserve > 0 && curS.reserve !== Infinity) {
      const cd = WEAPONS[curS.key];
      if (cd && curS.mag <= Math.ceil(cd.mag * 0.12)) startReload(b);
    }

    if (b.zip && !(b.fly && b.fly.type === 'zip')) {
      // Caught a rope mid-flight or while falling: ride it out, then re-plan.
      b.fly = null; b.navPath = null; b.repathT = 0;
    }

    if (b.unstickT > 0) {
      b.unstickT -= dt;
      move = b.unstickDir || (Math.random() < 0.5 ? -1 : 1);
      wantJet = b.fuel > 3;
    } else if (b.zip) {
      move = 0; wantJet = false; // zipline physics carries the bot
    } else if (b.fly) {
      const r = botFlyControl(b, dt);
      move = r[0]; wantJet = r[1];
    } else if (b.grounded) {
      const cn = nodeAtFighter(b);
      if (cn >= 0) {
        b.navNode = cn;
        if (b.navPath) {
          const pi = b.navPath.indexOf(cn);
          if (pi > 0) b.navPath = b.navPath.slice(pi);
          else if (pi < 0) b.navPath = null;
        }
        // Heal / weapon / fuel when needed, otherwise hunt the enemy.
        if (b.lootT <= 0) { b.lootGoal = pickLoot(b); b.lootT = 0.55; }
        let loot = b.lootGoal;
        if (loot && !lootValid(b, loot)) { loot = null; b.lootGoal = null; b.lootT = 0; }
        if (loot && enemyVisible && visDist < 240) loot = null;

        let goal = null;
        if (loot) {
          goal = { x: loot.x, y: loot.y, node: goalNodeFor(loot.x, loot.y), kind: 'loot' };
        } else if (foe) {
          const tn0 = nodeAtFighter(foe);
          goal = { x: foe.x, y: foe.y, node: tn0 >= 0 ? tn0 : goalNodeFor(foe.x, foe.y), kind: 'fight' };
        }

        const node = NAV.nodes[cn];
        if (goal && goal.node >= 0 && goal.node === cn) {
          // Already on the right platform: local movement only.
          b.navPath = [cn];
          if (goal.kind === 'loot') {
            const tx = clamp(goal.x, node.x0 + 4, node.x1 - 4);
            if (Math.abs(tx - b.x) > 8) move = Math.sign(tx - b.x);
          } else if (foe) {
            const dx = foe.x - b.x, adx = Math.abs(dx);
            if (enemyVisible) {
              let want = 0;
              if (adx > pref + 70) want = Math.sign(dx);
              else if (adx < pref - 80) want = -Math.sign(dx);
              else {
                if (b.strafeT <= 0) { b.strafeDir = Math.random() < 0.5 ? -1 : 1; b.strafeT = 0.4 + Math.random() * 0.6; }
                want = b.strafeDir;
              }
              const tx = clamp(b.x + want * 46, node.x0 + 4, node.x1 - 4);
              if (Math.abs(tx - b.x) > 4) move = Math.sign(tx - b.x);
            } else {
              // Same platform but something blocks the shot: walk closer and hop over props.
              const tx = clamp(foe.x, node.x0 + 4, node.x1 - 4);
              if (Math.abs(tx - b.x) > 16) move = Math.sign(tx - b.x);
              else if (adx > 8) move = Math.sign(dx);
            }
          }
        } else if (goal && goal.node >= 0) {
          // Plan a route over the platform graph.
          if (!b.navPath || b.repathT <= 0 || b.navGoalNode !== goal.node || b.navPath[0] !== cn || b.navPath[b.navPath.length - 1] !== goal.node) {
            b.navPath = navPathTo(cn, goal.node, b);
            b.navGoalNode = goal.node;
            b.repathT = 0.7 + Math.random() * 0.5;
          }
          if (b.navPath && b.navPath.length > 1) {
            const ni = b.navPath[1];
            const e = findEdge(cn, ni, b);
            if (!e) { b.navPath = null; b.repathT = 0; }
            else if (e.type === 'walk') {
              if (Math.abs(e.landX - b.x) > 7) move = Math.sign(e.landX - b.x);
            } else if (e.type === 'drop') {
              b.fly = { type: 'drop', to: ni, side: e.side, exitX: e.exitX, landX: e.landX, landTop: NAV.nodes[ni].top, t: 0, airborne: false };
            } else if (e.type === 'jet') {
              const need = e.fuelEst * 0.92 + 4;
              if (b.fuel < need) {
                if (!(enemyVisible && visDist < visRange)) {
                  // Wait on the platform for the jetpack to refill, then re-plan.
                  b.navWait = true;
                  b.navPath = null;
                  b.repathT = 0;
                }
              } else {
                b.fly = { type: 'jet', to: ni, takeoffX: e.takeoffX, landX: e.landX, rise: e.rise, phase: 'takeoff', t: 0, airborne: false };
              }
            } else if (e.type === 'pad') {
              b.fly = { type: 'pad', to: ni, pad: e.pad, dir: e.dir, landX: e.landX, t: 0, airborne: false };
            } else if (e.type === 'zip') {
              b.fly = { type: 'zip', to: ni, zip: e.zip, landX: e.landX, fromX0: node.x0, fromX1: node.x1, t: 0, airborne: false, onZip: false, wrongZip: false };
            }
          }
        }
        // Low props (tea stall, rickshaw) block walking: hop over them.
        if (!b.fly && b.grounded && move !== 0 && b.blockedX === move && b.fuel > 3) {
          b.fly = { type: 'hop', dir: move, t: 0, airborne: false };
        }
        if (b.fly) {
          const r = botFlyControl(b, dt);
          move = r[0]; wantJet = r[1];
        }
      }
    } else {
      // Airborne with no flight plan (knocked off, fell): steer to the nearest platform.
      b.navPath = null;
      if (!b.zip) {
        const k = nearestLandingNode(b);
        if (k >= 0) {
          const n = NAV.nodes[k];
          const tx = clamp(b.x, n.x0 + 8, n.x1 - 8);
          const dx = tx - b.x;
          if (Math.abs(dx) > 10) move = Math.sign(dx);
          const feet = b.y + EH / 2;
          const drop = feet - n.top;
          if (b.fuel > 4) {
            if (drop < -8) wantJet = true;
            else {
              const tRem = Math.abs(dx) / MOVE_MAX;
              const tFall = Math.sqrt(2 * Math.max(1, drop) / GRAVITY);
              if (tRem > tFall * 0.8 || b.vy > 560) wantJet = true;
            }
          }
        }
        if (map.water && b.y + EH / 2 > map.water.y - 80 && b.fuel > 0) wantJet = true;
      }
    }

    // ---- aim, shoot, melee, grenades ----
    if (foe) {
      const dx = foe.x - b.x, dy = foe.y - b.y;
      const aimTarget = Math.atan2(dy, dx);
      let diff = aimTarget - b.aim;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      b.aim += diff * Math.min(1, 8 * dt);
      const vis = enemyVisible;
      if (b.focus !== foe) { b.focus = foe; b.seenT = 0; }
      b.seenT = vis ? b.seenT + dt : 0;
      if (foeDist < 64 && b.meleeCd <= 0) {
        b.aim = aimTarget;
        melee(b);
      } else if (vis && b.seenT >= bt.react && b.shootTimer <= 0 && b.cooldown <= 0 && b.reloadT <= 0) {
        const err = kind === 'sniper' || kind === 'bansh' ? bt.snipeErr : kind === 'flame' ? Math.max(0.2, bt.aimErr * 1.4) : bt.aimErr;
        b.aim = aimTarget + (Math.random() - 0.5) * 2 * err;
        fire(b);
        b.shootTimer = bt.shotMin + Math.random() * (bt.shotMax - bt.shotMin);
      }
      if (b.grenades > 0 && b.nadeTimer <= 0 && foeDist > 170 && foeDist < 560 && !vis) {
        b.aim = Math.atan2((foe.y - 20) - (b.y - 8), dx);
        throwGrenade(b);
        b.nadeTimer = 5 + Math.random() * 4;
      }
    }

    stepFighter(b, move, wantJet, dt);

    // ---- stuck detection / auto-unstick ----
    b.chk += dt;
    if (b.chk >= 0.45) {
      const moved = Math.hypot(b.x - b.lastX, b.y - b.lastY);
      if (!b.navWait && (move !== 0 || wantJet) && moved < 9 && b.unstickT <= 0) b.stuckT += b.chk;
      else b.stuckT = 0;
      b.lastX = b.x; b.lastY = b.y; b.chk = 0;
      if (b.stuckT >= 1.2) {
        b.stuckT = 0;
        b.unstickT = 0.42;
        b.unstickDir = move !== 0 ? -move : (Math.random() < 0.5 ? -1 : 1);
        b.fly = null; b.navPath = null; b.repathT = 0;
      }
    }
  }

  // ---------- Projectiles ----------
  function updateBullets(dt) {
    const arr = state.bullets;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i];
      b.life -= dt;
      const booms = b.kind === 'rocket' || b.kind === 'potka';
      const boomKind = b.wkey || (b.kind === 'potka' ? 'potka' : 'bajrapat');
      const boomR = b.boomR || (b.kind === 'rocket' ? 170 : 108);
      const boomD = b.boomDmg || (b.kind === 'rocket' ? 70 : 46);
      if (b.life <= 0) {
        if (booms) explode(b.x, b.y, b.owner, boomR, boomD, boomKind);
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
          if (booms) explode(b.x, b.y, b.owner, boomR, boomD, boomKind);
          dead = true;
          break;
        }
        if (map.water && b.y > map.water.y + 4) {
          if (booms) explode(b.x, b.y, b.owner, boomR, boomD, boomKind);
          else state.effects.push({ type: 'splash', x: b.x, y: map.water.y, t: 0, life: 0.35 });
          dead = true;
          break;
        }
        let hitBlock = false;
        for (const bl of map.blocks) {
          if (b.x > bl.x && b.x < bl.x + bl.w && b.y > bl.y && b.y < bl.y + bl.h) {
            if (booms) explode(b.x, b.y, b.owner, boomR, boomD, boomKind);
            else state.effects.push({ type: 'spark', x: b.x, y: b.y, color: b.color, t: 0, life: 0.12 });
            hitBlock = true;
            break;
          }
        }
        if (hitBlock) { dead = true; break; }
        for (const f of state.fighters) {
          if (f === b.owner || f.dead) continue;
          if (b.x > f.x - f.w / 2 && b.x < f.x + f.w / 2 && b.y > f.y - f.h / 2 && b.y < f.y + f.h / 2) {
            if (booms) explode(b.x, b.y, b.owner, boomR, boomD, boomKind);
            else {
              damage(f, b.dmg, b.owner, b.wkey || b.kind);
              state.effects.push({ type: 'spark', x: b.x, y: b.y, color: '#ffd166', t: 0, life: 0.12 });
              if (b.owner && b.owner.isPlayer) {
                state.hitmark = { x: b.x, y: b.y, t: 0.2, kill: f.dead };
                Sound.play('hitmark');
              }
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
        if (g.type === 'paad') {
          spawnGas(g.x, g.y, g.owner);
        } else {
          const gd = GRENADES[g.type] || GRENADES.bomaa;
          explode(g.x, g.y, g.owner, gd.radius || 185, gd.dmg || 95, 'bomaa');
        }
        arr.splice(i, 1);
        continue;
      }
      g.vy += 1500 * dt;
      // Two small substeps so the grenade does not tunnel through thin platforms.
      const sdt = dt / 2;
      for (let s = 0; s < 2; s++) {
        const nx = g.x + g.vx * sdt;
        if (pointInBlock(nx, g.y)) g.vx *= -0.45;
        else g.x = nx;
        const ny = g.y + g.vy * sdt;
        if (pointInBlock(g.x, ny)) {
          if (g.vy > 0) g.vy *= -0.38;
          else g.vy = 0;
          g.vx *= 0.7;
          if (Math.abs(g.vy) < 30) g.vy = 0;
        } else {
          g.y = ny;
        }
      }
      if (map.water && g.y > map.water.y + 8) {
        state.effects.push({ type: 'splash', x: g.x, y: map.water.y, t: 0, life: 0.4 });
        arr.splice(i, 1);
      }
    }
  }

  // পাদ (gas grenade): a lingering green cloud that hurts everyone inside it in ticks.
  function spawnGas(x, y, owner) {
    const gd = GRENADES.paad || { radius: 132, dmg: 14 };
    if (!state.gasClouds) state.gasClouds = [];
    state.gasClouds.push({
      x, y, r0: 34, r: gd.radius || 132, maxR: gd.radius || 132,
      life: 5.6, cloudT: 0, tick: 0.08, tickEvery: 0.3, dmg: gd.dmg || 14, owner,
    });
    Sound.play('gas');
  }

  function updateGas(dt) {
    if (!state.gasClouds) return;
    const arr = state.gasClouds;
    for (let i = arr.length - 1; i >= 0; i--) {
      const g = arr[i];
      g.life -= dt;
      g.cloudT += dt;
      const grow = Math.min(1, g.cloudT / 0.5);
      g.r = g.r0 + (g.maxR - g.r0) * (1 - (1 - grow) * (1 - grow));
      g.tick -= dt;
      if (g.tick <= 0) {
        g.tick += g.tickEvery;
        for (const f of state.fighters) {
          if (f.dead) continue;
          const dx = (f.x - g.x) / g.r, dy = (f.y - g.y) / (g.r * 0.85);
          if (dx * dx + dy * dy > 1) continue;
          damage(f, g.dmg, g.owner, 'paad');
        }
      }
      if (g.life <= 0) arr.splice(i, 1);
    }
  }

  // ---------- Pickups, kits, effects, camera ----------
  function nearPlayer(f) { return f.isPlayer || distToPlayer(f) < 700; }

  const pickupPrompt = document.getElementById('pickup-prompt');
  let requestedPickup = null;
  function nearbyPickup() {
    if (!state || state.over || state.player.dead) return null;
    const p = state.player;
    let best = null, distance = 90;
    for (const item of state.pickups) {
      const d = Math.hypot(item.x - p.x, item.y - p.y);
      if (item.active && d < distance) { best = item; distance = d; }
    }
    return best;
  }
  function requestNearbyPickup() {
    if (!paused && !rotatePaused && !hintOpen) requestedPickup = nearbyPickup();
  }
  if (pickupPrompt) pickupPrompt.addEventListener('click', requestNearbyPickup);
  // Gun skin badge for the pickup prompt: dark rounded box with the gun art.
  function drawPickupSkin(cv, key) {
    if (!cv) return;
    const c = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const w = WEAPONS[key];
    const rr = (x, y, ww, hh, rad) => {
      c.beginPath(); c.moveTo(x + rad, y); c.arcTo(x + ww, y, x + ww, y + hh, rad);
      c.arcTo(x + ww, y + hh, x, y + hh, rad); c.arcTo(x, y + hh, x, y, rad);
      c.arcTo(x, y, x + ww, y, rad); c.closePath();
    };
    rr(3, 3, W - 6, H - 6, 16);
    c.fillStyle = '#0b2a24'; c.fill();
    c.strokeStyle = w ? w.color : PAL.cream; c.lineWidth = 4; c.stroke();
    c.save();
    const sc = 1.45;
    c.translate(W / 2 - 12 * sc, H / 2);
    c.scale(sc, sc);
    drawWeaponSkin(c, key || 'gulel', false);
    c.restore();
  }
  let pickupPromptKey = '';
  function showPickupPrompt(item) {
    if (!pickupPrompt) return;
    pickupPrompt.classList.toggle('hidden', !item);
    if (!item) { pickupPromptKey = ''; return; }
    const fromKey = (curSlot(state.player) || {}).key || 'gulel';
    const toKey = item.weapon || 'gulel';
    if (pickupPromptKey !== fromKey + '>' + toKey) {
      pickupPromptKey = fromKey + '>' + toKey;
      drawPickupSkin(document.getElementById('pickup-skin-from'), fromKey);
      drawPickupSkin(document.getElementById('pickup-skin-to'), toKey);
    }
    const r = canvas.getBoundingClientRect();
    const x = r.left + (VIEW_W / 2 + (HUD_CARDS.time.x + HUD_CARDS.time.w / 2 - VIEW_W / 2) * HUD_SCALE) * r.width / VIEW_W;
    const y = r.top + (HUD_CARDS.time.y + HUD_CARDS.time.h) * HUD_SCALE * r.height / VIEW_H + 18;
    const half = (pickupPrompt.offsetWidth || 170) / 2;
    pickupPrompt.style.left = clamp(x, half + 6, innerWidth - half - 6) + 'px';
    pickupPrompt.style.top = clamp(y, 12, innerHeight - 36) + 'px';
  }

  function updatePickups(dt) {
    const nearby = nearbyPickup();
    showPickupPrompt(nearby);
    const requested = requestedPickup;
    requestedPickup = null;
    for (const pk of state.pickups) {
      if (!pk.active) {
        pk.timer -= dt;
        if (pk.timer <= 0) {
          pk.active = true;
          pk.weapon = randPick(PICKUP_WEAPONS);
        }
        continue;
      }
      for (const p of state.fighters) {
        if (p.dead) continue;
        if (p.isPlayer && (pk !== requested || pk !== nearby)) continue;
        if (!p.isPlayer && (Math.abs(p.x - pk.x) >= (p.w + pk.w) / 2 || Math.abs(p.y - pk.y) >= (p.h + pk.h) / 2)) continue;
        const w = WEAPONS[pk.weapon];
        if (!w) continue;
        p.slots[1] = { key: pk.weapon, mag: w.mag, reserve: w.reserve };
        p.idx = 1;
        p.reloadT = 0;
        p.cooldown = 0;
        if (p.isPlayer) state.zoomPrefs[zoomKeyFor(p)] = state.zoomTarget;
        pk.active = false;
        pk.timer = PICKUP_RESPAWN;
        state.effects.push({ type: 'flash', x: pk.x, y: pk.y, color: w.color, t: 0, life: 0.2 });
        if (p.isPlayer) {
          Sound.play('pickup');
        } else if (distToPlayer(p) < 700) {
          Sound.play('pickup');
        }
        break;
      }
    }
  }

  function updateKits(dt) {
    for (const k of state.kits) {
      if (!k.active) {
        k.timer -= dt;
        if (k.timer <= 0) k.active = true;
        continue;
      }
      for (const p of state.fighters) {
        if (p.dead || p.hp >= p.maxHp) continue;
        if (Math.abs(p.x - k.x) >= (p.w + 32) / 2 || Math.abs(p.y - k.y) >= (p.h + 32) / 2) continue;
        p.hp = Math.min(p.maxHp, p.hp + 50);
        k.active = false;
        k.timer = KIT_RESPAWN;
        if (p.isPlayer) {
          addFeed('স্বাস্থ্য কিট! +50', '#0b8f6a');
          Sound.play('pickup');
        } else if (distToPlayer(p) < 700) {
          Sound.play('pickup');
        }
        break;
      }
    }
  }

  function updateFuels(dt) {
    for (const fp of state.fuels) {
      if (!fp.active) {
        fp.timer -= dt;
        if (fp.timer <= 0) fp.active = true;
        continue;
      }
      for (const p of state.fighters) {
        if (p.dead || p.fuel >= FUEL_MAX - 2) continue;
        if (Math.abs(p.x - fp.x) >= (p.w + 40) / 2 || Math.abs(p.y - fp.y) >= (p.h + 40) / 2) continue;
        p.fuel = FUEL_MAX;
        fp.active = false;
        fp.timer = 16;
        if (p.isPlayer) {
          addFeed('জ্বালানি ভরা!', '#f59e0b');
          Sound.play('pickup');
        } else if (distToPlayer(p) < 700) {
          Sound.play('pickup');
        }
        break;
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
    const level = state.zoomTarget != null ? state.zoomTarget : 4;
    state.zoom = GuliCamera.follow({
      camera: state.camera, player: state.player, world: WORLD,
      viewW: VIEW_W, viewH: VIEW_H, zoom: state.zoom,
      zoomTarget: zoomScaleForLevel(level), maxSpeed: MOVE_MAX,
      reducedMotion: Settings.reducedMotion
    }, dt);
  }

  // ---------- Main update ----------
  function update(dt) {
    if (!state) { menuT += dt; return; }
    if (state.online) { onlineScene.update(dt, paused, rotatePaused); return; }
    if (paused || rotatePaused) { Sound.setJet(false); return; }
    updateEffects(dt);
    state.shake = Math.max(0, state.shake - 55 * dt);
    for (const f of state.feed) f.t += dt;
    state.feed = state.feed.filter((f) => f.t < 2.8);
    if (state.hitmark) { state.hitmark.t -= dt; if (state.hitmark.t <= 0) state.hitmark = null; }
    for (const f of state.fighters) {
      if (f.spawnProtect > 0) f.spawnProtect = Math.max(0, f.spawnProtect - dt);
      if (f.bubble) { f.bubble.t += dt; if (f.bubble.t >= 1.5) f.bubble = null; }
      updateRig(f, dt, charById(f.charId));
    }

    if (state.over) {
      Sound.setJet(false);
      updateCamera(dt);
      return;
    }

    // 3-2-1 countdown before the match starts. Gameplay values do not change.
    if (state.countdown > 0) {
      if (hintOpen) { updateCamera(dt); return; } // wait while the first-time hint is open
      state.countdown -= dt;
      const n = Math.ceil(state.countdown);
      if (n !== state.cdShown) {
        state.cdShown = n;
        if (n >= 1 && n <= 3) Sound.play('click');
      }
      updateCamera(dt);
      if (state.countdown <= 0) { state.countdown = 0; state.goT = 1.0; Sound.play('kill'); }
      return;
    }
    if (state.goT > 0) state.goT -= dt;

    state.elapsed += dt;
    updatePopulation();
    state.time -= dt;
    if (state.time <= 0) {
      state.time = 0;
      endMatch();
      return;
    }

    // Moving platforms (Sundarbans nouka): slide left and right.
    for (const bl of map.blocks) {
      if (!bl.move) continue;
      const mv = bl.move;
      const nx = mv.x0 + Math.sin(state.elapsed * mv.speed + mv.phase) * mv.range;
      bl.dx = nx - bl.x; bl.x = nx;
    }

    updatePlayer(state.player, dt);
    for (const f of state.fighters) if (!f.isPlayer) updateBot(f, dt);
    updateBullets(dt);
    updateGrenades(dt);
    updateGas(dt);
    updatePickups(dt);
    updateKits(dt);
    updateFuels(dt);
    updateCamera(dt);
  }

  // ---------- Rendering: background ----------
  function drawBackground(cx, cy) {
    const z = clamp((state && state.zoom) || 1, 0.4, 2.6);
    if (window.GULI_MAPART && window.GULI_MAPART.background) {
      // Map artwork uses a 1280×720 design surface. Cover the entire resized
      // canvas each frame so previous frames cannot show through at the edges.
      ctx.save();
      ctx.scale(VIEW_W / 1280, VIEW_H / 720);
      window.GULI_MAPART.background(ctx, map, cx, cy, VIEW_W / z, VIEW_H / z, state ? state.elapsed : 0);
      ctx.restore();
      return;
    }
    const stops = (map.bg && map.bg.stops) || ['#1d355f', '#4f7aa6', '#a8c9e0'];
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    stops.forEach((c, i) => sky.addColorStop(i / Math.max(1, stops.length - 1), c));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function drawWater() {
    if (window.GULI_MAPART && map.water.top) { window.GULI_MAPART.water(ctx, map, WORLD, state ? state.elapsed : 0); return; }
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
    if (window.GULI_MAPART && window.GULI_MAPART.block(ctx, bl, state ? state.elapsed : 0)) return;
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

  function drawSceneryBack() { if (window.GULI_MAPART) window.GULI_MAPART.sceneryBack(ctx, map, WORLD, state ? state.elapsed : 0); }
  function drawSceneryFront() { if (window.GULI_MAPART) window.GULI_MAPART.sceneryFront(ctx, map, WORLD, state ? state.elapsed : 0); }
  function drawMapGadgets() { if (window.GULI_MAPART) window.GULI_MAPART.gadgets(ctx, map, state ? state.elapsed : 0); }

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

  // ---------- Rendering: weapon skins, bomb icons, actors ----------
  // One gun art per weapon: points right (+x), origin at the grip. Used in hand, pickups, HUD and kill feed.
  function drawWeaponSkin(c, key, flash) {
    if (!WEAPONS[key]) key = 'gulel';
    const p = (WEAPONS[key] && WEAPONS[key].pal) || { body: '#d7e2dd', dark: '#5b6f6c', grip: '#3b4a48', accent: '#ffc93c' };
    const ink = PAL.ink;
    const B = flash ? '#ffffff' : p.body, D = flash ? '#ffffff' : p.dark, G = flash ? '#ffffff' : p.grip, A = flash ? '#ffffff' : p.accent;
    const C = flash ? '#ffffff' : PAL.cream;
    const box = (x, y, w, h, r, fill, lw) => { rrPath(c, x, y, w, h, r); fillStroke(c, fill, ink, lw == null ? 1.5 : lw); };
    c.save();
    c.lineJoin = 'round';
    switch (key) {
      case 'gulel':
      default: {
        // slingshot: wooden fork, rubber bands and red pouch
        c.lineCap = 'round';
        c.strokeStyle = ink; c.lineWidth = 6.6; c.beginPath(); c.moveTo(-7, 0); c.lineTo(4, 0); c.stroke();
        c.strokeStyle = G; c.lineWidth = 3.8; c.beginPath(); c.moveTo(-7, 0); c.lineTo(4, 0); c.stroke();
        for (const s of [-1, 1]) {
          c.strokeStyle = ink; c.lineWidth = 5.4; c.beginPath(); c.moveTo(3, 0); c.quadraticCurveTo(9, s * 2, 11, s * 8.6); c.stroke();
          c.strokeStyle = B; c.lineWidth = 3; c.beginPath(); c.moveTo(3, 0); c.quadraticCurveTo(9, s * 2, 11, s * 8.6); c.stroke();
        }
        c.strokeStyle = flash ? '#fff' : '#2f3640'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(11, -8.6); c.lineTo(1, -2.4); c.moveTo(11, 8.6); c.lineTo(1, 2.4); c.stroke();
        rrPath(c, -4, -4.6, 7.4, 9.2, 3.2); fillStroke(c, A, ink, 1.4);
        c.fillStyle = C; c.beginPath(); c.arc(0, 0, 2.4, 0, Math.PI * 2); c.fill();
        break;
      }
      case 'guloti': {
        // deshi single-shot pipe gun: long tan barrel, wood grip, red tape
        box(-8, -5, 10, 9.6, 3, G, 1.5);
        box(-9, -7.8, 24, 4.8, 2, B, 1.4);
        box(11, -2.4, 18, 5.6, 2.4, D, 1.4);
        box(14, -3.4, 4.4, 7.6, 1.4, A, 1.2);
        box(25, -3, 4.4, 6.8, 1.4, D, 1.3);
        c.fillStyle = C; c.beginPath(); c.arc(2, -1.6, 1.9, 0, Math.PI * 2); c.fill();
        break;
      }
      case 'katta': {
        // deshi pistol: metal slide, short muzzle, dark grip with yellow dot
        box(-6.5, -4.5, 9.5, 12, 3, G, 1.5);
        box(-5.5, -8.4, 24, 7.4, 2.4, B, 1.5);
        box(15, -6.8, 10, 4.6, 1.6, D, 1.4);
        box(23, -5.6, 5, 2.8, 1, D, 1.2);
        c.fillStyle = A; c.beginPath(); c.arc(0, -4.6, 1.9, 0, Math.PI * 2); c.fill();
        box(1, 2.6, 5, 3.4, 1.2, D, 1.2);
        break;
      }
      case 'taktak': {
        // blue SMG: receiver, magazine, stock, yellow band
        box(-9.5, -4.8, 9, 6.4, 2.4, G, 1.5);
        box(-2, -7, 21, 9.4, 3, B, 1.5);
        box(18, -3.4, 13, 4.2, 1.8, D, 1.4);
        box(3.5, 2, 6.4, 12, 2.2, D, 1.5);
        box(0.6, -5.4, 3.8, 7.4, 1.2, A, 1.1);
        box(26.5, -4, 4.6, 5.4, 1.4, D, 1.2);
        break;
      }
      case 'bansh': {
        // bamboo rifle: green tube with node rings, cream binding, thin muzzle
        box(-9.5, -4.2, 12, 8.8, 3, G, 1.5);
        box(-1, -5.4, 25, 6.8, 2.6, B, 1.5);
        for (const nx of [5, 12, 19]) { c.fillStyle = D; c.fillRect(nx, -5.4, 2.3, 6.8); }
        box(10, -6.2, 5, 8, 1.4, C, 1.2);
        box(22, -3, 9, 3.4, 1.5, D, 1.3);
        break;
      }
      case 'mashal': {
        // flamethrower: red body, fuel tank, brass nozzle with flame
        box(-7, -4.8, 8.5, 8.4, 2.4, G, 1.5);
        box(-1, -7.2, 17, 9.8, 4.2, B, 1.5);
        rrPath(c, 2, 2.4, 10, 7.4, 3); fillStroke(c, D, ink, 1.4);
        box(14.5, -3.8, 10, 5.2, 2, A, 1.4);
        box(23, -4.8, 5.4, 7.6, 2, D, 1.4);
        c.fillStyle = flash ? '#fff' : '#ff7a18';
        c.beginPath(); c.moveTo(28, -4.6); c.lineTo(35.5, 0); c.lineTo(28, 4.6); c.closePath(); c.fill();
        c.strokeStyle = ink; c.lineWidth = 1.3; c.stroke();
        c.fillStyle = flash ? '#fff' : '#ffe066';
        c.beginPath(); c.moveTo(28.5, -2.2); c.lineTo(32.4, 0); c.lineTo(28.5, 2.2); c.closePath(); c.fill();
        break;
      }
      case 'dhishum': {
        // shotgun: wide double barrel, brown stock
        box(-9.5, -1.6, 14.5, 9.8, 3.4, G, 1.5);
        box(3, -7.8, 25, 6, 2.2, B, 1.5);
        box(3, 0.2, 25, 5.6, 2.2, D, 1.4);
        box(5, 4.4, 8, 4.6, 1.8, G, 1.4);
        box(24.5, -7.8, 4.2, 13.6, 1.6, A, 1.3);
        break;
      }
      case 'potka': {
        // cracker launcher: pink tube, yellow bands, flared muzzle, white spark
        box(-7.5, -4.8, 9.5, 8.8, 2.6, G, 1.5);
        box(-1, -7.2, 23.5, 12.8, 4.6, B, 1.6);
        box(4, -7.2, 4.2, 12.8, 1.4, A, 1.1);
        box(13, -7.2, 4.2, 12.8, 1.4, A, 1.1);
        box(21, -8.2, 6.4, 14.8, 2.6, D, 1.5);
        c.fillStyle = C; c.beginPath(); c.arc(29.6, 0, 2.9, 0, Math.PI * 2); c.fill();
        c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
        break;
      }
      case 'nishana': {
        // sniper rifle: long barrel, scope, stock, pink accent
        box(-10.5, -3.6, 12.5, 9.4, 3.2, G, 1.5);
        box(-2, -4.8, 25, 5.8, 2.4, B, 1.5);
        box(18, -2.8, 11.5, 3.4, 1.5, D, 1.4);
        box(24.5, -4, 4.6, 5.4, 1.4, A, 1.2);
        box(3.5, -11, 13.5, 5.8, 2.5, D, 1.4);
        c.fillStyle = flash ? '#fff' : '#bfe8ff'; c.beginPath(); c.arc(17, -8.1, 2.2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = ink; c.lineWidth = 1; c.beginPath(); c.arc(17, -8.1, 2.2, 0, Math.PI * 2); c.stroke();
        c.fillStyle = ink; c.fillRect(6.6, -5.4, 2.4, 3); c.fillRect(12.6, -5.4, 2.4, 3);
        break;
      }
      case 'bajrapat': {
        // rocket launcher: olive tube, red warhead, dark grip
        box(-11, -6.2, 29, 12.4, 4.2, G, 1.6);
        box(-11, -6.2, 8.4, 12.4, 3.2, D, 1.4);
        box(-4, 4.4, 7.4, 8.4, 2.6, G, 1.5);
        box(-2.5, -4.2, 15, 8.4, 3.2, B, 1.4);
        c.fillStyle = A; c.beginPath(); c.moveTo(15, -6.2); c.lineTo(30.5, 0); c.lineTo(15, 6.2); c.closePath(); c.fill();
        c.strokeStyle = ink; c.lineWidth = 1.6; c.stroke();
        c.fillStyle = C; c.fillRect(21.5, -1.5, 8.4, 3);
        break;
      }
      case 'nolbondhuk': {
        // pipe gun: long thin blue barrel, dark grip, red tape
        box(-9, -4.6, 10, 9.2, 3, G, 1.5);
        box(-2, -3.6, 30, 5.6, 2, B, 1.5);
        box(26, -3, 6, 4.6, 1.4, D, 1.3);
        box(4, -6.2, 4.4, 3.2, 1, A, 1.1);
        box(-4, 2.6, 5, 4, 1.2, D, 1.2);
        break;
      }
      case 'chabuk': {
        // whip gun: yellow body, triple barrels, red band
        box(-8, -5, 9, 10, 3, G, 1.5);
        box(-1, -7.4, 22, 10, 3.6, B, 1.5);
        box(18, -6, 12, 3.4, 1.6, D, 1.3);
        box(18, -1.2, 12, 3.4, 1.6, D, 1.3);
        box(18, 3.6, 12, 3.4, 1.6, D, 1.3);
        box(6, -5.8, 3.6, 11.6, 1.2, A, 1.1);
        break;
      }
      case 'jhalai': {
        // welding torch: cyan body, flame tip, dark grip
        box(-7, -4.8, 8.5, 8.4, 2.4, G, 1.5);
        box(-1, -7.2, 17, 9.8, 4.2, B, 1.5);
        rrPath(c, 2, 2.4, 10, 7.4, 3); fillStroke(c, D, ink, 1.4);
        box(14.5, -3.8, 10, 5.2, 2, A, 1.4);
        box(23, -4.8, 5.4, 7.6, 2, D, 1.4);
        c.fillStyle = flash ? '#fff' : '#4cc9f0';
        c.beginPath(); c.moveTo(28, -4.6); c.lineTo(35.5, 0); c.lineTo(28, 4.6); c.closePath(); c.fill();
        c.strokeStyle = ink; c.lineWidth = 1.3; c.stroke();
        c.fillStyle = flash ? '#fff' : '#e0f7ff';
        c.beginPath(); c.moveTo(28.5, -2.2); c.lineTo(32.4, 0); c.lineTo(28.5, 2.2); c.closePath(); c.fill();
        break;
      }
    }
    c.restore();
  }

  // Small dark badge with the gun skin for HUD cards.
  function drawWeaponBadge(key, bx, by, bw, bh) {
    const w = WEAPONS[key];
    ctx.fillStyle = '#0b2a24';
    roundRect(bx, by, bw, bh, 9); ctx.fill();
    ctx.strokeStyle = w ? w.color : PAL.cream; ctx.lineWidth = 2.4;
    roundRect(bx, by, bw, bh, 9); ctx.stroke();
    ctx.save();
    ctx.translate(bx + 15, by + bh / 2 + 1);
    ctx.scale(0.86, 0.86);
    drawWeaponSkin(ctx, key || 'gulel', false);
    ctx.restore();
  }

  // Bomb / gas-grenade icon (HUD chip + death card).
  function drawNadeIcon(type, cx, cy, s) {
    const gas = type === 'paad';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (!gas) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#f42a41';
      ctx.beginPath(); ctx.arc(0, 2, 15, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#27302e';
      ctx.beginPath(); ctx.arc(0, 3, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(0, 3, 10, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#f42a41'; ctx.fillRect(-11, -1, 22, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-4, -1, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#8a9590'; roundRect(-4.6, -10, 9.2, 6, 1.6); ctx.fill();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(6, -15, 3, -18); ctx.stroke();
      ctx.fillStyle = '#ffc93c'; ctx.beginPath(); ctx.arc(3, -19.5, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a18'; ctx.beginPath(); ctx.arc(3, -19.5, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.lineCap = 'butt';
    } else {
      ctx.globalAlpha = 0.34; ctx.fillStyle = '#7bd93a';
      ctx.beginPath(); ctx.arc(0, 1, 15, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      const blobs = [[-6.5, 3.4, 5.8], [0, -2, 7], [6.5, 3.4, 5.8], [0, 6.4, 5.6]];
      ctx.fillStyle = PAL.ink;
      for (const b of blobs) { ctx.beginPath(); ctx.arc(b[0], b[1], b[2] + 1.8, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#8ee04a';
      for (const b of blobs) { ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#c8f560';
      ctx.beginPath(); ctx.arc(-2.5, -3, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#eaffd0'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-9.5, -10.5); ctx.quadraticCurveTo(-6, -14, -2.5, -11); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -11.5); ctx.quadraticCurveTo(5.5, -14.5, 9, -11.5); ctx.stroke();
      ctx.lineCap = 'butt';
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function deathReason(d) {
    if (!d) return 'ধপাস!';
    const w = WEAPONS[d.kind];
    const by = d.by ? d.by + ' এর ' : '';
    if (d.kind === 'paad') return by + 'পাদের গ্যাসে শেষ!';
    if (d.kind === 'bomaa') return by + 'বোমায় উড়ে গেছিস!';
    if (d.kind === 'water') return 'জলে পড়ে ভেসে গেছিস!';
    if (d.kind === 'spike') return 'কাঁটায় ফুটে গেছিস!';
    if (d.kind === 'lathi') return by + 'লাঠির বাড়িতে!';
    if (w) return by + w.name + '!';
    return d.by ? by + 'হাতে!' : 'ধপাস!';
  }

  function drawPickup(pk) {
    if (!pk.active) return;
    const w = WEAPONS[pk.weapon];
    if (!w) return;
    const bob = Math.sin(state.elapsed * 3 + pk.x * 0.01) * 3;
    const glow = 0.26 + Math.sin(state.elapsed * 4 + pk.x) * 0.08;
    ctx.save();
    ctx.translate(pk.x, pk.y - 10 + bob);
    ctx.globalAlpha = glow;
    ctx.fillStyle = w.color;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // dark badge + colored frame so the gun skin stands out
    ctx.fillStyle = PAL.ink;
    roundRect(-29, -18, 58, 44, 9); ctx.fill();
    ctx.fillStyle = '#0f3a31';
    roundRect(-29, -22, 58, 44, 9); ctx.fill();
    ctx.strokeStyle = w.color; ctx.lineWidth = 3;
    roundRect(-29, -22, 58, 44, 9); ctx.stroke();
    ctx.save();
    ctx.translate(-10, 2);
    ctx.scale(0.88, 0.88);
    drawWeaponSkin(ctx, pk.weapon, false);
    ctx.restore();
    label(w.name, 0, -38, '700 16px ' + FONT_BODY, PAL.cream, PAL.ink, 4, 'center');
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

  function drawFuel(fp) {
    if (!fp.active) return;
    const bob = Math.sin(state.elapsed * 3 + fp.x * 0.011) * 2.5;
    ctx.save();
    ctx.translate(fp.x, fp.y - 8 + bob);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ff9800';
    roundRect(-12, -15, 24, 30, 6); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5;
    roundRect(-12, -15, 24, 30, 6); ctx.stroke();
    ctx.fillStyle = PAL.ink; ctx.fillRect(-5, -21, 10, 6);
    ctx.fillStyle = PAL.cream; ctx.font = '800 17px ' + FONT_DISP;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('F', 0, 1);
    ctx.restore();
  }

  // =====================================================================
  //  Character rig (cosmetic only). Placeholder parts are drawn in code.
  //  PNG parts, pivots and portraits live in assets/characters/<id>/.
  // =====================================================================
  const RIG_ORDER = ['extras', 'jetpack', 'armBack', 'legBack', 'torso', 'head', 'headwear', 'legFront', 'armFront'];

  function rrPath(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  function fillStroke(c, fill, ink, lw) {
    c.fillStyle = fill; c.fill();
    c.strokeStyle = ink; c.lineWidth = lw; c.stroke();
  }

  // Capsule limb with an ink outline.
  function limb(c, x1, y1, x2, y2, w, fill, ink) {
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = ink; c.lineWidth = w + 2.4; c.stroke();
    c.strokeStyle = fill; c.lineWidth = w; c.stroke();
  }

  // Back limbs get a light ink wash so they read as "behind".
  function limbBack(c, x1, y1, x2, y2, w, fill, ink) {
    limb(c, x1, y1, x2, y2, w, fill, ink);
    c.globalAlpha = 0.18;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = ink; c.lineWidth = w; c.stroke();
    c.globalAlpha = 1;
  }

  function wrapPi(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // Lazy art probe. Missing files fall back to placeholder art with one warning.
  function ensureArt(def) {
    if (def._art) return def._art;
    // No art files configured: use the built-in placeholder art silently (no failed requests).
    if (!def.art) { def._art = { ready: false, warned: true, imgs: {}, pivots: null, extraStr: '' }; return def._art; }
    const st = { ready: false, warned: false, imgs: {}, pivots: null, extraStr: '' };
    def._art = st;
    if (def.art && def.art.parts && def.art.parts.extras) st.extraStr = '|' + def.art.parts.extras.join('|') + '|';
    let total = 0, loaded = 0;
    const done = () => {
      loaded++;
      if (loaded < total) return;
      if (st.imgs.portrait && st.pivots) st.ready = true;
      else if (!st.warned) { st.warned = true; console.warn('[GuliMar] Character art missing for "' + def.id + '". Using placeholder art.'); }
    };
    if (def.art && def.art.portrait) {
      total++;
      const im = new Image();
      im.onload = () => { st.imgs.portrait = im; done(); };
      im.onerror = () => { done(); };
      im.src = def.art.portrait;
    }
    if (def.art && def.art.pivots && typeof fetch === 'function' && location.protocol !== 'file:') {
      total++;
      fetch(def.art.pivots)
        .then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); })
        .then((j) => { st.pivots = j; done(); })
        .catch(() => { done(); });
    }
    if (total === 0) {
      st.warned = true;
      console.warn('[GuliMar] Character art missing for "' + def.id + '". Using placeholder art.');
    }
    return st;
  }

  // ---------- Rig state ----------
  function makeRig() {
    return {
      t: Math.random() * 10, anim: 'idle', runPh: Math.random() * 4,
      blinkT: 1.5 + Math.random() * 2.5, blink: 0,
      meleeP: -1, recoil: 0, flash: 0, deadT: 0, spawnT: 0,
      pose: {run: 0, fly: 0, jump: 0},
      slack: [0, 0, 0, 0], slackV: [0, 0, 0, 0],
    };
  }

  // Spring-damper follow for loose cloth, hair tails and hanging items (slack[0], slack[1]).
  function rigSprings(r, dt, def, ax, ay, jet) {
    const sec = (def && def.secondary && def.secondary[0]) || null;
    const k = 58 * (((sec && sec.stiffness) || 0.2) / 0.2);
    const damp = 8.6 * (((sec && sec.damping) || 0.8) / 0.8);
    const tg0 = ax * 0.9 + ay * 0.35, tg1 = ax * 0.5 - ay * 0.5 + jet * 0.35;
    r.slackV[0] += ((tg0 - r.slack[0]) * k - r.slackV[0] * damp) * dt; r.slack[0] += r.slackV[0] * dt;
    r.slackV[1] += ((tg1 - r.slack[1]) * k - r.slackV[1] * damp) * dt; r.slack[1] += r.slackV[1] * dt;
    if (r.slack[0] > 1.4) r.slack[0] = 1.4; else if (r.slack[0] < -1.4) r.slack[0] = -1.4;
    if (r.slack[1] > 1.4) r.slack[1] = 1.4; else if (r.slack[1] < -1.4) r.slack[1] = -1.4;
  }

  function updateRig(f, dt, def) {
    const r = f.rig;
    if (!r) return;
    r.t += dt;
    r.blinkT -= dt;
    if (r.blinkT <= 0) { r.blink = 0.13; r.blinkT = 2.2 + Math.random() * 2.8; }
    if (r.blink > 0) r.blink -= dt;
    if (r.flash > 0) r.flash -= dt;
    if (r.recoil > 0) r.recoil = Math.max(0, r.recoil - dt * 10);
    if (r.spawnT > 0) r.spawnT -= dt;
    if (f.meleeSwing > 0) r.meleeP = 1 - f.meleeSwing / 0.18;
    else if (r.meleeP >= 0) { r.meleeP += dt * 4.5; if (r.meleeP > 1.2) r.meleeP = -1; }

    let anim = 'idle';
    if (f.dead) anim = 'death';
    else if (f.jetting) anim = 'fly';
    else if (!f.grounded) anim = 'jump';
    else if (Math.abs(f.vx) > 45) anim = 'run';
    if (state && state.countdown > 0 && !f.forceAnim) anim = 'idle';
    r.anim = anim;
    GuliMovement.advancePose(r, anim, dt, Settings.reducedMotion);

    if (anim === 'death') r.deadT += dt; else if (!f.dead) r.deadT = 0;
    if (anim === 'run') r.runPh += dt * (7 + 9 * Math.min(1, Math.abs(f.vx) / MOVE_MAX));
    else r.runPh += dt * 1.5;

    rigSprings(r, dt, def,
      clamp(-(f.vx || 0) / 330, -1, 1),
      clamp((f.vy || 0) / 700, -1, 1),
      f.jetting ? 1 : 0);
  }

  // ---------- Melee props (placeholder shapes; cosmetic only) ----------
  function drawMeleeProp(c, sprite, flash, t) {
    const ink = PAL.ink;
    const W = flash ? '#ffffff' : null;
    const f = (col) => (W || col);
    switch (sprite) {
      case 'melee_slingshot':
        rrPath(c, 0, -1.6, 8, 3.2, 1.4); fillStroke(c, f('#9a6234'), ink, 1.2);
        c.save(); c.translate(7, 0); c.rotate(-0.5); rrPath(c, 0, -1.5, 8, 3, 1.4); fillStroke(c, f('#9a6234'), ink, 1.2); c.restore();
        c.save(); c.translate(7, 0); c.rotate(0.5); rrPath(c, 0, -1.5, 8, 3, 1.4); fillStroke(c, f('#9a6234'), ink, 1.2); c.restore();
        c.strokeStyle = f('#3d2b20'); c.lineWidth = 1.1; c.beginPath(); c.moveTo(14, -3.6); c.lineTo(16, 3.6); c.stroke();
        c.fillStyle = f('#3d2b20'); c.beginPath(); c.arc(16, 0, 1.6, 0, Math.PI * 2); c.fill();
        break;
      case 'melee_ramdao':
        rrPath(c, 0, -1.4, 7, 2.8, 1.2); fillStroke(c, f('#1f1f22'), ink, 1.1);
        c.beginPath(); c.moveTo(6, -1.4); c.quadraticCurveTo(15, -7, 19, -1); c.quadraticCurveTo(13, 1.6, 6, 1.4); c.closePath(); fillStroke(c, f('#c9ced4'), ink, 1.2);
        c.fillStyle = f('#D6A23A'); c.beginPath(); c.arc(6, 0, 1.7, 0, Math.PI * 2); c.fill();
        break;
      case 'melee_horn':
        c.beginPath(); c.moveTo(0, -2); c.lineTo(12, -6.5); c.lineTo(18, -4.5); c.lineTo(18, 4.5); c.lineTo(12, 6.5); c.lineTo(0, 2); c.closePath(); fillStroke(c, f('#D6A23A'), ink, 1.2);
        c.fillStyle = f('#B8272D'); c.beginPath(); c.arc(20.5, 0, 4.6, 0, Math.PI * 2); c.fill(); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
        break;
      case 'melee_torch':
        rrPath(c, 0, -2.6, 14, 5.2, 2); fillStroke(c, f('#4a4d55'), ink, 1.2);
        c.fillStyle = f('#D9A430'); c.fillRect(11.5, -2.6, 2.2, 5.2);
        c.fillStyle = f(PAL.yellow); c.beginPath(); c.arc(18, 0, 4.4, 0, Math.PI * 2); c.fill(); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = f(PAL.cream); c.beginPath(); c.arc(18, 0, 2, 0, Math.PI * 2); c.fill();
        break;
      case 'melee_cane':
        rrPath(c, 0, -1.6, 19, 3.2, 1.5); fillStroke(c, f('#8a5a33'), ink, 1.2);
        rrPath(c, 17, -2.1, 4, 4.2, 1.4); fillStroke(c, f('#D8A93A'), ink, 1.1);
        break;
      case 'melee_axe':
        rrPath(c, 0, -1.5, 17, 3, 1.4); fillStroke(c, f('#6b4a2e'), ink, 1.2);
        c.beginPath(); c.moveTo(13, -1.5); c.quadraticCurveTo(17, -10, 24, -8); c.quadraticCurveTo(21, -1, 24, 8); c.quadraticCurveTo(16, 9, 13, 1.5); c.closePath(); fillStroke(c, f('#9AA0A6'), ink, 1.3);
        c.fillStyle = f('#3A3A3C'); c.fillRect(12.4, -2, 2.4, 4);
        break;
      case 'melee_stick':
        c.strokeStyle = ink; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(18, 0); c.stroke();
        c.strokeStyle = f('#5b3a22'); c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(18, 0); c.stroke();
        c.beginPath(); c.arc(19, -2, 2.2, Math.PI * 0.5, Math.PI * 1.6); c.stroke();
        break;
      case 'melee_sickle':
        rrPath(c, 0, -1.4, 7, 2.8, 1.2); fillStroke(c, f('#8a5a33'), ink, 1.1);
        c.beginPath(); c.moveTo(6, -1.4); c.quadraticCurveTo(16, -6, 20, 2); c.quadraticCurveTo(12, 4.6, 6, 1.4); c.closePath(); fillStroke(c, f('#b8bec4'), ink, 1.2);
        break;
      case 'melee_hilsa':
        c.beginPath(); c.ellipse(10, 0, 8.4, 4.2, 0, 0, Math.PI * 2); fillStroke(c, f('#AEB4BB'), ink, 1.2);
        c.beginPath(); c.moveTo(2.5, 0); c.lineTo(-2.6, -3.6); c.lineTo(-1.6, 0); c.lineTo(-2.6, 3.6); c.closePath(); fillStroke(c, f('#8f979f'), ink, 1.1);
        c.fillStyle = ink; c.beginPath(); c.arc(15.4, -0.8, 0.9, 0, Math.PI * 2); c.fill();
        break;
      case 'melee_ektara':
        c.strokeStyle = ink; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(15, 0); c.stroke();
        c.strokeStyle = f('#b98445'); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(15, 0); c.stroke();
        c.fillStyle = f('#E8821E'); c.beginPath(); c.ellipse(17, 1.8, 4.6, 5.4, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
        break;
      case 'melee_trunk':
        rrPath(c, 1, -5.6, 17, 11.2, 1.8); fillStroke(c, f('#5E7A82'), ink, 1.4);
        c.fillStyle = f('#D4A23A'); c.fillRect(1, -5.6, 3, 11.2); c.fillRect(15, -5.6, 3, 11.2);
        c.strokeStyle = ink; c.lineWidth = 1.4; c.beginPath(); c.arc(9.5, -5.6, 3.2, Math.PI, Math.PI * 2); c.stroke();
        break;
      case 'melee_kettle':
        c.beginPath(); c.moveTo(4, -1); c.lineTo(10, -4.4); c.lineTo(13, 2); c.lineTo(10, 4.6); c.closePath(); fillStroke(c, f('#A9ADB0'), ink, 1.1);
        c.fillStyle = f('#A9ADB0'); c.beginPath(); c.ellipse(11, 1.6, 5.6, 5.4, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
        c.strokeStyle = ink; c.lineWidth = 1.4; c.beginPath(); c.arc(11, 1.6, 7.6, Math.PI * 0.9, Math.PI * 1.85); c.stroke();
        break;
      default:
        rrPath(c, 0, -1.6, 15, 3.2, 1.4); fillStroke(c, f('#b45309'), ink, 1.2);
    }
  }

  // ---------- Head + headwear (also used for portraits) ----------
  function drawHeadAndHat(c, def, t, blink, slack, flash, portrait = false) {
    if (def.appearance && window.GuliCharacterArt) {
      window.GuliCharacterArt.head(c, def, t, blink, slack, flash, portrait);
      return;
    }
    const col = def.colors, ink = PAL.ink;
    const P = flash ? '#ffffff' : col.primary, S = flash ? '#ffffff' : col.skin;
    const AC = flash ? '#ffffff' : col.accent, SE = flash ? '#ffffff' : col.secondary;
    const hat = def.hat || 'none';
    const a = slack * 0.55 + Math.sin(t * 8) * 0.12;
    const hair = flash ? '#ffffff' : '#2a1c14';

    // ---- shapes behind the head / face ----
    if (hat === 'hood') {
      c.beginPath(); c.arc(-1.0, -0.4, 8.7, 0, Math.PI * 2); fillStroke(c, flash ? '#ffffff' : '#2f3340', ink, 1.5);
    } else if (hat === 'tallhood') {
      c.beginPath(); c.arc(0, -0.6, 8.3, 0, Math.PI * 2); fillStroke(c, P, ink, 1.5);
      c.beginPath(); c.moveTo(-5.5, -5.5); c.quadraticCurveTo(-2, -12.5, 1.5, -13.2); c.quadraticCurveTo(5.5, -9.5, 6.2, -5.2); c.closePath(); fillStroke(c, P, ink, 1.4);
      c.save(); c.translate(1.2, -12); c.rotate(a * 0.8);
      c.beginPath(); c.moveTo(-2.4, 0.4); c.quadraticCurveTo(-3.4, -3.6, 0, -4.4); c.quadraticCurveTo(2.4, -2, 1.8, 0.6); c.closePath(); fillStroke(c, P, ink, 1.2);
      c.restore();
    } else if (hat === 'bun') {
      c.fillStyle = hair;
      c.beginPath(); c.arc(-0.6, -2.2, 8.6, Math.PI * 0.85, Math.PI * 2.1); c.quadraticCurveTo(3, 1, 0, 3); c.closePath(); c.fill();
      c.strokeStyle = ink; c.lineWidth = 1.4; c.stroke();
      c.beginPath(); c.arc(-5.6, -7.6, 3.4, 0, Math.PI * 2); fillStroke(c, hair, ink, 1.3);
      c.beginPath(); c.arc(-8.2, -1.2, 3.2, 0, Math.PI * 2); fillStroke(c, hair, ink, 1.3);
    } else if (hat === 'bald') {
      const white = flash ? '#ffffff' : '#e9e4da';
      c.beginPath(); c.arc(-5.8, -2.2, 3.6, 0, Math.PI * 2); fillStroke(c, white, ink, 1.2);
      c.beginPath(); c.arc(4.6, -4.8, 2.8, 0, Math.PI * 2); fillStroke(c, white, ink, 1.2);
      c.beginPath(); c.arc(-4.4, -6.2, 2.6, 0, Math.PI * 2); fillStroke(c, white, ink, 1.2);
    } else if (hat === 'japi') {
      c.beginPath(); c.moveTo(-13.5, -4.2); c.lineTo(0, -12.6); c.lineTo(13.5, -4.2); c.quadraticCurveTo(0, -1.5, -13.5, -4.2); c.closePath(); fillStroke(c, AC, ink, 1.4);
      c.strokeStyle = 'rgba(11,42,36,0.35)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-8, -6.2); c.lineTo(8, -6.2); c.stroke();
      c.beginPath(); c.moveTo(-4, -8.4); c.lineTo(4, -8.4); c.stroke();
    }

    // ---- head ----
    c.beginPath(); c.arc(0, 0, 6.8, 0, Math.PI * 2);
    fillStroke(c, S, ink, 1.5);

    // ---- face ----
    if (hat === 'tallhood') {
      rrPath(c, -4.2, -2.4, 8.6, 4, 1.6); fillStroke(c, '#1b1b1d', ink, 1.2);
      c.fillStyle = '#fff4dc';
      c.beginPath(); c.arc(-1.5, -0.4, 1.15, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(2.3, -0.4, 1.15, 0, Math.PI * 2); c.fill();
      c.fillStyle = ink;
      c.beginPath(); c.arc(-1.1, -0.4, 0.6, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(2.7, -0.4, 0.6, 0, Math.PI * 2); c.fill();
    } else {
      if (blink > 0) {
        c.strokeStyle = ink; c.lineWidth = 1.1; c.lineCap = 'round';
        c.beginPath(); c.moveTo(1.6, -0.6); c.lineTo(4.4, -0.6); c.stroke();
      } else {
        c.fillStyle = ink; c.beginPath(); c.arc(3.1, -0.9, 1.25, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(3.5, -1.3, 0.42, 0, Math.PI * 2); c.fill();
      }
      c.strokeStyle = ink; c.lineWidth = 1.1; c.lineCap = 'round';
      c.beginPath(); c.moveTo(1.5, -2.9); c.lineTo(4.8, -2.5); c.stroke();
      if (hat === 'mask' || hat === 'wrap') {
        rrPath(c, -5.4, 1.2, 12.4, 4.9, 2.2);
        fillStroke(c, hat === 'mask' ? '#c9313a' : SE, ink, 1.2);
      } else {
        c.beginPath(); c.moveTo(2.4, 2.6); c.quadraticCurveTo(4, 3.6, 5.4, 2.4); c.stroke();
      }
      if (hat === 'bald') {
        // round glasses + white moustache
        c.strokeStyle = ink; c.lineWidth = 1;
        c.beginPath(); c.arc(2.9, -0.8, 2.2, 0, Math.PI * 2); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill();
        c.strokeStyle = flash ? '#ffffff' : '#f1ede4'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(0.6, 2.2); c.quadraticCurveTo(2.6, 3.8, 4.8, 2.2); c.stroke();
      }
    }

    // ---- hat front ----
    if (hat === 'headband' || hat === 'mask') {
      rrPath(c, -7.2, -5.6, 14.6, 3.4, 1.6); fillStroke(c, P, ink, 1.3);
      c.fillStyle = 'rgba(255,244,220,0.55)'; c.fillRect(-6.2, -4.8, 12.6, 0.9);
      c.save(); c.translate(-6.4, -4.5); c.rotate(a);
      rrPath(c, -7.2, -1.2, 7.6, 2.4, 1.1); fillStroke(c, P, ink, 1.1);
      c.save(); c.rotate(0.5); rrPath(c, -5.8, -1, 6, 2.1, 1); fillStroke(c, P, ink, 1.1); c.restore();
      c.restore();
    } else if (hat === 'wrap') {
      rrPath(c, -7.4, -6.6, 14.8, 5, 2.4); fillStroke(c, SE, ink, 1.3);
      c.save(); c.translate(-6.6, -3.4); c.rotate(a);
      rrPath(c, -7, -1.2, 7.4, 2.4, 1.1); fillStroke(c, SE, ink, 1.1);
      c.restore();
    } else if (hat === 'pagri') {
      rrPath(c, -8.6, -8.2, 17.2, 7.4, 3.4); fillStroke(c, P, ink, 1.4);
      c.strokeStyle = 'rgba(11,42,36,0.3)'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(-5.6, -4.8); c.quadraticCurveTo(0, -7.2, 6, -4.6); c.stroke();
      c.fillStyle = AC; c.beginPath(); c.arc(0.6, -7.4, 1.9, 0, Math.PI * 2); c.fill(); c.strokeStyle = ink; c.lineWidth = 0.9; c.stroke();
    } else if (hat === 'pad') {
      rrPath(c, -8, -8, 16, 5.8, 2.6); fillStroke(c, P, ink, 1.3);
      c.fillStyle = 'rgba(255,244,220,0.6)'; c.fillRect(-6.6, -6.4, 13.2, 1);
      c.fillRect(-1.2, -8, 1, 5.8);
      c.fillStyle = AC; c.beginPath(); c.arc(6.4, -5.4, 1.5, 0, Math.PI * 2); c.fill();
    } else if (hat === 'cap') {
      rrPath(c, -6.8, -8.6, 13.6, 5, 2.5); fillStroke(c, SE, ink, 1.3);
      rrPath(c, 3.4, -4.6, 6.4, 2, 1); fillStroke(c, SE, ink, 1.1);
      c.strokeStyle = 'rgba(11,42,36,0.25)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-5, -6); c.lineTo(5, -6); c.stroke();
    }
  }

  // ---------- Shared jetpack (code drawn, tinted with colors.accent) ----------
  function drawJetpack(c, def, bob, baseY, anim, t, flash) {
    const AC = flash ? '#ffffff' : def.colors.accent, ink = PAL.ink;
    const y0 = -32.4 + bob * 0.85 + baseY, y1 = -15.2 + bob * 0.85 + baseY;
    // nozzles
    c.fillStyle = ink;
    rrPath(c, -17.4, y1 - 1.2, 6.4, 4, 1.4); c.fill();
    rrPath(c, -11.6, y1 - 1.2, 6.4, 4, 1.4); c.fill();
    // animated flame
    if (anim === 'fly') {
      const fl = 10 + Math.sin(t * 42) * 2.6;
      for (let k = 0; k < 2; k++) {
        const fx = k === 0 ? -14.2 : -8.4;
        const sway = Math.sin(t * 31 + k * 1.7) * 1.2;
        c.fillStyle = '#ff9f43';
        c.beginPath(); c.moveTo(fx - 2.9, y1 + 2.4); c.lineTo(fx + 2.9, y1 + 2.4); c.lineTo(fx + sway, y1 + 2.4 + fl); c.closePath(); c.fill();
        c.fillStyle = PAL.yellow;
        c.beginPath(); c.moveTo(fx - 1.9, y1 + 2.4); c.lineTo(fx + 1.9, y1 + 2.4); c.lineTo(fx + sway * 0.6, y1 + 2.4 + fl * 0.62); c.closePath(); c.fill();
        c.fillStyle = PAL.cream;
        c.beginPath(); c.moveTo(fx - 0.9, y1 + 2.4); c.lineTo(fx + 0.9, y1 + 2.4); c.lineTo(fx, y1 + 2.4 + fl * 0.32); c.closePath(); c.fill();
      }
    }
    // two cylinders
    for (let k = 0; k < 2; k++) {
      const cx = k === 0 ? -17.6 : -11.8;
      rrPath(c, cx, y0, 6.4, y1 - y0, 2.6); fillStroke(c, AC, ink, 1.5);
      c.fillStyle = 'rgba(11,42,36,0.42)';
      c.fillRect(cx + 0.8, y0 + (y1 - y0) * 0.26, 4.8, 1.5);
      c.fillRect(cx + 0.8, y0 + (y1 - y0) * 0.7, 4.8, 1.5);
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(cx + 1.1, y0 + 2, 1.3, (y1 - y0) - 4);
    }
  }

  // ---------- Back extras (below the jetpack, lagging behind the body) ----------
  function drawExtras(c, def, r, bob, baseY, P, AC, SE, flash) {
    const st = ensureArt(def);
    const ex = st.extraStr;
    if (!ex) return;
    const ink = PAL.ink;
    const lag = r.slack[1];
    c.save();
    c.translate(-11.5, -29 + bob * 0.8 + baseY);
    c.rotate(lag * 0.35);
    if (ex.indexOf('/sack.') >= 0) {
      rrPath(c, -10.5, -3, 12, 13.5, 5); fillStroke(c, flash ? '#ffffff' : '#b89a6a', ink, 1.5);
      c.fillStyle = flash ? '#ffffff' : '#8f6f44'; c.fillRect(-8.5, 2.5, 4, 3); c.fillRect(-3.5, 6, 4, 3);
      c.fillStyle = flash ? '#ffffff' : AC; c.beginPath(); c.arc(-7.5, -6.4, 3.2, 0, Math.PI * 2); c.fill(); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = flash ? '#ffffff' : '#f3ead2'; c.beginPath(); c.arc(-2, -7.6, 2.8, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = ink; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-2, -7.6); c.lineTo(-2, -5.8); c.moveTo(-2, -7.6); c.lineTo(-0.8, -7.6); c.stroke();
    } else if (ex.indexOf('/net.') >= 0) {
      c.beginPath(); c.arc(-2, 0, 7.4, 0, Math.PI * 2); fillStroke(c, flash ? '#ffffff' : '#d9c79a', ink, 1.4);
      c.strokeStyle = 'rgba(11,42,36,0.35)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-7, -3); c.lineTo(3, 3); c.moveTo(-4, -6); c.lineTo(4, 5); c.moveTo(-8, 1); c.lineTo(0, 6); c.stroke();
    } else if (ex.indexOf('/umbrella.') >= 0) {
      rrPath(c, -4.6, -8, 5.2, 23, 2.4); fillStroke(c, flash ? '#ffffff' : '#24272c', ink, 1.4);
      c.fillStyle = flash ? '#ffffff' : AC; c.fillRect(-4.6, -2, 5.2, 2);
      c.strokeStyle = ink; c.lineWidth = 1.6; c.beginPath(); c.arc(-2, 15.4, 2.2, 0, Math.PI); c.stroke();
    } else if (ex.indexOf('/shawl.') >= 0) {
      rrPath(c, -5.4, -4, 6, 20, 2.2); fillStroke(c, P, ink, 1.4);
      c.fillStyle = AC; c.fillRect(-5.4, 8.5, 6, 1.8);
    } else if (ex.indexOf('/gamcha.') >= 0) {
      rrPath(c, -4.4, -3, 5, 11, 2); fillStroke(c, flash ? '#ffffff' : PAL.cream, ink, 1.3);
      c.fillStyle = flash ? '#ffffff' : PAL.red; c.fillRect(-4.4, 1, 5, 1.6);
    } else if (ex.indexOf('/tray.') >= 0) {
      rrPath(c, -7, 4, 12, 2.6, 1.2); fillStroke(c, flash ? '#ffffff' : '#9aa0a4', ink, 1.2);
      c.fillStyle = flash ? '#ffffff' : PAL.cream;
      for (let k = 0; k < 3; k++) c.fillRect(-6 + k * 3.6, 1, 2.4, 3);
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(-3, 0); c.quadraticCurveTo(-4, -2, -2.6, -3.4); c.stroke();
    } else if (ex.indexOf('/shoulderCloth.') >= 0) {
      rrPath(c, -4, -6, 8, 7, 2.4); fillStroke(c, P, ink, 1.3);
    }
    c.restore();
  }

  // ---------- Full layered character ----------
  // r: rig state (see makeRig). zoom: 1 in game. ringCol: team ring under feet.
  function drawCharacter(c, def, r, x, y, aim, zoom, ringCol, weaponKey) {
    ensureArt(def);
    const col = def.colors, ink = PAL.ink;
    const facing = Math.cos(aim) >= 0 ? 1 : -1;
    const flash = r.flash > 0;
    const anim = r.anim, t = r.t, sl = r.slack;

    let bob = 0, thF = 0, thB = 0, shF = 0.05, shB = 0.05, armSw = 0, rot = -0.001, lift = 0;
    if (anim === 'death') {
      const q = Math.min(1, r.deadT / 0.4);
      rot = -1.4 * q * q;
      lift = Math.sin(q * Math.PI) * 3.5;
      armSw = 0.8;
      thF = 0.25; thB = -0.15;
    } else {
      const pose = r.pose || {run:0, fly:0, jump:0};
      const run = pose.run, fly = pose.fly, jump = pose.jump;
      const idle = Math.max(0, 1 - run - fly - jump);
      const s = Math.sin(r.runPh);
      bob = -Math.abs(s) * 1.1 * run + Math.sin(t * 12) * 0.4 * fly + Math.sin(t * 2.4) * 0.55 * idle;
      thF = s * 0.75 * run + 0.55 * fly + 0.3 * jump;
      thB = -s * 0.75 * run + 0.9 * fly - 0.25 * jump;
      shF = 0.05 + Math.max(0, -s) * 0.9 * run + 0.9 * fly + 0.3 * jump;
      shB = 0.05 + Math.max(0, s) * 0.9 * run + 0.75 * fly + 0.4 * jump;
      armSw = -s * 0.5 * run + 0.35 * fly - 0.25 * jump + Math.sin(t * 2.4) * 0.06 * idle;
    }

    const aimL = wrapPi(facing > 0 ? aim : Math.PI - aim);
    const tilt = clamp(Math.sin(aimL) * 0.16, -0.15, 0.15);

    c.save();
    c.translate(x, y);
    c.scale(zoom, zoom);
    if (ringCol) {
      c.fillStyle = ringCol; c.strokeStyle = ink; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(0, 0.6, 15, 4.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    // Respawn blink (cosmetic only).
    if (r.spawnT > 0 && Math.floor(r.spawnT * 14) % 2 === 0) { c.restore(); return; }
    const sc = def.scale || 1;
    c.scale(facing * sc, sc);
    if (rot !== -0.001) c.rotate(rot);

    const P = flash ? '#ffffff' : col.primary;
    const SE = flash ? '#ffffff' : col.secondary;
    const AC = flash ? '#ffffff' : col.accent;
    const SK = flash ? '#ffffff' : col.skin;
    const SHOE = flash ? '#ffffff' : '#3d2b20';
    const baseY = -lift;
    const hipY = -19 + bob + baseY;
    const shX = 0.8, shY = -31.8 + bob * 0.85 + baseY;
    const headY = -39.6 + bob * 0.7 + baseY;

    // Joints (2-bone FK, all in rig units)
    const thighL = 9.5, shinL = 9.4;
    const hipFx = 2.3, hipBx = -2.3;
    const kFx = hipFx - Math.sin(thF) * thighL, kFy = hipY + Math.cos(thF) * thighL;
    const fFx = kFx - Math.sin(thF + shF) * shinL, fFy = kFy + Math.cos(thF + shF) * shinL;
    const kBx = hipBx - Math.sin(thB) * thighL, kBy = hipY + Math.cos(thB) * thighL;
    const fBx = kBx - Math.sin(thB + shB) * shinL, fBy = kBy + Math.cos(thB + shB) * shinL;
    // Front arm target
    const q = r.meleeP;
    const swinging = q >= 0;
    let armA = aimL;
    if (swinging) armA = aimL - 1.05 + Math.min(1, q) * 2.05 + Math.max(0, q - 1) * 0.6;
    const rec = swinging ? 0 : (r.recoil || 0);
    const eFx = shX + Math.cos(armA) * 6.8, eFy = shY + Math.sin(armA) * 6.8;
    const hFx = eFx + Math.cos(armA) * (6.4 - rec * 1.9), hFy = eFy + Math.sin(armA) * (6.4 - rec * 1.9);
    const backA = 1.72 + armSw + (anim === 'fly' ? 0.4 : 0);
    const eBx = shX - 3.2 + Math.cos(backA) * 6.6, eBy = shY + Math.sin(backA) * 6.6;
    const hBx = eBx + Math.cos(backA - 0.35) * 6.2, hBy = eBy + Math.sin(backA - 0.35) * 6.2;

    const order = def.drawOrder || RIG_ORDER;
    for (let i = 0; i < order.length; i++) {
      const part = order[i];
      if (part === 'extras') {
        drawExtras(c, def, r, bob, baseY, P, AC, SE, flash);
      } else if (part === 'jetpack') {
        drawJetpack(c, def, bob, baseY, anim, t, flash);
      } else if (part === 'armBack') {
        limbBack(c, shX - 3.2, shY, eBx, eBy, 3.8, P, ink);
        limb(c, eBx, eBy, hBx, hBy, 3.2, SK, ink);
      } else if (part === 'legBack') {
        limbBack(c, hipBx, hipY, kBx, kBy, 5.2, SE, ink);
        limb(c, kBx, kBy, fBx, fBy, 4.6, SE, ink);
        limb(c, fBx - 0.6, fBy, fBx + 3.4, fBy, 2.7, SHOE, ink);
      } else if (part === 'torso') {
        rrPath(c, -7.5, shY - 1.6, 15, hipY - shY + 4.2, 4.6); fillStroke(c, P, ink, 1.6);
        // waist cloth
        rrPath(c, -7.5 - 0.9, hipY - 3.2, 16.8, 6, 2.4); fillStroke(c, SE, ink, 1.4);
        // chest accent
        c.fillStyle = AC; c.beginPath(); c.arc(2.6, shY + 4.6, 1.3, 0, Math.PI * 2); c.fill();
        if (def.appearance && window.GuliCharacterArt) {
          window.GuliCharacterArt.torso(c, def, shY, hipY, flash);
        }
      } else if (part === 'head') {
        c.save(); c.translate(0, headY); c.rotate(tilt);
        drawHeadAndHat(c, def, t, r.blink, sl[0], flash);
        c.restore();
      } else if (part === 'legFront') {
        limb(c, hipFx, hipY, kFx, kFy, 5.4, SE, ink);
        limb(c, kFx, kFy, fFx, fFy, 4.8, SE, ink);
        limb(c, fFx - 0.6, fFy, fFx + 3.6, fFy, 2.8, SHOE, ink);
        if (def.appearance && window.GuliCharacterArt) {
          window.GuliCharacterArt.leg(c, def, hipFx, hipY, kFx, kFy, fFx, fFy, flash);
        }
      } else if (part === 'armFront') {
        limb(c, shX, shY, eFx, eFy, 4.2, P, ink);
        limb(c, eFx, eFy, hFx, hFy, 3.5, SK, ink);
        if (swinging) {
          c.save(); c.translate(hFx, hFy); c.rotate(armA);
          drawMeleeProp(c, def.melee && def.melee.sprite, flash, t);
          c.restore();
        } else {
          c.save(); c.translate(hFx, hFy); c.rotate(armA - rec * 0.12);
          c.scale(0.82, 0.82);
          drawWeaponSkin(c, weaponKey || 'gulel', flash);
          c.restore();
          if (rec > 0.55 && !flash) {
            c.save(); c.translate(hFx + Math.cos(armA) * 24, hFy + Math.sin(armA) * 24);
            c.fillStyle = PAL.yellow; c.beginPath(); c.arc(0, 0, 3.2 + rec * 1.6, 0, Math.PI * 2); c.fill();
            c.fillStyle = PAL.cream; c.beginPath(); c.arc(0, 0, 1.5, 0, Math.PI * 2); c.fill();
            c.restore();
          }
        }
      }
      // 'headwear' is drawn inside the head part (tilted and blinking together with it).
    }
    c.restore();
  }

  // ---------- Cached head portraits (HUD, kill feed, grid, results) ----------
  const portraitCache = new Map();
  function copyPortrait(source) {
    const copy = document.createElement('canvas');
    copy.width = source.width; copy.height = source.height;
    copy.getContext('2d').drawImage(source, 0, 0);
    return copy;
  }
  function portraitCanvas(def, size, fresh = false) {
    const key = def.id + ':' + size;
    let cv = portraitCache.get(key);
    if (cv) return fresh ? copyPortrait(cv) : cv;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv = document.createElement('canvas');
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    c.fillStyle = '#ffc93c';
    c.beginPath(); c.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); c.fill();
    c.save();
    c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); c.clip();
    c.translate(size / 2, size * 0.56);
    const s = size / 25;
    c.scale(s, s);
    drawHeadAndHat(c, def, 0, 0, 0, false, true);
    c.restore();
    portraitCache.set(key, cv);
    return fresh ? copyPortrait(cv) : cv;
  }

  function drawFighter(f) {
    const def = charById(f.charId);
    if (f.dead && f.rig.deadT > 2.2) return;
    drawCharacter(ctx, def, f.rig, f.x, f.y + f.h / 2, f.aim, 1, f.isPlayer ? PAL.blue : PAL.red, zoomKeyFor(f));
    if (f.dead) return;

    // Name tag (display name) and health bar
    const topY = f.y - f.h / 2 - 28;
    label(f.name, f.x, topY - 8, '700 15px ' + FONT_BODY, f.isPlayer ? PAL.cream : f.color, PAL.ink, 4, 'center');
    const bw = 42, bx = f.x - bw / 2, by = topY;
    ctx.fillStyle = PAL.ink; ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
    ctx.fillStyle = '#fff4dc'; ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = f.hp > 50 ? PAL.greenLt : f.hp > 25 ? PAL.yellow : PAL.red;
    ctx.fillRect(bx, by, bw * Math.max(0, f.hp) / f.maxHp, 5);

    // Respawn shield ring (1.5 s, shimmering)
    if (f.spawnProtect > 0) {
      const sc = f.isPlayer ? PAL.blue : PAL.yellow;
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(f.spawnProtect * 16);
      ctx.strokeStyle = sc; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, 34, 46, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = sc; ctx.fill();
      ctx.restore();
    }
  }

  // Speech bubble above the head (kill line / death line, about 1.5 s).
  function drawBubble(f, cx, cy, vw, vh) {
    const b = f.bubble;
    if (!b) return;
    const alpha = clamp((1.5 - b.t) / 0.3, 0, 1);
    ctx.font = '700 16px ' + FONT_BODY;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(b.text).width;
    const w = tw + 26, h = 32;
    let by = f.y - f.h / 2 - 44;
    let bx = f.x;
    // Keep the bubble inside the visible view (world coordinates).
    const camL = (cx != null ? cx : state.camera.x) + 8;
    const camR = camL + (vw != null ? vw : VIEW_W) - 16;
    if (bx - w / 2 < camL) bx = camL + w / 2;
    if (bx + w / 2 > camR) bx = camR - w / 2;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PAL.ink;
    roundRect(bx - w / 2, by - h / 2 + 3, w, h, 12); ctx.fill();
    ctx.fillStyle = PAL.cream;
    roundRect(bx - w / 2, by - h / 2, w, h, 12); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
    roundRect(bx - w / 2, by - h / 2, w, h, 12); ctx.stroke();
    // tail
    ctx.beginPath();
    ctx.moveTo(bx - 7, by + h / 2 - 2); ctx.lineTo(bx, by + h / 2 + 9); ctx.lineTo(bx + 7, by + h / 2 - 2);
    ctx.closePath(); ctx.fillStyle = PAL.cream; ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx - 7, by + h / 2); ctx.lineTo(bx, by + h / 2 + 9); ctx.lineTo(bx + 7, by + h / 2); ctx.stroke();
    ctx.fillStyle = PAL.ink;
    ctx.fillText(b.text, bx - w / 2 + 13, by + 1);
    ctx.globalAlpha = 1;
  }

  function drawBullets() {
    for (const b of state.bullets) {
      if (b.kind === 'flame') {
        // soft orange/yellow fire blob that fades out with range
        const p = clamp(b.life / (b.life0 || 0.42), 0, 1);
        const r = (b.r || 8) * (0.55 + 0.75 * (1 - p));
        ctx.globalAlpha = 0.26 * p;
        ctx.fillStyle = '#ff3d00';
        ctx.beginPath(); ctx.arc(b.x - b.vx * 0.035, b.y - b.vy * 0.035, r * 1.35, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.55 * p + 0.1;
        ctx.fillStyle = p > 0.5 ? '#ffb020' : '#ff7a18';
        ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5 * p;
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
      if (b.kind === 'rocket') {
        // rocket: exhaust flame + olive tube + red warhead
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath(); ctx.arc(b.x - ux * 17, b.y - uy * 17, 12, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(b.x - ux * 34, b.y - uy * 34); ctx.lineTo(b.x - ux * 8, b.y - uy * 8); ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(uy, ux));
        rrPath(ctx, -13, -5.5, 23, 11, 4); fillStroke(ctx, '#7a8b3a', PAL.ink, 2.4);
        ctx.fillStyle = '#3a4420'; ctx.fillRect(-9, -5.5, 5, 11);
        ctx.fillStyle = '#f42a41';
        ctx.beginPath(); ctx.moveTo(9, -5.5); ctx.lineTo(19, 0); ctx.lineTo(9, 5.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = PAL.cream; ctx.fillRect(3, -1.5, 6, 3);
        ctx.restore();
        continue;
      }
      if (b.kind === 'potka') {
        // cracker (potka): pink cylinder with yellow bands and a sparking tail
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(uy, ux));
        ctx.strokeStyle = 'rgba(255, 201, 60, 0.95)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-12, (Math.random() - 0.5) * 7); ctx.lineTo(-23, (Math.random() - 0.5) * 10); ctx.stroke();
        ctx.lineCap = 'butt';
        rrPath(ctx, -12, -5.5, 21, 11, 4); fillStroke(ctx, '#e83e6d', PAL.ink, 2.4);
        ctx.fillStyle = '#ffc93c'; ctx.fillRect(-4, -5.5, 5, 11);
        ctx.fillStyle = '#fff4dc';
        ctx.beginPath(); ctx.arc(11, 0, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#ffc93c';
        ctx.beginPath(); ctx.arc(14 + Math.random() * 3, (Math.random() - 0.5) * 6, 2 + Math.random() * 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        continue;
      }
      const isBansh = b.kind === 'bansh', isSniper = b.kind === 'sniper', isShot = b.kind === 'shotgun', isPellet = b.kind === 'pellet';
      const len = isBansh ? 0.08 : isSniper ? 0.06 : isShot ? 0.03 : isPellet ? 0.05 : 0.042;
      const lw = isBansh ? 4.2 : isSniper ? 4.6 : isShot ? 3.5 : isPellet ? 4.2 : 3.4;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * len, b.y - b.vy * len);
      ctx.lineTo(b.x, b.y);
      ctx.lineCap = 'round';
      // Soft glow behind a bright core so every bullet is easy to see.
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = lw + 4;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.strokeStyle = isBansh ? '#f4ffe0' : PAL.cream;
      ctx.lineWidth = Math.max(1.4, lw * 0.4);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = 1;
  }

  // Hit marker: a small cross where the player's bullet lands (red when it kills).
  function drawHitmark() {
    const h = state.hitmark;
    if (!h) return;
    const p = clamp(h.t / 0.2, 0, 1);
    const r1 = 9 + (1 - p) * 8, r2 = 21 + (1 - p) * 8;
    ctx.globalAlpha = Math.min(1, p * 2.5);
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? PAL.ink : (h.kill ? PAL.redDk : PAL.cream);
      ctx.lineWidth = (h.kill ? 4.5 : 3.5) + (pass === 0 ? 3 : 0);
      ctx.beginPath();
      ctx.moveTo(h.x - r2, h.y - r2); ctx.lineTo(h.x - r1, h.y - r1);
      ctx.moveTo(h.x + r2, h.y - r2); ctx.lineTo(h.x + r1, h.y - r1);
      ctx.moveTo(h.x - r2, h.y + r2); ctx.lineTo(h.x - r1, h.y + r1);
      ctx.moveTo(h.x + r2, h.y + r2); ctx.lineTo(h.x + r1, h.y + r1);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
  }

  function drawGrenades() {
    for (const g of state.grenades) {
      const gas = g.type === 'paad';
      ctx.save();
      ctx.translate(g.x, g.y);
      // faint glow ring so both grenade types read at a glance
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = gas ? '#7bd93a' : '#f42a41';
      ctx.beginPath(); ctx.arc(0, 0, gas ? 13 : 11, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.rotate(g.spin);
      if (gas) {
        // green gas canister with a white band and valve
        rrPath(ctx, -7, -8, 14, 16, 5); fillStroke(ctx, '#5fb52c', PAL.ink, 2.2);
        ctx.fillStyle = PAL.cream; ctx.fillRect(-7, -2, 14, 4);
        ctx.fillStyle = '#c8f560'; ctx.fillRect(-5, -6, 3, 11);
        ctx.fillStyle = PAL.ink; ctx.fillRect(-2.5, -12, 5, 5);
        ctx.fillStyle = '#2f6b16'; ctx.beginPath(); ctx.arc(0, -13, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        // dark bomb with red band and fuse
        ctx.fillStyle = '#27302e';
        ctx.beginPath(); ctx.arc(0, 1, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#f42a41'; ctx.fillRect(-8, -2.5, 16, 3.6);
        ctx.fillStyle = '#8a9590'; rrPath(ctx, -3.4, -9.5, 6.8, 5, 1.4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -9.5); ctx.quadraticCurveTo(4.5, -13, 2, -15.5); ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.fillStyle = '#ffc93c'; ctx.beginPath(); ctx.arc(2, -16.5, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      if (g.fuse < 0.5 && Math.floor(g.fuse * 16) % 2 === 0) {
        ctx.fillStyle = gas ? '#c8f560' : '#ef4444';
        ctx.beginPath(); ctx.arc(g.x, g.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Green swirling gas cloud for পাদ grenades: soft body, rotating puffs, dashed collision ring.
  function drawGas() {
    if (!state.gasClouds || !state.gasClouds.length) return;
    const t = state.elapsed;
    for (const g of state.gasClouds) {
      const R = g.r;
      const fade = Math.min(1, g.life / 0.7) * Math.min(1, g.cloudT / 0.16);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.globalAlpha = fade;
      const grd = ctx.createRadialGradient(0, 0, R * 0.12, 0, 0, R);
      grd.addColorStop(0, 'rgba(160, 245, 90, 0.46)');
      grd.addColorStop(0.55, 'rgba(110, 205, 55, 0.30)');
      grd.addColorStop(1, 'rgba(70, 150, 30, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.85, 0, 0, Math.PI * 2); ctx.fill();
      // dashed collision ring
      ctx.globalAlpha = fade * 0.95;
      ctx.strokeStyle = '#c8f560';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 9]);
      ctx.lineDashOffset = -t * 28;
      ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.85, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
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
        ctx.beginPath(); ctx.arc(e.x, e.y, 17 * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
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
  // Small gear icon for the settings button.
  function gearGlyph(gx, gy, r, col) {
    ctx.fillStyle = col; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(gx, gy, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, gy, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8);
      ctx.lineTo(gx + Math.cos(a) * r * 1.14, gy + Math.sin(a) * r * 1.14);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // Top-left single zoom button: tap to cycle 1x → 2x → 4x → 7x (1x = closest, 7x = widest).
  function drawZoomUI() {
    const x = ZOOMUI.x, y = ZOOMUI.y, w = ZOOMUI.w, h = ZOOMUI.h;
    const levels = zoomLevelsFor(state.player);
    const cur = state.zoomTarget != null ? state.zoomTarget : (levels[0] || 1);
    panel(x, y, w, h, 12);
    // small magnifier icon
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x + 26, y + 24, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 33, y + 31); ctx.lineTo(x + 41, y + 39); ctx.stroke();
    ctx.lineCap = 'butt';
    label(cur + 'x', x + 75, y + h / 2 + 1, '800 23px ' + FONT_DISP, PAL.green, PAL.ink, 0, 'center');
  }

  // Top-right settings button (gear + label).
  function drawSettingsUI() {
    panel(SETUI.x, SETUI.y, SETUI.w, SETUI.h, 12);
    gearGlyph(SETUI.x + SETUI.w / 2, SETUI.y + SETUI.h / 2 + 1, 16, PAL.ink);
  }

  // Small speaker icon for the sound/mute button.
  function speakerGlyph(gx, gy, r, col, muted) {
    ctx.fillStyle = col; ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(gx - r, gy - r * 0.35);
    ctx.lineTo(gx - r * 0.4, gy - r * 0.35);
    ctx.lineTo(gx + r * 0.15, gy - r * 0.85);
    ctx.lineTo(gx + r * 0.15, gy + r * 0.85);
    ctx.lineTo(gx - r * 0.4, gy + r * 0.35);
    ctx.lineTo(gx - r, gy + r * 0.35);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    if (muted) {
      ctx.beginPath(); ctx.moveTo(gx + r * 0.55, gy - r * 0.45); ctx.lineTo(gx + r * 1.15, gy + r * 0.45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + r * 1.15, gy - r * 0.45); ctx.lineTo(gx + r * 0.55, gy + r * 0.45); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(gx + r * 0.35, gy, r * 0.42, -0.85, 0.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(gx + r * 0.35, gy, r * 0.85, -0.8, 0.8); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // Sound on/off button next to settings (works on touch and desktop).
  function drawSoundUI() {
    panel(MUTEUI.x, MUTEUI.y, MUTEUI.w, MUTEUI.h, 12);
    speakerGlyph(MUTEUI.x + MUTEUI.w / 2, MUTEUI.y + MUTEUI.h / 2 + 1, 12, Settings.muted ? '#8b9a95' : PAL.ink, Settings.muted);
  }

  function drawHUD() {
    const p = state.player;
    ctx.textBaseline = 'middle';

    const pdef = charById(p.charId);
    ctx.save();
    ctx.translate(VIEW_W / 2, 0);
    ctx.scale(HUD_SCALE, HUD_SCALE);
    ctx.translate(-VIEW_W / 2, 0);

    // Small life + fuel + kills card, left of the timer
    const fc = HUD_CARDS.fuel;
    panel(fc.x, fc.y, fc.w, fc.h, 14);
    const pr = 40, pcx = fc.x + 10 + pr / 2, pcy = fc.y + fc.h / 2;
    ctx.drawImage(portraitCanvas(pdef, pr), pcx - pr / 2, pcy - pr / 2, pr, pr);
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(pcx, pcy, pr / 2, 0, Math.PI * 2); ctx.stroke();
    const bx = fc.x + 56, bw = fc.x + fc.w - 10 - bx;
    const hpPct = clamp(p.hp / p.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(11,42,36,0.14)';
    roundRect(bx, fc.y + 7, bw, 19, 7); ctx.fill();
    if (hpPct > 0) {
      ctx.fillStyle = Settings.highContrast ? '#005a45' : hpPct > 0.5 ? PAL.greenLt : hpPct > 0.25 ? PAL.yellow : PAL.red;
      roundRect(bx, fc.y + 7, Math.max(8, bw * hpPct), 19, 7); ctx.fill();
      if (Settings.colorAssist) {
        ctx.save(); roundRect(bx, fc.y + 7, Math.max(8, bw * hpPct), 19, 7); ctx.clip();
        ctx.strokeStyle = 'rgba(255,244,220,.48)'; ctx.lineWidth = 2;
        for (let x = bx; x < bx + bw * hpPct + 20; x += 9) {
          ctx.beginPath(); ctx.moveTo(x, fc.y + 7); ctx.lineTo(x - 14, fc.y + 26); ctx.stroke();
        }
        ctx.restore();
      }
    }
    label('প্রাণ', bx + 8, fc.y + 17, '700 12px ' + FONT_BODY, PAL.cream, PAL.ink, 3);
    label(String(Math.max(0, Math.ceil(p.hp))), bx + bw - 7, fc.y + 17, '800 15px ' + FONT_DISP, PAL.cream, PAL.ink, 3, 'right');

    const fuelPct = clamp(p.fuel / FUEL_MAX, 0, 1);
    ctx.fillStyle = 'rgba(11,42,36,0.14)';
    roundRect(bx, fc.y + 30, bw, 13, 5); ctx.fill();
    if (fuelPct > 0) {
      ctx.fillStyle = PAL.yellow;
      roundRect(bx, fc.y + 30, Math.max(6, bw * fuelPct), 13, 5); ctx.fill();
      if (Settings.colorAssist) {
        ctx.save(); roundRect(bx, fc.y + 30, Math.max(6, bw * fuelPct), 13, 5); ctx.clip();
        ctx.fillStyle = '#65441a';
        for (let x = bx + 4; x < bx + bw * fuelPct; x += 9) {
          ctx.beginPath(); ctx.arc(x, fc.y + 36, 1.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }
    label('জ্বালানি', bx + 8, fc.y + 37, '700 11px ' + FONT_BODY, PAL.ink, PAL.yellow, 0);

    label('কিল', bx + 2, fc.y + 55, '700 13px ' + FONT_BODY, PAL.green, PAL.ink, 0);
    label(bnDigits(p.kills), bx + 34, fc.y + 55, '800 15px ' + FONT_DISP, PAL.redDk, PAL.ink, 0);

    // Timer only, in the middle
    const tc = HUD_CARDS.time;
    const mm = Math.floor(state.time / 60);
    const ss = Math.floor(state.time % 60);
    const tstr = mm + ':' + (ss < 10 ? '0' : '') + ss;
    panel(tc.x, tc.y, tc.w, tc.h, 14);
    label(tstr, tc.x + tc.w / 2, tc.y + tc.h / 2 - 6, '800 30px ' + FONT_DISP, state.time <= 30 ? PAL.red : PAL.ink, PAL.ink, 0, 'center');
    label('কিল ' + bnDigits(p.kills) + '  ·  মৃত্যু ' + bnDigits(p.deaths), tc.x + tc.w / 2, tc.y + tc.h - 11, '700 12px ' + FONT_BODY, PAL.green, PAL.ink, 0, 'center');

    // Weapon card + bomb/gas chip, right of the timer (both are tappable).
    const ac = HUD_CARDS.ammo;
    panel(ac.x, ac.y, ac.w, ac.h, 14);
    const def = curDef(p), slot = curSlot(p);
    const gh = GUN_HIT, nh = NADE_HIT;

    // Gun chip: [skin badge] name, ammo, bar, slot pills. Tap to switch weapon.
    ctx.fillStyle = 'rgba(11,42,36,0.07)';
    roundRect(gh.x, gh.y, gh.w, gh.h, 11); ctx.fill();
    drawWeaponBadge(slot && slot.key ? slot.key : 'gulel', gh.x + 3, gh.y + 4, 50, gh.h - 8);
    const tx0 = gh.x + 60, tx1 = gh.x + gh.w - 6, tw = tx1 - tx0;
    if (def && slot) {
      ctx.textAlign = 'left'; ctx.fillStyle = PAL.ink;
      let nameFont = 15;
      ctx.font = '800 ' + nameFont + 'px ' + FONT_DISP;
      while (nameFont > 10 && ctx.measureText(def.name).width > tw - 54) { nameFont--; ctx.font = '800 ' + nameFont + 'px ' + FONT_DISP; }
      ctx.fillText(def.name, tx0, gh.y + 14);
      ctx.textAlign = 'right'; ctx.fillStyle = PAL.redDk;
      ctx.font = '800 15px ' + FONT_DISP;
      const resTxt = slot.reserve === Infinity ? '∞' : String(slot.reserve);
      ctx.fillText(slot.mag + ' / ' + resTxt, tx1, gh.y + 14);
      // ammo / reload bar
      ctx.fillStyle = 'rgba(11,42,36,0.14)';
      roundRect(tx0, gh.y + 25, tw, 8, 4); ctx.fill();
      if (p.reloadT > 0 && def.reload > 0) {
        const q = clamp(1 - p.reloadT / def.reload, 0, 1);
        ctx.fillStyle = PAL.red;
        roundRect(tx0, gh.y + 25, Math.max(6, tw * q), 8, 4); ctx.fill();
      } else if (def.mag > 0) {
        const q = clamp(slot.mag / def.mag, 0, 1);
        ctx.fillStyle = PAL.greenLt;
        roundRect(tx0, gh.y + 25, Math.max(4, tw * q), 8, 4); ctx.fill();
      }
      // slot pills with skin name
      for (let i = 0; i < 2; i++) {
        const s = p.slots[i];
        const active = p.idx === i && !!s.key;
        const px = tx0 + i * 65, py = gh.y + 37, pw = 61, ph = 15;
        ctx.fillStyle = active ? PAL.yellow : 'rgba(11,42,36,0.10)';
        roundRect(px, py, pw, ph, 6); ctx.fill();
        ctx.strokeStyle = active ? PAL.ink : 'rgba(11,42,36,0.3)';
        ctx.lineWidth = active ? 2 : 1.5;
        roundRect(px, py, pw, ph, 6); ctx.stroke();
        ctx.fillStyle = s.key ? PAL.ink : 'rgba(11,42,36,0.45)';
        ctx.font = '700 10px ' + FONT_BODY;
        ctx.textAlign = 'center';
        ctx.fillText(['১ ', '২ '][i] + (s.key && WEAPONS[s.key] ? WEAPONS[s.key].name : 'খালি'), px + pw / 2, py + ph / 2 + 1, pw - 6);
      }
    } else {
      ctx.textAlign = 'left'; ctx.fillStyle = PAL.ink;
      ctx.font = '800 15px ' + FONT_DISP;
      ctx.fillText('খালি', tx0, gh.y + 20);
    }

    // Bomb / gas chip: icon + name + count. Tap (or B) switches বোমা ↔ পাদ.
    const nt = currentNadeType(p);
    const ngd = GRENADES[nt] || GRENADES.bomaa;
    const isGas = nt === 'paad';
    ctx.fillStyle = isGas ? 'rgba(123,217,58,0.45)' : 'rgba(244,42,65,0.14)';
    roundRect(nh.x, nh.y, nh.w, nh.h, 11); ctx.fill();
    ctx.strokeStyle = isGas ? '#2f6b16' : PAL.ink; ctx.lineWidth = 2.5;
    roundRect(nh.x, nh.y, nh.w, nh.h, 11); ctx.stroke();
    drawNadeIcon(nt, nh.x + 24, nh.y + nh.h / 2 + 1, 0.92);
    ctx.font = '800 14px ' + FONT_BODY;
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.ink;
    ctx.fillText(ngd.name, nh.x + 60, nh.y + 17);
    label('×' + p.grenades, nh.x + 60, nh.y + 38, '800 17px ' + FONT_DISP, isGas ? '#1f5c0d' : PAL.redDk, PAL.cream, 3, 'center');
    ctx.restore();

    // Corner buttons: zoom (left) and settings (right)
    drawZoomUI();
    drawSettingsUI();
    drawSoundUI();

    // Kill feed: one small line at top centre (like Mini Militia): "killer মারছে victimকে weapon দিয়ে". Fades out fast.
    ctx.textBaseline = 'middle';
    let fy = 96;
    for (const f of state.feed) {
      const alpha = clamp((2.8 - f.t) / 0.9, 0, 1) * 0.82;
      ctx.globalAlpha = alpha;
      let text, col;
      if (f.kills) {
        if (f.killer) {
          const wn = weaponNameBn(f.kind);
          text = f.killer.name + ' মারছে ' + f.victim.name + 'কে' + (wn ? ' ' + wn + ' দিয়ে' : '');
        } else {
          text = f.victim.name + ' মারা গেল';
        }
        col = f.ownKill ? PAL.yellow : (f.own ? '#ff9a9f' : PAL.cream);
      } else {
        text = f.text;
        col = f.color || PAL.yellow;
      }
      label(text, VIEW_W / 2, fy, '700 15px ' + FONT_BODY, col, PAL.ink, 3, 'center');
      fy += 22;
    }
    ctx.globalAlpha = 1;

    // Clear death card: big red title, what/who got you, respawn countdown bar.
    if (p.dead && !state.over) {
      const cw = 400, ch = 120, cx0 = VIEW_W / 2 - cw / 2, cy0 = VIEW_H / 2 - 130;
      panel(cx0, cy0, cw, ch, 18);
      label('তুমি মরে গেছ!', VIEW_W / 2, cy0 + 30, '800 30px ' + FONT_DISP, PAL.redDk, PAL.ink, 0, 'center');
      const txt = deathReason(p.death);
      label(txt, VIEW_W / 2, cy0 + 62, '700 18px ' + FONT_BODY, PAL.ink, PAL.ink, 0, 'center');
      const secs = Math.max(0, p.respawnTimer);
      label('ফিরে আসছিস ' + bnDigits(secs.toFixed(1)) + ' সেকেন্ডে', VIEW_W / 2, cy0 + 86, '700 14px ' + FONT_BODY, '#1f4d3f', PAL.cream, 3, 'center');
      const bw2 = 280, bx2 = VIEW_W / 2 - bw2 / 2, by2 = cy0 + 98;
      ctx.fillStyle = 'rgba(11,42,36,0.14)';
      roundRect(bx2, by2, bw2, 8, 4); ctx.fill();
      const q = clamp(1 - secs / RESPAWN_TIME, 0, 1);
      ctx.fillStyle = PAL.red;
      roundRect(bx2, by2, Math.max(6, bw2 * q), 8, 4); ctx.fill();
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
      roundRect(bx2, by2, bw2, 8, 4); ctx.stroke();
    }
  }

  // ---------- Render ----------
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b2a24';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!state) {
      drawMenuBackdrop(Settings.reducedMotion ? 0 : menuT);
      return;
    }
    const cam = state.camera;
    let sx = 0, sy = 0;
    if (!Settings.reducedMotion && state.shake > 0.3) {
      sx = (Math.random() - 0.5) * state.shake;
      sy = (Math.random() - 0.5) * state.shake;
    }
    const z = clamp(state.zoom || 1, 0.4, 2.6);
    const vw = VIEW_W / z, vh = VIEW_H / z;
    const cx = Math.round(cam.x + sx / z), cy = Math.round(cam.y + sy / z);

    drawBackground(cx, cy);

    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-cx, -cy);

    if (map.water) drawWater();
    drawSceneryBack();

    for (const bl of map.blocks) {
      if (bl.x + bl.w < cx - 260 || bl.x > cx + vw + 260) continue;
      if (bl.y + bl.h < cy - 280 || bl.y > cy + vh + 280) continue;
      drawBlock(bl);
    }

    drawMapGadgets();
    drawGadgetSwitches();
    drawSceneryFront();
    if (state.online) { onlineScene.draw(); ctx.restore(); onlineScene.hud(); return; }

    for (const pk of state.pickups) drawPickup(pk);
    for (const fp of state.fuels) drawFuel(fp);
    for (const k of state.kits) drawKit(k);
    for (const f of state.fighters) drawFighter(f);
    drawGas();
    drawBullets();
    drawGrenades();
    drawEffects();
    drawHitmark();
    for (const f of state.fighters) drawBubble(f, cx, cy, vw, vh);

    ctx.restore();

    // When the player is dead, dim the world a little so the death card reads clearly.
    if (state.player && state.player.dead && !state.over) {
      ctx.fillStyle = 'rgba(5, 26, 22, 0.5)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    drawHUD();
    drawCountdown();
  }

  // 3-2-1 countdown and the "গুলি মার!" banner
  function drawCountdown() {
    if (state.countdown > 0) {
      const n = clamp(Math.ceil(state.countdown), 1, 3);
      const frac = n - state.countdown;
      const numBn = ['০', '১', '২', '৩'][n];
      ctx.save();
      ctx.translate(VIEW_W / 2, VIEW_H / 2 - 10);
      const s = 1 + Math.max(0, 0.28 - frac) * 1.3;
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(11,42,36,0.62)';
      roundRect(-92, -92, 184, 184, 40); ctx.fill();
      ctx.strokeStyle = PAL.cream; ctx.lineWidth = 5;
      roundRect(-92, -92, 184, 184, 40); ctx.stroke();
      label(numBn, 0, 6, '800 120px ' + FONT_DISP, PAL.yellow, PAL.ink, 12, 'center');
      ctx.restore();
      label('তৈরি হও!', VIEW_W / 2, VIEW_H / 2 + 120, '700 30px ' + FONT_BODY, PAL.cream, PAL.ink, 6, 'center');
    } else if (state.goT > 0) {
      ctx.globalAlpha = Math.min(1, state.goT / 0.3);
      label('গুলি মার!', VIEW_W / 2, VIEW_H / 2 - 10, '800 92px ' + FONT_DISP, PAL.yellow, PAL.ink, 12, 'center');
      ctx.globalAlpha = 1;
    }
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
    const mx = Settings.reducedMotion ? 0 : menuMouse.x, my = Settings.reducedMotion ? 0 : menuMouse.y;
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
  const thumbCache = new WeakMap();
  function cachedMapThumb(m, width, height) {
    let sizes = thumbCache.get(m);
    if (!sizes) { sizes = new Map(); thumbCache.set(m, sizes); }
    const key = width + 'x' + height + ':' + (window.GuliLang?.lang || 'bn');
    if (!sizes.has(key)) {
      const cv = document.createElement('canvas');
      cv.width = width; cv.height = height;
      renderMapThumb(cv, m);
      sizes.set(key, cv);
    }
    return sizes.get(key);
  }
  function drawMapThumb(cv, m) {
    cv.getContext('2d').drawImage(cachedMapThumb(m, cv.width, cv.height), 0, 0);
  }
  function renderMapThumb(cv, m) {
    const t = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    if (window.GULI_MAPART && window.GULI_MAPART.thumbnail) { window.GULI_MAPART.thumbnail(t, m, W, H); return; }
    const stops = (m.bg && m.bg.stops) || ['#1d355f', '#4f7aa6', '#a8c9e0'];
    const g = t.createLinearGradient(0, 0, 0, H);
    stops.forEach((c, i) => g.addColorStop(i / Math.max(1, stops.length - 1), c));
    t.fillStyle = g; t.fillRect(0, 0, W, H);
    t.strokeStyle = '#0b2a24'; t.lineWidth = 6; t.strokeRect(0, 0, W, H);
  }
  let warmingThumbs = false;
  function warmMapThumbs() {
    if (warmingThumbs) return;
    warmingThumbs = true;
    let index = 0;
    const idle = fn => window.requestIdleCallback ? window.requestIdleCallback(fn) : setTimeout(fn, 1200);
    const work = () => {
      if (state || !document.getElementById('home-screen') || index >= MAPS.length) { warmingThumbs = false; return; }
      cachedMapThumb(MAPS[index++], 320, 180);
      idle(work);
    };
    idle(work);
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

  function showLoading(msg) {
    const el = document.getElementById('loading');
    if (!el) return;
    const t = el.querySelector('.load-text');
    if (t && msg) t.textContent = msg;
    el.classList.remove('hidden');
  }
  function hideLoading() {
    const el = document.getElementById('loading');
    if (el) el.classList.add('hidden');
  }
  function openModal(title, body, onMount) {
    let m = document.getElementById('modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'modal';
      // Mounted on the page so settings also open during a match (the menu overlay is hidden then).
      document.body.appendChild(m);
    }
    const wasPaused = paused;
    const pauseForModal = !!state && !state.over && !wasPaused;
    const previousFocus = document.activeElement;
    if (pauseForModal) setPaused(true);
    m.className = 'modal';
    m.innerHTML = `
      <div class="sheet panel">
        <div class="mhead">
          <div class="mtitle">${title}</div>
          <button class="ibtn small" id="modal-close" aria-label="বন্ধ">✕</button>
        </div>
        <div class="mbody">${body}</div>
      </div>`;
    const close = () => {
      m.className = 'modal hidden';
      if (pauseForModal) forceResume();
      if (previousFocus && previousFocus.isConnected) previousFocus.focus();
      uiSound();
    };
    m.querySelector('#modal-close').addEventListener('click', close);
    let backdropPressed = false;
    m.onpointerdown = (e) => { backdropPressed = e.target === m; };
    m.onclick = (e) => {
      if (e.target === m && backdropPressed) close();
      backdropPressed = false;
    };
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', title);
    m.querySelector('#modal-close').focus();
    if (onMount) onMount(m);
  }

  function openHelp() {
    openModal('কীভাবে খেলবে', `
      <div class="controls">
        <div><b>A / D</b> বা বাঁয়ের জয়স্টিক — ডানে-বাঁয়ে চলো</div>
        <div><b>W / Space</b> বা জয়স্টিক উপরে — জেটপ্যাক উড়ো</div>
        <div><b>X</b> বা কাছে গেলে তুলতে নাও বাটন — জিনিস তুলে নাও</div>
        <div><b>মাউস + ক্লিক</b> বা ডানের জয়স্টিক — নিশানা ও গুলি</div>
        <div><b>Q / 1 2</b> বা হাতিয়ারের কার্ডে ট্যাপ — হাতিয়ার বদল</div>
        <div><b>R</b> — রিলোড</div>
        <div><b>F / ডান ক্লিক</b> — লাঠি</div>
        <div><b>G / E</b> — বোমা ছোড়ো</div>
        <div><b>B</b> বা বোমার আইকনে ট্যাপ — <b>বোমা ↔ পাদ</b> (সবুজ গ্যাস)</div>
        <div><b>+ / − / চাকা</b> বা উপরের জুম বাটনে ট্যাপ — <b>1x → 2x → 4x → 7x</b> (1x = সবচেয়ে কাছের, 7x = সবচেয়ে দূরের)</div>
        <div><b>M</b> — শব্দ চালু / বন্ধ</div>
      </div>
      <p class="rules">১৩টা দেশি হাতিয়ার — গুলেল, গুলতি, কাট্টা, টকটক, বাঁশ, মশাল, ধিশুম, পটকা, নিশানা, বজ্রপাত, নলবন্দুক, চাবুক, ঝালাই। পটকা আর বজ্রপাত ফাটে, মশাল আর ঝালাই আগুন ছোড়ে, নিশানা আর বাঁশ দূরের নিশানায় ভয়ংকর! বাক্স থেকে নতুন হাতিয়ার (স্কিন সহ), ডাক্তারবাক্স থেকে স্বাস্থ্য কিট, কমলা ক্যান থেকে জ্বালানি। গোলাপি প্যাডে উঠলে সোজা উপরে ছুটবে, সোনালি দাগ (জিপলাইন) নিজেই ধরে নামিয়ে দেবে। সাদা কাঁটা আর লাল চিমনিতে হাত দিও না। ফোনে নিজে থেকেই নিশানা হয়, চাইলে ডানের জয়স্টিক দিয়ে নিশানা বদলাও। পানিতে পড়লে শেষ!</p>`);
  }

  function openSettings(inGame) {
    const inMatch = !!(inGame && state && !state.over);
    openModal('সেটিংস', `
      <div class="setrow"><span>ভাষা</span><button class="chip" id="set-language" data-language-toggle type="button"></button></div>
      <div class="setrow profile-name-row">
        <label for="set-name">খেলোয়াড়ের নাম</label>
        <input id="set-name" type="text" autocomplete="off" />
        <button class="chip" id="set-name-save" type="button">সেভ</button>
      </div>
      <p class="rules" id="set-name-status" role="status"></p>
      <div class="setrow">
        <span>শব্দ</span>
        <button class="chip ${Settings.muted ? '' : 'on'}" id="set-sound">${Settings.muted ? 'বন্ধ' : 'চালু'}</button>
      </div>
      <div class="setrow"><label for="set-effects">সাউন্ড ইফেক্ট</label>
        <input id="set-effects" type="range" min="0" max="100" value="${Math.round(Settings.effectsVolume * 100)}" />
        <b id="set-effects-val">${Math.round(Settings.effectsVolume * 100)}%</b></div>
      <div class="setrow"><label for="set-music">মিউজিক</label>
        <input id="set-music" type="range" min="0" max="100" value="${Math.round(Settings.musicVolume * 100)}" />
        <b id="set-music-val">${Math.round(Settings.musicVolume * 100)}%</b></div>
      <div class="setrow"><label for="set-ui">ইন্টারফেসের আকার</label>
        <input id="set-ui" type="range" min="85" max="125" step="5" value="${Math.round(Settings.uiScale * 100)}" />
        <b id="set-ui-val">${Math.round(Settings.uiScale * 100)}%</b></div>
      <div class="setrow"><span>উচ্চ কনট্রাস্ট</span>
        <button class="chip ${Settings.highContrast ? 'on' : ''}" id="set-contrast" aria-pressed="${Settings.highContrast}">${Settings.highContrast ? 'চালু' : 'বন্ধ'}</button></div>
      <div class="setrow"><span>রঙ চিনতে সহায়তা</span>
        <button class="chip ${Settings.colorAssist ? 'on' : ''}" id="set-color" aria-pressed="${Settings.colorAssist}">${Settings.colorAssist ? 'চালু' : 'বন্ধ'}</button></div>
      <div class="setrow"><span>FPS ইন্ডিকেটর</span>
        <button class="chip ${Settings.showPerformance ? 'on' : ''}" id="set-performance" aria-pressed="${Settings.showPerformance}">${Settings.showPerformance ? 'চালু' : 'বন্ধ'}</button></div>
      <div class="setrow setrow-sens">
        <span>নিশানার সংবেদনশীলতা</span>
        <button class="chip" id="set-sens-down" aria-label="কমাও">−</button>
        <input id="set-sens" type="range" min="50" max="200" step="5" value="${Math.round(Settings.sens * 100)}" />
        <button class="chip" id="set-sens-up" aria-label="বাড়াও">+</button>
        <b id="set-sens-val">${Math.round(Settings.sens * 100)}%</b>
      </div>
      <p class="rules">সংবেদনশীলতা বেশি হলে নিশানা দ্রুত ঘোরে।</p>
      <div class="setrow"><span>কম অ্যানিমেশন</span>
        <button class="chip ${Settings.reducedMotion ? 'on' : ''}" id="set-motion" aria-pressed="${Settings.reducedMotion}">${Settings.reducedMotion ? 'চালু' : 'বন্ধ'}</button>
      </div>
      <button class="btn alt control-layout-btn" id="set-controls" type="button">কন্ট্রোল প্যানেল সাজাও</button>
      ${inMatch ? '<button class="btn alt" id="set-leave" style="margin-top:14px;width:100%;font-size:22px">গেম থেকে বের হও</button>' : ''}`, (m) => {
      const sb = m.querySelector('#set-sound');
      window.GuliLang?.bindToggle(m.querySelector('#set-language'));
      const perfButton = m.querySelector('#set-performance');
      perfButton.addEventListener('click', () => {
        Settings.showPerformance = !Settings.showPerformance;
        perfButton.textContent = Settings.showPerformance ? 'চালু' : 'বন্ধ';
        perfButton.classList.toggle('on', Settings.showPerformance);
        perfButton.setAttribute('aria-pressed', String(Settings.showPerformance));
        meter.reset(); saveProfile();
      });
      const nameInput = m.querySelector('#set-name');
      nameInput.value = Settings.name;
      const saveName = () => {
        const name = cleanName(nameInput.value);
        const status = m.querySelector('#set-name-status');
        if (!name) { status.textContent = 'একটি নাম লেখো।'; return; }
        Settings.name = name; nameInput.value = name; saveProfile();
        status.textContent = 'নাম সেভ হয়েছে।';
      };
      m.querySelector('#set-name-save').addEventListener('click', saveName);
      nameInput.addEventListener('change', saveName);
      nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveName(); } });
      for (const [id, key, divisor] of [['effects','effectsVolume',100], ['music','musicVolume',100], ['ui','uiScale',100]]) {
        const input = m.querySelector('#set-' + id);
        input.addEventListener('input', () => {
          Settings[key] = Number(input.value) / divisor;
          m.querySelector('#set-' + id + '-val').textContent = input.value + '%';
          applyVisualSettings(); saveProfile();
        });
      }
      for (const [id, key] of [['contrast','highContrast'], ['color','colorAssist']]) {
        const button = m.querySelector('#set-' + id);
        button.addEventListener('click', () => {
          Settings[key] = !Settings[key]; button.textContent = Settings[key] ? 'চালু' : 'বন্ধ';
          button.classList.toggle('on', Settings[key]); button.setAttribute('aria-pressed', String(Settings[key]));
          applyVisualSettings(); saveProfile();
        });
      }
      m.querySelector('#set-controls').addEventListener('click', () => {
        if (window.GuliControlLayout) {
          m.className = 'modal hidden';
          window.GuliControlLayout.open(() => { m.className = 'modal'; });
        }
      });
      sb.addEventListener('click', () => {
        Settings.muted = !Settings.muted;
        Sound.muted = Settings.muted;
        if (Sound.muted) Sound.setJet(false);
        sb.textContent = Settings.muted ? 'বন্ধ' : 'চালু';
        sb.classList.toggle('on', !Settings.muted);
        saveProfile();
        syncSoundBtn();
        uiSound();
      });
      const motion = m.querySelector('#set-motion');
      motion.addEventListener('click', () => {
        Settings.reducedMotion = !Settings.reducedMotion;
        document.body.classList.toggle('reduced-motion', Settings.reducedMotion);
        motion.textContent = Settings.reducedMotion ? 'চালু' : 'বন্ধ';
        motion.classList.toggle('on', Settings.reducedMotion);
        motion.setAttribute('aria-pressed', String(Settings.reducedMotion));
        saveProfile();
      });
      const sl = m.querySelector('#set-sens'), sv = m.querySelector('#set-sens-val');
      const applySens = (v) => {
        v = Math.max(50, Math.min(200, Math.round((Number(v) || 100) / 5) * 5));
        sl.value = String(v);
        Settings.sens = v / 100;
        sv.textContent = v + '%';
        saveProfile();
      };
      sl.addEventListener('input', () => applySens(sl.value));
      m.querySelector('#set-sens-down').addEventListener('click', () => { applySens(Number(sl.value) - 10); uiSound(); });
      m.querySelector('#set-sens-up').addEventListener('click', () => { applySens(Number(sl.value) + 10); uiSound(); });
      const lv = m.querySelector('#set-leave');
      if (lv) lv.addEventListener('click', () => {
        m.className = 'modal hidden';
        Sound.setJet(false);
        mouse.down = false;
        mouse.prevDown = false;
        uiSound();
        showMenu();
      });
    });
  }

  function openHistory() {
    const rows = matchHistory.slice(0, 10).map(r => {
      const m = MAPS.find(item => item.id === r.mapId);
      const date = new Date(r.date);
      const day = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('bn-BD');
      return `<div class="rank-row"><span class="rname">${escapeHtml(m ? m.name : r.mapId)}</span>
        <span class="rstat">${escapeHtml(day)} · ${r.won ? 'জয়' : 'ম্যাচ শেষ'} · ${bnDigits(r.kills)} / ${bnDigits(r.deaths)}</span></div>`;
    }).join('');
    openModal('সাম্প্রতিক ম্যাচ', rows
      ? `<p class="rules">কিল / মৃত্যু</p><div class="ranks">${rows}</div>`
      : '<p class="rules">একটি ম্যাচ শেষ করলে এখানে ফলাফল দেখা যাবে।</p>');
  }

  function openCredits() {
    openModal('ক্রেডিট', `
      <div class="credit-text">
        <p><b>গুলিমার</b> — একটি দেশি জেটপ্যাক শুটার। ঢাকার ছাদ, সুন্দরবন, বরফের হাওর আর চাঁদের পাহাড় — চারটা খোলামেলা ম্যাপ, ১০টা দেশি হাতিয়ার, বোমার সাথে গ্যাসের পাদ, হাতিয়ারভেদে 1x–7x জুম আর দুরন্ত বট।</p>
        <p>কোড, আঁকা, শব্দ: সব Canvas আর WebAudio দিয়ে নিজে বানানো। কোনো ছবি বা অডিও ফাইল নেই।</p>
        <p>ফন্ট: Hind Siliguri (বাংলা ও ইংরেজি, লোকাল ফাইল)।</p>
        <p>খেলার জন্য ধন্যবাদ!</p>
      </div>`);
  }

  // ---------- Player chip on the main menu (portrait + saved name) ----------
  let chipEl = null;
  let homeCharId = DEFAULT_CHAR, homeMsgTimer = 0;
  function showChip(on) {
    if (on) {
      if (!chipEl) {
        chipEl = document.createElement('button');
        chipEl.className = 'pchip';
        chipEl.id = 'player-chip';
        chipEl.type = 'button';
        chipEl.title = 'নাম ও চরিত্র বদলাও';
        chipEl.addEventListener('click', () => { uiSound(); openSelect(); });
      }
      chipEl.textContent = '';
    chipEl.appendChild(portraitCanvas(charById(Settings.character), 40, true));
      const nm = document.createElement('span');
      nm.id = 'chip-name';
      nm.dataset.noTranslate = '';
      nm.textContent = Settings.name;
      chipEl.appendChild(nm);
      const host = document.querySelector('.menu .hero') || document.body;
      if (chipEl.parentNode !== host) host.appendChild(chipEl);
      chipEl.style.display = '';
    } else if (chipEl) {
      chipEl.style.display = 'none';
    }
  }

  function menuRulesText() {
    return bnDigits(Settings.matchMinutes) + ' মিনিট · বটের সংখ্যা সময় ও লেভেলের সঙ্গে বাড়বে';
  }

  const BRAND_SVG = `<svg class="brand-mark" viewBox="0 0 500 170" role="img" aria-label="দুর্জয়সহ গুলিমার লোগো">
    <defs><linearGradient id="brand-gold" x2="0" y2="1"><stop stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffc93c"/><stop offset="1" stop-color="#f28b25"/></linearGradient></defs>
    <path d="M112 91 Q300 120 484 86 L465 119 Q296 142 113 117Z" fill="#b3162a" stroke="#0b2a24" stroke-width="6"/>
    <circle cx="80" cy="80" r="73" fill="#006a4e" stroke="#0b2a24" stroke-width="7"/>
    <circle cx="80" cy="80" r="65" fill="#ffc93c" stroke="#fff4dc" stroke-width="3"/>
    <image href="assets/durjoy-portrait.png" x="14" y="10" width="132" height="142" preserveAspectRatio="xMidYMid meet"/>
    <g class="brand-word" text-anchor="middle" font-size="82" font-weight="700" stroke-linejoin="round" paint-order="stroke fill">
      <text x="302" y="100" stroke="#0b2a24" stroke-width="15" fill="#0b2a24">গুলিমার</text>
      <text x="302" y="93" stroke="#0b2a24" stroke-width="11" fill="#0b2a24">গুলিমার</text>
      <text x="302" y="90" stroke="#fff4dc" stroke-width="5" fill="url(#brand-gold)">গুলিমার</text>
    </g>
    <path d="M212 126 L407 126 L418 151 L201 151Z" fill="#006a4e" stroke="#0b2a24" stroke-width="4"/>
    <text x="310" y="145" text-anchor="middle" class="brand-word" font-size="18" font-weight="700" fill="#fff4dc">গুলির লড়াই</text>
  </svg>`;

  // ---------- Main menu: home -> mode -> map/time/difficulty ----------
  const svgSpeaker = (muted) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.6l4.6 3.8V5.7L7.6 9.5H4z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>${muted ? '<path d="M15.8 9.4l4.8 5.2m0-5.2l-4.8 5.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' : '<path d="M15.4 9a4.4 4.4 0 0 1 0 6M18 6.6a8 8 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`;
  const MODES = [
    { id: 'lan', name: 'এলাকার মারামারি', sub: 'একই ওয়াইফাইতে পাড়ার বন্ধুদের সঙ্গে লড়াই', soon: 'শীঘ্রই · LAN', ready: false,
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 27a34 34 0 0 1 48 0" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M17 37a22 22 0 0 1 30 0" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="48" r="6" fill="currentColor"/></svg>' },
    { id: 'bots', name: 'হেলমেট বাহিনী', sub: 'বটদের সঙ্গে একা লড়াই', soon: '', ready: true,
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M11 44a21 21 0 0 1 42 0v6H11z" fill="currentColor" stroke="#0b2a24" stroke-width="4" stroke-linejoin="round"/><rect x="19" y="36" width="26" height="11" rx="5" fill="#0b2a24"/><rect x="23" y="39" width="8" height="4" rx="2" fill="#ffc93c"/></svg>' },
    { id: 'online', name: 'পতাকা তুলে ধরো', sub: 'অনলাইনে সবাই মিলে — টিম বা সোলো', soon: 'শীঘ্রই · অনলাইন', ready: true,
      icon: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="17" y="9" width="6" height="46" rx="3" fill="currentColor" stroke="#0b2a24" stroke-width="2.5"/><path d="M25 13h27l-6 10 6 10H25z" fill="#f42a41" stroke="#0b2a24" stroke-width="3.5" stroke-linejoin="round"/></svg>' },
  ];
  let pendingMode = 'bots';
  function modeById(id) { return MODES.find((m) => m.id === id) || MODES[1]; }

  function setMuted(m) {
    Settings.muted = !!m;
    Sound.muted = Settings.muted;
    if (Sound.muted) Sound.setJet(false);
    saveProfile();
  }
  function syncSoundBtn() {
    const b = document.getElementById('sound-btn');
    if (!b) return;
    const label = Settings.muted ? 'শব্দ চালু করো' : 'শব্দ বন্ধ করো';
    b.innerHTML = svgSpeaker(Settings.muted);
    b.title = label; b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(Settings.muted));
  }
  function syncAvatar() {
    const def = charById(homeCharId);
    const host = document.getElementById('ac-port');
    if (host) { host.textContent = ''; host.appendChild(portraitCanvas(def, 64, true)); }
    const nm = document.getElementById('ac-charname');
    if (nm) nm.textContent = def.nameBn;
  }
  function stepAvatarChar(dir) {
    if (CHARACTERS.length < 2) return;
    const i = CHARACTERS.indexOf(charById(homeCharId));
    homeCharId = CHARACTERS[(i + dir + CHARACTERS.length) % CHARACTERS.length].id;
    syncAvatar();
  }
  function saveAvatar() {
    const inp = document.getElementById('ac-name');
    const name = cleanName(inp ? inp.value : '') || randomName();
    Settings.name = name;
    Settings.character = charById(homeCharId).id;
    saveProfile();
    if (inp) { inp.value = name; inp.blur(); }
    const btn = document.getElementById('ac-save');
    if (btn) {
      btn.textContent = 'সেভ হয়েছে ✓';
      btn.classList.add('saved');
      clearTimeout(homeMsgTimer);
      homeMsgTimer = setTimeout(() => {
        const b = document.getElementById('ac-save');
        if (b) { b.textContent = 'সেভ করো'; b.classList.remove('saved'); }
      }, 1700);
    }
  }

  function openModes() {
    cancelAnimationFrame(PV.raf);
    const cards = MODES.map((m) => `
      <button class="mode-card${m.ready ? ' ready' : ' soon'}" type="button" data-mode="${m.id}"${m.ready ? '' : ' disabled aria-disabled="true"'}>
        ${m.soon ? `<span class="mode-tag">${m.soon}</span>` : ''}
        <span class="mode-art">${m.icon}</span>
        <span class="mode-name">${m.name}</span>
        <span class="mode-sub">${m.sub}</span>
        ${m.ready ? '<span class="mode-go">খেলো →</span>' : ''}
      </button>`).join('');
    overlayBody.innerHTML = `
      <div class="modes" id="mode-screen">
        <button class="back-btn" id="mode-back" type="button">‹ মেনু</button>
        <div class="modes-title">গেম মোড বেছে নাও</div>
        <div class="mode-grid">${cards}</div>
      </div>`;
    overlay.classList.remove('hidden');
    document.getElementById('mode-back').addEventListener('click', () => { uiSound(); showMenu(); });
    document.querySelectorAll('#mode-screen .mode-card').forEach((c) => {
      c.addEventListener('click', () => {
        const m = modeById(c.dataset.mode);
        if (!m.ready) return;
        uiSound();
        if (m.id === 'online') { window.dispatchEvent(new Event('guli-online-open')); return; }
        pendingMode = m.id;
        openSetup();
      });
    });
  }

  function openSetup() {
    const mode = modeById(pendingMode);
    const cards = MAPS.map((m) => `
      <button class="map-card ${m.id === selectedMap.id ? 'sel' : ''}" data-map="${m.id}" type="button">
        <canvas class="mthumb" width="320" height="180" data-thumb="${m.id}"></canvas>
        <span class="mname">${escapeHtml(m.name)}</span>
        <span class="msub">${escapeHtml(m.sub)}</span>
        ${bestFor(m.id) ? `<span class="mbest">সেরা: ${bnDigits(bestFor(m.id).kills)} কিল</span>` : ''}
      </button>`).join('');
    const diffChips = ['easy', 'normal', 'hard'].map((d) => `
      <button class="chip ${d === Settings.difficulty ? 'on' : ''}" data-diff="${d}" type="button" aria-pressed="${d === Settings.difficulty}">${BOT_DIFF_BN[d]}</button>`).join('');
    overlayBody.innerHTML = `
      <div class="setup-screen" id="setup-screen">
        <button class="back-btn" id="setup-back" type="button">‹ মোড</button>
        <div class="setup-head">
          <div class="setup-title">${mode.name}</div>
          <div class="setup-sub">ম্যাপ, সময় আর কঠিনতা বেছে নাও</div>
        </div>
        <div class="setup-maps" id="map-pick">${cards}</div>
        <div class="setup-controls">
          <div class="setup-box">
            <span class="flabel">ম্যাচের সময়</span>
            <div class="stepper" id="time-pick" role="group" aria-label="ম্যাচের সময়">
              <button class="step-btn" id="time-dec" type="button" aria-label="সময় কমাও">−</button>
              <span class="step-val" id="time-val" aria-live="polite">${bnDigits(Settings.matchMinutes)} মিনিট</span>
              <button class="step-btn" id="time-inc" type="button" aria-label="সময় বাড়াও">+</button>
            </div>
          </div>
          <div class="setup-box">
            <span class="flabel">বটের কঠিনতা</span>
            <div class="chips" id="diff-pick">${diffChips}</div>
          </div>
          <button class="btn setup-go" id="go-btn" type="button">চলো!</button>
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
        selectedMap = MAPS.find((m) => m.id === c.dataset.map) || MAPS[0];
        document.querySelectorAll('#map-pick .map-card').forEach((x) => x.classList.toggle('sel', x === c));
      });
    });
    document.querySelectorAll('#diff-pick .chip').forEach((b) => {
      b.addEventListener('click', () => {
        uiSound();
        const d = b.dataset.diff;
        Settings.difficulty = BOT_LEVELS[d] ? d : 'normal';
        saveProfile();
        document.querySelectorAll('#diff-pick .chip').forEach((x) => {
          const on = x === b;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', String(on));
        });
      });
    });
    const timeVal = document.getElementById('time-val');
    const timeIndex = () => Math.max(0, MATCH_MINUTES.indexOf(Settings.matchMinutes));
    const syncTime = () => {
      timeVal.textContent = bnDigits(Settings.matchMinutes) + ' মিনিট';
      document.getElementById('time-dec').disabled = timeIndex() <= 0;
      document.getElementById('time-inc').disabled = timeIndex() >= MATCH_MINUTES.length - 1;
    };
    const stepTime = (dir) => {
      const next = MATCH_MINUTES[Math.max(0, Math.min(MATCH_MINUTES.length - 1, timeIndex() + dir))];
      if (!MATCH_MINUTES.includes(next) || next === Settings.matchMinutes) return;
      Settings.matchMinutes = next;
      saveProfile();
      uiSound();
      syncTime();
    };
    document.getElementById('time-dec').addEventListener('click', () => stepTime(-1));
    document.getElementById('time-inc').addEventListener('click', () => stepTime(1));
    syncTime();
    document.getElementById('setup-back').addEventListener('click', () => { uiSound(); openModes(); });
    document.getElementById('go-btn').addEventListener('click', () => { startGame(); });
  }

  // ---------- Guided tour: shows the real game screen and points at each part ----------
  const TOUR_STEPS = [
    { img: 'assets/tour-hud.png', title: 'স্বাগতম!', hot: [],
      text: 'সামনে বটের দল। সময় শেষ হওয়ার আগে সবচেয়ে বেশি কিল করলে তুমিই জিতবে। চলো, পুরো পর্দাটা একবার ঘুরে দেখি।' },
    { img: 'assets/tour-hud.png', title: 'চলা আর উড়া', hot: [[0.6, 75.5, 12.8, 23.2]],
      text: 'বাঁয়ের জয়স্টিক ডানে-বাঁয়ে সরালে তুমি চলবে। জয়স্টিকটা উপরে ঠেলে ধরলে জেটপ্যাক জ্বলে তুমি উপরে উঠবে। জ্বালানি শেষ হলে নামতে হবে।' },
    { img: 'assets/tour-hud.png', title: 'নিশানা আর গুলি', hot: [[86.2, 75.5, 13.2, 23.2]],
      text: 'ডানের জয়স্টিক দিয়ে নিশানা ঘোরাও, ছাড়লেই গুলি ছোড়ে। ফোনে গুলি নিজে থেকেই কাছের শত্রুকে নিশানা করে।' },
    { img: 'assets/tour-hud.png', title: 'লাঠি আর বোমা', hot: [[12.4, 82.2, 5.8, 10], [81.4, 82.2, 5.8, 10]],
      text: 'কাছের শত্রুকে <b>লাঠি</b> (জয়স্টিকের পাশের গোল বাটন), দূরের শত্রুকে <b>বোমা</b> (অন্য পাশের গোল বাটন)। উপরে ডান দিকের বোমা/পাদ চিপে ট্যাপ করলে বোমা বদলে পাদ হয়; ওই সবুজ গ্যাসে শত্রুর প্রাণ কমে।' },
    { img: 'assets/tour-hud.png', title: 'হাতিয়ার বদলাও', hot: [[52, 2.2, 27.6, 10.5]],
      text: 'উপরে ডান দিকের কার্ডে তোমার হাতিয়ার, গুলি আর দুটো স্লট থাকে। কার্ডে ট্যাপ করলে দুটো হাতিয়ারের মধ্যে বদল হবে। ম্যাপে বাক্স থেকে নতুন হাতিয়ার তুলে নিতে পারবে।' },
    { img: 'assets/tour-hud.png', title: 'প্রাণ, জ্বালানি আর সময়', hot: [[20.4, 2.2, 33.6, 10.5]],
      text: 'বাঁ দিকের কার্ডে তোমার প্রাণ আর জ্বালানি। মাঝখানে বাকি সময়। প্রাণ শূন্য হলে দেরিতে আবার জন্ম নেবে।' },
    { img: 'assets/tour-hud.png', title: 'জুম, শব্দ আর সেটিংস', hot: [[0.8, 1.7, 9.2, 8.5], [87.4, 1.7, 11.8, 8.5]],
      text: 'উপরে বাঁ কোণের বাটনে ট্যাপ করে জুম বদলাও: 1x সবচেয়ে কাছে, 7x সবচেয়ে দূর। উপরে ডানে শব্দ বন্ধের আর সেটিংস খোলার বাটন।' },
    { img: 'assets/tour-map.png', title: 'ম্যাপে কী আছে',
      hot: [[5, 50.8, 4.8, 8.2], [22.8, 50.8, 4.8, 8.2], [84.4, 34.4, 5.8, 7.8], [60.8, 83.4, 9.6, 7.2], [33, 40.4, 19, 7.6]],
      text: 'সবুজ বাক্স থেকে নতুন হাতিয়ার, সাদা <b>ডাক্তারবাক্স</b> থেকে প্রাণ, কমলা <b>জ্বালানি</b> ক্যান থেকে জ্বালানি। গোলাপি <b>প্যাডে</b> উঠলে সোজা উপরে ছুটবে, সোনালি দড়ি (<b>জিপলাইন</b>) ধরে নিচে নামাবে। কাঁটা, লাল চিমনি আর পানিতে হাত দিও না।' },
    { img: 'assets/tour-hud.png', title: 'তৈরি?', hot: [],
      text: 'এখন খেলা শুরু করো। আগে মোড বেছে নাও, তারপর ম্যাপ, সময় আর কঠিনতা ঠিক করে <b>চলো!</b> চাপো।' },
  ];
  let tourStep = 0, tourOpen = false, tourReturnFocus = null;

  function openTour(stepIndex) {
    const el = document.getElementById('tour');
    if (!el) return;
    tourReturnFocus = document.activeElement;
    tourOpen = true;
    el.classList.remove('hidden');
    renderTourStep(typeof stepIndex === 'number' ? stepIndex : 0);
  }
  function closeTour(silent) {
    const el = document.getElementById('tour');
    if (!el || el.classList.contains('hidden')) { tourOpen = false; return; }
    el.classList.add('hidden');
    tourOpen = false;
    if (!silent && tourReturnFocus && tourReturnFocus.isConnected) tourReturnFocus.focus();
  }
  function renderTourStep(i) {
    tourStep = Math.max(0, Math.min(TOUR_STEPS.length - 1, i));
    const st = TOUR_STEPS[tourStep];
    const img = document.getElementById('tour-img');
    if (img && st.img && img.getAttribute('src') !== st.img) img.src = st.img;
    const rects = st.hot || [];
    const shot = document.getElementById('tour-shot');
    if (shot) shot.classList.toggle('clear', !rects.length);
    const hot = document.getElementById('tour-hot');
    if (hot) hot.innerHTML = rects.map((h) => `<i style="left:${h[0]}%;top:${h[1]}%;width:${h[2]}%;height:${h[3]}%"></i>`).join('');
    // One SVG dim layer with a hole cut out for every highlight (even-odd fill).
    const dimPath = document.getElementById('tour-dim-path');
    if (dimPath) {
      let d = 'M0 0H100V100H0Z';
      for (const h of rects) {
        const x2 = h[0] + h[2], y2 = h[1] + h[3];
        d += `M${h[0]} ${h[1]}H${x2}V${y2}H${h[0]}Z`;
      }
      dimPath.setAttribute('d', d);
    }
    document.getElementById('tour-count').textContent = 'ধাপ ' + bnDigits(tourStep + 1) + ' / ' + bnDigits(TOUR_STEPS.length);
    document.getElementById('tour-title').textContent = st.title;
    document.getElementById('tour-text').innerHTML = st.text;
    document.getElementById('tour-dots').innerHTML = TOUR_STEPS.map((_, n) => `<i class="${n === tourStep ? 'on' : n < tourStep ? 'done' : ''}"></i>`).join('');
    const last = tourStep === TOUR_STEPS.length - 1;
    document.getElementById('tour-prev').disabled = tourStep === 0;
    document.getElementById('tour-next').hidden = last;
    document.getElementById('tour-play').hidden = !last;
  }
  function initTour() {
    const el = document.getElementById('tour');
    if (!el) return;
    document.getElementById('tour-close').addEventListener('click', () => { uiSound(); closeTour(); });
    document.getElementById('tour-prev').addEventListener('click', () => { if (tourStep > 0) { uiSound(); renderTourStep(tourStep - 1); } });
    document.getElementById('tour-next').addEventListener('click', () => { if (tourStep < TOUR_STEPS.length - 1) { uiSound(); renderTourStep(tourStep + 1); } });
    document.getElementById('tour-play').addEventListener('click', () => { uiSound(); closeTour(true); openModes(); });
    el.addEventListener('pointerdown', (e) => { if (e.target === el) closeTour(); });
    window.addEventListener('keydown', (e) => {
      if (!tourOpen) return;
      if (e.code === 'ArrowRight' && tourStep < TOUR_STEPS.length - 1) { e.preventDefault(); renderTourStep(tourStep + 1); }
      else if (e.code === 'ArrowLeft' && tourStep > 0) { e.preventDefault(); renderTourStep(tourStep - 1); }
    });
  }
  initTour();

  // Escape / Android back: close the top-most menu screen first.
  function backFromOverlay() {
    if (tourOpen) { closeTour(); return true; }
    if (document.getElementById('setup-screen')) { openModes(); return true; }
    if (document.getElementById('mode-screen')) { showMenu(); return true; }
    if (selectOpen) { goBack(); return true; }
    return false;
  }

  function showMenu() {
    if (state && state.online) onlineScene.stop();
    state = null;
    syncPauseButton();
    hideMatchOverlays();
    closeTour(true);
    selectOpen = false;
    cancelAnimationFrame(PV.raf);
    clearTimeout(selCloseTimer);
    Sound.muted = Settings.muted;
    homeCharId = charById(Settings.character).id;
    overlayBody.innerHTML = `
      <div class="home" id="home-screen">
        <div class="home-tools" role="group" aria-label="আরও">
          <button class="ibtn" id="lang-btn" data-language-toggle type="button"></button>
          <button class="ibtn" id="help-btn" type="button" title="লিখিত নিয়ম" aria-label="লিখিত নিয়ম">?</button>
          <button class="ibtn" id="history-btn" type="button" title="ম্যাচের ইতিহাস" aria-label="ম্যাচের ইতিহাস">▤</button>
          <button class="ibtn" id="credits-btn" type="button" title="এবাউট" aria-label="এবাউট">★</button>
          <button class="ibtn" id="sound-btn" type="button"></button>
        </div>
        <div class="home-logo">${BRAND_SVG}</div>
        <button class="btn home-start" id="start-btn" type="button">খেলা শুরু</button>
        <button class="home-tour-btn" id="tour-btn" type="button"><span class="ht-ico" aria-hidden="true">▶</span>কীভাবে খেলে? গেমটা ঘুরে দেখো</button>
        <div class="home-practice">
          <button class="home-tour-btn" id="practice-btn" type="button">${window.GuliPractice?.showPrompt() ? 'নতুন? চলার অনুশীলন' : 'চলার অনুশীলন আবার করো'}</button>
          ${window.GuliPractice?.showPrompt() ? '<button class="practice-prompt-dismiss" type="button">এখন নয়</button>' : ''}
        </div>
        <div class="home-left">
          <button class="avatar-card avatar-open" id="avatar-open" type="button" aria-label="অ্যাভাটার ও নাম বদলাও">
            <span class="ac-port" id="ac-port"></span>
            <span>অ্যাভাটার ও নাম</span>
          </button>
          <button class="settings-btn" id="settings-btn" type="button"><span aria-hidden="true">⚙</span> সেটিংস</button>
        </div>
      </div>`;
    overlay.classList.remove('hidden');

    document.getElementById('avatar-open').addEventListener('click', () => { uiSound(); openSelect(true); });
    window.GuliLang?.bindToggle(document.getElementById('lang-btn'));
    syncAvatar();
    syncSoundBtn();

    document.getElementById('start-btn').addEventListener('click', () => { uiSound(); openModes(); });
    document.getElementById('tour-btn').addEventListener('click', () => { uiSound(); openTour(0); });
    document.getElementById('practice-btn').addEventListener('click', () => { uiSound(); window.GuliPractice?.open(); });
    document.querySelector('.practice-prompt-dismiss')?.addEventListener('click', e => {
      window.GuliPractice?.dismissPrompt(); e.currentTarget.remove();
      document.getElementById('practice-btn').textContent = 'চলার অনুশীলন আবার করো';
    });
    document.getElementById('help-btn').addEventListener('click', () => { uiSound(); openHelp(); });
    document.getElementById('history-btn').addEventListener('click', () => { uiSound(); openHistory(); });
    document.getElementById('credits-btn').addEventListener('click', () => { uiSound(); openCredits(); });
    document.getElementById('sound-btn').addEventListener('click', () => {
      setMuted(!Settings.muted);
      if (!Settings.muted) uiSound();
      syncSoundBtn();
    });
    document.getElementById('settings-btn').addEventListener('click', () => { uiSound(); openSettings(); });
    showChip(false);
    warmMapThumbs();
  }

  // ---------- Name + Character select screen ----------
  let selectOpen = false;
  let selId = DEFAULT_CHAR;
  let selCloseTimer = 0;
  const PV = {
    raf: 0, last: 0, t: 0, w: 640, h: 400, dpr: 1, c: null, def: null, mode: 'idle',
    rig: makeRig(), f: { rig: null, vx: 0, vy: 0, grounded: true, jetting: false, dead: false, meleeSwing: 0, forceAnim: true },
    pulseT: 0.25, grad: null, swipeX: 0, swipeY: 0,
  };
  PV.f.rig = PV.rig;

  let profileOnly = false;
  function openSelect(editProfile = false) {
    profileOnly = editProfile;
    if (selectOpen) return;
    selectOpen = true;
    state = null;
    syncPauseButton();
    clearTimeout(selCloseTimer);
    showChip(false);
    Sound.muted = Settings.muted;
    selId = charById(Settings.character).id;
    overlayBody.innerHTML = `
      <div class="select" id="select-screen">
        <div class="sel-title">তোমার নাম ও চরিত্র বেছে নাও</div>
        <div class="sel-main">
          <div class="sel-left">
            <div class="cgrid" id="cgrid"></div>
            <div class="namefield">
              <label for="sel-name">তোমার নাম</label>
              <input id="sel-name" type="text" placeholder="যেমন: কালু" autocomplete="off" spellcheck="false" />
              <button class="btn sm alt" id="rnd-name" type="button">এলোমেলো নাম</button>
            </div>
          </div>
          <div class="sel-right">
            <div class="pv-wrap" id="pv-wrap"><canvas id="pv" width="640" height="400"></canvas></div>
            <div class="anims" id="pv-anims">
              <button class="abtn on" type="button" data-anim="idle">দাঁড়ানো</button>
              <button class="abtn" type="button" data-anim="run">দৌড়</button>
              <button class="abtn" type="button" data-anim="jump">লাফ</button>
              <button class="abtn" type="button" data-anim="shoot">গুলি</button>
              <button class="abtn" type="button" data-anim="melee">আঘাত</button>
            </div>
            <div class="info-card">
              <div class="info-name" id="info-name"></div>
              <div class="info-tag" id="info-tag"></div>
              <div class="character-trait" id="character-trait"></div>
              <button class="btn alt sm" id="character-story-open" type="button">পরিচয় ও গল্প</button>
              <div class="info-melee"><canvas id="info-melee" width="36" height="36"></canvas><span id="info-melee-name"></span></div>
            </div>
          </div>
        </div>
        <div class="sel-actions">
          <button class="btn alt" id="sel-back" type="button">ফিরে যাও</button>
          <button class="btn alt" id="rnd-char" type="button">এলোমেলো চরিত্র</button>
          <button class="btn" id="sel-start" type="button">${profileOnly ? 'সেভ করো' : 'শুরু করো'}</button>
        </div>
        ${window.GuliCharacterStory.markup}
      </div>`;
    overlay.classList.remove('hidden');

    window.GuliCharacterStory.bind(document, () => charById(selId), window.GULI_STORY);

    const grid = document.getElementById('cgrid');
    for (const def of CHARACTERS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ccell' + (def.id === selId ? ' sel' : '');
      b.dataset.id = def.id;
      b.title = (def.tagline || '') + '  ·  হাতের অস্ত্র: ' + (def.melee ? def.melee.nameBn : '');
      b.appendChild(portraitCanvas(def, 64, true));
      const nm = document.createElement('span');
      nm.className = 'cname';
      nm.textContent = def.nameBn;
      b.appendChild(nm);
      b.addEventListener('click', () => { uiSound(); setSelChar(def.id); });
      grid.appendChild(b);
    }

    const inp = document.getElementById('sel-name');
    inp.value = Settings.name;
    inp.addEventListener('input', () => {
      const cleaned = cleanName(inp.value);
      if (cleaned !== inp.value) inp.value = cleaned;
    });
    inp.addEventListener('blur', () => { inp.value = cleanName(inp.value); });
    document.getElementById('rnd-name').addEventListener('click', () => {
      uiSound();
      let n = randomName();
      for (let i = 0; i < 6 && n === inp.value; i++) n = randomName();
      inp.value = n;
    });
    document.getElementById('rnd-char').addEventListener('click', () => {
      uiSound();
      if (CHARACTERS.length < 2) return;
      let idx = CHARACTERS.indexOf(charById(selId));
      idx = (idx + 1 + Math.floor(Math.random() * (CHARACTERS.length - 1))) % CHARACTERS.length;
      setSelChar(CHARACTERS[idx].id);
    });
    document.getElementById('sel-back').addEventListener('click', goBack);
    document.getElementById('sel-start').addEventListener('click', confirmSelect);
    document.querySelectorAll('#pv-anims .abtn').forEach((b) => {
      b.addEventListener('click', () => {
        uiSound();
        PV.mode = b.dataset.anim;
        document.querySelectorAll('#pv-anims .abtn').forEach((x) => x.classList.toggle('on', x === b));
        PV.pulseT = 0.25; PV.rig.meleeP = -1; PV.rig.recoil = 0; PV.f.meleeSwing = 0;
      });
    });
    // Swipe the preview left/right to switch character (touch and mouse drag).
    const wrap = document.getElementById('pv-wrap');
    wrap.addEventListener('pointerdown', (e) => { PV.swipeX = e.clientX; PV.swipeY = e.clientY; });
    wrap.addEventListener('pointerup', (e) => {
      const dx = e.clientX - PV.swipeX, dy = e.clientY - PV.swipeY;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) { uiSound(); stepChar(dx < 0 ? 1 : -1); }
    });

    PV.mode = 'idle';
    setSelChar(selId, true);
    startPreview();
    const cur = grid.querySelector('.ccell.sel');
    if (cur) cur.focus({ preventScroll: true });
  }

  function setSelChar(id, silent) {
    const def = charById(id);
    selId = def.id;
    PV.def = def;
    document.querySelectorAll('#cgrid .ccell').forEach((b) => {
      const on = b.dataset.id === selId;
      b.classList.toggle('sel', on);
      if (on && !silent) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    });
    const nm = document.getElementById('info-name');
    const tg = document.getElementById('info-tag');
    const mn = document.getElementById('info-melee-name');
    if (nm) nm.textContent = def.nameBn;
    if (tg) tg.textContent = def.tagline;
    const trait = document.getElementById('character-trait');
    if (trait) trait.textContent = def.identity ? 'স্বভাব: ' + def.identity.trait : '';
    if (mn) mn.textContent = 'হাতের অস্ত্র: ' + (def.melee ? def.melee.nameBn : '');
    drawMeleeIcon(def);
    PV.rig = makeRig();
    PV.f.rig = PV.rig;
  }

  function stepChar(dir) {
    if (CHARACTERS.length < 2) return;
    const i = CHARACTERS.indexOf(charById(selId));
    setSelChar(CHARACTERS[(i + dir + CHARACTERS.length) % CHARACTERS.length].id);
  }

  function drawMeleeIcon(def) {
    const cv = document.getElementById('info-melee');
    if (!cv) return;
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.save();
    c.translate(3, cv.height / 2);
    c.scale(cv.width / 31, cv.width / 31);
    c.rotate(-0.55);
    drawMeleeProp(c, def.melee && def.melee.sprite, false, 0);
    c.restore();
  }

  function goBack() {
    if (!selectOpen) return;
    uiSound();
    closeSelect(() => showMenu());
  }

  function confirmSelect() {
    if (!selectOpen) return;
    const inp = document.getElementById('sel-name');
    const name = cleanName(inp ? inp.value : Settings.name) || randomName();
    Settings.name = name;
    Settings.character = selId;
    saveProfile();
    if (inp) inp.value = name;
    closeSelect(() => profileOnly ? showMenu() : startGame());
  }

  function closeSelect(cb) {
    if (!selectOpen) return;
    selectOpen = false;
    cancelAnimationFrame(PV.raf);
    const scr = document.getElementById('select-screen');
    if (scr) scr.classList.add('leaving');
    clearTimeout(selCloseTimer);
    selCloseTimer = setTimeout(cb, 170);
  }

  // Keyboard on the select screen: arrows move selection, Enter starts, Esc goes back.
  function onSelectKey(e) {
    if (!selectOpen) return;
    if (document.getElementById('character-story-dialog')?.open) return;
    const tag = (e.target && e.target.tagName) || '';
    const typing = isEditing(e.target);
    if (typing && e.key !== 'Escape') return;
    if (e.key === 'Escape') { e.preventDefault(); goBack(); return; }
    if (e.key === 'Enter') {
      if (tag === 'BUTTON' && e.target.id !== 'sel-start') return;
      e.preventDefault();
      confirmSelect();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (typing && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
      e.preventDefault();
      const cur = document.querySelector('#cgrid .ccell.sel');
      if (!cur) return;
      const cr = cur.getBoundingClientRect();
      const cxx = cr.left + cr.width / 2, cyy = cr.top + cr.height / 2;
      let best = null, bestScore = Infinity;
      document.querySelectorAll('#cgrid .ccell').forEach((b) => {
        if (b === cur) return;
        const r = b.getBoundingClientRect();
        const dx = r.left + r.width / 2 - cxx, dy = r.top + r.height / 2 - cyy;
        let ok = false, primary = 0, secondary = 0;
        if (e.key === 'ArrowRight') { ok = dx > 8; primary = dx; secondary = Math.abs(dy); }
        else if (e.key === 'ArrowLeft') { ok = dx < -8; primary = -dx; secondary = Math.abs(dy); }
        else if (e.key === 'ArrowDown') { ok = dy > 8; primary = dy; secondary = Math.abs(dx); }
        else { ok = dy < -8; primary = -dy; secondary = Math.abs(dx); }
        if (!ok) return;
        const score = primary + secondary * 2.5;
        if (score < bestScore) { bestScore = score; best = b; }
      });
      if (best) { uiSound(); setSelChar(best.dataset.id); }
    }
  }
  window.addEventListener('keydown', onSelectKey);

  // ---------- Animated character preview ----------
  function startPreview() {
    const cv = document.getElementById('pv');
    if (!cv) return;
    PV.c = cv.getContext('2d');
    PV.dpr = Math.min(2, window.devicePixelRatio || 1);
    PV.w = 640; PV.h = 400;
    cv.width = Math.round(PV.w * PV.dpr);
    cv.height = Math.round(PV.h * PV.dpr);
    const g = PV.c.createLinearGradient(0, 0, 0, PV.h);
    g.addColorStop(0, '#0b4a3e'); g.addColorStop(0.45, '#2f8a6a'); g.addColorStop(0.7, '#f08a3c'); g.addColorStop(1, '#ffc93c');
    PV.grad = g;
    PV.t = 0; PV.pulseT = 0.25;
    PV.last = performance.now();
    cancelAnimationFrame(PV.raf);
    drawPreviewFrame();
    PV.raf = requestAnimationFrame(pvFrame);
  }

  function updatePreview(dt) {
    const f = PV.f, r = PV.rig, mode = PV.mode;
    f.vx = mode === 'run' ? 330 : 0;
    f.jetting = mode === 'jump';
    f.grounded = mode !== 'jump';
    f.vy = mode === 'jump' ? -60 : 0;
    f.dead = false;
    f.forceAnim = true;
    // Still frames for the rig's own clock (blink, flame, tail flutter)
    r.t += dt;
    r.blinkT -= dt;
    if (r.blinkT <= 0) { r.blink = 0.13; r.blinkT = 2.2 + Math.random() * 2.8; }
    if (r.blink > 0) r.blink -= dt;
    if (r.flash > 0) r.flash -= dt;
    if (r.recoil > 0) r.recoil = Math.max(0, r.recoil - dt * 10);
    r.anim = f.jetting ? 'fly' : (mode === 'run' ? 'run' : 'idle');
    GuliMovement.advancePose(r, r.anim, dt, Settings.reducedMotion);
    if (r.anim === 'run') r.runPh += dt * (8 + 9 * Math.min(1, Math.abs(f.vx) / MOVE_MAX));
    else r.runPh += dt * 1.5;
    if (mode === 'melee') {
      PV.pulseT -= dt;
      if (PV.pulseT <= 0) { PV.pulseT = 0.95; f.meleeSwing = 0.18; }
      else if (f.meleeSwing > 0) f.meleeSwing = Math.max(0, f.meleeSwing - dt);
      if (f.meleeSwing > 0) r.meleeP = 1 - f.meleeSwing / 0.18;
      else if (r.meleeP >= 0) { r.meleeP += dt * 4.5; if (r.meleeP > 1.2) r.meleeP = -1; }
    } else {
      f.meleeSwing = 0; r.meleeP = -1;
    }
    if (mode === 'shoot') {
      PV.pulseT -= dt;
      if (PV.pulseT <= 0) { PV.pulseT = 0.62; r.recoil = 1; }
    } else if (mode !== 'shoot' && mode !== 'melee') {
      r.recoil = 0;
    }
    rigSprings(r, dt, PV.def, clamp(-f.vx / 330, -1, 1), clamp(f.vy / 700, -1, 1), f.jetting ? 1 : 0);
  }

  function pvFrame(now) {
    if (!selectOpen) return;
    let dt = (now - PV.last) / 1000;
    PV.last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    PV.t += dt;
    updatePreview(dt);
    drawPreviewFrame();
    PV.raf = requestAnimationFrame(pvFrame);
  }

  function drawPreviewFrame() {
    const c = PV.c, W = PV.w, H = PV.h;
    if (!c) return;
    c.setTransform(PV.dpr, 0, 0, PV.dpr, 0, 0);
    // soft sunset backdrop with slow parallax Dhaka skyline
    c.fillStyle = PV.grad; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,201,60,0.35)';
    c.beginPath(); c.arc(474, 150, 86, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,244,220,0.92)';
    c.beginPath(); c.arc(474, 150, 52, 0, Math.PI * 2); c.fill();
    const off = -PV.t * 8;
    for (const b of SKYLINE) {
      const bx = (((b.x + off) % 2400) + 2400) % 2400 - 120;
      if (bx > W + 20) continue;
      const bh = b.h * 0.62;
      c.fillStyle = 'rgba(7,46,41,0.72)';
      c.fillRect(bx, 330 - bh, b.w, bh);
      c.fillStyle = 'rgba(255,201,60,0.55)';
      for (const w of b.windows) { if (w[1] < bh - 8) c.fillRect(bx + w[0], 330 - bh + w[1], 5, 7); }
    }
    c.fillStyle = 'rgba(255,244,220,0.32)';
    for (let i = 0; i < 3; i++) {
      const cx2 = ((i * 260 + PV.t * (8 + i * 4)) % (W + 200)) - 100;
      c.beginPath(); c.arc(cx2, 70 + i * 34, 26 + i * 6, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(cx2 + 34, 76 + i * 34, 20 + i * 4, 0, Math.PI * 2); c.fill();
    }
    // small platform
    c.fillStyle = '#072e29';
    c.beginPath(); c.ellipse(320, 332, 190, 30, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0b3f38';
    c.beginPath(); c.ellipse(320, 322, 190, 30, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = PAL.ink; c.lineWidth = 4;
    c.beginPath(); c.ellipse(320, 322, 190, 30, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = PAL.yellow;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(170 + i * 50, 336 + (i % 2) * 6, 3, 0, Math.PI * 2); c.fill(); }
    // character: same rig as in the game, zoom 3.2 => about 150 px tall
    const bobY = PV.mode === 'jump' ? Math.sin(PV.t * 2.6) * 8 - 18 : 0;
    if (PV.def) drawCharacter(c, PV.def, PV.rig, 320, 322 + bobY, 0, 3.2, PAL.blue);
  }

  function showResults() {
    state.over = true;
    syncPauseButton();
    hideMatchOverlays();
    selectOpen = false;
    showChip(false);
    const sorted = [...state.fighters].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    const top = sorted[0];
    const pf = state.fighters.find((f) => f.isPlayer);
    if (pf) {
      updateBest((state.map || map).id, pf.kills);
      const result = {
        mapId: (state.map || map).id, kills: pf.kills, deaths: pf.deaths,
        won: top.isPlayer, date: new Date().toISOString()
      };
      try { matchHistory = window.GuliProgress.record(localStorage, result); }
      catch (_) { matchHistory = [result, ...matchHistory].slice(0, 50); }
      try { savedBadges = window.GuliProgress.loadBadges(localStorage); } catch (_) { /* storage unavailable */ }
    }
    const summary = window.GuliProgress.summarize(matchHistory, (state.map || map).id);
    overlayBody.innerHTML = `
      <div class="panel">
        <div class="title-bn" style="font-size:44px">খেলা শেষ</div>
        <div class="winner" id="winner-line"></div>
        <div class="result-summary">এই ম্যাপে সেরা ${bnDigits(summary.best)} · ম্যাচ ${bnDigits(summary.played)} · জয় ${bnDigits(summary.wins)}</div>
        <div class="ranks" id="ranks"></div>
        <div class="results-actions">
          <button class="btn" id="again-btn">আর একবার!</button>
          <button class="btn alt" id="menu-btn">মেনুতে যাও</button>
        </div>
      </div>`;
    overlay.classList.remove('hidden');
    document.getElementById('winner-line').textContent = map.name + ' — ' +
      (top.isPlayer ? 'তুমি জিতেছিস! আর একবার?' : top.name + ' জিতেছে! আর একবার?');
    const ranks = document.getElementById('ranks');
    for (let i = 0; i < sorted.length; i++) {
      const f = sorted[i];
      const row = document.createElement('div');
      row.className = 'rank-row' + (i === 0 ? ' top' : '') + (f.isPlayer ? ' you' : '');
      const pc = portraitCanvas(charById(f.charId), 48);
      pc.className = 'rport';
      row.appendChild(pc);
      const nm = document.createElement('span');
      nm.className = 'rname';
      nm.textContent = (i + 1) + '. ' + f.name;
      row.appendChild(nm);
      const st = document.createElement('span');
      st.className = 'rstat';
      st.textContent = f.kills + ' কিল · ' + f.deaths + ' মৃত্যু';
      row.appendChild(st);
      ranks.appendChild(row);
    }
    document.getElementById('again-btn').addEventListener('click', startGame);
    document.getElementById('menu-btn').addEventListener('click', () => { uiSound(); showMenu(); });
  }

  function startGame() {
    hideMatchOverlays();
    const name = cleanName(Settings.name) || randomName();
    Settings.name = name;
    if (!CHARACTERS.some((c) => c.id === Settings.character)) Settings.character = DEFAULT_CHAR;
    saveProfile();
    const md = document.getElementById('modal');
    if (md) md.className = 'modal hidden';
    overlay.classList.add('hidden');
    showChip(false);
    uiSound();
    showLoading('তৈরি হচ্ছে…');
    // Let the loading overlay paint before synchronous map preparation.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const started = performance.now();
      try { newMatch(selectedMap); }
      finally { meter.recordLoad(started, performance.now()); hideLoading(); }
    }));
  }

  function endMatch() {
    state.over = true;
    if (pickupPrompt) pickupPrompt.classList.add('hidden');
    Sound.setJet(false);
    showResults();
  }

  // ---------- Loop ----------
  let last = performance.now(), lastMenuRender = 0, languageDirty = false;
  window.addEventListener('guli-language-change', () => { languageDirty = true; });
  function frame(now) {
    syncPerformanceBadge();
    if (state && !paused && !rotatePaused && !document.hidden && Settings.showPerformance) {
      const reading = meter.sample(now);
      if (reading && performanceBadge) {
        const load = meter.loadMs === null ? '' : ' · Load ' + Math.round(meter.loadMs) + ' ms';
        performanceBadge.textContent = Math.round(reading.fps) + ' FPS · ' + reading.frameMs.toFixed(1) + ' ms' + load;
      }
    } else meter.reset();
    let dt = (now - last) / 1000;
    last = now;
    // Limit each simulation step while preserving elapsed time on slower frames.
    dt = Math.max(0, Math.min(dt, 0.15));
    if (dt === 0) update(0);
    while (dt > 0) {
      const step = Math.min(dt, 1 / 60);
      update(step);
      dt -= step;
    }
    if (languageDirty || (state ? !paused : now - lastMenuRender >= 33)) {
      render();
      languageDirty = false;
      if (!state) lastMenuRender = now;
    }
    requestAnimationFrame(frame);
  }

  // Small read-only handle for debugging and automated checks.
  const onlineScene = globalThis.createGuliOnlineScene({
    getState:()=>state,setState:s=>{state=s;},setMap:m=>{map=m;},setWorld:w=>{WORLD=w;},
    maps:MAPS,character:charById,step:stepFighter,keys,touch,isTouch:IS_TOUCH,
    resetInput:resetTouchInput,resume:forceResume,syncPause:syncPauseButton,camera:updateCamera,
    reducedMotion:()=>Settings.reducedMotion,
    effects:updateEffects,clamp,canvas:ctx,viewSize:()=>({w:VIEW_W,h:VIEW_H}),drawLabel:label,mouse,mouseMoved:()=>performance.now()-mouseMoveT,play:n=>Sound.play(n),bn:bnDigits,
    // Shared offline art/HUD helpers so the online scene draws the same look.
    label,PAL,FONT_DISP,FONT_BODY,panel,roundRect,drawCharacter,makeRig,updateRig,rigSprings,portraitCanvas,
    drawWeaponBadge,drawNadeIcon,GRENADES,bnDigits,charById
  });
  function startOnlineScene(info,youId,view) {
    hideMatchOverlays(); overlay.classList.add('hidden');
    const ok=onlineScene.start(info,youId,view);
    if (!ok) { showMenu(); return false; }
    return true;
  }
  function stopOnlineScene() { if (state && state.online) showMenu(); }
  window.guliDebug = {
    state: () => state, startOnlineScene, stopOnlineScene, placeOnlinePlayer:onlineScene.place, onlineAction:(k)=>onlineScene.action(k), onlineKey:(c)=>onlineScene.key(c), weaponNameBn, portraitCanvas, drawMapThumb, PV, Settings, charById, CHARACTERS, MAPS, PICKUP_WEAPONS, BOT_WEAPONS,
    WEAPONS, GRENADES, ZOOM_LEVELS, MATCH_MINUTES,
    zoomLevelsFor, zoomKeyFor, cycleZoom, resetZoom, toggleNadeType, nadeTypeName,
    menuRulesText, openHelp, openCredits, showMenu, newMatch, setPaused, updateRotateHint, hideFirstHint,
    openModes, openSetup, openTour, closeTour, backFromOverlay, saveAvatar, setMuted, TOUR_STEPS,
    damage, kill, explode, fire, throwGrenade, respawn,
    nav: () => NAV, nodeAtFighter, destNodeFor, pickLoot, navPathTo, findEdge, buildNav,
    tick: (dt) => { updatePreview(dt); drawPreviewFrame(); },
    sim: (dt, n) => { for (let i = 0; i < (n || 1); i++) update(dt); },
    step: (dt, n) => { for (let i = 0; i < (n || 1); i++) { update(dt); render(); } },
  };

  showMenu();
  const splash = document.getElementById('brand-splash');
  if (splash) {
    splash.innerHTML = `<div class="splash-mark">${BRAND_SVG}</div><div class="splash-caption">গুলিমার স্টুডিও</div>`;
    splash.classList.remove('hidden');
    const dismiss = () => splash.classList.add('hidden');
    splash.addEventListener('click', dismiss, { once: true });
    setTimeout(dismiss, Settings.reducedMotion ? 350 : 1800);
  }
  render();
  requestAnimationFrame(frame);
})();
