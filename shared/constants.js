export const PROTOCOL_VERSION = 1;
export const MIN_PLAYERS = 2, MAX_PLAYERS = 16, NAME_MAX_GRAPHEMES = 12;
export const ROOM_CODE_LENGTH = 4;
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const COUNTDOWN_SECONDS = 5;
export const MODES = ['solo', 'team'];
export const TIME_LIMITS = [300, 600, 900], SCORE_LIMITS = [100, 200, 300];
// IDs match the current game data.
export const MAP_CATALOG = [
  {id:'dhaka',name:'ঢাকার ছাদ',maxPlayers:12},
  {id:'sundarbans',name:'সুন্দরবন',maxPlayers:12},
  {id:'haor',name:'বরফের হাওর',maxPlayers:12},
  {id:'chander',name:'চাঁদের পাহাড়',maxPlayers:12}
];
export const DEFAULT_SETTINGS = Object.freeze({mode:'solo',mapId:'dhaka',maxPlayers:8,timeLimitSec:600,scoreLimit:300,isPublic:true});
