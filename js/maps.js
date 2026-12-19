/* Guli Mar — map data (blocks, spawns, pickups, kits, background, wires).
   World size is 2600 x 1300, same as js/game.js WORLD. Loaded before js/game.js. */
window.GULI_MAPS = (function () {
  'use strict';

  const WORLD = { w: 2600, h: 1300 };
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

  return MAPS;
})();
