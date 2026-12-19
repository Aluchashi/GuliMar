/* Guli Mar — character data (single source of truth for all 12 playable characters).
   Cosmetic only: every character has the same hitbox, speed, health and damage.
   Art paths point to assets/characters/<id>/ ; when a file is missing the game falls back to placeholder art. */
(function () {
  'use strict';

  const DEFAULT_ORDER = ['extras', 'jetpack', 'armBack', 'legBack', 'torso', 'head', 'headwear', 'legFront', 'armFront'];

  function art(id, extras) {
    const base = 'assets/characters/' + id + '/';
    const part = (n) => base + 'parts/' + n + '.png';
    return {
      sheet: base + 'sheet.png',
      portrait: base + 'portrait.png',
      parts: {
        head: part('head'),
        head_blink: part('head_blink'),
        headwear: part('headwear'),
        torso: part('torso'),
        upperArm: part('upperArm'),
        forearmRelaxed: part('forearmRelaxed'),
        forearmGrip: part('forearmGrip'),
        thigh: part('thigh'),
        shin: part('shin'),
        extras: (extras || []).map(part),
      },
      pivots: base + 'pivots.json',
    };
  }

  // Random name list for the select screen and for bots.
  window.GULI_NAMES = [
    'কালু', 'মনু', 'ফটিক', 'লালু', 'বদরু', 'ছোটন', 'বাবলু', 'রতন', 'পল্টু', 'ঝন্টু',
    'নান্টু', 'কুদ্দুস', 'মিঠু', 'রুবি', 'মিনু', 'পারুল', 'লিপি', 'হাবলু', 'টুনু', 'জবা',
  ];

  window.GULI_CHARACTERS = [
    {
      id: 'durjoy', nameBn: 'দুর্জয়', nameEn: 'Durjoy', hat: 'headband', scale: 1.0,
      tagline: 'ছোট্ট গুলেল, বিশাল সাহস',
      colors: { primary: '#C93636', secondary: '#3F7D7E', accent: '#E0A93B', skin: '#C8905A' },
      melee: { nameBn: 'গুলতি', sprite: 'melee_slingshot' },
      lines: { kill: ['নিশানা একদম পাক্কা!'], die: ['আবার আসছি, দেখে নিস!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.15, damping: 0.8 }, { part: 'sash', stiffness: 0.22, damping: 0.75 }],
      art: art('durjoy', []),
    },
    {
      id: 'kalu', nameBn: 'কালু ডাকাত', nameEn: 'Kalu Dakat', hat: 'mask', scale: 1.0,
      tagline: 'রাতের আঁধারে যার রাজত্ব',
      colors: { primary: '#B8272D', secondary: '#2B2B2E', accent: '#D6A23A', skin: '#7A4A2E' },
      melee: { nameBn: 'রামদাও', sprite: 'melee_ramdao' },
      lines: { kill: ['সব রেখে যা!'], die: ['আজ রাতটাই খারাপ!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.14, damping: 0.82 }, { part: 'sash', stiffness: 0.2, damping: 0.8 }],
      art: art('kalu', []),
    },
    {
      id: 'rickshawala', nameBn: 'রিকশাওয়ালা', nameEn: 'Rickshawala', hat: 'headband', scale: 1.0,
      tagline: 'গলির বাদশা, হর্ন বাজিয়ে হাজির',
      colors: { primary: '#D23A3F', secondary: '#E3A536', accent: '#2BB5AD', skin: '#B97A4A' },
      melee: { nameBn: 'হর্ন', sprite: 'melee_horn' },
      lines: { kill: ['সরেন সরেন, হর্ন শুনেন না?'], die: ['ভাড়াটা তো দিলেন না!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.16, damping: 0.78 }, { part: 'scarf', stiffness: 0.2, damping: 0.8 }],
      art: art('rickshawala', []),
    },
    {
      id: 'chor', nameBn: 'চোর', nameEn: 'Chor', hat: 'hood', scale: 1.0,
      tagline: 'যা পায় তা-ই তার, ধরতে পারলে তো!',
      colors: { primary: '#34428A', secondary: '#2D2A2E', accent: '#D9A430', skin: '#8A5A3A' },
      melee: { nameBn: 'টর্চ', sprite: 'melee_torch' },
      lines: { kill: ['কখন নিলাম টেরই পেলি না!'], die: ['ধরা পড়লাম... থলেটা কই?'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'extras', stiffness: 0.2, damping: 0.7 }, { part: 'headwear', stiffness: 0.15, damping: 0.8 }],
      art: art('chor', ['sack', 'pot', 'clock']),
    },
    {
      id: 'sardar', nameBn: 'সরদার', nameEn: 'Sardar', hat: 'pagri', scale: 1.0,
      tagline: 'পাড়ার সবাই যার কথায় ওঠে-বসে',
      colors: { primary: '#8E1F2B', secondary: '#EFDDB8', accent: '#D8A93A', skin: '#A8744C' },
      melee: { nameBn: 'লাঠি', sprite: 'melee_cane' },
      lines: { kill: ['সরদারের মুখে মুখে তর্ক?'], die: ['আমার পাড়ায় আমাকেই!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'shawl', stiffness: 0.18, damping: 0.8 }, { part: 'chain', stiffness: 0.3, damping: 0.7 }],
      art: art('sardar', ['shawl']),
    },
    {
      id: 'jallad', nameBn: 'জল্লাদ', nameEn: 'Jallad', hat: 'tallhood', scale: 1.0,
      tagline: 'মুখ ঢাকা, হাতে কুড়াল, কথা কম',
      colors: { primary: '#B3262E', secondary: '#3A3A3C', accent: '#9AA0A6', skin: '#B07A50' },
      melee: { nameBn: 'কুড়াল', sprite: 'melee_axe' },
      lines: { kill: ['হুম্ম।'], die: ['ওহ্ হো…'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.12, damping: 0.85 }, { part: 'cloth', stiffness: 0.15, damping: 0.82 }],
      art: art('jallad', ['shoulderCloth']),
    },
    {
      id: 'shikkhok', nameBn: 'শিক্ষক', nameEn: 'Shikkhok', hat: 'bald', scale: 1.0,
      tagline: 'ভুল করলেই বেতের ডাক!',
      colors: { primary: '#7A4B2A', secondary: '#EBDDB9', accent: '#8FA9C7', skin: '#D9A777' },
      melee: { nameBn: 'বেত', sprite: 'melee_stick' },
      lines: { kill: ['এবার পড়া মুখস্থ হলো?'], die: ['ছাতাটা কই, ছাতাটা!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'shawl', stiffness: 0.18, damping: 0.8 }, { part: 'umbrella', stiffness: 0.2, damping: 0.78 }],
      art: art('shikkhok', ['umbrella', 'shawl']),
    },
    {
      id: 'krishok', nameBn: 'কৃষক', nameEn: 'Krishok', hat: 'japi', scale: 1.0,
      tagline: 'মাটির মানুষ, রাগলে কাস্তে',
      colors: { primary: '#3F6B3A', secondary: '#B8453A', accent: '#E0B65A', skin: '#B97A46' },
      melee: { nameBn: 'কাস্তে', sprite: 'melee_sickle' },
      lines: { kill: ['ফসল কাটলাম!'], die: ['আমার ধান...!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'gamcha', stiffness: 0.2, damping: 0.78 }],
      art: art('krishok', ['gamcha']),
    },
    {
      id: 'jele', nameBn: 'জেলে', nameEn: 'Jele', hat: 'wrap', scale: 1.0,
      tagline: 'জালে মাছ ওঠে, শত্রুও!',
      colors: { primary: '#2F7F86', secondary: '#E06A2C', accent: '#AEB4BB', skin: '#9A6440' },
      melee: { nameBn: 'ইলিশ', sprite: 'melee_hilsa' },
      lines: { kill: ['জালে পড়লি!'], die: ['ইলিশটা পড়ে গেল!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.15, damping: 0.8 }, { part: 'net', stiffness: 0.22, damping: 0.72 }, { part: 'fish', stiffness: 0.3, damping: 0.7 }],
      art: art('jele', ['net', 'fish', 'polo']),
    },
    {
      id: 'baul', nameBn: 'বাউল', nameEn: 'Baul', hat: 'bun', scale: 1.0, chibi: true,
      tagline: 'গান থামলে লড়াই শুরু',
      colors: { primary: '#E8821E', secondary: '#C83A36', accent: '#EDB92F', skin: '#8A5A3C' },
      melee: { nameBn: 'একতারা', sprite: 'melee_ektara' },
      lines: { kill: ['গান শেষ, খেলাও শেষ!'], die: ['সুর কেটে গেল...'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'robe', stiffness: 0.2, damping: 0.78 }, { part: 'sash', stiffness: 0.18, damping: 0.8 }],
      art: art('baul', ['ektara']),
    },
    {
      id: 'kuli', nameBn: 'কুলি', nameEn: 'Kuli', hat: 'pad', scale: 1.0, chibi: true,
      tagline: '২৭ নম্বর কুলি, বোঝা টানাই কাজ',
      colors: { primary: '#D12E2E', secondary: '#EBDDBD', accent: '#D4A23A', skin: '#8A5A38' },
      melee: { nameBn: 'ট্রাঙ্ক', sprite: 'melee_trunk' },
      lines: { kill: ['মাল নামালাম!'], die: ['বাক্সটা ধরো, ফেলো না!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'gamcha', stiffness: 0.18, damping: 0.8 }, { part: 'rope', stiffness: 0.25, damping: 0.75 }],
      art: art('kuli', ['gamcha']),
    },
    {
      id: 'chawala', nameBn: 'চাওয়ালা', nameEn: 'Chawala', hat: 'cap', scale: 1.0, chibi: true,
      tagline: 'চা গরম, মেজাজও!',
      colors: { primary: '#E07A2B', secondary: '#EBDDBD', accent: '#A9ADB0', skin: '#A8683C' },
      melee: { nameBn: 'কেটলি', sprite: 'melee_kettle' },
      lines: { kill: ['গরম চা, গরম গুলি!'], die: ['চা ছলকে গেল!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'kettle', stiffness: 0.3, damping: 0.7 }, { part: 'towel', stiffness: 0.2, damping: 0.78 }],
      art: art('chawala', ['tray', 'towel']),
    },
  ];
})();
