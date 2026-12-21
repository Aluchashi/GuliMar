export function readConfig(env=process.env) {
  const number=(key,fallback)=>{const n=Number(env[key]);return Number.isSafeInteger(n)&&n>0?n:fallback;};
  return {port:env.PORT===undefined?8080:Number(env.PORT), production:env.NODE_ENV==='production',
    origins:(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean),
    trustProxy:env.TRUST_PROXY==='1',allowNoOrigin:env.ALLOW_NO_ORIGIN==='1',
    maxRooms:number('MAX_ROOMS',40),maxPlayers:number('MAX_PLAYERS_TOTAL',200),
    resumeMs:number('RECONNECT_MS',30000)};
}
