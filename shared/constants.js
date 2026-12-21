export const PROTOCOL_VERSION = 2;
export const MIN_PLAYERS = 2, MAX_PLAYERS = 16, NAME_MAX_GRAPHEMES = 12;
export const ROOM_CODE_LENGTH = 4;
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const COUNTDOWN_SECONDS = 5;
export const RECONNECT_MS = 30000;
// Quick chat presets only; no free text.
export const CHAT_PRESETS = Object.freeze(['ভালো খেললি!','এদিকে আয়!','পতাকা আমার!','বাঁচাও!','চল যাই!']);
export const MODES = ['solo', 'team'];
export const TIME_LIMITS = [300, 600, 900], SCORE_LIMITS = [100, 200, 300];
// IDs match the current game data.
export const MAP_CATALOG = [
  {id:'dhaka',name:'ঢাকার ছাদ',maxPlayers:16},
  {id:'sundarbans',name:'সুন্দরবন',maxPlayers:16},
  {id:'haor',name:'বরফের হাওর',maxPlayers:16},
  {id:'chander',name:'চাঁদের পাহাড়',maxPlayers:16}
];
export const DEFAULT_SETTINGS = Object.freeze({mode:'solo',mapId:'dhaka',maxPlayers:8,timeLimitSec:600,scoreLimit:300,isPublic:true});
