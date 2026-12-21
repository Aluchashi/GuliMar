export const LIMITS = Object.freeze({
  messageBytes:16384, messagesPerSecond:20, burst:40, helloMs:5000,
  heartbeatMs:20000, deadMs:45000, connectionsPerIp:8, roomsPerIp:3,
  failedJoins:10, joinWindowMs:60000, lobbyIdleMs:1800000,
  lobbyCoalesceMs:50, pingBroadcastMs:3000
});
export const MOTION = Object.freeze({
  serverTickHz:30,snapshotHz:15,stateSendHz:20,stateIdleHz:5,
  viewW:1280,viewH:720,maxExtrapolationMs:150,backpressureBytes:65536,
  stateMessagesPerSecond:30,stateBurst:60
});
