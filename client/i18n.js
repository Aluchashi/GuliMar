/* Guli Mar — Bangla / English language switch.
   t(text) turns a Bangla UI string into English when the language is 'en'.
   applyDom(node) translates DOM text and labels in place and remembers the
   original text so switching back to Bangla restores it.
   Canvas text is translated by wrapping fillText, strokeText and measureText. */
(function (root) {
  'use strict';

  var BN_ANY = /[\u0980-\u09FF]/;
  var BN_LETTER = /[\u0980-\u09E5\u09F0-\u09FF]/;
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  var STORE_KEY = 'guli.lang';
  var lang = 'bn';
  try { if (root.localStorage.getItem(STORE_KEY) === 'en') lang = 'en'; } catch (_) { /* storage unavailable */ }

  function toAscii(s) {
    return String(s).replace(/[০-৯]/g, function (d) { return String(BN_DIGITS.indexOf(d)); });
  }

  // ---------- Exact strings ----------
  var DICT = {
    // Brand and character names
    'গুলিমার': 'Guli Mar',
    'গুলিমার — Guli Mar': 'Guli Mar',
    '(তুমি)': '(you)',
    'গুলিমার স্টুডিও': 'Guli Mar Studio',
    'গুলির লড়াই': "Guli's Battle",
    'দুর্জয়': 'Durjoy', 'কালু ডাকাত': 'Kalu Dakat', 'রিকশাওয়ালা': 'Rickshawala', 'চোর': 'Chor',
    'সরদার': 'Sardar', 'জল্লাদ': 'Jallad', 'শিক্ষক': 'Shikkhok', 'কৃষক': 'Krishok', 'জেলে': 'Jele',
    'বাউল': 'Baul', 'কুলি': 'Kuli', 'চাওয়ালা': 'Chawala', 'নীলা': 'Nila', 'রূপা': 'Rupa',
    // Weapons, grenades and melee names
    'গুলেল': 'Gulel', 'গুলতি': 'Gulti', 'কাট্টা': 'Katta', 'ট্যাক ট্যাক': 'Tak Tak',
    'বাঁশবন্দুক': 'Bansh Gun', 'মশাল': 'Mashal', 'ধিশুম': 'Dhishum', 'পটকা': 'Potka',
    'নিশানা': 'Nishana', 'বজ্রপাত': 'Bajrapat', 'নলবন্দুক': 'Nolbondhuk', 'চাবুক': 'Chabuk',
    'ঝালাই': 'Jhalai', 'বোমা': 'Bomb', 'পাদ': 'Gas', 'রকেট': 'Rocket', 'লাঠি': 'Lathi',
    'কাঁটা': 'Spikes', 'পানি': 'Water', 'রামদাও': 'Ramdao', 'হর্ন': 'Horn', 'টর্চ': 'Torch',
    'কুড়াল': 'Axe', 'বেত': 'Cane', 'কাস্তে': 'Sickle', 'ইলিশ': 'Hilsa', 'একতারা': 'Ektara',
    'ট্রাঙ্ক': 'Trunk', 'কেটলি': 'Kettle',
    // Map names and subtitles
    'ঢাকার ছাদ': 'Dhaka Rooftops', 'সুন্দরবন': 'Sundarbans', 'বরফের হাওর': 'Frozen Haor', 'চাঁদের পাহাড়': 'Chander Pahar',
    'পুরান ঢাকার ছাদে ছাদে লড়াই, বাজারের গলি, জাম্প প্যাড আর জিপলাইন': 'Fight on Old Dhaka rooftops, bazaar lanes, jump pads and ziplines',
    'ম্যানগ্রোভের মোটা ডাল, জোয়ারের পানি, মাঝখানে বিশাল দ্বীপ': 'Thick mangrove branches, tide water and a big centre island',
    'জমে যাওয়া হাওরের বরফের চর, দুই কূলে কাঠের কুটির, মাঝখানে বরফের পাহাড়': 'Ice floes on a frozen haor, wooden huts on both banks, an ice hill in the middle',
    'চাঁদের আলোয় পাথরের চূড়া, দুই পাশে পাথরের কুটির, নিচে গভীর খাদ': 'Rocky peaks in moonlight, stone huts on both sides, a deep gorge below',
    // Static page (index.html)
    'গুলিমার খেলার পর্দা': 'Guli Mar game screen',
    'গুলিমার শুরু হচ্ছে': 'Guli Mar is starting',
    'বিরতি': 'Paused',
    'অস্ত্র বদল': 'Swap weapon',
    'চলা · উপরে জেট': 'Move · Jet up',
    'নিশানা · গুলি': 'Aim · Fire',
    'খেলার নিয়ম': 'How to play',
    'শুরু করার আগে': 'Before you start',
    'চলা': 'Move',
    'বাঁয়ের জয়স্টিক / A-D': 'left joystick / A-D',
    'উড়া': 'Fly',
    'জয়স্টিক উপরে / Space': 'joystick up / Space',
    'গুলি': 'Fire',
    'ডানের জয়স্টিক / মাউস ক্লিক': 'right joystick / mouse click',
    'জুম': 'Zoom',
    'উপরে বাঁ কোণের বাটনে ট্যাপ: 1x → 2x → 4x → 7x': 'Tap the top-left button: 1x → 2x → 4x → 7x',
    'বোমার আইকনে ট্যাপ: বোমা ↔ পাদ': 'Tap the bomb icon: bomb ↔ gas',
    'কিবোর্ডে চেষ্টা করো (ঐচ্ছিক)': 'Try with keyboard (optional)',
    'বুঝেছি, খেলো!': 'Got it, play!',
    'খেলা থামানো আছে। তৈরি হলে চালিয়ে যাও।': 'The game is paused. Continue when ready.',
    'চালিয়ে যাও': 'Continue',
    'ফোনটা পাশ করে ধরো': 'Turn your phone sideways',
    'খেলার জন্য ফোন আড়াআড়ি (landscape) ধরতে হবে।': 'Hold your phone sideways (landscape) to play.',
    'গেম ঘুরে দেখো': 'Tour the game',
    'খেলার পর্দা': 'Game screen',
    'আগের': 'Back',
    'পরের': 'Next',
    'খেলা শুরু করো': 'Start playing',
    'বন্ধ': 'Off',
    'বন্ধ করো': 'Close',
    'তৈরি হচ্ছে…': 'Loading…',
    // Main menu, modes and setup
    'খেলা শুরু': 'Start game',
    'কীভাবে খেলে? গেমটা ঘুরে দেখো': 'How to play? Take a tour',
    'নতুন? চলার অনুশীলন': 'New? Practice movement',
    'চলার অনুশীলন আবার করো': 'Practice movement again',
    'এখন নয়': 'Not now',
    'অ্যাভাটার ও নাম': 'Avatar & name',
    'অ্যাভাটার ও নাম বদলাও': 'Change avatar and name',
    'সেটিংস': 'Settings',
    'আরও': 'More',
    'লিখিত নিয়ম': 'Written rules',
    'ম্যাচের ইতিহাস': 'Match history',
    'এবাউট': 'About',
    'ভাষা': 'Language',
    'ভাষা বদলাও': 'Switch language',
    'বাংলা': 'Bangla',
    'এলাকার মারামারি': 'Neighbourhood Brawl',
    'একই ওয়াইফাইতে পাড়ার বন্ধুদের সঙ্গে লড়াই': 'Fight friends on the same Wi-Fi',
    'শীঘ্রই · LAN': 'Soon · LAN',
    'হেলমেট বাহিনী': 'Helmet Squad',
    'বটদের সঙ্গে একা লড়াই': 'Solo fight against bots',
    'পতাকা তুলে ধরো': 'Capture the Flag',
    'অনলাইনে সবাই মিলে — টিম বা সোলো': 'Play online together — team or solo',
    'শীঘ্রই · অনলাইন': 'Soon · Online',
    'শব্দ চালু করো': 'Turn sound on',
    'শব্দ বন্ধ করো': 'Turn sound off',
    'সেভ হয়েছে ✓': 'Saved ✓',
    'সেভ করো': 'Save',
    'খেলো →': 'Play →',
    '‹ মেনু': '‹ Menu',
    'গেম মোড বেছে নাও': 'Choose a game mode',
    '‹ মোড': '‹ Mode',
    'ম্যাপ, সময় আর কঠিনতা বেছে নাও': 'Pick a map, time and difficulty',
    'ম্যাচের সময়': 'Match time',
    'সময় কমাও': 'Less time',
    'সময় বাড়াও': 'More time',
    'বটের কঠিনতা': 'Bot difficulty',
    'সহজ': 'Easy', 'মাঝারি': 'Normal', 'কঠিন': 'Hard',
    'চলো!': "Let's go!",
    'নাম ও চরিত্র বদলাও': 'Change name and character',
    'দুর্জয়সহ গুলিমার লোগো': 'Guli Mar logo with Durjoy',
    // Name and character select
    'তোমার নাম ও চরিত্র বেছে নাও': 'Choose your name and character',
    'তোমার নাম': 'Your name',
    'যেমন: কালু': 'e.g. Kalu',
    'এলোমেলো নাম': 'Random name',
    'দাঁড়ানো': 'Idle', 'দৌড়': 'Run', 'লাফ': 'Jump', 'আঘাত': 'Hit',
    'পরিচয় ও গল্প': 'Story & identity',
    'এলোমেলো চরিত্র': 'Random character',
    'শুরু করো': 'Start',
    'আঞ্চলিক মিলন উৎসব': 'Regional Meet Festival',
    // Settings
    'শব্দ': 'Sound',
    'চালু': 'On',
    'নিশানার সংবেদনশীলতা': 'Aim sensitivity',
    'সংবেদনশীলতা বেশি হলে নিশানা দ্রুত ঘোরে।': 'Higher sensitivity turns aim faster.',
    'কম অ্যানিমেশন': 'Less motion',
    'খেলোয়াড়ের নাম': 'Player name',
    'সেভ': 'Save',
    'নাম সেভ হয়েছে।': 'Name saved.',
    'একটি নাম লেখো।': 'Enter a name.',
    'সাউন্ড ইফেক্ট': 'Sound effects',
    'মিউজিক': 'Music',
    'ইন্টারফেসের আকার': 'Interface size',
    'উচ্চ কনট্রাস্ট': 'High contrast',
    'রঙ চিনতে সহায়তা': 'Color assistance',
    'FPS ইন্ডিকেটর': 'FPS indicator',
    'তৈরি না': 'Not ready',
    'সাডেন ডেথ': 'Sudden death',
    'কন্ট্রোল প্যানেল সাজাও': 'Arrange controls',
    'গেম থেকে বের হও': 'Leave game',
    'কমাও': 'Decrease',
    'বাড়াও': 'Increase',
    // Help (text pieces)
    'কীভাবে খেলবে': 'How to play',
    'বা বাঁয়ের জয়স্টিক — ডানে-বাঁয়ে চলো': 'or left joystick — move left and right',
    'বা জয়স্টিক উপরে — জেটপ্যাক উড়ো': 'or joystick up — fly with the jetpack',
    'বা কাছে গেলে তুলতে নাও বাটন — জিনিস তুলে নাও': 'or the pickup button — pick items up',
    'বা ডানের জয়স্টিক — নিশানা ও গুলি': 'or right joystick — aim and fire',
    'বা হাতিয়ারের কার্ডে ট্যাপ — হাতিয়ার বদল': 'or tap the weapon card — switch weapon',
    '— রিলোড': '— reload',
    '— লাঠি': '— lathi hit',
    '— বোমা ছোড়ো': '— throw a bomb',
    'বা বোমার আইকনে ট্যাপ —': 'or tap the bomb icon —',
    'বোমা ↔ পাদ': 'bomb ↔ gas',
    '(সবুজ গ্যাস)': '(green gas)',
    'বা উপরের জুম বাটনে ট্যাপ —': 'or tap the top zoom button —',
    '(1x = সবচেয়ে কাছের, 7x = সবচেয়ে দূরের)': '(1x = closest, 7x = widest)',
    '— শব্দ চালু / বন্ধ': '— sound on / off',
    '১৩টা দেশি হাতিয়ার — গুলেল, গুলতি, কাট্টা, টকটক, বাঁশ, মশাল, ধিশুম, পটকা, নিশানা, বজ্রপাত, নলবন্দুক, চাবুক, ঝালাই। পটকা আর বজ্রপাত ফাটে, মশাল আর ঝালাই আগুন ছোড়ে, নিশানা আর বাঁশ দূরের নিশানায় ভয়ংকর! বাক্স থেকে নতুন হাতিয়ার (স্কিন সহ), ডাক্তারবাক্স থেকে স্বাস্থ্য কিট, কমলা ক্যান থেকে জ্বালানি। গোলাপি প্যাডে উঠলে সোজা উপরে ছুটবে, সোনালি দাগ (জিপলাইন) নিজেই ধরে নামিয়ে দেবে। সাদা কাঁটা আর লাল চিমনিতে হাত দিও না। ফোনে নিজে থেকেই নিশানা হয়, চাইলে ডানের জয়স্টিক দিয়ে নিশানা বদলাও। পানিতে পড়লে শেষ!':
      '13 desi weapons — Gulel, Gulti, Katta, Tak Tak, Bansh, Mashal, Dhishum, Potka, Nishana, Bajrapat, Nolbondhuk, Chabuk, Jhalai. Potka and Bajrapat burst, Mashal and Jhalai throw fire, Nishana and Bansh are deadly at long range! Crates give new weapons (with skins), med boxes give health kits, orange cans give fuel. Step on a pink pad to launch straight up; a gold line (zipline) carries you down. Stay away from white spikes and red chimneys. On a phone, shots aim by themselves; you can also aim with the right joystick. Falling in water ends you!',
    // History, credits, results
    'সাম্প্রতিক ম্যাচ': 'Recent matches',
    'জয়': 'Win',
    'ম্যাচ শেষ': 'Match over',
    'কিল / মৃত্যু': 'Kills / Deaths',
    'একটি ম্যাচ শেষ করলে এখানে ফলাফল দেখা যাবে।': 'Finish a match to see results here.',
    'ম্যাচের স্কোর': 'Match score',
    'ক্রেডিট': 'Credits',
    ' — একটি দেশি জেটপ্যাক শুটার। ঢাকার ছাদ, সুন্দরবন, বরফের হাওর আর চাঁদের পাহাড় — চারটা খোলামেল ম্যাপ, ১০টা দেশি হাতিয়ার, বোমার সাথে গ্যাসের পাদ, হাতিয়ারভেদে 1x–7x জুম আর দুরন্ত বট।':
      ' — a desi jetpack shooter. Dhaka rooftops, Sundarbans, frozen haor and Chander Pahar — four open maps, 10 desi weapons, gas bombs, 1x–7x zoom per weapon and wild bots.',
    'কোড, আঁকা, শব্দ: সব Canvas আর WebAudio দিয়ে নিজে বানানো। কোনো ছবি বা অডিও ফাইল নেই।': 'Code, art and sound: all made by hand with Canvas and WebAudio. No image or audio files.',
    'ফন্ট: Hind Siliguri (বাংলা ও ইংরেজি, লোকাল ফাইল)।': 'Font: Hind Siliguri (Bangla and English, local files).',
    'খেলার জন্য ধন্যবাদ!': 'Thanks for playing!',
    'খেলা শেষ': 'Game over',
    'আর একবার!': 'Play again!',
    'মেনুতে যাও': 'Go to menu',
    // Tour
    'স্বাগতম!': 'Welcome!',
    'সামনে বটের দল। সময় শেষ হওয়ার আগে সবচেয়ে বেশি কিল করলে তুমিই জিতবে। চলো, পুরো পর্দাটা একবার ঘুরে দেখি।':
      'A team of bots is ahead. Get the most kills before time runs out to win. Let us take a quick tour of the screen.',
    'চলা আর উড়া': 'Move and fly',
    'বাঁয়ের জয়স্টিক ডানে-বাঁয়ে সরালে তুমি চলবে। জয়স্টিকটা উপরে ঠেলে ধরলে জেটপ্যাক জ্বলে তুমি উপরে উঠবে। জ্বালানি শেষ হলে নামতে হবে।':
      'Push the left joystick left or right to move. Push it up to fire your jetpack and fly. When fuel runs out, you come down.',
    'নিশানা আর গুলি': 'Aim and fire',
    'ডানের জয়স্টিক দিয়ে নিশানা ঘোরাও, ছাড়লেই গুলি ছোড়ে। ফোনে গুলি নিজে থেকেই কাছের শত্রুকে নিশানা করে।':
      'Turn the right joystick to aim; release it to fire. On phones, shots aim at the nearest enemy for you.',
    'লাঠি আর বোমা': 'Lathi and bomb',
    'কাছের শত্রুকে <b>লাঠি</b> (জয়স্টিকের পাশের গোল বাটন), দূরের শত্রুকে <b>বোমা</b> (অন্য পাশের গোল বাটন)। উপরে ডান দিকের বোমা/পাদ চিপে ট্যাপ করলে বোমা বদলে পাদ হয়; ওই সবুজ গ্যাসে শত্রুর প্রাণ কমে।':
      'Use <b>Lathi</b> on close enemies (round button next to a joystick) and <b>Bomb</b> on distant enemies (round button on the other side). Tap the bomb/gas chip at the top right to switch bomb to gas; the green gas drains enemy health.',
    'হাতিয়ার বদলাও': 'Switch weapons',
    'উপরে ডান দিকের কার্ডে তোমার হাতিয়ার, গুলি আর দুটো স্লট থাকে। কার্ডে ট্যাপ করলে দুটো হাতিয়ারের মধ্যে বদল হবে। ম্যাপে বাক্স থেকে নতুন হাতিয়ার তুলে নিতে পারবে।':
      'The top-right card shows your weapon, ammo and two slots. Tap the card to switch between the two weapons. Pick new weapons from crates on the map.',
    'প্রাণ, জ্বালানি আর সময়': 'Health, fuel and time',
    'বাঁ দিকের কার্ডে তোমার প্রাণ আর জ্বালানি। মাঝখানে বাকি সময়। প্রাণ শূন্য হলে দেরিতে আবার জন্ম নেবে।':
      'The left card shows your health and fuel. The centre card shows the time left. When health hits zero, you respawn after a short wait.',
    'জুম, শব্দ আর সেটিংস': 'Zoom, sound and settings',
    'উপরে বাঁ কোণের বাটনে ট্যাপ করে জুম বদলাও: 1x সবচেয়ে কাছে, 7x সবচেয়ে দূর। উপরে ডানে শব্দ বন্ধের আর সেটিংস খোলার বাটন।':
      'Tap the top-left button to change zoom: 1x is closest, 7x is widest. The top-right buttons mute sound and open settings.',
    'ম্যাপে কী আছে': 'What is on the map',
    'সবুজ বাক্স থেকে নতুন হাতিয়ার, সাদা <b>ডাক্তারবাক্স</b> থেকে প্রাণ, কমলা <b>জ্বালানি</b> ক্যান থেকে জ্বালানি। গোলাপি <b>প্যাডে</b> উঠলে সোজা উপরে ছুটবে, সোনালি দড়ি (<b>জিপলাইন</b>) ধরে নিচে নামাবে। কাঁটা, লাল চিমনি আর পানিতে হাত দিও না।':
      'Green crates give new weapons, white <b>med boxes</b> give health, orange <b>fuel</b> cans give fuel. Step on a pink <b>pad</b> to launch straight up; a gold rope (<b>zipline</b>) carries you down. Stay away from spikes, red chimneys and water.',
    'তৈরি?': 'Ready?',
    'এখন খেলা শুরু করো। আগে মোড বেছে নাও, তারপর ম্যাপ, সময় আর কঠিনতা ঠিক করে <b>চলো!</b> চাপো।':
      "Now start playing. First pick a mode, then set the map, time and difficulty and press <b>Let's go!</b>.",
    // Practice room
    'চলা শেখো': 'Learn to move',
    'A / D বা ← / → চাপো। ফোনে বাঁ ও ডান বাটন ধরে রাখো। দুই দিকেই একটু করে চলো।':
      'Press A / D or ← / →. On a phone, hold the left and right buttons. Move a little both ways.',
    'জাম্প প্যাড': 'Jump pad',
    'হলুদ প্যাডের ওপর দিয়ে হাঁটো। প্যাড তোমাকে উপরে তুলে দেবে।': 'Walk over the yellow pad. It will launch you up.',
    'উপরে ওঠো': 'Go up',
    'W / Space / ↑ ধরে জেট চালাও। ফোনে উপরে বাটন ধরে রাখো।': 'Hold W / Space / ↑ to run the jet. On a phone, hold the up button.',
    'ছাদে নামো': 'Land on the roof',
    'ডানের উঁচু ছাদে ওঠো। জেট ছেড়ে দিলে নিচে নামবে। ছাদের চিহ্নে পৌঁছাও।':
      'Get on the high roof on the right. Release the jet to come down. Reach the mark on the roof.',
    'সম্পন্ন': 'Done',
    'অনুশীলন শেষ!': 'Practice complete!',
    'এখন খেলতে প্রস্তুত। চাইলে আবার অনুশীলন করতে পারো।': 'You are ready to play. You can practice again if you like.',
    'স্কিপ করো': 'Skip',
    'চলার অনুশীলন': 'Movement practice',
    'অনুশীলনের ঘর': 'Practice room',
    '← বাঁ': '← Left',
    'ডান →': 'Right →',
    '↑ উপরে': '↑ Up',
    'আবার করো': 'Try again',
    // Control layout editor
    'চলার জয়স্টিক': 'Move joystick',
    'নিশানার জয়স্টিক': 'Aim joystick',
    'লাঠির আইকন': 'Lathi button',
    'বোমার আইকন': 'Bomb button',
    'কন্ট্রোল টেনে সরাও': 'Drag controls to move',
    'কন্ট্রোল বেছে নাও': 'Choose a control',
    'আকার': 'Size',
    'আগের অবস্থায়': 'Reset position',
    'শেষ': 'Done',
    // HUD and gameplay feed
    'ধপাস!': 'Thud!',
    'স্বাস্থ্য কিট! +50': 'Health kit! +50',
    'স্বাস্থ্য কিট! +৫০': 'Health kit! +50',
    'জ্বালানি ভরা!': 'Fuel full!',
    'প্রাণ': 'Health',
    'জ্বালানি': 'Fuel',
    'কিল': 'Kills',
    'খালি': 'Empty',
    'রিলোড...': 'Reloading...',
    'তুমি মরে গেছ!': 'You are dead!',
    'আবার যুদ্ধে ফিরছি...': 'Back to battle...',
    'তুমি পতাকা নিয়ে আছো': 'You are carrying the flag',
    'পতাকা ঘরে আছে': 'Flag is at home',
    'আমার অবদান': 'My contribution',
    'আমার পয়েন্ট': 'My points',
    'অপেক্ষা...': 'Waiting...',
    'সাডেন ডেথ!': 'Sudden death!',
    'তৈরি হও!': 'Get ready!',
    'গুলি মার!': 'Fire!',
    'জলে পড়ে ভেসে গেছিস!': 'You fell in the water!',
    'কাঁটায় ফুটে গেছিস!': 'You stepped on spikes!',
    // Kill lines (suicide, spike, water, grenade)
    'জলে পড়ল!': 'Fell in the water!',
    'স্রোতে ভেসে গেল!': 'Swept away by the current!',
    'কাঁটায় গেল!': 'Caught on spikes!',
    'ফুটে গেল!': 'Pierced through!',
    'বোমা ফাটল!': 'Bomb went off!',
    'ধুম!': 'Boom!',
    'পাদের গ্যাসে শেষ!': 'Done in by gas!',
    'নাকে পাদ ঢুকল!': 'Gas up the nose!',
    'গ্যাসের ধোঁয়ায় ধপাস!': 'Down in the gas cloud!',
    'লাঠির বাড়ি!': 'Lathi strike!',
    'ঝাড়ু দিয়ে ঠিক!': 'Cleaned out!',
    'গুলেল ঠিক ঠিক!': 'Gulel on target!',
    'ছোট গুলি!': 'Small shot!',
    'গুলতির গুলি!': 'Gulti shot!',
    'টান করে ছোড়া!': 'Pulled and loosed!',
    'কাট্টা গুলি!': 'Katta shot!',
    'দেশি পিস্তলের ধাক্কা!': 'Desi pistol punch!',
    'ট্যাক ট্যাক ট্যাক!': 'Tak tak tak!',
    'একদম ট্যাক!': 'Clean tak!',
    'বাঁশবন্দুকের এক গুলি!': 'One shot from the Bansh gun!',
    'ফাঁকা মাঠে গুলি!': 'Shot in the open!',
    'মশালে পুড়ে ছাই!': 'Burnt to ash by Mashal!',
    'আগুনে ভাজা!': 'Roasted by fire!',
    'ধিশুম!': 'Dhishum!',
    'ধিশুম খেয়ে দেখ!': 'Taste the Dhishum!',
    'পটকা ফাটল!': 'Potka burst!',
    'পটকা খেয়ে লাফ!': 'Jumped by a Potka!',
    'নিশানা একদম!': 'Nishana, perfect!',
    'এক গুলি, এক শেষ!': 'One shot, one finish!',
    'বজ্রপাত!': 'Bajrapat!',
    'উড়ে গেল!': 'Blown away!',
    'নলবন্দুকের গুলি!': 'Nolbondhuk shot!',
    'নলের ধাক্কা!': 'Barrel punch!',
    'চাবুকের চাবুক!': 'Chabuk whip!',
    'তিন গুলি একসাথে!': 'Three shots at once!',
    'ঝালাইয়ের আগুন!': 'Jhalai fire!',
    'গরম ঝালাই!': 'Hot Jhalai!',
    // Online screens
    'অনুরোধটি ঠিক নেই': 'Bad request',
    'এখন এই কাজ করা যাবে না': 'You cannot do that now',
    'শুধু হোস্ট পারবেন': 'Only the host can do that',
    'গেম আপডেট করো': 'Update the game',
    'অ্যাপ আপডেট করো': 'Update the app',
    'ভুল কোড': 'Wrong code',
    'রুম ভর্তি': 'Room is full',
    'ম্যাচ চলছে, একটু পরে চেষ্টা করো': 'Match in progress, try again later',
    'ইতিমধ্যে রুমে আছো': 'You are already in a room',
    'কোনো রুমে নেই': 'Not in a room',
    'আপনাকে বের করে দেওয়া হয়েছে': 'You were removed',
    'সার্ভার ব্যস্ত, একটু পরে চেষ্টা করো': 'Server is busy, try again later',
    'অনেক রুম খোলা আছে': 'Too many open rooms',
    'খুব তাড়াতাড়ি করছো': 'Too fast',
    'নামটা ঠিক নেই': 'Name is not valid',
    'সার্ভার রিস্টার্ট হয়েছে': 'Server restarted',
    'কমপক্ষে ২ জন লাগবে': 'Need at least 2 players',
    'প্রতি টিমে ১ জন লাগবে': 'Each team needs 1 player',
    'সবাই তৈরি নয়': 'Not everyone is ready',
    'কানেকশন নেই': 'No connection',
    'সংযুক্ত': 'Connected',
    'সার্ভার জাগছে...': 'Waking server...',
    'সার্ভার জাগছে, একটু অপেক্ষা করো': 'Server is waking up, please wait',
    'আবার কানেক্ট হচ্ছে...': 'Reconnecting...',
    'কানেক্ট হচ্ছে...': 'Connecting...',
    'যাচাই হচ্ছে...': 'Checking...',
    'আবার চেষ্টা করো': 'Try again',
    'বাতিল': 'Cancel',
    'ম্যাপ খোলা যায়নি': 'Could not open the map',
    'ম্যাচ ছাড়বে?': 'Leave the match?',
    'নিশ্চিত করো': 'Confirm',
    'ম্যাচ ছাড়ো': 'Leave match',
    'লবিতে ফিরি': 'Back to lobby',
    'ফিরে যাও': 'Back',
    'লবি': 'Lobby',
    'ফলাফল': 'Results',
    'ম্যাচ': 'Match',
    'দ্রুত খেলা': 'Quick play',
    'রুম খুলি': 'Create room',
    'কোড দিয়ে ঢুকি': 'Join with code',
    'দ্রুত লবি': 'Quick lobby',
    'র‍্যান্ডম খেলোয়াড়েরা একই লবিতে যোগ দেয়। ১৬ জন পর্যন্ত জায়গা, ২ জন হলেই ম্যাচ শুরু।':
      'Random players join the same lobby. Up to 16 seats; the match starts with 2 players.',
    'খেলা খুঁজো': 'Find a match',
    'লবি খোঁজা হচ্ছে…': 'Searching for a lobby…',
    'রুম কোড দাও': 'Enter room code',
    'বন্ধুর দেওয়া ৪ অক্ষরের কোড লেখো।': 'Type the 4-letter code from your friend.',
    'ঢুকি': 'Join',
    'মোড': 'Mode',
    'টিম': 'Team',
    'একা': 'Solo',
    'রুম': 'Room',
    'সবার জন্য খোলা': 'Open to all',
    'শুধু কোড দিয়ে': 'Code only',
    'ম্যাপ': 'Map',
    'সময়': 'Time',
    'স্কোর': 'Score',
    'খেলোয়াড়': 'Player',
    'মিনিট': 'min',
    'পয়েন্ট': 'Points',
    'খেলোয়াড় খোঁজা হচ্ছে… ২ জন হলেই ম্যাচ শুরু হবে।': 'Looking for players… the match starts as soon as there are 2.',
    'সবাই প্রস্তুত, ম্যাচ শুরু হচ্ছে…': 'All ready, match starting…',
    'অফলাইন': 'Offline',
    'অনলাইন': 'Online',
    'ইন্টারনেট নেই': 'No internet',
    'লবি ছাড়ো': 'Leave lobby',
    'লবি থেকে বের হবে?': 'Leave the lobby?',
    'হ্যাঁ, বের হও': 'Yes, leave',
    'কপি': 'Copy',
    'কোড কপি হয়েছে': 'Code copied',
    'শেয়ার': 'Share',
    'খোলা': 'Open',
    'প্রাইভেট': 'Private',
    'তৈরি': 'Ready',
    'তৈরি নয়': 'Not ready',
    '✓ তৈরি': '✓ Ready',
    'বের করো': 'Kick',
    'এই খেলোয়াড়কে বের করবে?': 'Kick this player?',
    'রুমের সেটিংস': 'Room settings',
    'টিম বদলাও': 'Switch team',
    'বের হও': 'Leave',
    'রুম থেকে বের হবে?': 'Leave the room?',
    'হ্যাঁ': 'Yes',
    'ফলাফল নেই': 'No results',
    'নীল দল': 'Blue team',
    'লাল দল': 'Red team',
    'ড্র': 'Draw',
    'সাডেন ডেথে জিতল': 'Won by sudden death',
    'স্কোর সীমায় পৌঁছে গেল': 'Score limit reached',
    'সময় শেষ': 'Time up',
    'নীল': 'Blue',
    'লাল': 'Red',
    'মৃত্যু': 'Deaths',
    'পতাকা': 'Flag',
    'আবার খেলি': 'Play again',
    'ম্যাচ শুরু হয়েছে': 'Match started',
    '(এখানে খেলা আসবে, পরের ধাপে)': '(gameplay appears here in the next step)',
    'হোস্টের জন্য অপেক্ষা...': 'Waiting for the host...',
    'অনলাইন সার্ভার সেট করা নেই': 'Online server is not set',
    'বন্ধু': 'Friend',
    'ভালো খেললি!': 'Good game!',
    'এদিকে আয়!': 'Come here!',
    'পতাকা আমার!': 'The flag is mine!',
    'বাঁচাও!': 'Help!',
    'চল যাই!': "Let's go!",
    // Characters: taglines, traits, stories
    'ছোট্ট গুলেল, বিশাল সাহস': 'Small pellet, big courage',
    'রাতের আঁধারে যার রাজত্ব': 'Ruler of the dark night',
    'গলির বাদশা, হর্ন বাজিয়ে হাজির': 'King of the lanes, here with a honk',
    'যা পায় তা-ই তার, ধরতে পারলে তো!': 'What he finds is his, if you can catch him!',
    'পাড়ার সবাই যার কথায় ওঠে-বসে': 'The whole neighbourhood follows his word',
    'মুখ ঢাকা, হাতে কুড়াল, কথা কম': 'Face covered, axe in hand, few words',
    'ভুল করলেই বেতের ডাক!': 'One mistake and the cane calls!',
    'মাটির মানুষ, রাগলে কাস্তে': 'Man of the soil, sickle when angry',
    'জালে মাছ ওঠে, শত্রুও!': 'Fish land in the net, and enemies too!',
    'গান থামলে লড়াই শুরু': 'When the song stops, the fight starts',
    '২৭ নম্বর কুলি, বোঝা টানাই কাজ': 'Coolie number 27, hauling loads is the job',
    'চা গরম, মেজাজও!': 'Hot tea, hot temper!',
    'নদীপারের উদ্ভাবক': 'Inventor of the riverside',
    'পাহাড়ি পথের মানচিত্রশিল্পী': 'Mapmaker of the hill paths',
    'সাহসী ও কৌতূহলী': 'Brave and curious',
    'চুপচাপ ও দৃঢ়': 'Quiet and firm',
    'হাসিখুশি ও আলাপি': 'Cheerful and friendly',
    'চটপটে ও সতর্ক': 'Quick and careful',
    'দায়িত্বশীল ও নেতৃত্বপ্রিয়': 'Responsible and a leader',
    'শান্ত ও সহানুভূতিশীল': 'Calm and kind',
    'পর্যবেক্ষণশীল ও ধৈর্যশীল': 'Observant and patient',
    'পরিশ্রমী ও বাস্তববাদী': 'Hardworking and practical',
    'ধীরস্থির ও অভিজ্ঞ': 'Steady and experienced',
    'ভাবুক ও মিশুক': 'Thoughtful and friendly',
    'নির্ভরযোগ্য ও প্রাণবন্ত': 'Reliable and lively',
    'আড্ডাপ্রিয় ও যত্নশীল': 'Loves a chat, caring',
    'উদ্ভাবনী ও সাহসী': 'Inventive and brave',
    'কৌতূহলী ও মনোযোগী': 'Curious and focused',
    // Character kill and death lines
    'নিশানা একদম পাক্কা!': 'Dead on target!',
    'আবার আসছি, দেখে নিস!': 'I will be back, watch out!',
    'সব রেখে যা!': 'Leave everything!',
    'আজ রাতটাই খারাপ!': 'Bad night tonight!',
    'সরেন সরেন, হর্ন শুনেন না?': 'Move aside, did you not hear the horn?',
    'ভাড়াটা তো দিলেন না!': 'He did not even pay the fare!',
    'কখন নিলাম টেরই পেলি না!': 'You never noticed when I took it!',
    'ধরা পড়লাম... থলেটা কই?': 'Caught... where is the bag?',
    'সরদারের মুখে মুখে তর্ক?': 'Arguing with the Sardar?',
    'আমার পাড়ায় আমাকেই!': 'In my own neighbourhood, me!',
    'হুম্ম।': 'Hmm.',
    'ওহ্ হো…': 'Oh ho…',
    'এবার পড়া মুখস্থ হলো?': 'Lesson learned now?',
    'ছাতাটা কই, ছাতাটা!': 'Where is my umbrella!',
    'ফসল কাটলাম!': 'Harvest cut!',
    'আমার ধান...!': 'My paddy...!',
    'জালে পড়লি!': 'Caught in the net!',
    'ইলিশটা পড়ে গেল!': 'The hilsa fell!',
    'গান শেষ, খেলাও শেষ!': 'Song over, game over!',
    'সুর কেটে গেল...': 'The tune broke...',
    'মাল নামালাম!': 'Cargo unloaded!',
    'বাক্সটা ধরো, ফেলো না!': 'Hold the box, do not drop it!',
    'গরম চা, গরম গুলি!': 'Hot tea, hot shot!',
    'চা ছলকে গেল!': 'The tea spilled!',
    'এগিয়ে চলো!': 'Keep moving!',
    'আবার ফিরব!': 'I will return!',
    // Character biographies, connections and greetings
    'পুরান ঢাকার ছাদে বড় হয়েছে দুর্জয়। ছোটবেলায় পাড়ার উৎসবের জন্য কাগজের পতাকা বানাত। এবারের আঞ্চলিক উৎসবে সে প্রথমবার নিজের দল নিয়ে নাম লিখিয়েছে।':
      'Durjoy grew up on the rooftops of Old Dhaka. As a child he made paper flags for neighbourhood festivals. This regional festival is the first time he has entered a team of his own.',
    'রিকশাওয়ালার কাছ থেকে শহরের পথ শেখে। শেষ পর্বে সবার সঙ্গে মঞ্চে পতাকা তোলে।':
      'He learns the city routes from Rickshawala. In the final round he raises the flag on stage with everyone.',
    'কালু একসময় পাড়ায় নিজের দুরন্ত স্বভাবের জন্য পরিচিত ছিল। পরে পুরোনো বাড়ি মেরামতের কাজ শিখে প্রতিবেশীদের আস্থা ফিরে পায়। উৎসবে সে নিজের নতুন পরিচয় নিয়ে আসে।':
      "Kalu was once known in the neighbourhood for his wild ways. Later he learned to repair old houses and won back his neighbours' trust. He comes to the festival with a new identity.",
    'জল্লাদের সঙ্গে তার পুরোনো পরিচয় আছে। শেষ দিনে দুজন মিলে উৎসবের মঞ্চ গড়ে।':
      'He has an old bond with Jallad. On the last day the two build the festival stage together.',
    'রিকশাওয়ালা ঢাকার অলিগলি ঘুরে রিকশার নকশা আঁকতে শিখেছে। নিজের আঁকা ফুল আর পাখির ছবি এবার উৎসবে দেখাতে চায়। শহরের পথ চিনে সে দলকে সময়মতো পৌঁছে দেয়।':
      'Rickshawala has learned to paint rickshaw art while roaming the lanes of Dhaka. This time he wants to show his painted flowers and birds at the festival. He knows the city routes and gets the team there on time.',
    'দুর্জয়কে ছাদের পথ চিনিয়ে দেয়। চাওয়ালার দোকানে বসেই তাদের দলের প্রথম বৈঠক হয়।':
      'He shows Durjoy the rooftop paths. The team holds its first meeting at Chawala\'s stall.',
    'চোর নামে পরিচিত তরুণটি আগে ভুল সিদ্ধান্ত নিয়ে পাড়ার আস্থা হারিয়েছিল। এখন সে হারানো জিনিস খুঁজে দেওয়ার কাজ করে। উৎসবে স্বেচ্ছাসেবক হয়ে সে নিজের বিশ্বাসযোগ্যতা গড়তে চায়।':
      "The young man known as Chor once lost the neighbourhood's trust with wrong choices. Now he finds lost things for people. At the festival he serves as a volunteer to earn trust again.",
    'শিক্ষক তাকে আবার পড়াশোনায় ফিরতে সাহায্য করেন। শেষ পর্বে সে হারানো উৎসবের নথি খুঁজে দেয়।':
      'Shikkhok helps him return to his studies. In the final round he finds the lost festival records.',
    'সরদার বহু বছর ধরে পাড়ার মিলনমেলা আয়োজন করে। সবাইকে একসঙ্গে রাখাই তার গর্ব। বড় আঞ্চলিক উৎসবে সে বিভিন্ন পেশার মানুষ নিয়ে দল গড়ে।':
      'Sardar has organised the neighbourhood fair for many years. Keeping everyone together is his pride. For the big regional festival he builds a team of people from different trades.',
    'কুলির সঙ্গে সরঞ্জামের দায়িত্ব ভাগ করে। শেষ পর্যন্ত নেতৃত্ব ভাগ করে নেওয়ার মূল্য শেখে।':
      'He shares the job of carrying gear with Kuli. In the end he learns the value of sharing leadership.',
    'জল্লাদের গম্ভীর চেহারা দেখে অনেকে তাকে ভুল বোঝে। আসলে সে কাঠের কাজ করে এবং পাড়ার ভাঙা আসবাব মেরামত করে। উৎসবের মঞ্চ তৈরির দায়িত্ব নিয়ে সে আসে।':
      'Many misread Jallad because of his stern face. In fact he works with wood and repairs broken furniture in the neighbourhood. He comes taking charge of building the festival stage.',
    'কালুর পুরোনো বন্ধু সে। তাদের হাতে তৈরি মঞ্চেই শেষ দিনের অনুষ্ঠান হয়।':
      "He is Kalu's old friend. The last day's event is held on the stage they built by hand.",
    'শিক্ষক গ্রামের স্কুলে বাংলা পড়ান এবং ছাত্রদের ভ্রমণকাহিনি লিখতে উৎসাহ দেন। আঞ্চলিক উৎসবকে তিনি শেখার সুযোগ হিসেবে দেখেন। প্রতিটি পর্বের নোট রাখতে রাখতে একটি নতুন ভ্রমণখাতা বানান।':
      'Shikkhok teaches Bangla at the village school and encourages students to write travel stories. He sees the regional festival as a chance to learn. He keeps notes from every round and makes a new travel notebook.',
    'চোরকে পড়াশোনায় ফিরতে সাহস দেন। রূপার মানচিত্র দিয়ে খাতার শেষ পাতা পূর্ণ করেন।':
      "He gives Chor the courage to return to studies. Rupa's map fills the last page of his notebook.",
    'কৃষক গ্রামের জমিতে ধান ফলায় এবং বীজের জাত সংরক্ষণ করে। উৎসবে সে নিজের এলাকার ফসলের গল্প নিয়ে আসে। হাওরের পর্বে আবহাওয়া দেখে দলের সময়সূচি সাজায়।':
      "Krishok grows paddy in the village fields and saves seed varieties. He brings stories of his region's crops to the festival. In the haor round he plans the team's schedule by watching the weather.",
    'জেলের সঙ্গে জল আর ঋতু নিয়ে অভিজ্ঞতা ভাগ করে। শেষে গ্রামের জন্য নতুন উৎসবের প্রস্তাব দেয়।':
      'He shares his knowledge of water and seasons with Jele. At the end he proposes a new festival for the village.',
    'জেলে নদীর বাঁক আর জোয়ারভাটার হিসাব জানে। সুন্দরবনের উৎসবের খবর পেয়ে সে নৌপথের দায়িত্ব নেয়। নতুন বন্ধুদের নদীর পরিবর্তন চিনতে শেখায়।':
      'Jele knows the bends of the river and the tides. Hearing of the Sundarbans festival, he takes charge of the boat route. He teaches new friends to read the changing river.',
    'নীলার তৈরি নৌযন্ত্র পরীক্ষা করে। শেষ পর্বে নদীপারের দলের প্রতিনিধি হয়।':
      "He tests the boat device Nila made. In the final round he becomes the riverside team's representative.",
    'বাউল গ্রাম থেকে গ্রামে গান নিয়ে ঘুরে বেড়ায়। ভিন্ন এলাকার মানুষের কথা শুনে সে নতুন সুর বানায়। উৎসবের প্রতিটি পর্বে সে দলের গল্প গান করে।':
      "Baul roams from village to village with songs. He listens to people from other places and makes new tunes. In every round of the festival he sings the team's story.",
    'চাওয়ালার দোকানে প্রথম উৎসবের গান শোনায়। শেষ দিনে সবার কণ্ঠ মিলিয়ে নতুন গান গায়।':
      'He sings the first festival song at the tea stall. On the last day he sings a new song with every voice joined in.',
    'কুলি রেলস্টেশনে মালপত্র বহনের কাজ করে। আয়োজনের কাজ সে খুব গুছিয়ে করতে পারে। উৎসবের যাত্রায় দলের জিনিসপত্রের দায়িত্ব নেয়।':
      'Kuli carries loads at the railway station. He organises work very neatly. On the festival journey he takes charge of the team\'s gear.',
    'সরদারের সঙ্গে কাজ ভাগ করে সবাইকে সাহায্য করে। শেষ দিনে মঞ্চের পেছনের প্রস্তুতি সম্পন্ন করে।':
      'He shares the work with Sardar and helps everyone. On the last day he finishes the backstage preparations.',
    'চাওয়ালার দোকানে পাড়ার নানা মানুষের আড্ডা বসে। সেখানেই সে আঞ্চলিক উৎসবের খবর পায়। চায়ের বিরতিতে সে দলের সবার গল্প শুনে রাখে।':
      "People of the neighbourhood gather for adda at Chawala's stall. That is where he hears about the regional festival. Over tea breaks he listens to everyone's stories.",
    'বাউলের গানের প্রথম শ্রোতা সে। শেষ পর্বে তার লেখা ছোট নোট থেকে উৎসবের স্মৃতিচিত্র তৈরি হয়।':
      "He is the first listener to Baul's songs. In the final round his short notes become the festival's memory sketch.",
    'নীলা নদীপারের একটি কর্মশালায় যন্ত্র মেরামত শিখেছে। নিজের তৈরি ছোট মাপযন্ত্র নিয়ে সে উৎসবে আসে। সুন্দরবনের পর্বে জেলের নৌকার একটি যন্ত্র ঠিক করে দেয়।':
      'Nila learned machine repair at a riverside workshop. She comes to the festival with a small measuring device she built. In the Sundarbans round she fixes a part on Jele\'s boat.',
    'জেলের অভিজ্ঞতা থেকে নিজের নকশা উন্নত করে। শেষ দিনে কর্মশালার নতুন শিক্ষার্থীদের জন্য নকশা রেখে যায়।':
      "She improves her design from Jele's experience. On the last day she leaves the design for new workshop students.",
    'রূপা পাহাড়ি এলাকার পথের মানচিত্র আঁকে। পুরোনো পথের নোট নিয়ে সে চাঁদের পাহাড়ের উৎসবে আসে। যাত্রার পথে দলের অভিজ্ঞতা মিলিয়ে মানচিত্রটি সম্পূর্ণ করে।':
      "Rupa draws maps of the hill paths. She comes to the Chander Pahar festival with notes on old routes. Along the way she completes the map with the team's experience.",
    'শিক্ষকের ভ্রমণখাতায় নিজের আঁকা পথ যোগ করে। শেষ দিনে নতুন মানচিত্র সবার সঙ্গে ভাগ করে।':
      "She adds her drawn paths to Shikkhok's travel notebook. On the last day she shares the new map with everyone.",
    'চলো, নতুন পথটা দেখে আসি!': 'Come, let us see the new route!',
    'কাজটা আমি সামলে নেব।': 'I will handle this job.',
    'এই গলি দিয়ে গেলে আগে পৌঁছাব!': 'This lane gets us there first!',
    'হারানো জিনিসটা আমি খুঁজে দেখছি।': 'I am looking for the lost thing.',
    'সবাই মিলে দায়িত্ব ভাগ করি।': 'Let us all share the work.',
    'মঞ্চটা মজবুত হয়েছে।': 'The stage is strong now.',
    'খাতায় সব লিখে রাখো।': 'Write it all down in the notebook.',
    'আকাশ দেখে সময় ঠিক করি।': 'I will set the time by the sky.',
    'জোয়ার আসছে, পথটা খেয়াল করো।': 'The tide is rising, watch the path.',
    'এই পথেরও একটা সুর আছে!': 'Even this path has a tune!',
    'সব জিনিস গুছিয়ে নিয়েছি।': 'I have packed everything.',
    'আগে এক কাপ চা হয়ে যাক!': 'Let us have a cup of tea first!',
    'যন্ত্রটা এবার ঠিকঠাক চলছে।': 'The machine runs right now.',
    'নতুন পথটা মানচিত্রে এঁকে দিই।': 'Let me draw the new route on the map.',
    // Festival story chapters
    'আঞ্চলিক মিলন উৎসবের প্রথম দিনে দুর্জয় শহরের ছাদ থেকে পতাকা তোলার আয়োজন করে। রিকশাওয়ালা পথ দেখায়, চাওয়ালা সবাইকে এক টেবিলে আনে। সরদার দল গড়ে এবং কালু ও জল্লাদ মঞ্চের প্রস্তুতি নেয়।':
      'On the first day of the Regional Meet Festival, Durjoy arranges the flag raising from a city rooftop. Rickshawala shows the way and Chawala brings everyone to one table. Sardar builds the team and Kalu and Jallad prepare the stage.',
    'পরের পর্বে নদীর পথ বদলে গেলে জেলের অভিজ্ঞতা আর নীলার মাপযন্ত্র কাজে লাগে। দলের হারানো নথি খুঁজে দেয় চোর। শিক্ষক তার পাশে দাঁড়ান এবং দল আবার যাত্রা শুরু করে।':
      'In the next round the river path changes, and Jele\'s experience and Nila\'s measuring device save the day. Chor finds the team\'s lost records. Shikkhok stands by him and the team sets off again.',
    'হাওরের পর্বে আবহাওয়া বদলাতে থাকে। কৃষক সময় বুঝে পথ ঠিক করে, কুলি সরঞ্জাম গুছিয়ে রাখে। বাউলের গান আর চাওয়ালার নোটে বিভিন্ন দলের গল্প এক হতে থাকে।':
      'In the haor round the weather keeps changing. Krishok picks the route by the time of day and Kuli keeps the gear ready. Baul\'s songs and Chawala\'s notes bring the stories of different teams together.',
    'রূপার আঁকা পথ ধরে সবাই শেষ পর্বে পৌঁছায়। শিক্ষকের ভ্রমণখাতায় নতুন মানচিত্র যুক্ত হয়। উৎসব শেষে দলগুলো একসঙ্গে পতাকা তোলে এবং নিজেদের এলাকার জন্য পরের বছরের মিলনমেলার পরিকল্পনা করে।':
      'Everyone reaches the final round along the path Rupa drew. A new map joins Shikkhok\'s travel notebook. At the end of the festival the teams raise the flag together and plan next year\'s fair for their own regions.'
  };

  // Text inside inline markup is split into separate DOM text nodes.
  Object.keys(DICT).forEach(function (source) {
    var target = DICT[source];
    if (!source.includes('<') || !target.includes('<')) return;
    var a = source.split(/(<[^>]+>)/), b = target.split(/(<[^>]+>)/);
    if (a.length !== b.length) return;
    for (var i = 1; i < a.length; i += 2) if (a[i] !== b[i]) return;
    for (var j = 0; j < a.length; j += 2) {
      var key = a[j].trim(), value = b[j].trim();
      if (key && value && BN_LETTER.test(key) && !Object.prototype.hasOwnProperty.call(DICT, key)) DICT[key] = value;
    }
  });

  // ---------- Dynamic strings (numbers and names inside the text) ----------
  var TEMPLATES = [
    [/^কিল\s+(.+?)\s+·\s+মৃত্যু\s+(.+?)\s+·\s+পার্থক্য\s+(.+)$/, function (m, k, d, diff) { return 'Kills ' + k + ' · Deaths ' + d + ' · Diff ' + diff; }],
    [/^কিল\s+(.+?)\s+·\s+মৃত্যু\s+(.+)$/, function (m, k, d) { return 'Kills ' + k + ' · Deaths ' + d; }],
    [/^(.+) মারছে (.+)কে(?: (.+) দিয়ে)?$/, function (m, a, b, w) { return a + ' killed ' + b + (w ? ' with ' + t(w) : ''); }],
    [/^(.+) মারা গেল$/, function (m, a) { return a + ' died'; }],
    [/^(.+) এর গ্যাসে শেষ!$/, function (m, a) { return a + ' finished you with gas!'; }],
    [/^(.+) এর বোমায় উড়ে গেছিস!$/, function (m, a) { return a + ' blew you up with a bomb!'; }],
    [/^(.+) এর লাঠির বাড়িতে!$/, function (m, a) { return a + ' hit you with a lathi!'; }],
    [/^(.+) এর হাতে!$/, function (m, a) { return a + ' got you!'; }],
    [/^ফিরে আসছিস (.+) সেকেন্ডে$/, function (m, a) { return 'Respawning in ' + a + ' s'; }],
    [/^সেরা: (.+) কিল$/, function (m, a) { return 'Best: ' + a + ' kills'; }],
    [/^(.+) মিনিট · বটের সংখ্যা সময় ও লেভেলের সঙ্গে বাড়বে$/, function (m, a) { return a + ' min · More bots with more time and higher level'; }],
    [/^(.+) মিনিট$/, function (m, a) { return a + ' min'; }],
    [/^(.+) পয়েন্ট$/, function (m, a) { return a + ' points'; }],
    [/^(.+) \/ (.+) খেলোয়াড়$/, function (m, a, b) { return a + ' / ' + b + ' players'; }],
    [/^(.+) খেলোয়াড়$/, function (m, a) { return a + ' players'; }],
    [/^ধাপ (.+) \/ (.+)$/, function (m, a, b) { return 'Step ' + a + ' / ' + b; }],
    [/^সংযুক্ত · (.+) ms$/, function (m, a) { return 'Connected · ' + a + ' ms'; }],
    [/^নীল (.+) : (.+) লাল$/, function (m, a, b) { return 'Blue ' + a + ' : ' + b + ' Red'; }],
    [/^বিজয়ী: (.+)$/, function (m, a) { return 'Winner: ' + a; }],
    [/^পতাকা পড়ে আছে · (.+) সে\.$/, function (m, a) { return 'Flag dropped · ' + a + ' s'; }],
    [/^পতাকা নিয়েছে: (.*)$/, function (m, a) { return 'Flag taken: ' + a; }],
    [/^(.+) সে\.$/, function (m, a) { return a + ' s'; }],
    [/^(.+) · পতাকা নিয়ে$/, function (m, a) { return a + ' · carrying flag'; }],
    [/^পয়েন্ট (.+) \/ (.+)$/, function (m, a, b) { return 'Points ' + a + ' / ' + b; }],
    [/^বোমা ×(.+)$/, function (m, a) { return 'Bomb ×' + a; }],
    [/^পাদ ×(.+)$/, function (m, a) { return 'Gas ×' + a; }],
    [/^(.+) \(তুমি\)$/, function (m, a) { return a + ' (you)'; }],
    [/^নীল \((.+)\)$/, function (m, a) { return 'Blue (' + a + ')'; }],
    [/^লাল \((.+)\)$/, function (m, a) { return 'Red (' + a + ')'; }],
    [/^\[নীল\] (.+)$/, function (m, a) { return '[Blue] ' + a; }],
    [/^\[লাল\] (.+)$/, function (m, a) { return '[Red] ' + a; }],
    [/^নীল (.+)$/, function (m, a) { return 'Blue ' + a; }],
    [/^লাল (.+)$/, function (m, a) { return 'Red ' + a; }],
    [/^(.+) — তুমি জিতেছিস! আর একবার\?$/, function (m, a) { return a + ' — You won! Play again?'; }],
    [/^(.+) — (.+) জিতেছে! আর একবার\?$/, function (m, a, b) { return a + ' — ' + b + ' won! Play again?'; }],
    [/^এই ম্যাপে সেরা (.+) · ম্যাচ (.+) · জয় (.+)$/, function (m, a, b, c) { return 'Best on this map ' + a + ' · Matches ' + b + ' · Wins ' + c; }],
    [/^(.+) কিল · (.+) মৃত্যু$/, function (m, a, b) { return a + ' kills · ' + b + ' deaths'; }],
    [/^(.+?) · (জয়|ম্যাচ শেষ) · (.+) \/ (.+)$/, function (m, day, kind, k, d) { return day + ' · ' + (kind === 'জয়' ? 'Win' : 'Match over') + ' · ' + k + ' / ' + d; }],
    [/^স্বভাব: (.+)$/, function (m, a) { return 'Trait: ' + t(a); }],
    [/^হাতের অস্ত্র: (.+)$/, function (m, a) { return 'Melee weapon: ' + t(a); }],
    [/^কন্ট্রোল (.+)$/, function (m, a) { return 'Control ' + a; }],
    [/^কোড (.+)$/, function (m, a) { return 'Code ' + a; }]
  ];

  function translateCore(s) {
    if (Object.prototype.hasOwnProperty.call(DICT, s)) return toAscii(DICT[s]);
    for (var i = 0; i < TEMPLATES.length; i++) {
      var m = TEMPLATES[i][0].exec(s);
      if (m) return toAscii(TEMPLATES[i][1].apply(null, m));
    }
    // Numbers and digits only (for example the Bangla countdown numerals).
    if (!BN_LETTER.test(s)) return toAscii(s);
    return s;
  }

  var cache = new Map();
  function t(input) {
    if (typeof input !== 'string' || lang !== 'en' || !BN_ANY.test(input)) return input;
    var hit = cache.get(input);
    if (hit !== undefined) return hit;
    var out = input;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(input);
    if (m && m[2]) {
      var core = translateCore(m[2]);
      if (core !== m[2]) out = m[1] + core + m[3];
    }
    cache.set(input, out);
    return out;
  }

  // ---------- DOM translation with restore ----------
  var nodeState = new WeakMap();
  var attrState = new WeakMap();
  var ATTRS = ['title', 'aria-label', 'placeholder'];
  function ignored(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement || node.parentNode);
    return !!(el && el.closest && el.closest('[translate="no"],[data-no-translate],script,style,textarea,[contenteditable="true"]'));
  }

  function applyTextNode(node) {
    if (ignored(node)) return;
    var cur = node.nodeValue;
    if (cur == null) return;
    var st = nodeState.get(node);
    if (!st || cur !== st.out) {
      if (st && cur === st.src) { /* still the same raw text */ }
      else st = { src: cur, out: cur };
      nodeState.set(node, st);
    }
    var target = lang === 'en' ? t(st.src) : st.src;
    st.out = target;
    if (cur !== target) node.nodeValue = target;
  }

  function applyAttrs(el) {
    if (!el || el.nodeType !== 1 || ignored(el)) return;
    var st = attrState.get(el);
    if (!st) { st = {}; attrState.set(el, st); }
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      if (!el.hasAttribute(name)) continue;
      var cur = el.getAttribute(name);
      var a = st[name];
      if (!a || cur !== a.out) {
        if (a && cur === a.src) { /* same raw value */ }
        else a = st[name] = { src: cur, out: cur };
      }
      var target = lang === 'en' ? t(a.src) : a.src;
      a.out = target;
      if (cur !== target) el.setAttribute(name, target);
    }
  }

  function applyDom(root) {
    if (!root || typeof document === 'undefined' || ignored(root)) return;
    var doc = root.ownerDocument || document;
    if (root.nodeType === 3) { applyTextNode(root); return; }
    var walker = doc.createTreeWalker(root, 4, null);
    var n;
    while ((n = walker.nextNode())) {
      var p = n.parentNode;
      if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE')) continue;
      applyTextNode(n);
    }
    if (root.nodeType === 1) applyAttrs(root);
    if (root.querySelectorAll) {
      var els = root.querySelectorAll('[title],[aria-label],[placeholder]');
      for (var i = 0; i < els.length; i++) applyAttrs(els[i]);
    }
  }

  function set(next) {
    var value = next === 'en' ? 'en' : 'bn';
    lang = value;
    try { root.localStorage.setItem(STORE_KEY, value); } catch (_) { /* storage unavailable */ }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = value === 'en' ? 'en' : 'bn';
      document.title = value === 'en' ? 'Guli Mar' : 'গুলিমার — Guli Mar';
      if (document.body) applyDom(document.body);
      syncToggles();
      if (typeof CustomEvent !== 'undefined') root.dispatchEvent(new CustomEvent('guli-language-change', {detail: value}));
    }
    return lang;
  }

  function syncToggle(button) {
    if (!button) return;
    button.textContent = lang === 'en' ? 'বাংলা' : 'EN';
    button.setAttribute('title', lang === 'en' ? 'Switch to Bangla' : 'English');
    button.setAttribute('aria-label', lang === 'en' ? 'Switch to Bangla' : 'Switch to English');
  }
  function syncToggles() {
    if (typeof document !== 'undefined') document.querySelectorAll('[data-language-toggle]').forEach(syncToggle);
  }
  function bindToggle(button) {
    if (!button || button.dataset.languageBound) return;
    button.dataset.languageBound = '1';
    button.dataset.languageToggle = '';
    button.setAttribute('translate', 'no');
    button.type = 'button';
    syncToggle(button);
    button.addEventListener('click', function () { set(lang === 'en' ? 'bn' : 'en'); });
  }

  // ---------- Canvas text ----------
  if (typeof CanvasRenderingContext2D !== 'undefined') {
    var proto = CanvasRenderingContext2D.prototype;
    ['fillText', 'strokeText'].forEach(function (name) {
      var orig = proto[name];
      proto[name] = function (text) {
        if (lang === 'en' && typeof text === 'string') text = t(text);
        var args = Array.prototype.slice.call(arguments);
        args[0] = text;
        return orig.apply(this, args);
      };
    });
    var measure = proto.measureText;
    proto.measureText = function (text) {
      if (lang === 'en' && typeof text === 'string') text = t(text);
      return measure.call(this, text);
    };
  }

  root.GuliLang = {
    get lang() { return lang; },
    set: set,
    toggle: function () { return set(lang === 'en' ? 'bn' : 'en'); },
    t: t,
    bindToggle: bindToggle,
    applyDom: applyDom
  };

  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang === 'en' ? 'en' : 'bn';
    if (lang === 'en') document.title = 'Guli Mar';
    if (document.body) applyDom(document.body);
    else document.addEventListener('DOMContentLoaded', function () { applyDom(document.body); });
    if (typeof MutationObserver !== 'undefined') {
      var observer = new MutationObserver(function (records) {
        records.forEach(function (record) {
          if (record.type === 'characterData') applyTextNode(record.target);
          else if (record.type === 'attributes') applyAttrs(record.target);
          else record.addedNodes.forEach(function (node) { applyDom(node); });
        });
      });
      observer.observe(document.documentElement, {subtree:true, childList:true, characterData:true,
        attributes:true, attributeFilter:ATTRS});
    }
  }
})(globalThis);
