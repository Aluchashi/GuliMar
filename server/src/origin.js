const capacitor=['http://localhost','https://localhost','capacitor://localhost','ionic://localhost'];
export function allowedOrigin(origin,config) {
  if(!origin) return !config.production || config.allowNoOrigin;
  if(capacitor.includes(origin) || config.origins.includes(origin)) return true;
  if(config.production) return false;
  try {
    const u=new URL(origin);
    if(u.origin!==origin || u.protocol!=='http:') return false;
    return u.hostname==='localhost' || u.hostname==='127.0.0.1' ||
      /^192\.168\.\d+\.\d+$/.test(u.hostname) || /^10\.\d+\.\d+\.\d+$/.test(u.hostname);
  } catch {return false;}
}
export function clientIp(req,config) {
  return config.trustProxy && typeof req.headers['x-forwarded-for']==='string'
    ? req.headers['x-forwarded-for'].split(',')[0].trim() : req.socket.remoteAddress;
}
