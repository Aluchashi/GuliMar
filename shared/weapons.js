// Weapon values are read from the existing game data (js/weapons.js), never copied or changed.
// js/weapons.js writes to `window`, which does not exist in Node, so alias it first.
if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;
await import('../js/weapons.js');
const data = globalThis.window.GULI_WEAPONS;
export const WEAPONS = data.WEAPONS;
export const GRENADES = data.GRENADES;
export const KILL_LINES = data.KILL_LINES;
export const PICKUP_WEAPONS = data.PICKUP_WEAPONS;
export const START_WEAPON = 'gulel';
export const START_NADES = 2;
