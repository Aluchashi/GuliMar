export const LIMITS = Object.freeze({
  messageBytes:16384, messagesPerSecond:30, burst:60, helloMs:5000,
  heartbeatMs:20000, deadMs:45000, connectionsPerIp:8, roomsPerIp:3,
  failedJoins:10, joinWindowMs:60000, lobbyIdleMs:1800000,
  lobbyCoalesceMs:50, pingBroadcastMs:3000
});
export const MOTION = Object.freeze({
  serverTickHz:30,snapshotHz:15,stateSendHz:20,stateIdleHz:5,
  viewW:1280,viewH:720,maxExtrapolationMs:150,backpressureBytes:65536,
  stateMessagesPerSecond:30,stateBurst:60,
  maxHistoryMs:400,interpDelayMs:100
});
// Combat values for "পতাকা তুলে ধরো". Weapon, grenade and pickup numbers come from
// the existing game data (js/weapons.js). These are the online-only rules.
export const COMBAT = Object.freeze({
  playerW:30, playerH:46,
  respawnMs:3000, spawnProtectMs:2000,
  maxLagCompMs:200, maxLatencyMs:1000,
  maxSpeed:900, fireOriginX:24, fireOriginY:-6,
  // Movement sanity (server checks a client-reported step; see motion.js message()).
  // The fastest legitimate move is a pad launch / fall at 1050..1100 px/s horizontally 250.
  stateMaxPxPerSec:1300, stateTolerancePx:28, stateMaxWindowMs:400, stateMaxVx:500, stateMaxVy:1200,
  bulletStepPx:10, pickupRadiusX:35, pickupRadiusY:43,
  meleeRange:86, meleeHalfAngle:1.15, meleeDamage:45, meleeCooldownMs:550,
  nadeCooldownMs:500, nadeSpeed:660, nadeGravity:1500,
  gasMs:5600, gasGrowMs:500, gasRadius:132, gasTickMs:300, gasDamage:14,
  pickupRespawn: { weapon:13.5, health:20, fuel:16 },
  bulletStepMs:1000/30
});
// Flag and scoring rules for "পতাকা তুলে ধরো" (Phase 4).
export const FLAG = Object.freeze({
  holdPointMs:1000, killPoints:1, carrierKillPoints:5,
  carrierSpeedMul:0.9, carrierFuelBurnMul:1.3,
  pickupX:42, pickupY:52,
  dropReturnMs:12000, dropPickupBlockMs:1500,
  infoMs:250
});
export { PROTOCOL_VERSION } from './constants.js';
