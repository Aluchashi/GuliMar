/* Guli Mar — character data (single source of truth for playable characters).
   Cosmetic only: every character has the same hitbox, speed, health and damage.
   Characters use Canvas artwork and work offline without image files. */
(function () {
  'use strict';
  if (globalThis.GULI_CHARACTERS) return;

  const DEFAULT_ORDER = ['extras', 'jetpack', 'armBack', 'legBack', 'torso', 'head', 'headwear', 'legFront', 'armFront'];

  // Random name list for the select screen and for bots.
  globalThis.GULI_NAMES = [
    'কালু', 'মনু', 'ফটিক', 'লালু', 'বদরু', 'ছোটন', 'বাবলু', 'রতন', 'পল্টু', 'ঝন্টু',
    'নান্টু', 'কুদ্দুস', 'মিঠু', 'রুবি', 'মিনু', 'পারুল', 'লিপি', 'হাবলু', 'টুনু', 'জবা',
  ];

  globalThis.GULI_CHARACTERS = [
    {
      id: 'durjoy', nameBn: 'দুর্জয়', nameEn: 'Durjoy', hat: 'headband', scale: 1.0,
      tagline: 'ছোট্ট গুলেল, বিশাল সাহস',
      colors: { primary: '#C93636', secondary: '#3F7D7E', accent: '#E0A93B', skin: '#C8905A' },
      melee: { nameBn: 'গুলতি', sprite: 'melee_slingshot' },
      lines: { kill: ['নিশানা একদম পাক্কা!'], die: ['আবার আসছি, দেখে নিস!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.15, damping: 0.8 }, { part: 'sash', stiffness: 0.22, damping: 0.75 }],
    },
    {
      id: 'kalu', nameBn: 'কালু ডাকাত', nameEn: 'Kalu Dakat', hat: 'mask', scale: 1.0,
      tagline: 'রাতের আঁধারে যার রাজত্ব',
      colors: { primary: '#B8272D', secondary: '#2B2B2E', accent: '#D6A23A', skin: '#7A4A2E' },
      melee: { nameBn: 'রামদাও', sprite: 'melee_ramdao' },
      lines: { kill: ['সব রেখে যা!'], die: ['আজ রাতটাই খারাপ!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.14, damping: 0.82 }, { part: 'sash', stiffness: 0.2, damping: 0.8 }],
    },
    {
      id: 'rickshawala', nameBn: 'রিকশাওয়ালা', nameEn: 'Rickshawala', hat: 'headband', scale: 1.0,
      tagline: 'গলির বাদশা, হর্ন বাজিয়ে হাজির',
      colors: { primary: '#D23A3F', secondary: '#E3A536', accent: '#2BB5AD', skin: '#B97A4A' },
      melee: { nameBn: 'হর্ন', sprite: 'melee_horn' },
      lines: { kill: ['সরেন সরেন, হর্ন শুনেন না?'], die: ['ভাড়াটা তো দিলেন না!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.16, damping: 0.78 }, { part: 'scarf', stiffness: 0.2, damping: 0.8 }],
    },
    {
      id: 'chor', nameBn: 'চোর', nameEn: 'Chor', hat: 'hood', scale: 1.0,
      tagline: 'যা পায় তা-ই তার, ধরতে পারলে তো!',
      colors: { primary: '#34428A', secondary: '#2D2A2E', accent: '#D9A430', skin: '#8A5A3A' },
      melee: { nameBn: 'টর্চ', sprite: 'melee_torch' },
      lines: { kill: ['কখন নিলাম টেরই পেলি না!'], die: ['ধরা পড়লাম... থলেটা কই?'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'extras', stiffness: 0.2, damping: 0.7 }, { part: 'headwear', stiffness: 0.15, damping: 0.8 }],
    },
    {
      id: 'sardar', nameBn: 'সরদার', nameEn: 'Sardar', hat: 'pagri', scale: 1.0,
      tagline: 'পাড়ার সবাই যার কথায় ওঠে-বসে',
      colors: { primary: '#8E1F2B', secondary: '#EFDDB8', accent: '#D8A93A', skin: '#A8744C' },
      melee: { nameBn: 'লাঠি', sprite: 'melee_cane' },
      lines: { kill: ['সরদারের মুখে মুখে তর্ক?'], die: ['আমার পাড়ায় আমাকেই!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'shawl', stiffness: 0.18, damping: 0.8 }, { part: 'chain', stiffness: 0.3, damping: 0.7 }],
    },
    {
      id: 'jallad', nameBn: 'জল্লাদ', nameEn: 'Jallad', hat: 'tallhood', scale: 1.0,
      tagline: 'মুখ ঢাকা, হাতে কুড়াল, কথা কম',
      colors: { primary: '#B3262E', secondary: '#3A3A3C', accent: '#9AA0A6', skin: '#B07A50' },
      melee: { nameBn: 'কুড়াল', sprite: 'melee_axe' },
      lines: { kill: ['হুম্ম।'], die: ['ওহ্ হো…'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.12, damping: 0.85 }, { part: 'cloth', stiffness: 0.15, damping: 0.82 }],
    },
    {
      id: 'shikkhok', nameBn: 'শিক্ষক', nameEn: 'Shikkhok', hat: 'bald', scale: 1.0,
      tagline: 'ভুল করলেই বেতের ডাক!',
      colors: { primary: '#7A4B2A', secondary: '#EBDDB9', accent: '#8FA9C7', skin: '#D9A777' },
      melee: { nameBn: 'বেত', sprite: 'melee_stick' },
      lines: { kill: ['এবার পড়া মুখস্থ হলো?'], die: ['ছাতাটা কই, ছাতাটা!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'shawl', stiffness: 0.18, damping: 0.8 }, { part: 'umbrella', stiffness: 0.2, damping: 0.78 }],
    },
    {
      id: 'krishok', nameBn: 'কৃষক', nameEn: 'Krishok', hat: 'japi', scale: 1.0,
      tagline: 'মাটির মানুষ, রাগলে কাস্তে',
      colors: { primary: '#3F6B3A', secondary: '#B8453A', accent: '#E0B65A', skin: '#B97A46' },
      melee: { nameBn: 'কাস্তে', sprite: 'melee_sickle' },
      lines: { kill: ['ফসল কাটলাম!'], die: ['আমার ধান...!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'gamcha', stiffness: 0.2, damping: 0.78 }],
    },
    {
      id: 'jele', nameBn: 'জেলে', nameEn: 'Jele', hat: 'wrap', scale: 1.0,
      tagline: 'জালে মাছ ওঠে, শত্রুও!',
      colors: { primary: '#2F7F86', secondary: '#E06A2C', accent: '#AEB4BB', skin: '#9A6440' },
      melee: { nameBn: 'ইলিশ', sprite: 'melee_hilsa' },
      lines: { kill: ['জালে পড়লি!'], die: ['ইলিশটা পড়ে গেল!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'headwear', stiffness: 0.15, damping: 0.8 }, { part: 'net', stiffness: 0.22, damping: 0.72 }, { part: 'fish', stiffness: 0.3, damping: 0.7 }],
    },
    {
      id: 'baul', nameBn: 'বাউল', nameEn: 'Baul', hat: 'bun', scale: 1.0, chibi: true,
      tagline: 'গান থামলে লড়াই শুরু',
      colors: { primary: '#E8821E', secondary: '#C83A36', accent: '#EDB92F', skin: '#8A5A3C' },
      melee: { nameBn: 'একতারা', sprite: 'melee_ektara' },
      lines: { kill: ['গান শেষ, খেলাও শেষ!'], die: ['সুর কেটে গেল...'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'robe', stiffness: 0.2, damping: 0.78 }, { part: 'sash', stiffness: 0.18, damping: 0.8 }],
    },
    {
      id: 'kuli', nameBn: 'কুলি', nameEn: 'Kuli', hat: 'pad', scale: 1.0, chibi: true,
      tagline: '২৭ নম্বর কুলি, বোঝা টানাই কাজ',
      colors: { primary: '#D12E2E', secondary: '#EBDDBD', accent: '#D4A23A', skin: '#8A5A38' },
      melee: { nameBn: 'ট্রাঙ্ক', sprite: 'melee_trunk' },
      lines: { kill: ['মাল নামালাম!'], die: ['বাক্সটা ধরো, ফেলো না!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'gamcha', stiffness: 0.18, damping: 0.8 }, { part: 'rope', stiffness: 0.25, damping: 0.75 }],
    },
    {
      id: 'chawala', nameBn: 'চাওয়ালা', nameEn: 'Chawala', hat: 'cap', scale: 1.0, chibi: true,
      tagline: 'চা গরম, মেজাজও!',
      colors: { primary: '#E07A2B', secondary: '#EBDDBD', accent: '#A9ADB0', skin: '#A8683C' },
      melee: { nameBn: 'কেটলি', sprite: 'melee_kettle' },
      lines: { kill: ['গরম চা, গরম গুলি!'], die: ['চা ছলকে গেল!'] },
      drawOrder: DEFAULT_ORDER,
      secondary: [{ part: 'kettle', stiffness: 0.3, damping: 0.7 }, { part: 'towel', stiffness: 0.2, damping: 0.78 }],
    },
  ];
})();

// Character identities are shared by the browser and the online room catalog.
// Appearance is cosmetic. The movement and collision rig remains common.
(function () {
  'use strict';
  const catalog = globalThis.GULI_CHARACTERS;
  if (!catalog || catalog.some(c => c.id === 'nila')) return;
  const base = catalog[0];
  for (const [id, nameBn, nameEn, colors] of [
    ['nila', 'নীলা', 'Nila', {primary:'#247ca6', secondary:'#203e63', accent:'#f3c457', skin:'#ad7048'}],
    ['rupa', 'রূপা', 'Rupa', {primary:'#963c57', secondary:'#286754', accent:'#e9b85f', skin:'#b87c57'}],
  ]) {
    catalog.push({...base, id, nameBn, nameEn, colors, chibi:true,
      lines:{kill:['এগিয়ে চলো!'], die:['আবার ফিরব!']},
      secondary:[{part:'cloth', stiffness:0.2, damping:0.78}]});
  }

  // face, hair, headwear, outfit and motif each select a drawn shape.
  const identities = {
    durjoy: ['round','tuft','band','kurta','checks','সাহসী ও কৌতূহলী',
      'পুরান ঢাকার ছাদে বড় হয়েছে দুর্জয়। ছোটবেলায় পাড়ার উৎসবের জন্য কাগজের পতাকা বানাত। এবারের আঞ্চলিক উৎসবে সে প্রথমবার নিজের দল নিয়ে নাম লিখিয়েছে।',
      'রিকশাওয়ালার কাছ থেকে শহরের পথ শেখে। শেষ পর্বে সবার সঙ্গে মঞ্চে পতাকা তোলে।'],
    kalu: ['angular','crop','scarf','jacket','stripes','চুপচাপ ও দৃঢ়',
      'কালু একসময় পাড়ায় নিজের দুরন্ত স্বভাবের জন্য পরিচিত ছিল। পরে পুরোনো বাড়ি মেরামতের কাজ শিখে প্রতিবেশীদের আস্থা ফিরে পায়। উৎসবে সে নিজের নতুন পরিচয় নিয়ে আসে।',
      'জল্লাদের সঙ্গে তার পুরোনো পরিচয় আছে। শেষ দিনে দুজন মিলে উৎসবের মঞ্চ গড়ে।'],
    rickshawala: ['broad','side','cap','vest','floral','হাসিখুশি ও আলাপি',
      'রিকশাওয়ালা ঢাকার অলিগলি ঘুরে রিকশার নকশা আঁকতে শিখেছে। নিজের আঁকা ফুল আর পাখির ছবি এবার উৎসবে দেখাতে চায়। শহরের পথ চিনে সে দলকে সময়মতো পৌঁছে দেয়।',
      'দুর্জয়কে ছাদের পথ চিনিয়ে দেয়। চাওয়ালার দোকানে বসেই তাদের দলের প্রথম বৈঠক হয়।'],
    chor: ['narrow','fringe','hood','coat','panels','চটপটে ও সতর্ক',
      'চোর নামে পরিচিত তরুণটি আগে ভুল সিদ্ধান্ত নিয়ে পাড়ার আস্থা হারিয়েছিল। এখন সে হারানো জিনিস খুঁজে দেওয়ার কাজ করে। উৎসবে স্বেচ্ছাসেবক হয়ে সে নিজের বিশ্বাসযোগ্যতা গড়তে চায়।',
      'শিক্ষক তাকে আবার পড়াশোনায় ফিরতে সাহায্য করেন। শেষ পর্বে সে হারানো উৎসবের নথি খুঁজে দেয়।'],
    sardar: ['broad','moustache','turban','vest','goldtrim','দায়িত্বশীল ও নেতৃত্বপ্রিয়',
      'সরদার বহু বছর ধরে পাড়ার মিলনমেলা আয়োজন করে। সবাইকে একসঙ্গে রাখাই তার গর্ব। বড় আঞ্চলিক উৎসবে সে বিভিন্ন পেশার মানুষ নিয়ে দল গড়ে।',
      'কুলির সঙ্গে সরঞ্জামের দায়িত্ব ভাগ করে। শেষ পর্যন্ত নেতৃত্ব ভাগ করে নেওয়ার মূল্য শেখে।'],
    jallad: ['square','short','hood','workcoat','blocks','শান্ত ও সহানুভূতিশীল',
      'জল্লাদের গম্ভীর চেহারা দেখে অনেকে তাকে ভুল বোঝে। আসলে সে কাঠের কাজ করে এবং পাড়ার ভাঙা আসবাব মেরামত করে। উৎসবের মঞ্চ তৈরির দায়িত্ব নিয়ে সে আসে।',
      'কালুর পুরোনো বন্ধু সে। তাদের হাতে তৈরি মঞ্চেই শেষ দিনের অনুষ্ঠান হয়।'],
    shikkhok: ['long','grey','glasses','panjabi','seams','পর্যবেক্ষণশীল ও ধৈর্যশীল',
      'শিক্ষক গ্রামের স্কুলে বাংলা পড়ান এবং ছাত্রদের ভ্রমণকাহিনি লিখতে উৎসাহ দেন। আঞ্চলিক উৎসবকে তিনি শেখার সুযোগ হিসেবে দেখেন। প্রতিটি পর্বের নোট রাখতে রাখতে একটি নতুন ভ্রমণখাতা বানান।',
      'চোরকে পড়াশোনায় ফিরতে সাহস দেন। রূপার মানচিত্র দিয়ে খাতার শেষ পাতা পূর্ণ করেন।'],
    krishok: ['round','wavy','straw','wrap','checks','পরিশ্রমী ও বাস্তববাদী',
      'কৃষক গ্রামের জমিতে ধান ফলায় এবং বীজের জাত সংরক্ষণ করে। উৎসবে সে নিজের এলাকার ফসলের গল্প নিয়ে আসে। হাওরের পর্বে আবহাওয়া দেখে দলের সময়সূচি সাজায়।',
      'জেলের সঙ্গে জল আর ঋতু নিয়ে অভিজ্ঞতা ভাগ করে। শেষে গ্রামের জন্য নতুন উৎসবের প্রস্তাব দেয়।'],
    jele: ['narrow','short','wrap','sailor','waves','ধীরস্থির ও অভিজ্ঞ',
      'জেলে নদীর বাঁক আর জোয়ারভাটার হিসাব জানে। সুন্দরবনের উৎসবের খবর পেয়ে সে নৌপথের দায়িত্ব নেয়। নতুন বন্ধুদের নদীর পরিবর্তন চিনতে শেখায়।',
      'নীলার তৈরি নৌযন্ত্র পরীক্ষা করে। শেষ পর্বে নদীপারের দলের প্রতিনিধি হয়।'],
    baul: ['long','wavy','bun','robe','diamonds','ভাবুক ও মিশুক',
      'বাউল গ্রাম থেকে গ্রামে গান নিয়ে ঘুরে বেড়ায়। ভিন্ন এলাকার মানুষের কথা শুনে সে নতুন সুর বানায়। উৎসবের প্রতিটি পর্বে সে দলের গল্প গান করে।',
      'চাওয়ালার দোকানে প্রথম উৎসবের গান শোনায়। শেষ দিনে সবার কণ্ঠ মিলিয়ে নতুন গান গায়।'],
    kuli: ['square','crop','wrap','workshirt','stripes','নির্ভরযোগ্য ও প্রাণবন্ত',
      'কুলি রেলস্টেশনে মালপত্র বহনের কাজ করে। আয়োজনের কাজ সে খুব গুছিয়ে করতে পারে। উৎসবের যাত্রায় দলের জিনিসপত্রের দায়িত্ব নেয়।',
      'সরদারের সঙ্গে কাজ ভাগ করে সবাইকে সাহায্য করে। শেষ দিনে মঞ্চের পেছনের প্রস্তুতি সম্পন্ন করে।'],
    chawala: ['round','side','cap','apron','dots','আড্ডাপ্রিয় ও যত্নশীল',
      'চাওয়ালার দোকানে পাড়ার নানা মানুষের আড্ডা বসে। সেখানেই সে আঞ্চলিক উৎসবের খবর পায়। চায়ের বিরতিতে সে দলের সবার গল্প শুনে রাখে।',
      'বাউলের গানের প্রথম শ্রোতা সে। শেষ পর্বে তার লেখা ছোট নোট থেকে উৎসবের স্মৃতিচিত্র তৈরি হয়।'],
    nila: ['angular','ponytail','none','jacket','circuit','উদ্ভাবনী ও সাহসী',
      'নীলা নদীপারের একটি কর্মশালায় যন্ত্র মেরামত শিখেছে। নিজের তৈরি ছোট মাপযন্ত্র নিয়ে সে উৎসবে আসে। সুন্দরবনের পর্বে জেলের নৌকার একটি যন্ত্র ঠিক করে দেয়।',
      'জেলের অভিজ্ঞতা থেকে নিজের নকশা উন্নত করে। শেষ দিনে কর্মশালার নতুন শিক্ষার্থীদের জন্য নকশা রেখে যায়।'],
    rupa: ['narrow','braid','clip','sash','weave','কৌতূহলী ও মনোযোগী',
      'রূপা পাহাড়ি এলাকার পথের মানচিত্র আঁকে। পুরোনো পথের নোট নিয়ে সে চাঁদের পাহাড়ের উৎসবে আসে। যাত্রার পথে দলের অভিজ্ঞতা মিলিয়ে মানচিত্রটি সম্পূর্ণ করে।',
      'শিক্ষকের ভ্রমণখাতায় নিজের আঁকা পথ যোগ করে। শেষ দিনে নতুন মানচিত্র সবার সঙ্গে ভাগ করে।'],
  };
  const palettes = {
    durjoy: ['#e6bc82','#376b68','#c43d39','#bd8051'],
    kalu: ['#39485b','#252d3c','#bd7850','#96603e'],
    rickshawala: ['#d44e65','#346ca1','#f5c951','#bb7951'],
    chor: ['#344886','#202b4f','#58b3bb','#98613f'],
    sardar: ['#e2c999','#753b32','#c7953a','#a56b43'],
    jallad: ['#52616a','#303c47','#a9b7b5','#b17c53'],
    shikkhok: ['#e4d4b1','#735236','#9a714a','#c08d64'],
    krishok: ['#51784a','#a44735','#e2bb63','#ab7044'],
    jele: ['#287d88','#28506b','#e1a353','#925a38'],
    baul: ['#e58b33','#8d4034','#f3c65c','#a56946'],
    kuli: ['#ba3936','#e3c38b','#e9a83e','#965c39'],
    chawala: ['#bc773c','#654735','#e7b65f','#b87b51'],
  };
  const greetings = {
    durjoy:'চলো, নতুন পথটা দেখে আসি!',
    kalu:'কাজটা আমি সামলে নেব।',
    rickshawala:'এই গলি দিয়ে গেলে আগে পৌঁছাব!',
    chor:'হারানো জিনিসটা আমি খুঁজে দেখছি।',
    sardar:'সবাই মিলে দায়িত্ব ভাগ করি।',
    jallad:'মঞ্চটা মজবুত হয়েছে।',
    shikkhok:'খাতায় সব লিখে রাখো।',
    krishok:'আকাশ দেখে সময় ঠিক করি।',
    jele:'জোয়ার আসছে, পথটা খেয়াল করো।',
    baul:'এই পথেরও একটা সুর আছে!',
    kuli:'সব জিনিস গুছিয়ে নিয়েছি।',
    chawala:'আগে এক কাপ চা হয়ে যাক!',
    nila:'যন্ত্রটা এবার ঠিকঠাক চলছে।',
    rupa:'নতুন পথটা মানচিত্রে এঁকে দিই।',
  };
  for (const c of catalog) {
    const v = identities[c.id];
    if (!v) continue;
    const [face,hair,headwear,outfit,motif,trait,biography,connection] = v;
    c.appearance = {face,hair,headwear,outfit,motif};
    c.identity = {trait, biography, connection, dialogue:greetings[c.id]};
    if (palettes[c.id]) {
      const [primary,secondary,accent,skin] = palettes[c.id];
      c.colors = {primary,secondary,accent,skin};
    }
  }
  catalog.find(c => c.id === 'nila').tagline = 'নদীপারের উদ্ভাবক';
  catalog.find(c => c.id === 'rupa').tagline = 'পাহাড়ি পথের মানচিত্রশিল্পী';
  globalThis.GULI_STORY = [
    ['ঢাকার ছাদ', 'আঞ্চলিক মিলন উৎসবের প্রথম দিনে দুর্জয় শহরের ছাদ থেকে পতাকা তোলার আয়োজন করে। রিকশাওয়ালা পথ দেখায়, চাওয়ালা সবাইকে এক টেবিলে আনে। সরদার দল গড়ে এবং কালু ও জল্লাদ মঞ্চের প্রস্তুতি নেয়।'],
    ['সুন্দরবন', 'পরের পর্বে নদীর পথ বদলে গেলে জেলের অভিজ্ঞতা আর নীলার মাপযন্ত্র কাজে লাগে। দলের হারানো নথি খুঁজে দেয় চোর। শিক্ষক তার পাশে দাঁড়ান এবং দল আবার যাত্রা শুরু করে।'],
    ['বরফের হাওর', 'হাওরের পর্বে আবহাওয়া বদলাতে থাকে। কৃষক সময় বুঝে পথ ঠিক করে, কুলি সরঞ্জাম গুছিয়ে রাখে। বাউলের গান আর চাওয়ালার নোটে বিভিন্ন দলের গল্প এক হতে থাকে।'],
    ['চাঁদের পাহাড়', 'রূপার আঁকা পথ ধরে সবাই শেষ পর্বে পৌঁছায়। শিক্ষকের ভ্রমণখাতায় নতুন মানচিত্র যুক্ত হয়। উৎসব শেষে দলগুলো একসঙ্গে পতাকা তোলে এবং নিজেদের এলাকার জন্য পরের বছরের মিলনমেলার পরিকল্পনা করে।'],
  ];
})();
