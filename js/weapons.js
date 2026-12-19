/* Guli Mar — weapons data (damage, ammo, sounds, colours) and kill feed lines.
   Gameplay tuning lives here only. Loaded before js/game.js. */
window.GULI_WEAPONS = (function () {
  'use strict';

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

  return { WEAPONS, PICKUP_WEAPONS, BOT_WEAPONS, KILL_LINES };
})();
