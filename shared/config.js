export const LIMITS = Object.freeze({
  messageBytes:16384, messagesPerSecond:20, burst:40, helloMs:5000,
  heartbeatMs:20000, deadMs:45000, connectionsPerIp:8, roomsPerIp:3,
  failedJoins:10, joinWindowMs:60000, lobbyIdleMs:1800000,
  lobbyCoalesceMs:50, pingBroadcastMs:3000
});
