/* Guli Mar — map data for the 4 deshi playgrounds (blocks, spawns, pickups, kits, fuel, jump pads, ziplines, water).
   Authored top-left origin in design units: 1 unit = 1280/90 px, so one camera view is 90 x 50.6 units at zoom 1.
   Coordinates below are [x, y, w, h] in units measured from the top-left of each map.
   Loaded before js/game.js (and js/mapart.js reads the same unit scale). */
window.GULI_MAPS = (function () {
  'use strict';

  const U = 1280 / 90;

  // zipline from unit point a (high end) to unit point b (low end)
  function Z(a, b) {
    const x1 = a[0] * U, y1 = a[1] * U, x2 = b[0] * U, y2 = b[1] * U;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    return { x1, y1, x2, y2, dx, dy, len, len2: len * len, ux: dx / len, uy: dy / len,
      minx: Math.min(x1, x2), maxx: Math.max(x1, x2) };
  }

  // Convert one unit-authored map into the pixel format game.js expects.
  function build(o) {
    const blocks = o.blocks.map((b) => {
      const bl = { x: b[0] * U, y: b[1] * U, w: b[2] * U, h: b[3] * U, style: b[4] };
      if (b[5]) for (const k in b[5]) bl[k] = (k === 'base') ? b[5][k] * U : b[5][k];
      return bl;
    });
    const pts = (list) => (list || []).map((p) => ({ x: p[0] * U, y: p[1] * U }));
    const pads = (o.pads || []).map((p) => ({ x: p[0] * U, y: p[1] * U, r: 46 }));
    const zips = (o.zips || []).map((z) => Z(z[0], z[1]));
    const hazards = (o.hazards || []).map((h) => ({ x: h[0] * U, y: h[1] * U, w: h[2] * U, h: h[3] * U }));
    const water = o.water ? { y: o.water.y * U, top: o.water.top, bottom: o.water.bottom } : null;
    return {
      id: o.id, name: o.name, sub: o.sub, desc: o.desc,
      w: o.w * U, h: o.h * U,
      bg: o.bg, water, blocks, spawns: pts(o.spawns), pickups: pts(o.pickups),
      kits: pts(o.kits), fuels: pts(o.fuels), pads, zips, hazards, decor: o.decor || {},
    };
  }

  // =====================================================================
  // 1. DHAKAR CHHAD — old-town roofs over a bazaar lane. 420 x 185 u.
  // =====================================================================
  const DHAKA = build({
    id: 'dhaka',
    name: 'ঢাকার ছাদ',
    sub: 'পুরান ঢাকার ছাদে ছাদে লড়াই, বাজারের গলি, জাম্প প্যাড আর জিপলাইন',
    desc: 'ঢাকার ছাদ: পাঁচটা পুরোনো বাড়ির চওড়া ছাদ, মাঝখানে দুইতলা ছাদের ঘর, নিচে সরু গলি নয় — চওড়া বাজার-রাস্তা। ছাদে ছাদে লাফাতে জাম্প প্যাড আর জিপলাইন, নিচে চায়ের দোকান আর রিকশা।',
    w: 420, h: 185,
    bg: { stops: ['#241548', '#6d2a55', '#d95f3b', '#ffc47a'], sun: [0.78, 0.62, 150], skyline: 'city', haze: 'rgba(255,170,110,0.14)' },
    water: null,
    blocks: [
      // street
      [0, 170, 420, 15, 'road'],
      // five buildings: their blocks stop 20u above the road, so the bazaar lane runs underneath
      // (art draws the ground-floor shopfronts/columns down to the road; fights happen in the open lane).
      [4, 120, 66, 30, 'bld', { body: '#c98b5e', trim: '#f3d3a6', seed: 1, base: 170 }],
      [82, 96, 66, 54, 'bld', { body: '#6f8fa3', trim: '#b9d3df', seed: 2, base: 170 }],
      [174, 110, 72, 30, 'bld', { body: '#b5657f', trim: '#efc0cf', seed: 3, base: 170 }],
      [162, 140, 96, 10, 'bld', { body: '#8f4d63', trim: '#d9a3b3', seed: 33, base: 170 }],
      [272, 98, 66, 52, 'bld', { body: '#c7a96b', trim: '#f2e2b8', seed: 4, base: 170 }],
      [350, 122, 64, 28, 'bld', { body: '#5f8f73', trim: '#a8d5b5', seed: 5, base: 170 }],
      // B1 roof props (top 109/113)
      [8, 113, 9, 7, 'tank'],
      [26, 109, 20, 11, 'roofroom'],
      // B2 roof props (top 84/89)
      [90, 84, 22, 12, 'roofroom'],
      [132, 89, 9, 7, 'tank'],
      // B3 main roof props: room (top 98), canopy (top 88), tank (top 104)
      [192, 98, 30, 12, 'roofroom'],
      [186, 88, 42, 2.5, 'slab'],
      [230, 104, 8, 6, 'tank'],
      // B4 roof props (top 86/91)
      [280, 86, 22, 12, 'roofroom'],
      [320, 91, 9, 7, 'tank'],
      // B5 roof props (top 115/111)
      [352, 115, 9, 7, 'tank'],
      [386, 111, 20, 11, 'roofroom'],
      // bridges between roofs (exposed spans: 70..82 @131, 246..272 @102)
      [62, 131, 26, 2.5, 'slab'],
      [242, 102, 36, 2.5, 'slab'],
      // street cover
      [120, 161, 18, 9, 'teastall'],
      [56, 165.8, 9, 4.2, 'rickshaw', { color: '#2ec4b6' }],
      [294, 165.8, 9, 4.2, 'rickshaw', { color: '#3a86ff' }],
    ],
    spawns: [
      [120, 93.4],   // 0 player: B2 roof
      [40, 167.4],   // 1 street left
      [22, 117.4],   // 2 B1 roof
      [181, 107.4],  // 3 B3 main roof left
      [200, 167.4],  // 4 street center
      [252, 137.4],  // 5 B3 podium roof right edge
      [333, 95.4],   // 6 B4 roof right
      [290, 83.4],   // 7 B4 room roof
      [360, 167.4],  // 8 street right
    ],
    pickups: [
      [86, 93.4], [100, 81.4], [144, 93.4], [207, 95.4], [166, 137.4], [254, 137.4],
      [308, 95.4], [390, 108.4], [410, 119.4], [76, 128.4], [262, 99.4], [268, 167.4],
      [186, 167.4],
    ],
    kits: [[200, 85.4], [274, 95.4], [36, 106.4], [366, 119.4], [78, 167.4], [296, 83.4]],
    fuels: [[24, 117.4], [128, 93.4], [216, 95.4], [249, 137.4], [324.5, 88.6], [231, 167.4]],
    pads: [[55, 120], [180, 110], [157, 170]],
    zips: [
      [[90, 81], [64, 112]],    // B2 room roof -> B1 roof
      [[302, 77], [370, 112]],  // B4 room mast -> B5 roof
      [[190, 84], [124, 91]],   // B3 canopy -> B2 roof
    ],
  });

  // =====================================================================
  // 2. SUNDARBANS — 3 big mangrove branch-islands around a central island, tide water. 420 x 180 u.
  // =====================================================================
  const SUNDARBANS = build({
    id: 'sundarbans',
    name: 'সুন্দরবন',
    sub: 'ম্যানগ্রোভের মোটা ডাল, জোয়ারের পানি, মাঝখানে বিশাল দ্বীপ',
    desc: 'সুন্দরবন: তিনটা বড় ম্যানগ্রোভ গাছের ডাল আর কাদার দ্বীপ, মাঝখানে বিশাল দ্বীপের ওপর দুই ধাপ ডাল। জাম্প প্যাড আর জিপলাইন ডাল থেকে ডালে নিয়ে যাবে। জোয়ারের পানিতে পড়লে শেষ!',
    w: 420, h: 180,
    bg: { stops: ['#0b2a31', '#164a48', '#4d8a74', '#e8d49a'], sun: [0.5, 0.42, 170], skyline: 'trees', haze: 'rgba(216,234,208,0.14)' },
    water: { y: 171, top: '#2a8a82', bottom: '#06201f' },
    blocks: [
      // left side
      [10, 150, 60, 10, 'mud'],
      [34, 118, 48, 5, 'branch'],
      [64, 134, 44, 5, 'branch'],
      [8, 96, 42, 5, 'branch'],
      [118, 140, 32, 8, 'mud'],
      // centre island + two branch tiers
      [164, 146, 96, 12, 'mud'],
      [176, 112, 70, 6, 'branch'],
      [190, 80, 48, 5, 'branch'],
      // right side
      [272, 138, 32, 8, 'mud'],
      [306, 130, 46, 5, 'branch'],
      [338, 114, 48, 5, 'branch'],
      [352, 148, 60, 10, 'mud'],
      [368, 92, 42, 5, 'branch'],
    ],
    spawns: [
      [200, 143.4],  // 0 player: central island
      [40, 147.4],   // 1 left island
      [378, 145.4],  // 2 right island
      [60, 115.4],   // 3 left branch L1
      [360, 111.4],  // 4 right branch R1
      [210, 109.4],  // 5 central branch C1
      [214, 77.4],   // 6 central top branch C2
      [298, 135.4],  // 7 right-mid islet RM
      [80, 131.4],   // 8 left-mid branch L2
    ],
    pickups: [
      [48, 147.4], [29, 93.4], [72, 115.4], [102, 131.4], [134, 137.4],
      [182, 143.4], [252, 143.4], [180, 109.4], [224, 77.4], [275, 135.4],
      [346, 127.4], [346, 111.4], [408, 145.4], [390, 89.4],
    ],
    kits: [[40, 93.4], [144, 137.4], [202, 77.4], [338, 127.4], [398, 89.4], [62, 147.4]],
    fuels: [[34, 147.4], [76, 115.4], [236, 143.4], [187, 109.4], [232, 77.4], [366, 145.4]],
    pads: [[22, 150], [288, 138], [168, 146], [254, 146], [398, 148], [242, 112]],
    zips: [
      [[190, 76], [100, 128]],   // C2 -> L2
      [[368, 88], [324, 118]],   // R3 -> R2
      [[338, 110], [296, 131]],  // R1 -> RM (lands by the pad)
    ],
  });

  // =====================================================================
  // 3. BAROFER HAOR — frozen haor, ice floes at 3 tiers, two wooden huts. 420 x 170 u.
  // =====================================================================
  const HAOR = build({
    id: 'haor',
    name: 'বরফের হাওর',
    sub: 'জমে যাওয়া হাওরের বরফের চর, দুই কূলে কাঠের কুটির, মাঝখানে বরফের পাহাড়',
    desc: 'বরফের হাওর: শীতে জমে যাওয়া হাওরের ওপর বড় বড় বরফের চর আর বাঁশের সাঁকো। দুই কূলে কাঠের কুটির, মাঝখানে উঁচু বরফের চর, নিচে বরফ-ঠান্ডা পানি। জাম্প প্যাড আর জিপলাইনে চর থেকে চরে যাও। পানিতে পড়লে শেষ!',
    w: 420, h: 170,
    bg: { stops: ['#1d355f', '#4f7aa6', '#a8c9e0', '#f4e9cf'], sun: [0.5, 0.3, 130], skyline: 'none', haze: 'rgba(230,244,255,0.16)' },
    water: { y: 161, top: '#7cc4e8', bottom: '#1c4a78' },
    blocks: [
      // left bank + hut
      [28, 86, 66, 10, 'ice'],
      [40, 64, 38, 22, 'icehouse'],
      // right bank + hut
      [326, 84, 66, 10, 'ice'],
      [344, 62, 38, 22, 'icehouse'],
      // high central floe
      [184, 52, 52, 8, 'ice'],
      // upper-mid row (with two bamboo bridges)
      [124, 78, 46, 8, 'ice'],
      [170, 78, 20, 4, 'plank'],
      [190, 78, 40, 8, 'ice'],
      [230, 78, 20, 4, 'plank'],
      [250, 78, 46, 8, 'ice'],
      // mid row
      [84, 106, 44, 8, 'ice'],
      [160, 112, 42, 8, 'ice'],
      [218, 112, 42, 8, 'ice'],
      [292, 104, 44, 8, 'ice'],
      // bottom floes
      [36, 136, 62, 9, 'ice'],
      [106, 140, 62, 9, 'ice'],
      [178, 134, 56, 9, 'ice'],
      [244, 140, 62, 9, 'ice'],
      [314, 136, 62, 9, 'ice'],
      // long low shelf just above the water
      [100, 156, 220, 4, 'ice', { shelf: 1 }],
    ],
    spawns: [
      [104, 153.4],  // 0 player: shelf left vent
      [239, 153.4],  // 1 shelf middle vent
      [310, 153.4],  // 2 shelf right vent
      [173, 153.4],  // 3 shelf mid-left vent
      [206, 131.4],  // 4 DM
      [146, 137.4],  // 5 DML
      [275, 137.4],  // 6 DMR
      [286, 75.4],   // 7 CR
      [204, 49.4],   // 8 HF
    ],
    pickups: [
      [50, 61.4], [86, 83.4], [140, 75.4], [204, 75.4], [258, 75.4], [222, 49.4],
      [122, 103.4], [116, 137.4], [188, 131.4], [262, 137.4], [340, 133.4], [58, 133.4],
      [387, 81.4],
    ],
    kits: [[363, 59.4], [66, 61.4], [190, 49.4], [172, 109.4], [240, 109.4], [362, 133.4]],
    fuels: [[86, 83.4], [154, 75.4], [222, 75.4], [306, 101.4], [126, 137.4], [82, 133.4]],
    pads: [[134, 140], [100, 106], [164, 78], [340, 84], [34, 86]],
    zips: [
      [[232, 47.5], [330, 78]],  // HF -> RF
      [[346, 58], [280, 73]],    // RH -> CR
      [[78, 60], [108, 100]],    // LH -> LM
      [[296, 74], [316, 98]],    // CR -> RM
    ],
  });

  // =====================================================================
  // 4. CHANDER PAHAR — moonlit rocky plateaus, twin huts, a central summit. 480 x 175 u.
  // =====================================================================
  const CHANDER = build({
    id: 'chander',
    name: 'চাঁদের পাহাড়',
    sub: 'চাঁদের আলোয় পাথরের চূড়া, দুই পাশে পাথরের কুটির, নিচে গভীর খাদ',
    desc: 'চাঁদের পাহাড়: চাঁদের আলোয় চারটা বড় পাথরের চাতাল, মাঝখানে উঁচু পাথরের চূড়া আর দুই পাশে দুই পাহাড়ের চূড়ায় পাথরের কুটির। জাম্প প্যাড আর জিপলাইনে চূড়া থেকে চূড়ায় যাও। নিচের অন্ধকার খাদে পড়লে শেষ!',
    w: 480, h: 175,
    bg: { stops: ['#080c20', '#151d3f', '#34416e', '#f2d9a6'], sun: [0.24, 0.22, 170], skyline: 'none', haze: 'rgba(220,215,255,0.12)' },
    water: { y: 166, top: '#1c2a44', bottom: '#070b16' },
    blocks: [
      // ground plateaus
      [20, 142, 90, 12, 'plateau'],
      [130, 148, 100, 12, 'plateau'],
      [250, 144, 100, 12, 'plateau'],
      [370, 140, 90, 12, 'plateau'],
      // left heights
      [20, 96, 68, 10, 'plateau'],
      [34, 72, 42, 24, 'stonehut'],
      [74, 120, 32, 5, 'ridge'],
      // left-mid plateau + ledge
      [108, 112, 72, 10, 'plateau'],
      [148, 80, 46, 7, 'ridge'],
      // centre ridge + summit peak
      [190, 124, 80, 10, 'plateau'],
      [214, 86, 48, 38, 'peak'],
      // right-mid plateau + ledge
      [290, 114, 78, 10, 'plateau'],
      [282, 80, 42, 7, 'ridge'],
      // right heights + hut
      [390, 104, 66, 10, 'plateau'],
      [408, 82, 36, 22, 'stonehut'],
    ],
    spawns: [
      [200, 121.4],  // 0 player: centre ridge left
      [60, 139.4],   // 1 G1
      [440, 137.4],  // 2 G4
      [25, 93.4],    // 3 LP left edge
      [356, 111.4],  // 4 MRP right
      [160, 109.4],  // 5 MLP
      [170, 77.4],   // 6 LC
      [238, 83.4],   // 7 CP summit
      [302, 77.4],   // 8 RC
    ],
    pickups: [
      [40, 139.4], [100, 139.4], [88, 117.4], [56, 69.4], [146, 109.4], [184, 77.4],
      [252, 83.4], [298, 111.4], [334, 111.4], [400, 101.4], [270, 141.4], [338, 141.4],
      [400, 137.4],
    ],
    kits: [[44, 69.4], [160, 77.4], [226, 83.4], [312, 77.4], [426, 79.4], [214, 145.4]],
    fuels: [[76, 139.4], [99, 117.4], [86.5, 93.4], [174, 109.4], [326, 111.4], [420, 137.4]],
    pads: [[185, 148], [280, 144], [380, 140], [81, 96], [450, 104], [130, 112]],
    zips: [
      [[74, 68], [118, 106]],   // LH roof -> MLP
      [[409, 79], [350, 108]],  // RH roof -> MRP
      [[148, 76], [116, 106]],  // LC -> MLP
      [[260, 82], [306, 108]],  // CP summit -> MRP
    ],
  });

  const MAPS = [DHAKA, SUNDARBANS, HAOR, CHANDER];
  return MAPS;
})();
