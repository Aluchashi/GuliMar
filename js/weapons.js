/* Guli Mar — weapons data (damage, ammo, sounds, colours, zoom levels, skins) and kill feed lines.
   Gameplay tuning lives here only. Loaded before js/game.js. */
window.GULI_WEAPONS = (function () {
  'use strict';

  // ---------- Zoom ----------
  // Zoom is discrete: 1x, 2x, 4x, 7x. Every weapon lists the levels it can use.
  const ZOOM_LEVELS = [1, 2, 4, 7];

  // ---------- Weapons ----------
  // mag = ekbar reload-e koto guli, reserve = reload-er jonno baki guli (Infinity = shesh hoy na)
  // zoom = ei hatiyare je zoom level gulo use kora jay (1x, 2x, 4x, 7x)
  // spread = accuracy (kom = beshi nirbhul), kind = guli/effect-er dharon, pal = nijer skin rang
  const WEAPONS = {
    gulel: {
      name: 'গুলেল', dmg: 16, cooldown: 0.10, speed: 1350, spread: 0.03, pellets: 1,
      mag: 24, reload: 0.55, reserve: Infinity, auto: true, kick: 0, life: 1.2,
      kind: 'pellet', color: '#ffc93c', snd: 'pistol', zoom: [1, 2],
      pal: { body: '#b07a3f', dark: '#5c3a1e', grip: '#7a4a25', accent: '#f42a41' },
    },
    guloti: {
      name: 'গুলতি', dmg: 22, cooldown: 0.24, speed: 1520, spread: 0.025, pellets: 1,
      mag: 10, reload: 0.9, reserve: 60, auto: true, kick: 30, life: 1.2,
      kind: 'pellet', color: '#ff9f43', snd: 'pistol', zoom: [1, 2, 4],
      pal: { body: '#d9b36a', dark: '#7c5a2c', grip: '#a3743c', accent: '#f42a41' },
    },
    katta: {
      name: 'কাট্টা', dmg: 24, cooldown: 0.17, speed: 1700, spread: 0.035, pellets: 1,
      mag: 12, reload: 0.85, reserve: 72, auto: true, kick: 40, life: 1.2,
      kind: 'pistol', color: '#ffd166', snd: 'pistol', zoom: [1, 2, 4],
      pal: { body: '#9aa7b1', dark: '#2f3640', grip: '#7a4a2a', accent: '#e0a93b' },
    },
    taktak: {
      name: 'ট্যাক ট্যাক', dmg: 13, cooldown: 0.11, speed: 1500, spread: 0.05, pellets: 1,
      mag: 30, reload: 1.2, reserve: 180, auto: true, kick: 15, life: 1.2,
      kind: 'rifle', color: '#1fa9e0', snd: 'rifle', zoom: [1, 2, 4],
      pal: { body: '#2d7dd2', dark: '#1c3f5e', grip: '#7a4a2a', accent: '#ffc93c' },
    },
    bansh: {
      name: 'বাঁশবন্দুক', dmg: 38, cooldown: 0.55, speed: 2150, spread: 0.006, pellets: 1,
      mag: 5, reload: 1.4, reserve: 25, auto: false, kick: 150, life: 1.4,
      kind: 'bansh', color: '#c8f560', snd: 'sniper', zoom: [1, 2, 4, 7],
      pal: { body: '#9fbf5a', dark: '#3f5d2a', grip: '#6f8a3d', accent: '#fff4dc' },
    },
    mashal: {
      name: 'মশাল', dmg: 5, cooldown: 0.035, speed: 600, spread: 0.14, pellets: 1,
      mag: 90, reload: 1.8, reserve: 180, auto: true, kick: 4, life: 0.42,
      kind: 'flame', color: '#ff7a18', snd: 'flame', zoom: [1, 2],
      pal: { body: '#e14b32', dark: '#5a1f1a', grip: '#3a2a22', accent: '#ffc93c' },
    },
    dhishum: {
      name: 'ধিশুম', dmg: 11, cooldown: 0.8, speed: 1150, spread: 0.22, pellets: 7,
      mag: 6, reload: 1.6, reserve: 36, auto: false, kick: 300, life: 0.9,
      kind: 'shotgun', color: '#ff7b3d', snd: 'shotgun', zoom: [1],
      pal: { body: '#d97706', dark: '#7c2d12', grip: '#7c2d12', accent: '#ff7b3d' },
    },
    potka: {
      name: 'পটকা', dmg: 12, cooldown: 0.95, speed: 760, spread: 0.015, pellets: 1,
      mag: 4, reload: 1.6, reserve: 16, auto: false, kick: 170, life: 2.4,
      kind: 'potka', color: '#ff5d8f', snd: 'potka', zoom: [1, 2, 4],
      boomR: 108, boomDmg: 46,
      pal: { body: '#e83e6d', dark: '#5b1f3a', grip: '#7c3f1d', accent: '#ffc93c' },
    },
    nishana: {
      name: 'নিশানা', dmg: 65, cooldown: 1.3, speed: 2400, spread: 0.004, pellets: 1,
      mag: 4, reload: 1.9, reserve: 16, auto: false, kick: 150, life: 1.3,
      kind: 'sniper', color: '#ff5d8f', snd: 'sniper', zoom: [1, 2, 4, 7],
      pal: { body: '#3f6f8f', dark: '#1b2a3a', grip: '#5b3a22', accent: '#ff5d8f' },
    },
    bajrapat: {
      name: 'বজ্রপাত', dmg: 70, cooldown: 1.4, speed: 800, spread: 0.01, pellets: 1,
      mag: 2, reload: 2.0, reserve: 8, auto: false, kick: 320, life: 3.0,
      kind: 'rocket', color: '#f42a41', snd: 'rocket', zoom: [1, 2, 4],
      boomR: 170, boomDmg: 70,
      pal: { body: '#7a8b3a', dark: '#3a4420', grip: '#3a2a22', accent: '#f42a41' },
    },
    nolbondhuk: {
      name: 'নলবন্দুক', dmg: 28, cooldown: 0.22, speed: 1850, spread: 0.02, pellets: 1,
      mag: 8, reload: 1.1, reserve: 48, auto: true, kick: 55, life: 1.3,
      kind: 'pistol', color: '#a8dadc', snd: 'pistol', zoom: [1, 2, 4, 7],
      pal: { body: '#a8dadc', dark: '#1d3557', grip: '#6b4f3a', accent: '#f42a41' },
    },
    chabuk: {
      name: 'চাবুক', dmg: 9, cooldown: 0.09, speed: 1250, spread: 0.08, pellets: 3,
      mag: 20, reload: 1.0, reserve: 120, auto: true, kick: 8, life: 0.9,
      kind: 'rifle', color: '#e0a93b', snd: 'rifle', zoom: [1, 2, 4],
      pal: { body: '#e0a93b', dark: '#5a3a10', grip: '#7a4a2a', accent: '#f42a41' },
    },
    jhalai: {
      name: 'ঝালাই', dmg: 4, cooldown: 0.04, speed: 520, spread: 0.16, pellets: 1,
      mag: 120, reload: 2.0, reserve: 240, auto: true, kick: 2, life: 0.36,
      kind: 'flame', color: '#4cc9f0', snd: 'flame', zoom: [1, 2],
      pal: { body: '#4cc9f0', dark: '#1a3a5a', grip: '#3a2a22', accent: '#ffc93c' },
    },
  };

  const PICKUP_WEAPONS = ['guloti', 'katta', 'taktak', 'bansh', 'mashal', 'dhishum', 'potka', 'nishana', 'bajrapat', 'nolbondhuk', 'chabuk', 'jhalai'];
  const BOT_WEAPONS = ['guloti', 'katta', 'taktak', 'bansh', 'mashal', 'dhishum', 'potka', 'nishana', 'gulel', 'taktak', 'nolbondhuk', 'chabuk'];

  // ---------- Grenades ----------
  const GRENADES = {
    bomaa: { name: 'বোমা', color: '#f42a41', fuse: 1.6, radius: 185, dmg: 95 },
    paad:  { name: 'পাদ',  color: '#7bd93a', fuse: 1.15, radius: 132, dmg: 14 },
  };

  const KILL_LINES = {
    gulel:    ['গুলেল ঠিক ঠিক!', 'ছোট গুলি!'],
    guloti:   ['গুলতির গুলি!', 'টান করে ছোড়া!'],
    katta:    ['কাট্টা গুলি!', 'দেশি পিস্তলের ধাক্কা!'],
    taktak:   ['ট্যাক ট্যাক ট্যাক!', 'একদম ট্যাক!'],
    bansh:    ['বাঁশবন্দুকের এক গুলি!', 'ফাঁকা মাঠে গুলি!'],
    mashal:   ['মশালে পুড়ে ছাই!', 'আগুনে ভাজা!'],
    dhishum:  ['ধিশুম!', 'ধিশুম খেয়ে দেখ!'],
    potka:    ['পটকা ফাটল!', 'পটকা খেয়ে লাফ!'],
    nishana:  ['নিশানা একদম!', 'এক গুলি, এক শেষ!'],
    bajrapat: ['বজ্রপাত!', 'উড়ে গেল!'],
    nolbondhuk: ['নলবন্দুকের গুলি!', 'নলের ধাক্কা!'],
    chabuk: ['চাবুকের চাবুক!', 'তিন গুলি একসাথে!'],
    jhalai: ['ঝালাইয়ের আগুন!', 'গরম ঝালাই!'],
    bomaa:    ['বোমা ফাটল!', 'ধুম!'],
    paad:     ['পাদের গ্যাসে শেষ!', 'নাকে পাদ ঢুকল!', 'গ্যাসের ধোঁয়ায় ধপাস!'],
    spike:    ['কাঁটায় গেল!', 'ফুটে গেল!'],
    lathi:    ['লাঠির বাড়ি!', 'ঝাড়ু দিয়ে ঠিক!'],
    water:    ['জলে পড়ল!', 'স্রোতে ভেসে গেল!'],
  };

  return { WEAPONS, PICKUP_WEAPONS, BOT_WEAPONS, KILL_LINES, ZOOM_LEVELS, GRENADES };
})();
